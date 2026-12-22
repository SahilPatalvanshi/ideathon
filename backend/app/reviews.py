"""Star ratings of shops: averages for lists and the reviews of one shop."""

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models import ShopReview
from app.schemas.reviews import ReviewOut, ShopReviews

MAX_SHOWN = 50


def ratings_for(db: Session, shop_ids: list[int]) -> dict[int, dict]:
    """`rating` (one decimal) and `rating_count` per shop; shops nobody rated are left out."""
    if not shop_ids:
        return {}
    rows = db.execute(
        select(ShopReview.shop_id, func.avg(ShopReview.stars), func.count())
        .where(ShopReview.shop_id.in_(shop_ids)).group_by(ShopReview.shop_id)
    )
    return {shop_id: {"rating": round(float(average), 1), "rating_count": count} for shop_id, average, count in rows}


def rating_order(rating: float | None, count: int) -> tuple[bool, float]:
    """Sort key, best rated first and unrated last. A few ratings count for less: one 5.0 doesn't beat
    a 4.6 from eighteen people (as if every shop also had two ratings of 4)."""
    return (rating is None, -((rating or 0) * count + 4 * 2) / (count + 2))


def shop_reviews(db: Session, shop_id: int, viewer_id: int) -> ShopReviews:
    def out(r: ShopReview) -> ReviewOut:
        return ReviewOut(id=r.id, stars=r.stars, body=r.body, author_name=r.user.full_name,
                         is_mine=r.user_id == viewer_id, updated_at=r.updated_at)

    of_shop = select(ShopReview).where(ShopReview.shop_id == shop_id).options(joinedload(ShopReview.user))
    items = db.scalars(of_shop.order_by(ShopReview.updated_at.desc(), ShopReview.id.desc()).limit(MAX_SHOWN)).all()
    mine = db.scalar(of_shop.where(ShopReview.user_id == viewer_id))
    breakdown = dict.fromkeys(range(5, 0, -1), 0)
    breakdown.update(db.execute(
        select(ShopReview.stars, func.count()).where(ShopReview.shop_id == shop_id).group_by(ShopReview.stars)
    ).all())
    rating = ratings_for(db, [shop_id]).get(shop_id, {"rating": None, "rating_count": 0})
    return ShopReviews(average=rating["rating"], count=rating["rating_count"], breakdown=breakdown,
                       mine=out(mine) if mine else None, items=[out(r) for r in items])
