"""Typo-tolerant catalog search with PostgreSQL pg_trgm (spec 014, research.md §4).

An item matches when its search_text (name + description + tags in all five languages) contains
the query, or when the query is close to a stretch of it (word_similarity >= MIN_SIMILARITY, also tried without spaces), so
"kurtii", "cotten kurti" and "कुरती" still find a "Cotton kurti" tagged "कुर्ती".
"""

from sqlalchemy import ColumnElement, case, func, or_

from app.catalog.tags import normalize
from app.models import CatalogItem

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
