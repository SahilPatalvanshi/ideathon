"""Audience insights (spec 016): who engages with a shop, or with the whole platform.

Activity events come from four tables: offer views, reel views, reel likes and saves (of the shop,
its reels or its offers). Days are counted in Indian time. Breakdowns describe *people*, the
distinct active customers behind the events, and are withheld below MIN_AUDIENCE people so nobody
can be singled out (FR-006).
"""

from collections import Counter
from datetime import date, timedelta
from typing import Literal

from pydantic import BaseModel
from sqlalchemy import Date, cast, func, literal, literal_column, or_, select, union_all
from sqlalchemy.orm import Session

from app.catalog.categories import CATEGORIES
from app.models import Offer, OfferView, Reel, ReelLike, ReelView, Role, Save, User
from app.users.profile import AGE_GROUPS, GENDERS, LANGUAGES, age_on

MIN_AUDIENCE = 5
TZ = "Asia/Kolkata"
TOP_AREAS = 8
NOT_SAID = ("not_said", "Not said")

Kind = Literal["offer_view", "reel_view", "like", "save"]
KINDS: tuple[Kind, ...] = ("offer_view", "reel_view", "like", "save")


class Bucket(BaseModel):
    key: str
    label: str
    count: int


class DayPoint(BaseModel):
    day: date
    offer_views: int = 0
    reel_views: int = 0
    likes: int = 0
    saves: int = 0


class Totals(BaseModel):
    people: int
    offer_views: int
    reel_views: int
    likes: int
    saves: int


class Breakdowns(BaseModel):
    enough: bool
    gender: list[Bucket] = []
    age: list[Bucket] = []
    area: list[Bucket] = []
    interests: list[Bucket] = []
    language: list[Bucket] = []


class TopItem(BaseModel):
    id: int
    title: str
    views: int


class ShopInsights(BaseModel):
    days: int
    start: date
    end: date
    totals: Totals
    previous: Totals
    daily: list[DayPoint]
    audience: Breakdowns
    top_offers: list[TopItem]
    top_reels: list[TopItem]


class SignupPoint(BaseModel):
    day: date
    customers: int = 0
    shopkeepers: int = 0


class PlatformInsights(BaseModel):
    days: int
    start: date
    end: date
    totals: Totals
    previous: Totals
    daily: list[DayPoint]
    signups: list[SignupPoint]
    customers: int
    breakdowns: Breakdowns
    cities: list[Bucket]


def _day(column):  # noqa: ANN001, ANN202 - a SQL expression in, a SQL expression out
    return cast(func.timezone(literal_column(f"'{TZ}'"), column), Date)


def _events(shop_id: int | None):  # noqa: ANN202
    """(user_id, day, kind) for every activity event, optionally only for one shop."""
    offer_views = select(OfferView.user_id, _day(OfferView.viewed_at).label("day"), literal("offer_view").label("kind"))
    reel_views = select(ReelView.user_id, _day(ReelView.created_at).label("day"), literal("reel_view").label("kind"))
    likes = select(ReelLike.user_id, _day(ReelLike.created_at).label("day"), literal("like").label("kind"))
    saves = select(Save.user_id, _day(Save.created_at).label("day"), literal("save").label("kind"))
    if shop_id is not None:
        offer_views = offer_views.join(Offer, Offer.id == OfferView.offer_id).where(Offer.shop_id == shop_id)
        reel_views = reel_views.join(Reel, Reel.id == ReelView.reel_id).where(Reel.shop_id == shop_id)
        likes = likes.join(Reel, Reel.id == ReelLike.reel_id).where(Reel.shop_id == shop_id)
        saves = saves.where(
            or_(
                Save.shop_id == shop_id,
                Save.reel_id.in_(select(Reel.id).where(Reel.shop_id == shop_id)),
                Save.offer_id.in_(select(Offer.id).where(Offer.shop_id == shop_id)),
            )
        )
    return union_all(offer_views, reel_views, likes, saves).subquery("events")


def _customer_ids(db: Session, events, start: date, end: date) -> list[int]:  # noqa: ANN001
    return list(
        db.scalars(
            select(events.c.user_id)
            .join(User, User.id == events.c.user_id)
            .where(events.c.day.between(start, end), User.role == Role.CUSTOMER, User.is_active.is_(True))
            .distinct()
        )
    )


def _totals(db: Session, events, start: date, end: date) -> Totals:  # noqa: ANN001
    rows = dict(
        db.execute(
            select(events.c.kind, func.count()).where(events.c.day.between(start, end)).group_by(events.c.kind)
        ).all()
    )
    return Totals(
        people=len(_customer_ids(db, events, start, end)),
        offer_views=rows.get("offer_view", 0),
        reel_views=rows.get("reel_view", 0),
        likes=rows.get("like", 0),
        saves=rows.get("save", 0),
    )


def _daily(db: Session, events, start: date, end: date) -> list[DayPoint]:  # noqa: ANN001
    points = {start + timedelta(days=i): DayPoint(day=start + timedelta(days=i)) for i in range((end - start).days + 1)}
    field = {"offer_view": "offer_views", "reel_view": "reel_views", "like": "likes", "save": "saves"}
    for day, kind, count in db.execute(
        select(events.c.day, events.c.kind, func.count())
        .where(events.c.day.between(start, end))
        .group_by(events.c.day, events.c.kind)
    ):
        setattr(points[day], field[kind], count)
    return list(points.values())


def _buckets(counter: Counter[str], labels: dict[str, str], order: list[str] | None = None) -> list[Bucket]:
    keys = order if order is not None else [k for k, _ in counter.most_common()]
    out = [Bucket(key=k, label=labels.get(k, k), count=counter.get(k, 0)) for k in keys if order is not None or counter[k]]
    if counter.get(NOT_SAID[0]) and NOT_SAID[0] not in keys:
        out.append(Bucket(key=NOT_SAID[0], label=NOT_SAID[1], count=counter[NOT_SAID[0]]))
    return out


def breakdowns(users: list[User], today: date, *, min_people: int = MIN_AUDIENCE) -> Breakdowns:
    """Gender, age group, area, interests and language of these people."""
    if len(users) < min_people:
        return Breakdowns(enough=False)
    gender: Counter[str] = Counter()
    age: Counter[str] = Counter()
    area: Counter[str] = Counter()
    interests: Counter[str] = Counter()
    language: Counter[str] = Counter()
    for u in users:
        gender[u.gender if u.gender in GENDERS and u.gender != "prefer_not" else NOT_SAID[0]] += 1
        if u.date_of_birth:
            years = age_on(u.date_of_birth, today)
            age[next(key for key, _, lo, hi in AGE_GROUPS if lo <= years <= hi)] += 1
        else:
            age[NOT_SAID[0]] += 1
        area[(u.area or "").strip().title() or NOT_SAID[0]] += 1
        for slug in u.interests or []:
            interests[slug] += 1
        language[u.preferred_language if u.preferred_language in LANGUAGES else NOT_SAID[0]] += 1

    named_areas = [k for k, _ in area.most_common() if k != NOT_SAID[0]][:TOP_AREAS]
    return Breakdowns(
        enough=True,
        gender=_buckets(gender, {k: v for k, v in GENDERS.items() if k != "prefer_not"},
                        ["female", "male", "non_binary"]),
        age=_buckets(age, {k: label for k, label, _, _ in AGE_GROUPS}, [k for k, _, _, _ in AGE_GROUPS]),
        area=_buckets(Counter({k: area[k] for k in named_areas} | {NOT_SAID[0]: area[NOT_SAID[0]]}), {}, named_areas),
        interests=_buckets(interests, {c.slug: c.name for c in CATEGORIES}),
        language=_buckets(language, LANGUAGES, list(LANGUAGES)),
    )


def _window(days: int, today: date) -> tuple[date, date, date, date]:
    start = today - timedelta(days=days - 1)
    return start, today, start - timedelta(days=days), start - timedelta(days=1)


def shop_insights(db: Session, shop_id: int, days: int, today: date | None = None) -> ShopInsights:
    today = today or date.today()
    start, end, prev_start, prev_end = _window(days, today)
    events = _events(shop_id)
    ids = _customer_ids(db, events, start, end)
    people = list(db.scalars(select(User).where(User.id.in_(ids)))) if ids else []

    top_offers = db.execute(
        select(Offer.id, Offer.title, func.count(OfferView.id).label("views"))
        .join(OfferView, OfferView.offer_id == Offer.id)
        .where(Offer.shop_id == shop_id, _day(OfferView.viewed_at).between(start, end))
        .group_by(Offer.id).order_by(func.count(OfferView.id).desc(), Offer.id).limit(5)
    ).all()
    top_reels = db.execute(
        select(Reel.id, Reel.caption, func.count(ReelView.user_id).label("views"))
        .join(ReelView, ReelView.reel_id == Reel.id)
        .where(Reel.shop_id == shop_id, _day(ReelView.created_at).between(start, end))
        .group_by(Reel.id).order_by(func.count(ReelView.user_id).desc(), Reel.id).limit(5)
    ).all()

    return ShopInsights(
        days=days, start=start, end=end,
        totals=_totals(db, events, start, end),
        previous=_totals(db, events, prev_start, prev_end),
        daily=_daily(db, events, start, end),
        audience=breakdowns(people, today),
        top_offers=[TopItem(id=i, title=t, views=v) for i, t, v in top_offers],
        top_reels=[TopItem(id=i, title=(c or "Reel without a caption")[:80], views=v) for i, c, v in top_reels],
    )


def platform_insights(db: Session, days: int, today: date | None = None) -> PlatformInsights:
    today = today or date.today()
    start, end, prev_start, prev_end = _window(days, today)
    events = _events(None)

    signups = {start + timedelta(days=i): SignupPoint(day=start + timedelta(days=i)) for i in range(days)}
    for day, role, count in db.execute(
        select(_day(User.created_at), User.role, func.count())
        .where(_day(User.created_at).between(start, end), User.role.in_([Role.CUSTOMER, Role.SHOPKEEPER]))
        .group_by(_day(User.created_at), User.role)
    ):
        if role == Role.CUSTOMER:
            signups[day].customers = count
        else:
            signups[day].shopkeepers = count

    customers = list(db.scalars(select(User).where(User.role == Role.CUSTOMER, User.is_active.is_(True))))
    cities = Counter((u.city or NOT_SAID[0]) for u in customers)

    return PlatformInsights(
        days=days, start=start, end=end,
        totals=_totals(db, events, start, end),
        previous=_totals(db, events, prev_start, prev_end),
        daily=_daily(db, events, start, end),
        signups=list(signups.values()),
        customers=len(customers),
        breakdowns=breakdowns(customers, today),
        cities=_buckets(cities, {}),
    )
