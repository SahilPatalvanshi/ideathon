"""Customer reels (spec 006): the swipe feed, one reel, like, save, view, share, comments, report.

Customers only ever see live reels of active shops (app.reels.serialize.visible_to_customers).
"""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Response, status
from sqlalchemy import delete, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.api.deps import CustomerUser, DbSession
from app.models import Category, Reel, ReelComment, ReelLike, ReelReport, ReelView, Save, Shop
from app.reels.comments import add_comment, comments_for, delete_comment
from app.reels.feed import order_reels
from app.reels.serialize import customer_reels_out, reel_load_options, visible_to_customers
from app.schemas import ReelOut, SaveState
from app.schemas.reels import CommentIn, CommentOut, CountState, LikeState, ReelPage, ReportIn

router = APIRouter(prefix="/customer/reels", tags=["reels (customer)"])

Latitude = Annotated[float | None, Query(ge=-90, le=90)]
Longitude = Annotated[float | None, Query(ge=-180, le=180)]


def _visible_reel(db: Session, reel_id: int) -> Reel:
    reel = db.scalar(visible_to_customers().where(Reel.id == reel_id).options(*reel_load_options()))
    if reel is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Reel not found")
    return reel


@router.get("", response_model=ReelPage)
def reel_feed(
    user: CustomerUser,
    db: DbSession,
    latitude: Latitude = None,
    longitude: Longitude = None,
    category: Annotated[str | None, Query(max_length=60, description="Category slug")] = None,
    shop_id: int | None = None,
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=20)] = 8,
) -> ReelPage:
    if (latitude is None) != (longitude is None):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Send both latitude and longitude, or neither")
    query = visible_to_customers().options(*reel_load_options())
    if category:
        query = query.join(Category, Category.id == Shop.category_id).where(Category.slug == category)
    if shop_id is not None:
        query = query.where(Reel.shop_id == shop_id)
    reels = db.scalars(query).unique().all()
    ordered, distances = order_reels(reels, latitude, longitude)
    page = ordered[offset:offset + limit]
    more = offset + limit < len(ordered)
    return ReelPage(
        items=customer_reels_out(db, user.id, page, date.today(), distances),
        next_offset=offset + limit if more else None,
        located=latitude is not None,
    )


@router.get("/{reel_id}", response_model=ReelOut)
def one_reel(reel_id: int, user: CustomerUser, db: DbSession, latitude: Latitude = None,
             longitude: Longitude = None) -> ReelOut:
    reel = _visible_reel(db, reel_id)
    _, distances = order_reels([reel], latitude, longitude)
    return customer_reels_out(db, user.id, [reel], date.today(), distances)[0]


# ---------- Like, save, view, share ----------

@router.post("/{reel_id}/like", response_model=LikeState)
def like_reel(reel_id: int, user: CustomerUser, db: DbSession) -> LikeState:
    reel = _visible_reel(db, reel_id)
    added = db.execute(
        insert(ReelLike).values(reel_id=reel.id, user_id=user.id).on_conflict_do_nothing().returning(ReelLike.reel_id)
    ).first()
    if added:
        db.execute(update(Reel).where(Reel.id == reel.id).values(likes=Reel.likes + 1))
    db.commit()
    db.refresh(reel)
    return LikeState(liked=True, likes=reel.likes)


@router.delete("/{reel_id}/like", response_model=LikeState)
def unlike_reel(reel_id: int, user: CustomerUser, db: DbSession) -> LikeState:
    reel = _visible_reel(db, reel_id)
    removed = db.execute(
        delete(ReelLike).where(ReelLike.reel_id == reel.id, ReelLike.user_id == user.id).returning(ReelLike.reel_id)
    ).first()
    if removed:
        db.execute(update(Reel).where(Reel.id == reel.id, Reel.likes > 0).values(likes=Reel.likes - 1))
    db.commit()
    db.refresh(reel)
    return LikeState(liked=False, likes=reel.likes)


@router.post("/{reel_id}/save", response_model=SaveState)
def save_reel(reel_id: int, user: CustomerUser, db: DbSession) -> SaveState:
    reel = _visible_reel(db, reel_id)
    if db.scalar(select(Save.id).where(Save.user_id == user.id, Save.reel_id == reel.id)) is None:
        db.add(Save(user_id=user.id, reel_id=reel.id))
        db.commit()
    return SaveState(saved=True)


@router.delete("/{reel_id}/save", response_model=SaveState)
def unsave_reel(reel_id: int, user: CustomerUser, db: DbSession) -> SaveState:
    reel = _visible_reel(db, reel_id)
    db.execute(delete(Save).where(Save.user_id == user.id, Save.reel_id == reel.id))
    db.commit()
    return SaveState(saved=False)


@router.post("/{reel_id}/view", response_model=CountState)
def view_reel(reel_id: int, user: CustomerUser, db: DbSession) -> CountState:
    """Counted once per customer per reel (spec FR-020)."""
    reel = _visible_reel(db, reel_id)
    added = db.execute(
        insert(ReelView).values(reel_id=reel.id, user_id=user.id).on_conflict_do_nothing().returning(ReelView.reel_id)
    ).first()
    if added:
        db.execute(update(Reel).where(Reel.id == reel.id).values(views=Reel.views + 1))
    db.commit()
    db.refresh(reel)
    return CountState(count=reel.views)


@router.post("/{reel_id}/share", response_model=CountState)
def share_reel(reel_id: int, _: CustomerUser, db: DbSession) -> CountState:
    reel = _visible_reel(db, reel_id)
    db.execute(update(Reel).where(Reel.id == reel.id).values(shares=Reel.shares + 1))
    db.commit()
    db.refresh(reel)
    return CountState(count=reel.shares)


# ---------- Comments ----------

@router.get("/{reel_id}/comments", response_model=list[CommentOut])
def list_comments(reel_id: int, user: CustomerUser, db: DbSession) -> list[CommentOut]:
    return comments_for(db, _visible_reel(db, reel_id), user)


@router.post("/{reel_id}/comments", response_model=CommentOut, status_code=status.HTTP_201_CREATED)
def post_comment(reel_id: int, data: CommentIn, user: CustomerUser, db: DbSession) -> CommentOut:
    reel = _visible_reel(db, reel_id)
    comment = add_comment(db, reel, user, data.body)
    return CommentOut(id=comment.id, body=comment.body, created_at=comment.created_at,
                      author_name=user.full_name, is_shop=False, is_mine=True)


@router.delete("/{reel_id}/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_own_comment(reel_id: int, comment_id: int, user: CustomerUser, db: DbSession) -> Response:
    reel = _visible_reel(db, reel_id)
    comment = db.get(ReelComment, comment_id)
    if comment is None or comment.reel_id != reel.id or comment.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Comment not found")
    delete_comment(db, reel, comment)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- Report ----------

@router.post("/{reel_id}/report", status_code=status.HTTP_201_CREATED)
def report_reel(reel_id: int, data: ReportIn, user: CustomerUser, db: DbSession) -> dict[str, str]:
    """Goes to the admin queue. Reports never hide a reel by themselves (spec FR-026)."""
    reel = _visible_reel(db, reel_id)
    added = db.execute(
        insert(ReelReport)
        .values(reel_id=reel.id, user_id=user.id, reason=data.reason, note=data.note or None)
        .on_conflict_do_nothing(constraint="uq_reel_report_user")
        .returning(ReelReport.id)
    ).first()
    db.commit()
    if not added:
        raise HTTPException(status.HTTP_409_CONFLICT, "You have already reported this reel")
    return {"detail": "Thanks, our team will review this"}
