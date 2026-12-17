"""Headline, summary and validation rules for all 16 offer types (no database needed)."""

import pytest
from pydantic import ValidationError

from app.offers.money import rupees
from app.offers.types import OFFER_TYPES, OfferType, headline_for, summary_for, validate_details

T = OfferType


@pytest.mark.parametrize(
    ("n", "expected"),
    [(0, "₹0"), (99, "₹99"), (999, "₹999"), (1000, "₹1,000"), (1499, "₹1,499"), (99999, "₹99,999"),
     (200000, "₹2,00,000"), (12345678, "₹1,23,45,678")],
)
def test_rupees_use_indian_grouping(n, expected):
    assert rupees(n) == expected


HEADLINES = [
    (T.PERCENTAGE, {"percent": 20}, "20% OFF"),
    (T.FLAT, {"amount": 100, "min_bill": 999}, "₹100 OFF"),
    (T.BUY_X_GET_Y, {"buy_qty": 1, "get_qty": 1, "item": "pizzas"}, "BUY 1 GET 1"),
    (T.BUY_X_GET_Y, {"buy_qty": 2, "get_qty": 1}, "BUY 2 GET 1 FREE"),
    (T.COMBO, {"includes": "Pizza + garlic bread + coke", "price": 449}, "COMBO ₹449"),
    (T.SPECIAL_PRICE, {"item": "Cold coffee", "price": 99, "usual_price": 180}, "₹99 ONLY"),
    (T.FREE_GIFT, {"gift": "tote bag"}, "FREE GIFT"),
    (T.FREE_DELIVERY, {}, "FREE DELIVERY"),
    (T.UP_TO, {"max_percent": 70}, "UP TO 70% OFF"),
    (T.FESTIVAL, {"festival": "Diwali", "percent": 30}, "DIWALI SALE · 30% OFF"),
    (T.FESTIVAL, {"festival": "New Year", "percent": 50, "is_up_to": True}, "NEW YEAR SALE · UP TO 50% OFF"),
    (T.QUANTITY, {"quantity": 3, "price": 999, "item": "T-shirts"}, "3 FOR ₹999"),
    (T.QUANTITY, {"quantity": 7, "price": 1000, "item": "shirts"}, "7 FOR ₹1,000"),
    (T.GROUP, {"mode": "pay_for", "group_size": 3, "pay_for": 2}, "3 PAY FOR 2"),
    (T.GROUP, {"mode": "package", "group_size": 2, "group_label": "Couple", "price": 999}, "COUPLE ₹999"),
    (T.GROUP, {"mode": "package", "group_size": 4, "group_label": "Family", "price": 1499}, "FAMILY OF 4 ₹1,499"),
    (T.FOOD_EXPERIENCE, {"package": "Unlimited thali", "price": 349}, "UNLIMITED THALI ₹349"),
    (T.FOOD_EXPERIENCE, {"package": "Candlelight dinner"}, "CANDLELIGHT DINNER FREE"),
    (T.VOUCHER, {"mode": "spend_get", "spend": 2000, "voucher": 500}, "SPEND ₹2,000 GET ₹500"),
    (T.VOUCHER, {"mode": "next_visit", "next_visit_percent": 20}, "20% OFF NEXT VISIT"),
    (T.SOCIAL, {"action": "Show this reel", "reward": "50% off", "coupon_code": "reel50"}, "CODE REEL50"),
    (T.SOCIAL, {"action": "Follow us", "reward": "free gift"}, "FOLLOW US · FREE GIFT"),
    (T.LUCKY_DRAW, {"prize": "Smartwatch", "min_bill": 1000}, "LUCKY DRAW"),
    (T.CUSTOM, {}, "SPECIAL OFFER"),
]


@pytest.mark.parametrize(("offer_type", "details", "expected"), HEADLINES)
def test_headline(offer_type, details, expected):
    assert headline_for(offer_type, details) == expected


def test_every_type_has_a_headline_case():
    assert {t for t, _, _ in HEADLINES} == set(OfferType)
    assert len(OFFER_TYPES) == 16


def test_custom_badge_text_is_used_uppercased():
    assert headline_for(T.CUSTOM, {}, "Bring 5, you're free") == "BRING 5, YOU'RE FREE"
    assert headline_for(T.CUSTOM, {}, "   ") == "SPECIAL OFFER"


@pytest.mark.parametrize(
    ("offer_type", "details", "expected"),
    [
        (T.BUY_X_GET_Y, {"buy_qty": 2, "get_qty": 1, "item": "kurtas"}, "Buy 2 kurtas, get 1 free"),
        (T.QUANTITY, {"quantity": 3, "price": 999, "item": "T-shirts"}, "Any 3 T-shirts for ₹999"),
        (T.GROUP, {"mode": "pay_for", "group_size": 3, "pay_for": 2}, "Come as 3, pay for only 2"),
        (T.VOUCHER, {"mode": "spend_get", "spend": 2000, "voucher": 500},
         "Spend ₹2,000, get a ₹500 voucher for your next visit"),
        (T.FLAT, {"amount": 100, "min_bill": 999}, "₹100 off on a bill of ₹999 or more"),
        (T.FOOD_EXPERIENCE, {"package": "Candlelight dinner"}, "Candlelight dinner, free"),
    ],
)
def test_summary(offer_type, details, expected):
    assert summary_for(offer_type, details) == expected


@pytest.mark.parametrize(
    ("offer_type", "details"),
    [
        (T.PERCENTAGE, {"percent": 0}),
        (T.PERCENTAGE, {"percent": 101}),
        (T.PERCENTAGE, {}),
        (T.BUY_X_GET_Y, {"buy_qty": 2, "get_qty": 0}),
        (T.QUANTITY, {"quantity": 1, "price": 99}),
        (T.GROUP, {"mode": "pay_for", "group_size": 3, "pay_for": 3}),  # everyone pays: not an offer
        (T.GROUP, {"mode": "pay_for", "group_size": 3}),
        (T.GROUP, {"mode": "package", "group_size": 2, "price": 999}),  # no label
        (T.SPECIAL_PRICE, {"item": "Coffee", "price": 99, "usual_price": 80}),
        (T.UP_TO, {"max_percent": 50, "min_percent": 60}),
        (T.VOUCHER, {"mode": "spend_get", "spend": 2000}),
        (T.SOCIAL, {"action": "Show reel", "reward": "10% off", "coupon_code": "no spaces!"}),
        (T.FLAT, {"amount": 500, "min_bill": 400}),
        (T.PERCENTAGE, {"percent": 10, "buy_qty": 2}),  # field from another type
    ],
)
def test_invalid_details_are_refused(offer_type, details):
    with pytest.raises(ValidationError):
        validate_details(offer_type, details)


def test_blank_optional_fields_are_ignored():
    d = validate_details(T.FLAT, {"amount": 100, "min_bill": ""})
    assert d.model_dump(exclude_none=True) == {"amount": 100}


def test_group_mode_drops_fields_of_the_other_mode():
    d = validate_details(T.GROUP, {"mode": "pay_for", "group_size": 3, "pay_for": 2, "price": 999})
    assert d.model_dump(exclude_none=True) == {"mode": "pay_for", "group_size": 3, "pay_for": 2}


def test_registry_fields_match_models():
    for definition in OFFER_TYPES.values():
        model_fields = set(definition.model.model_fields)
        form_fields = {f.name for f in definition.fields}
        assert form_fields == model_fields, definition.key
