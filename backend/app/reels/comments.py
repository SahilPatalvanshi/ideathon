"""Reel comments (spec 012): newest first, with the shop's replies nested one level under each."""

from sqlalchemy import select, update
from sqlalchemy.orm import Session, joinedload

from app.models import Reel, ReelComment, Role, User
from app.schemas.reels import CommentOut


def comments_for(db: Session, reel: Reel, viewer: User) -> list[CommentOut]:
    rows = db.scalars(
        select(ReelComment)
        .where(ReelComment.reel_id == reel.id)
        .options(joinedload(ReelComment.user))
        .order_by(ReelComment.created_at.desc(), ReelComment.id.desc())
    ).all()
    owner_id = reel.shop.owner_id
    shop_name = reel.shop.name

    def out(c: ReelComment) -> CommentOut:
        is_shop = c.user_id == owner_id and c.user.role == Role.SHOPKEEPER
        return CommentOut(
            id=c.id, body=c.body, created_at=c.created_at,
            author_name=shop_name if is_shop else c.user.full_name,
            is_shop=is_shop, is_mine=c.user_id == viewer.id,
        )

    top = [out(c) for c in rows if c.parent_id is None]
    by_id = {c.id: c for c in top}
    # Replies read oldest first under their comment, like a conversation.
    for c in reversed(rows):
        if c.parent_id is not None and c.parent_id in by_id:
            by_id[c.parent_id].replies.append(out(c))
    return top


def add_comment(db: Session, reel: Reel, user: User, body: str, parent_id: int | None = None) -> ReelComment:
    comment = ReelComment(reel_id=reel.id, user_id=user.id, body=body, parent_id=parent_id)
    db.add(comment)
    db.execute(update(Reel).where(Reel.id == reel.id).values(comments_count=Reel.comments_count + 1))
    db.commit()
    db.refresh(comment)
    return comment


def delete_comment(db: Session, reel: Reel, comment: ReelComment) -> None:
    """Delete a comment and its replies, keeping the reel's comment count in step."""
    removed = 1 + len(db.scalars(select(ReelComment.id).where(ReelComment.parent_id == comment.id)).all())
    db.delete(comment)
    db.execute(
        update(Reel).where(Reel.id == reel.id).values(comments_count=Reel.comments_count - removed)
    )
    db.commit()
