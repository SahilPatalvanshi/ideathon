"""The 16 offer types.

Each type is defined once here: its name, example, icon, the form fields the shopkeeper fills in,
a strict Pydantic model that validates those details, and the rules that turn the details into a
headline badge ("3 FOR ₹999") and a one-line summary. The API, the shopkeeper form and the tests
all read from this registry. See specs/002-offer-types/data-model.md.
"""

from __future__ import annotations

import enum
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import date
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from app.offers.money import rupees


class OfferType(enum.StrEnum):
    PERCENTAGE = "percentage"
    FLAT = "flat"
    BUY_X_GET_Y = "buy_x_get_y"
    COMBO = "combo"
    SPECIAL_PRICE = "special_price"
    FREE_GIFT = "free_gift"
    FREE_DELIVERY = "free_delivery"
    UP_TO = "up_to"
    FESTIVAL = "festival"
    QUANTITY = "quantity"
    GROUP = "group"
    FOOD_EXPERIENCE = "food_experience"
    VOUCHER = "voucher"
    SOCIAL = "social"
    LUCKY_DRAW = "lucky_draw"
    CUSTOM = "custom"


# ---------- reusable field types ----------

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
LongText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Money = Annotated[int, Field(ge=1, le=10_000_000)]
Percent = Annotated[int, Field(ge=1, le=100)]
Qty = Annotated[int, Field(ge=1, le=100)]
Coupon = Annotated[
    str, StringConstraints(strip_whitespace=True, to_upper=True, pattern=r"^[A-Za-z0-9]{3,20}$")
]


class Details(BaseModel):
    # Unknown keys are refused, so a type change can never leave stale fields behind.
    model_config = ConfigDict(extra="forbid")


def _blank_to_none(data: Any) -> Any:
    """Forms send "" for empty optional fields; treat it as not given."""
    if isinstance(data, dict):
        return {k: v for k, v in data.items() if v not in ("", None)}
    return data


class _Clean(Details):
    @model_validator(mode="before")
    @classmethod
    def _drop_blanks(cls, data: Any) -> Any:
        return _blank_to_none(data)


# ---------- one details model per type ----------

class PercentageDetails(_Clean):
    percent: Percent
    item: Text | None = None


class FlatDetails(_Clean):
    amount: Money
    min_bill: Money | None = None

    @model_validator(mode="after")
    def _check(self) -> FlatDetails:
        if self.min_bill is not None and self.min_bill <= self.amount:
            raise ValueError("Minimum bill must be more than the discount amount")
        return self


class BuyXGetYDetails(_Clean):
    buy_qty: Qty
    get_qty: Qty
    item: Text | None = None


class ComboDetails(_Clean):
    includes: LongText
    price: Money
    usual_price: Money | None = None

    @model_validator(mode="after")
    def _check(self) -> ComboDetails:
        if self.usual_price is not None and self.usual_price <= self.price:
            raise ValueError("Usual price must be more than the combo price")
        return self


class SpecialPriceDetails(_Clean):
    item: Text
    price: Money
    usual_price: Money | None = None

    @model_validator(mode="after")
    def _check(self) -> SpecialPriceDetails:
        if self.usual_price is not None and self.usual_price <= self.price:
            raise ValueError("Usual price must be more than the special price")
        return self


class FreeGiftDetails(_Clean):
    gift: Text
    min_bill: Money | None = None


class FreeDeliveryDetails(_Clean):
    min_order: Money | None = None
    coverage: Text | None = None


class UpToDetails(_Clean):
    max_percent: Percent
    min_percent: Percent | None = None

    @model_validator(mode="after")
    def _check(self) -> UpToDetails:
        if self.min_percent is not None and self.min_percent >= self.max_percent:
            raise ValueError("Starting discount must be lower than the maximum discount")
        return self


class FestivalDetails(_Clean):
    festival: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=30)]
    percent: Percent
    is_up_to: bool = False


class QuantityDetails(_Clean):
    quantity: Annotated[int, Field(ge=2, le=100)]
    price: Money
    item: Text | None = None


class GroupDetails(_Clean):
    mode: Literal["pay_for", "package"]
    group_size: Annotated[int, Field(ge=2, le=20)]
    pay_for: Annotated[int, Field(ge=1, le=19)] | None = None
    price: Money | None = None
    group_label: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=20)] | None = None

    @model_validator(mode="after")
    def _check(self) -> GroupDetails:
        if self.mode == "pay_for":
            if self.pay_for is None:
                raise ValueError("Enter how many people pay")
            if self.pay_for >= self.group_size:
                raise ValueError("The number who pay must be less than the group size")
            self.price = None
            self.group_label = None
        else:
            if self.price is None:
                raise ValueError("Enter the package price")
            if not self.group_label:
                raise ValueError("Enter a name for the group, like Couple or Family")
            self.pay_for = None
        return self


class FoodExperienceDetails(_Clean):
    package: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=40)]
    price: Money | None = None  # empty means free


class VoucherDetails(_Clean):
    mode: Literal["spend_get", "next_visit"]
    spend: Money | None = None
    voucher: Money | None = None
    next_visit_percent: Percent | None = None

    @model_validator(mode="after")
    def _check(self) -> VoucherDetails:
        if self.mode == "spend_get":
            if self.spend is None or self.voucher is None:
                raise ValueError("Enter both the spend amount and the voucher value")
            self.next_visit_percent = None
        else:
            if self.next_visit_percent is None:
                raise ValueError("Enter the discount for the next visit")
            self.spend = None
            self.voucher = None
        return self


class SocialDetails(_Clean):
    action: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=40)]
    reward: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=40)]
    coupon_code: Coupon | None = None


class LuckyDrawDetails(_Clean):
    prize: Text
    min_bill: Money | None = None
    draw_date: date | None = None


class CustomDetails(_Clean):
    pass


# ---------- headline and summary rules ----------

def _upper(s: str) -> str:
    return s.strip().upper()


def _clip(s: str, limit: int = 24) -> str:
    return s if len(s) <= limit else s[: limit - 1].rstrip() + "…"


def _for(item: str | None) -> str:
    return f" on {item}" if item else ""


def _min_bill(amount: int | None, word: str = "bill") -> str:
    return f" on a {word} of {rupees(amount)} or more" if amount else ""


def _headline_buy(d: BuyXGetYDetails) -> str:
    if d.buy_qty == 1 and d.get_qty == 1:
        return "BUY 1 GET 1"
    return f"BUY {d.buy_qty} GET {d.get_qty} FREE"


def _summary_buy(d: BuyXGetYDetails) -> str:
    item = d.item or "items"
    return f"Buy {d.buy_qty} {item}, get {d.get_qty} free"


def _headline_group(d: GroupDetails) -> str:
    if d.mode == "pay_for":
        return f"{d.group_size} PAY FOR {d.pay_for}"
    label = _upper(d.group_label or "")
    sized = label if label in {"COUPLE", "DUO", "PAIR"} else f"{label} OF {d.group_size}"
    return f"{sized} {rupees(d.price or 0)}"


def _summary_group(d: GroupDetails) -> str:
    if d.mode == "pay_for":
        return f"Come as {d.group_size}, pay for only {d.pay_for}"
    return f"{d.group_label} package for {d.group_size} people at {rupees(d.price or 0)}"


def _headline_voucher(d: VoucherDetails) -> str:
    if d.mode == "spend_get":
        return f"SPEND {rupees(d.spend or 0)} GET {rupees(d.voucher or 0)}"
    return f"{d.next_visit_percent}% OFF NEXT VISIT"


def _summary_voucher(d: VoucherDetails) -> str:
    if d.mode == "spend_get":
        return f"Spend {rupees(d.spend or 0)}, get a {rupees(d.voucher or 0)} voucher for your next visit"
    return f"Shop today, get {d.next_visit_percent}% off on your next visit"


def _headline_social(d: SocialDetails) -> str:
    if d.coupon_code:
        return f"CODE {d.coupon_code}"
    return _clip(f"{_upper(d.action)} · {_upper(d.reward)}")


def _headline_festival(d: FestivalDetails) -> str:
    up_to = "UP TO " if d.is_up_to else ""
    return _clip(f"{_upper(d.festival)} SALE · {up_to}{d.percent}% OFF", 32)


def _summary_food(d: FoodExperienceDetails) -> str:
    return f"{d.package} for {rupees(d.price)}" if d.price else f"{d.package}, free"


# ---------- registry ----------

@dataclass(frozen=True)
class FormField:
    name: str
    label: str
    kind: Literal["text", "textarea", "int", "money", "percent", "date", "choice", "bool"]
    required: bool = False
    help: str | None = None
    placeholder: str | None = None
    min: int | None = None
    max: int | None = None
    options: list[dict[str, str]] = field(default_factory=list)
    show_when: dict[str, str] | None = None


@dataclass(frozen=True)
class OfferTypeDef:
    key: OfferType
    name: str
    example: str
    icon: str  # lucide icon name, mapped on the frontend
    model: type[Details]
    fields: list[FormField]
    headline: Callable[[Any], str]
    summary: Callable[[Any], str]


def _f(name: str, label: str, kind: str, required: bool = False, **kw: Any) -> FormField:
    defaults = {"percent": (1, 100), "int": (1, 100), "money": (1, 10_000_000)}
    if kind in defaults:
        kw.setdefault("min", defaults[kind][0])
        kw.setdefault("max", defaults[kind][1])
    return FormField(name=name, label=label, kind=kind, required=required, **kw)  # type: ignore[arg-type]


OFFER_TYPES: dict[OfferType, OfferTypeDef] = {
    d.key: d
    for d in [
        OfferTypeDef(
            OfferType.PERCENTAGE, "Percentage discount", "20% off on all sneakers", "percent",
            PercentageDetails,
            [_f("percent", "Discount %", "percent", True), _f("item", "On what", "text", placeholder="e.g. all sneakers")],
            lambda d: f"{d.percent}% OFF",
            lambda d: f"{d.percent}% off{_for(d.item)}",
        ),
        OfferTypeDef(
            OfferType.FLAT, "Flat discount", "₹100 off on bills above ₹999", "indian-rupee",
            FlatDetails,
            [_f("amount", "Amount off (₹)", "money", True), _f("min_bill", "Minimum bill (₹)", "money")],
            lambda d: f"{rupees(d.amount)} OFF",
            lambda d: f"{rupees(d.amount)} off{_min_bill(d.min_bill)}",
        ),
        OfferTypeDef(
            OfferType.BUY_X_GET_Y, "Buy X Get Y", "Buy 1 Get 1 pizza · Buy 2 Get 1 free", "gift",
            BuyXGetYDetails,
            [
                _f("buy_qty", "Buy quantity", "int", True),
                _f("get_qty", "Get free", "int", True),
                _f("item", "Item", "text", placeholder="e.g. pizzas, kurtas"),
            ],
            _headline_buy, _summary_buy,
        ),
        OfferTypeDef(
            OfferType.COMBO, "Combo & bundle", "Starter + main course + dessert at ₹499", "package",
            ComboDetails,
            [
                _f("includes", "What's included", "textarea", True, placeholder="e.g. Pizza + garlic bread + cold drink"),
                _f("price", "Combo price (₹)", "money", True),
                _f("usual_price", "Usual price (₹)", "money", help="Shown crossed out"),
            ],
            lambda d: f"COMBO {rupees(d.price)}",
            lambda d: f"{d.includes} for {rupees(d.price)}",
        ),
        OfferTypeDef(
            OfferType.SPECIAL_PRICE, "Special fixed price", "Cold coffee ₹99 · main course ₹390", "tag",
            SpecialPriceDetails,
            [
                _f("item", "Item", "text", True, placeholder="e.g. Cold coffee"),
                _f("price", "Special price (₹)", "money", True),
                _f("usual_price", "Usual price (₹)", "money", help="Shown crossed out"),
            ],
            lambda d: f"{rupees(d.price)} ONLY",
            lambda d: f"{d.item} at just {rupees(d.price)}",
        ),
        OfferTypeDef(
            OfferType.FREE_GIFT, "Free gift", "Free tote bag with every purchase", "gift",
            FreeGiftDetails,
            [_f("gift", "Gift", "text", True, placeholder="e.g. Tote bag"), _f("min_bill", "Minimum bill (₹)", "money")],
            lambda d: "FREE GIFT",
            lambda d: f"Free {d.gift}{_min_bill(d.min_bill)}",
        ),
        OfferTypeDef(
            OfferType.FREE_DELIVERY, "Free delivery", "Free home delivery within 5 km", "truck",
            FreeDeliveryDetails,
            [
                _f("min_order", "Minimum order (₹)", "money"),
                _f("coverage", "Where", "text", placeholder="e.g. within 5 km"),
            ],
            lambda d: "FREE DELIVERY",
            lambda d: "Free delivery" + (f" {d.coverage}" if d.coverage else "") + _min_bill(d.min_order, "order"),
        ),
        OfferTypeDef(
            OfferType.UP_TO, "Up-to discount", "Up to 70% off on the whole store", "trending-down",
            UpToDetails,
            [_f("max_percent", "Maximum discount %", "percent", True), _f("min_percent", "Starting from %", "percent")],
            lambda d: f"UP TO {d.max_percent}% OFF",
            lambda d: (f"{d.min_percent}% to {d.max_percent}% off" if d.min_percent else f"Up to {d.max_percent}% off"),
        ),
        OfferTypeDef(
            OfferType.FESTIVAL, "Seasonal & festival sale", "Diwali sale · Navratri special", "party-popper",
            FestivalDetails,
            [
                _f("festival", "Festival or season", "text", True, placeholder="e.g. Diwali, Navratri, Winter"),
                _f("percent", "Discount %", "percent", True),
                _f("is_up_to", "It's an \"up to\" discount", "bool"),
            ],
            _headline_festival,
            lambda d: f"{d.festival} sale: {'up to ' if d.is_up_to else ''}{d.percent}% off",
        ),
        OfferTypeDef(
            OfferType.QUANTITY, "Quantity & bulk", "3 T-shirts for ₹999 · 7 shirts for ₹1,000", "layers",
            QuantityDetails,
            [
                _f("quantity", "How many", "int", True, min=2),
                _f("price", "Total price (₹)", "money", True),
                _f("item", "Item", "text", placeholder="e.g. T-shirts"),
            ],
            lambda d: f"{d.quantity} FOR {rupees(d.price)}",
            lambda d: f"Any {d.quantity} {d.item or 'items'} for {rupees(d.price)}",
        ),
        OfferTypeDef(
            OfferType.GROUP, "Group & family", "3 people pay for 2 · couple entry ₹999", "users",
            GroupDetails,
            [
                _f("mode", "Kind of group offer", "choice", True, options=[
                    {"value": "pay_for", "label": "Some people go free (3 pay for 2)"},
                    {"value": "package", "label": "Package price (Couple ₹999)"},
                ]),
                _f("group_size", "Group size", "int", True, min=2, max=20),
                _f("pay_for", "How many pay", "int", True, min=1, max=19, show_when={"field": "mode", "equals": "pay_for"}),
                _f("group_label", "Group name", "text", True, placeholder="e.g. Couple, Family, Friends",
                   show_when={"field": "mode", "equals": "package"}),
                _f("price", "Package price (₹)", "money", True, show_when={"field": "mode", "equals": "package"}),
            ],
            _headline_group, _summary_group,
        ),
        OfferTypeDef(
            OfferType.FOOD_EXPERIENCE, "Food & experience", "Unlimited thali ₹349 · birthday package", "utensils",
            FoodExperienceDetails,
            [
                _f("package", "Package", "text", True, placeholder="e.g. Unlimited thali"),
                _f("price", "Price (₹)", "money", help="Leave empty if it's free"),
            ],
            lambda d: _clip(f"{_upper(d.package)} {rupees(d.price) if d.price else 'FREE'}", 32),
            _summary_food,
        ),
        OfferTypeDef(
            OfferType.VOUCHER, "Cashback & voucher", "Spend ₹2,000, get a ₹500 voucher", "ticket",
            VoucherDetails,
            [
                _f("mode", "Kind of voucher", "choice", True, options=[
                    {"value": "spend_get", "label": "Spend and get a voucher"},
                    {"value": "next_visit", "label": "Discount on the next visit"},
                ]),
                _f("spend", "Spend (₹)", "money", True, show_when={"field": "mode", "equals": "spend_get"}),
                _f("voucher", "Voucher value (₹)", "money", True, show_when={"field": "mode", "equals": "spend_get"}),
                _f("next_visit_percent", "Next-visit discount %", "percent", True,
                   show_when={"field": "mode", "equals": "next_visit"}),
            ],
            _headline_voucher, _summary_voucher,
        ),
        OfferTypeDef(
            OfferType.SOCIAL, "Social media & Instagram", "Show this reel, get 50% off · follow for a gift", "at-sign",
            SocialDetails,
            [
                _f("action", "What the customer does", "text", True, placeholder="e.g. Show this reel"),
                _f("reward", "What they get", "text", True, placeholder="e.g. 50% off"),
                _f("coupon_code", "Coupon code", "text", placeholder="e.g. REEL50", help="Letters and numbers, 3–20"),
            ],
            _headline_social,
            lambda d: f"{d.action}, get {d.reward}" + (f" (code {d.coupon_code})" if d.coupon_code else ""),
        ),
        OfferTypeDef(
            OfferType.LUCKY_DRAW, "Lucky draw & reward", "Lucky draw on every ₹1,000 bill", "trophy",
            LuckyDrawDetails,
            [
                _f("prize", "Prize", "text", True, placeholder="e.g. Smartwatch"),
                _f("min_bill", "Minimum bill (₹)", "money"),
                _f("draw_date", "Draw date", "date"),
            ],
            lambda d: "LUCKY DRAW",
            lambda d: f"Win a {d.prize}" + (f": every bill of {rupees(d.min_bill)} or more gets an entry" if d.min_bill else ""),
        ),
        OfferTypeDef(
            OfferType.CUSTOM, "Other (custom)", "Bring 5 friends, your entry is free", "sparkles",
            CustomDetails, [],
            lambda d: "SPECIAL OFFER",
            lambda d: "",
        ),
    ]
}


def validate_details(offer_type: OfferType, details: dict[str, Any]) -> Details:
    """Validate raw details for a type. Raises pydantic.ValidationError."""
    return OFFER_TYPES[offer_type].model.model_validate(details)


def headline_for(offer_type: OfferType, details: dict[str, Any], badge_text: str | None = None) -> str:
    if offer_type == OfferType.CUSTOM:
        return _upper(badge_text) if badge_text and badge_text.strip() else "SPECIAL OFFER"
    return OFFER_TYPES[offer_type].headline(validate_details(offer_type, details))


def summary_for(offer_type: OfferType, details: dict[str, Any]) -> str:
    return OFFER_TYPES[offer_type].summary(validate_details(offer_type, details))


def _int(details: dict[str, Any], key: str) -> int | None:
    value = details.get(key)
    return value if isinstance(value, int) and not isinstance(value, bool) and value > 0 else None


def _saving(price: int | None, usual: int | None) -> int | None:
    if price is None or usual is None or usual <= price:
        return None
    return (usual - price) * 100 // usual


def discount_percent(offer_type: OfferType, details: dict[str, Any]) -> int | None:
    """The discount of an offer as a whole percentage, or None when the type has no percentage.

    Used to rank offers and to filter shops by "20% or more" (spec 004 FR-007).
    """
    match offer_type:
        case OfferType.PERCENTAGE | OfferType.FESTIVAL:
            return _int(details, "percent")
        case OfferType.UP_TO:
            return _int(details, "max_percent")
        case OfferType.SPECIAL_PRICE | OfferType.COMBO:
            return _saving(_int(details, "price"), _int(details, "usual_price"))
        case OfferType.BUY_X_GET_Y:
            buy, get = _int(details, "buy_qty"), _int(details, "get_qty")
            return get * 100 // (buy + get) if buy and get else None
        case OfferType.VOUCHER:
            return _int(details, "next_visit_percent") if details.get("mode") == "next_visit" else None
        case _:
            return None
