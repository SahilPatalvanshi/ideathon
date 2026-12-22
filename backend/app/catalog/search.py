"""Typo-tolerant catalog search with PostgreSQL pg_trgm (spec 008, research.md §4).

An item matches when its search_text (name + description + tags in all five languages) contains
the query, or when the query is close to a stretch of it (word_similarity >= MIN_SIMILARITY, also tried without spaces), so
"kurtii", "cotten kurti" and "कुरती" still find a "Cotton kurti" tagged "कुर्ती".
"""

import re

from sqlalchemy import ColumnElement, String, and_, case, cast, func, or_
from sqlalchemy.dialects.postgresql import JSONPATH

from app.catalog.tags import normalize
from app.models import CatalogItem, Category, Offer, Shop
from app.offers.types import OFFER_TYPES

MIN_SIMILARITY = 0.55


def match(query: str) -> tuple[ColumnElement[bool], ColumnElement[float]]:
    """(where clause, score) for a search query; higher score = better match."""
    q = normalize(query)
    name = func.lower(CatalogItem.name)
    closeness = func.word_similarity(q, CatalogItem.search_text)
    joined = q.replace(" ", "")
    if joined != q:  # "hair cut" should find "haircut" as well as "hair colour"
        closeness = func.greatest(closeness, func.word_similarity(joined, CatalogItem.search_text))
    score = func.greatest(closeness, func.similarity(q, name)) + case(
        (name.contains(q, autoescape=True), 1.0), else_=0.0
    )
    where = or_(CatalogItem.search_text.contains(q, autoescape=True), closeness >= MIN_SIMILARITY)
    return where, score


_BREAKS = re.compile(r"[\s,.;:/&()+-]+")
_FILLERS = {"a", "an", "and", "for", "in", "of", "the", "with"}


def _words(text: str) -> set[str]:
    """Words without apostrophes and the plural s, so "women", "womens" and "women's" are the same."""
    words = (w.replace("'", "").replace("’", "") for w in _BREAKS.split(normalize(text)))
    return {w[:-1] if len(w) > 3 and w.endswith("s") else w for w in words if w}


def has_every_word(query: str, search_text: str) -> bool:
    """Whether the item says every word of the query. `match` alone takes "men's haircut" for "women's haircut"."""
    wanted = _words(query) - _FILLERS
    return bool(wanted) and wanted <= _words(search_text)


def offer_match(query: str) -> tuple[ColumnElement[bool], ColumnElement[float]]:
    """(where clause, score) for offers (spec 013). The query must join Shop and outer-join Category.

    Only the offer's own words count: title, description, the text values of its details (item, festival,
    gift...), badge, kind of offer, shop name and category.
    """
    q = normalize(query)
    title = func.lower(Offer.title)
    kind = case({t: d.name for t, d in OFFER_TYPES.items()}, value=Offer.offer_type, else_="")
    # Values only: matching the keys as well would make "price" or "item" find almost every offer.
    values = cast(func.jsonb_path_query_array(Offer.details, cast('$.* ? (@.type() == "string")', JSONPATH)), String)
    text = func.lower(
        func.concat_ws(" ", Offer.title, Offer.description, values, Offer.badge_text, kind, Shop.name, Category.name)
    )
    closeness = func.word_similarity(q, text)
    every_word = and_(*(text.contains(word, autoescape=True) for word in q.split()))
    score = (
        func.greatest(closeness, func.similarity(q, title))
        + case((title.contains(q, autoescape=True), 1.0), else_=0.0)
        + case((every_word, 0.5), else_=0.0)
    )
    return or_(every_word, closeness >= MIN_SIMILARITY), score
