"""What the assistant may do. Every tool calls the same function as the customer's own pages, as that
customer, so it can't see or change more than they can. The only change it can make is save/unsave.
"""

import json
from collections import Counter
from collections.abc import Callable
from difflib import get_close_matches
from typing import Annotated, Any, Literal, NamedTuple

from fastapi import HTTPException, Response
from pydantic import BaseModel, BeforeValidator, Field, ValidationError
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app import places
from app.api.routes import items, offers, reels_customer, saved, search, shops
from app.chat.cards import KINDS, Kind, Point, Ref, build_cards
from app.catalog.tags import normalize
from app.core.cities import DEFAULT_CITY
from app.models import CatalogItem, Shop, User
from app.reviews import rating_order, ratings_for

MAX_ROWS = 8  # keeps an answer inside Groq's tokens-per-minute limit
NAME_SIMILARITY = 0.45
# Without a distance from the customer, look close by first and further out until there is enough.
STEPS_M = (3000, 5000, 10_000)
ENOUGH = 5

# ---------- Descriptions for the model ----------

_ID = {"type": "string", "description": "As a tool gave it, e.g. shop:12"}
_PLACE = {
    "within_km": {"type": "number", "description": "Only this close, in km. Leave out if the customer gave no distance."},
    "near": {"type": "string", "description": "Area or landmark the customer named. Leave out for their own location."},
    "whole_city": {"type": "boolean", "description": "Only if the customer wants all of the city, however far"},
}


def tool_specs(category_slugs: list[str]) -> list[dict[str, Any]]:
    category = {"type": "string", "description": "Leave out unless the customer named this kind"} | ({"enum": category_slugs} if category_slugs else {})

    def tool(name: str, description: str, properties: dict[str, Any], required: list[str] | None = None) -> dict:
        return {"type": "function", "function": {
            "name": name, "description": description,
            "parameters": {"type": "object", "properties": properties, "required": required or []},
        }}

    return [
        tool("search_products", "Find products and services with prices, in any language.", {
            "query": {"type": "string", "description": "What to find in 1-3 words, without price or distance"},
            "min_price": {"type": "number"}, "max_price": {"type": "number", "description": "Rupees"},
            "category": category, **_PLACE,
            "sort": {"type": "string", "enum": ["match", "distance", "price_low", "price_high", "rating"]},
        }, ["query"]),
        tool("search_offers", "Find offers running today. Leave query out to list all of them.", {
            "query": {"type": "string"}, "category": category, **_PLACE,
            "minimum_discount": {"type": "integer", "description": "Percent"},
            "sort": {"type": "string", "enum": ["match", "distance", "discount", "ending"]},
        }),
        tool("nearby_shops", "Shops around the customer, nearest or best rated first.", {
            "category": category, **_PLACE,
            "with_offers": {"type": "boolean"}, "minimum_discount": {"type": "integer"},
            "sort": {"type": "string", "enum": ["distance", "rating"]},
        }),
        tool("find_shop", "Find a shop by its name.", {"name": {"type": "string"}}, ["name"]),
        tool("shop_details", "One shop: hours, phone, address, what it sells, its offers.", {"shop_id": _ID}, ["shop_id"]),
        tool("product_details", "One product or service with all its details.", {"item_id": _ID}, ["item_id"]),
        tool("offer_details", "One offer: terms, dates and shop.", {"offer_id": _ID}, ["offer_id"]),
        tool("find_reels", "Short videos of shops.", {"category": category, "shop_id": _ID}),
        tool("my_saved", "What the customer has saved.", {}),
        tool("set_saved", "Save or unsave something, only when the customer asks for it.", {
            "id": {"type": "string", "description": "As a tool gave it, e.g. item:12 or offer:5"},
            "saved": {"type": "boolean", "description": "false removes it"},
        }, ["id", "saved"]),
    ]


# ---------- Arguments, checked before use (models send nulls, "" and numbers as text) ----------

def _blank_to_none(value: Any) -> Any:
    return None if isinstance(value, str) and value.strip().lower() in ("", "null", "none") else value


_Blank = BeforeValidator(_blank_to_none)
Text = Annotated[str, Field(min_length=2, max_length=60)]
OptText = Annotated[Text | None, _Blank]
OptPrice = Annotated[Annotated[float, Field(ge=0)] | None, _Blank]
OptInt = Annotated[int | None, _Blank]


def _parse_ref(value: Any) -> Ref:
    """"item:12" as ("item", 12). The kind is part of every id: with bare numbers, models asked for the
    shop with the product's id and told the customer about the wrong shop."""
    kind, _, number = str(value).strip().strip("[]").partition(":")
    if kind not in KINDS or not number.isdecimal() or len(number) > 9:
        raise ValueError("Use an id exactly as a tool gave it, e.g. item:12")
    return kind, int(number)


def _id_of(kind: Kind) -> BeforeValidator:
    def parse(value: Any) -> int:
        found, number = _parse_ref(value)
        if found != kind:
            raise ValueError(f"This needs the id of a {kind}, not of a {found}")
        return number

    return BeforeValidator(parse)


class _Place(BaseModel):
    category: OptText = None
    within_km: OptPrice = None
    near: Annotated[Annotated[str, Field(max_length=80)] | None, _Blank] = None
    whole_city: Annotated[bool | None, _Blank] = None


class SearchProducts(_Place):
    query: Text
    min_price: OptPrice = None
    max_price: OptPrice = None
    sort: Annotated[Literal["match", "distance", "price_low", "price_high", "rating"] | None, _Blank] = None


class SearchOffers(_Place):
    query: OptText = None
    minimum_discount: OptInt = None
    sort: Annotated[Literal["match", "distance", "discount", "ending"] | None, _Blank] = None


class NearbyShops(_Place):
    with_offers: Annotated[bool | None, _Blank] = None
    minimum_discount: OptInt = None
    sort: Annotated[Literal["distance", "rating"] | None, _Blank] = None


class FindShop(BaseModel):
    name: Text


class ShopId(BaseModel):
    shop_id: Annotated[int, _id_of("shop")]


class ItemId(BaseModel):
    item_id: Annotated[int, _id_of("item")]


class OfferId(BaseModel):
    offer_id: Annotated[int, _id_of("offer")]


class FindReels(BaseModel):
    category: OptText = None
    shop_id: Annotated[Annotated[int, _id_of("shop")] | None, _Blank] = None


class Nothing(BaseModel):
    pass


class SetSaved(BaseModel):
    id: Annotated[Ref, BeforeValidator(_parse_ref)]
    saved: bool


class More(BaseModel):
    """A search that found more than an answer shows, so the "See all" button can open it on the search page."""

    kind: Literal["items", "offers", "all_offers"]
    total: int | None = None  # null in old chats: it may have changed since
    q: str = ""
    radius: int | None = None
    category: str | None = None
    min_price: float | None = None
    max_price: float | None = None
    minimum_discount: int | None = None
    sort: str = "match"
    exact: bool = False
    # An area the customer named. Their own location is never kept.
    place: str | None = None
    latitude: float | None = None
    longitude: float | None = None


class Made(NamedTuple):
    """One search of this question."""

    refs: list[Ref]  # what it returned, best first
    more: More | None  # None: it has no page of its own to open
    sure: bool  # everything it returned fits, so the answer may show any of it


class ToolProblem(Exception):
    """Told to the model, so it can correct itself or ask the customer."""


def _short(text: str | None, limit: int = 140) -> str | None:
    return text if not text or len(text) <= limit else text[:limit].rstrip() + "…"


def _km(distance_m: int | None) -> float | None:
    return None if distance_m is None else round(distance_m / 1000, 1)


def _row(**fields: Any) -> dict[str, Any]:
    """Without the empty fields: fewer words for the model to read."""
    return {k: v for k, v in fields.items() if v is not None and v != "" and v != []}


class ToolBox:
    """The tools for one question of one customer."""

    def __init__(self, db: Session, user: User, here: Point | None, known: dict[Ref, str]):
        self.db = db
        self.user = user
        self.here = here
        self.city = user.city or DEFAULT_CITY
        # Things the customer was shown before or a tool found now: only these may become cards or be saved.
        self.seen: dict[Ref, str] = dict(known)
        self.need_location = False
        self.not_mentioned: dict[Ref, list[str]] = {}
        self._searches: list[Made] = []

    def run(self, name: str, raw_arguments: str | None) -> str:
        """Run one tool call. The result, or what was wrong with the call, as JSON for the model."""
        entry = _TOOLS.get(name)
        if entry is None:
            return json.dumps({"error": f"There is no tool called {name}"})
        schema, handler = entry
        try:
            result = handler(self, schema.model_validate(json.loads(raw_arguments or "{}") or {}))
        except ValidationError as exc:
            first = exc.errors()[0]
            result = {"error": f"{'.'.join(map(str, first['loc']))}: {first['msg']}"}
        except ToolProblem as exc:
            result = {"error": str(exc)}
        except HTTPException as exc:
            result = {"error": str(exc.detail)}
        except (ValueError, TypeError):
            result = {"error": "The arguments are not valid JSON"}
        return json.dumps(result, ensure_ascii=False, default=str, separators=(",", ":"))

    # ----- helpers -----

    def _note(self, kind: Kind, row_id: int, name: str) -> str:
        """Remember what a tool found; its id for the model."""
        self.seen[(kind, row_id)] = name
        return f"{kind}:{row_id}"

    def more(self, shown: list[Ref]) -> More | None:
        """The latest search the shown cards came from, when it found more than those."""
        for made in reversed(self._searches):
            count = len(set(made.refs) & set(shown))
            if count:
                return made.more if made.more and (made.more.total or 0) > count else None
        return None

    def fill(self, shown: list[Ref], limit: int) -> list[Ref]:
        """Models often mark only one of several results. When all the marked ones come from one search
        whose results all fit, show its next ones too, in its own order."""
        for made in reversed(self._searches):
            if shown and set(shown) <= set(made.refs):
                if not made.sure:
                    return shown
                others = [r for r in made.refs if r not in shown][:max(limit - len(shown), 0)]
                return [r for r in made.refs if r in shown or r in others]
        return shown

    def _not_mentioned(self, query: str, item_ids: list[int]) -> dict[int, list[str]]:
        """Words the customer asked for that an item says nowhere, e.g. "veg" for a "Mini thali"."""
        words = [w for w in normalize(query).split() if len(w) > 2]
        texts = self.db.execute(select(CatalogItem.id, CatalogItem.search_text).where(CatalogItem.id.in_(item_ids)))
        return {
            item_id: [w for w in words if w not in text and not get_close_matches(w, text.split(), 1, 0.7)]
            for item_id, text in texts
        }

    def _where(self, args: _Place) -> tuple[Point | None, list[int | None]]:
        """The point to search from, and the radiuses in metres to try, closest first (None: everywhere)."""
        point = self.here
        if args.near:
            try:
                found = places.search(f"{args.near}, {self.city}", limit=1)
            except places.PlaceLookupError:
                found = []
            if not found:
                raise ToolProblem(f"The place '{args.near}' was not found. Ask the customer for another area name.")
            point = (found[0].latitude, found[0].longitude)
            self.need_location = False
        if args.within_km is None:
            if point is None and not args.whole_city:
                self.need_location = True  # searched everywhere; the customer can still say where they are
            return point, [None] if point is None or args.whole_city else [*STEPS_M, None]
        if point is None:
            self.need_location = True
            raise ToolProblem(
                "The customer's location is not known. Ask them to press 'Use my location' or to name an area."
            )
        return point, [round(min(max(args.within_km * 1000, 500), 50_000))]

    @staticmethod
    def _widen(find: Callable[[int | None], Any], radiuses: list[int | None], exact: bool = False) -> tuple[Any, int | None]:
        """Search further and further out until there is enough; the closest page that has it, and its radius.
        With `exact`, similar matches close by don't stop the search for full ones further away."""
        pages = []
        for radius in radiuses:
            page = find(radius)
            if page.total >= ENOUGH and (not exact or page.exact):
                return page, radius
            pages.append((page, radius))
        pool = [p for p in pages if exact and p[0].exact] or pages
        enough = min(ENOUGH, max(p.total for p, _ in pool))
        return next(p for p in pool if p[0].total >= enough)

    @staticmethod
    def _searched(args: _Place, radius: int | None) -> str:
        return f"within {radius / 1000:g} km of {args.near or 'the customer'}" if radius else "the whole city"

    def _made(self, refs: list[Ref], args: _Place, point: Point | None, *, sure: bool, **fields: Any) -> None:
        near = {"place": args.near, "latitude": point[0], "longitude": point[1]} if args.near and point else {}
        self._searches.append(Made(refs, More(category=args.category, **near, **fields), sure))

    # ----- tools -----

    def search_products(self, args: SearchProducts) -> dict[str, Any]:
        point, radiuses = self._where(args)
        lat, lng = point or (None, None)
        sort = args.sort or "match"

        def find(text: str):
            return self._widen(lambda radius: search.search_items(
                self.user, self.db, text, lat, lng, radius, args.category, args.min_price, args.max_price, sort, True,
            ), radiuses, exact=True)

        (page, radius), note = find(args.query), None
        if not page.items:
            # "special veg thali" may exist only as "thali": try the words one by one, the longest first.
            words = sorted({w for w in args.query.split() if len(w) > 2 and w != args.query}, key=len, reverse=True)
            for word in words[:3]:
                page, radius = find(word)
                if page.items:
                    note = f"Nothing matches '{args.query}' within these limits. These match only '{word}'."
                    break
        if page.items and not page.exact and note is None:
            note = "These are only similar to what was asked: leave out the ones that don't fit."
        rows = page.items[:MAX_ROWS]
        self._made([("item", i.id) for i in rows], args, point, sure=page.exact, kind="items", total=page.total, q=page.query,
                   radius=radius, min_price=args.min_price, max_price=args.max_price, sort=sort, exact=page.exact)
        missing = self._not_mentioned(args.query, [i.id for i in rows])
        self.not_mentioned |= {("item", item_id): words for item_id, words in missing.items() if words}
        return {"total": page.total, "searched": self._searched(args, radius), **_row(note=note)} | {"items": [
            _row(id=self._note("item", i.id, i.name), name=i.name, price=i.price_label, about=_short(i.description),
                 shop=i.shop.name, shop_id=self._note("shop", i.shop.id, i.shop.name), area=i.shop.area,
                 km=_km(i.distance_m), rating=i.shop_rating, not_mentioned=missing.get(i.id))
            for i in rows
        ]}

    def search_offers(self, args: SearchOffers) -> dict[str, Any]:
        point, radiuses = self._where(args)
        lat, lng = point or (None, None)
        sort = args.sort or ("match" if args.query else "distance" if point else "discount")
        page, radius = self._widen(lambda radius: search.find_offers(
            self.db, args.query, lat, lng, radius, args.category, [], args.minimum_discount, sort, point is not None,
        ), radiuses)
        # Many shops run an offer with the same title ("Bridal package"): two of a kind leave room for others.
        rows, titles = [], Counter()
        for offer in page.items:
            titles[offer.title] += 1
            if titles[offer.title] <= 2 and len(rows) < MAX_ROWS:
                rows.append(offer)
        self._made([("offer", o.id) for o in rows], args, point, sure=not args.query, kind="offers" if args.query else "all_offers",
                   total=page.total, q=page.query, radius=radius, minimum_discount=args.minimum_discount, sort=sort)
        ratings = ratings_for(self.db, list({o.shop_id for o in rows}))
        return {"total": page.total, "searched": self._searched(args, radius), "offers": [
            _row(id=self._note("offer", o.id, o.title), title=o.title, deal=o.headline, about=_short(o.summary),
                 shop=o.shop_name, shop_id=self._note("shop", o.shop_id, o.shop_name or ""), area=o.shop_area,
                 km=_km(o.distance_m), ends=o.end_date, rating=ratings.get(o.shop_id, {}).get("rating"))
            for o in rows
        ]}

    def nearby_shops(self, args: NearbyShops) -> dict[str, Any]:
        point, radiuses = self._where(args)
        lat, lng = point or (None, None)
        page, radius = self._widen(lambda radius: shops.nearby_shops(
            self.user, self.db, lat, lng, radius or 50_000, args.category, args.minimum_discount,
            bool(args.with_offers), None if point else self.city,
        ), radiuses)
        found = page.items
        if args.sort == "rating":
            found = sorted(found, key=lambda s: rating_order(s.rating, s.rating_count))
        self._searches.append(Made([("shop", s.id) for s in found[:MAX_ROWS]], None, True))
        note = None if point else "Location not known: these are shops in the whole city, not the nearest ones."
        return {"total": page.total, "searched": self._searched(args, radius), **_row(note=note)} | {"shops": [
            _row(id=self._note("shop", s.id, s.name), name=s.name, category=s.category.name if s.category else None,
                 area=s.area, km=_km(s.distance_m), sells=s.item_count, prices=s.price_from,
                 rating=s.rating, best_offer=s.best_offer.headline if s.best_offer else None)
            for s in found[:MAX_ROWS]
        ]}

    def find_shop(self, args: FindShop) -> dict[str, Any]:
        name = args.name.strip().lower()
        closeness = func.word_similarity(name, func.lower(Shop.name))
        found = self.db.scalars(
            select(Shop).join(User, User.id == Shop.owner_id).options(joinedload(Shop.category))
            .where(User.is_active.is_(True),
                   or_(func.lower(Shop.name).contains(name, autoescape=True), closeness >= NAME_SIMILARITY))
            .order_by(closeness.desc(), Shop.name).limit(5)
        )
        return {"shops": [
            _row(id=self._note("shop", s.id, s.name), name=s.name, area=s.area,
                 category=s.category.name if s.category else None)
            for s in found
        ]}

    def shop_details(self, args: ShopId) -> dict[str, Any]:
        lat, lng = self.here or (None, None)
        shop = shops.shop_profile(args.shop_id, self.user, self.db, lat, lng)
        catalog = shops.shop_catalog(shop.id, self.user, self.db).items
        live = shops.shop_offers(shop.id, self.user, self.db)
        return _row(
            id=self._note("shop", shop.id, shop.name), name=shop.name, about=_short(shop.description, 300),
            category=shop.category.name if shop.category else None, open=shop.opening_hours, phone=shop.phone,
            address=shop.address, km=_km(shop.distance_m),
            rating=shop.rating, ratings=shop.rating_count or None, saved=shop.is_saved, items_total=len(catalog),
            items=[_row(id=self._note("item", i.id, i.name), name=i.name, price=i.price_label) for i in catalog[:12]],
            offers=[_row(id=self._note("offer", o.id, o.title), title=o.title, deal=o.headline, ends=o.end_date)
                    for o in live[:5]],
        )

    def product_details(self, args: ItemId) -> dict[str, Any]:
        lat, lng = self.here or (None, None)
        item = items.item_detail(args.item_id, self.user, self.db, lat, lng)
        return _row(
            id=self._note("item", item.id, item.name), name=item.name, price=item.price_label,
            about=_short(item.description, 400), details={d.title: d.details for d in item.details} or None,
            saved=item.is_saved, shop=item.shop.name, area=item.shop.area, km=_km(item.shop.distance_m),
            shop_id=self._note("shop", item.shop.id, item.shop.name),
        )

    def offer_details(self, args: OfferId) -> dict[str, Any]:
        offer = offers.customer_offer_detail(args.offer_id, self.user, self.db)
        return _row(
            id=self._note("offer", offer.id, offer.title), title=offer.title, deal=offer.headline, about=offer.summary,
            description=_short(offer.description, 300), terms=_short(offer.terms, 300), starts=offer.start_date,
            ends=offer.end_date, shop=offer.shop.name, address=offer.shop.address, open=offer.shop.opening_hours,
            phone=offer.shop.phone, shop_id=self._note("shop", offer.shop_id, offer.shop.name),
        )

    def find_reels(self, args: FindReels) -> dict[str, Any]:
        lat, lng = self.here or (None, None)
        page = reels_customer.reel_feed(self.user, self.db, lat, lng, args.category, args.shop_id, 0, MAX_ROWS)
        return {"reels": [
            _row(id=self._note("reel", r.id, r.caption or "Reel"), caption=_short(r.caption), shop=r.shop_name,
                 shop_id=self._note("shop", r.shop_id, r.shop_name or ""), km=_km(r.distance_m),
                 products=[p.name for p in r.products], offer=r.offer.headline if r.offer else None)
            for r in page.items
        ]}

    def my_saved(self, _: Nothing) -> dict[str, Any]:
        lists = saved.saved_lists(self.user, self.db)
        return {
            "items": [_row(id=self._note("item", i.id, i.name), name=i.name, price=i.price_label, shop=i.shop.name)
                      for i in lists.items[:MAX_ROWS]],
            "offers": [_row(id=self._note("offer", o.id, o.title), title=o.title, deal=o.headline, shop=o.shop_name,
                            ended=None if o.is_active else True) for o in lists.offers[:MAX_ROWS]],
            "shops": [_row(id=self._note("shop", s.id, s.name), name=s.name, area=s.area) for s in lists.shops[:MAX_ROWS]],
            "reels": [_row(id=self._note("reel", r.id, r.caption or "Reel"), caption=_short(r.caption, 80),
                           shop=r.shop_name) for r in lists.reels[:MAX_ROWS]],
        }

    def set_saved(self, args: SetSaved) -> dict[str, Any]:
        ref = args.id
        if ref not in self.seen:
            raise ToolProblem("Find it first, then use the id from that result.")
        save, unsave = _SAVES[ref[0]]
        if args.saved:
            if ref not in build_cards(self.db, self.user.id, [ref], None):
                raise ToolProblem("This is no longer available, so it can't be saved.")
            save(ref[1], self.user, self.db)
        else:
            unsave(ref[1], self.user, self.db)
        return {"done": True, "name": self.seen[ref], "saved": args.saved}


def _quiet(save: Any) -> Any:
    """These page functions set the HTTP status on a response, which a tool call doesn't have."""
    return lambda row_id, user, db: save(row_id, user, db, Response())


_SAVES = {
    "item": (_quiet(saved.save_item), saved.unsave_item),
    "offer": (_quiet(saved.save_offer), saved.unsave_offer),
    "shop": (_quiet(shops.save_shop), shops.unsave_shop),
    "reel": (reels_customer.save_reel, reels_customer.unsave_reel),
}

_TOOLS: dict[str, tuple[type[BaseModel], Any]] = {
    "search_products": (SearchProducts, ToolBox.search_products),
    "search_offers": (SearchOffers, ToolBox.search_offers),
    "nearby_shops": (NearbyShops, ToolBox.nearby_shops),
    "find_shop": (FindShop, ToolBox.find_shop),
    "shop_details": (ShopId, ToolBox.shop_details),
    "product_details": (ItemId, ToolBox.product_details),
    "offer_details": (OfferId, ToolBox.offer_details),
    "find_reels": (FindReels, ToolBox.find_reels),
    "my_saved": (Nothing, ToolBox.my_saved),
    "set_saved": (SetSaved, ToolBox.set_saved),
}
