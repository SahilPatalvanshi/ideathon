"""Admin reel moderation (spec 006 US4): the reports queue, hide, restore, dismiss."""

from datetime import UTC, date, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session, joinedload

from app.api.deps import AdminUser, DbSession
from app.models import Reel, ReelReport, User
from app.reels.serialize import owner_reels_out, reel_load_options
from app.schemas import ReelOut
from app.schemas.reels import ReportedReel, ReportOut

router = APIRouter(prefix="/admin", tags=["reels (admin)"])


def _reel(db: Session, reel_id: int) -> Reel:
    reel = db.scalar(select(Reel).where(Reel.id == reel_id).options(*reel_load_options()))
    if reel is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Reel not found")
    return reel


def _close_reports(db: Session, reel_id: int, admin: User, new_status: str) -> None:
    db.execute(
        update(ReelReport)
        .where(ReelReport.reel_id == reel_id, ReelReport.status == "open")
        .values(status=new_status, reviewed_by_id=admin.id, reviewed_at=datetime.now(UTC))
    )


@router.get("/reports", response_model=list[ReportedReel])
def reports_queue(
    _: AdminUser,
    db: DbSession,
    state: Annotated[Literal["open", "closed", "all"], Query(alias="status")] = "open",
) -> list[ReportedReel]:
    reports = db.scalars(
        select(ReelReport).options(joinedload(ReelReport.user)).order_by(ReelReport.created_at.desc())
    ).all()
    reviewers = {u.id: u.full_name for u in db.scalars(
        select(User).where(User.id.in_({r.reviewed_by_id for r in reports if r.reviewed_by_id}))
    )}

    by_reel: dict[int, list[ReelReport]] = {}
    for report in reports:
        by_reel.setdefault(report.reel_id, []).append(report)

    def wanted(items: list[ReelReport]) -> bool:
        has_open = any(r.status == "open" for r in items)
        return state == "all" or (state == "open") == has_open

    reel_ids = [rid for rid, items in by_reel.items() if wanted(items)]
    reels = db.scalars(select(Reel).where(Reel.id.in_(reel_ids)).options(*reel_load_options())).unique().all()
    outs = {r.id: r for r in owner_reels_out(db, reels, date.today())}

    queue = []
    for reel_id in reel_ids:
        items = by_reel[reel_id]
        queue.append(ReportedReel(
            reel=outs[reel_id],
            open_count=sum(r.status == "open" for r in items),
            total_count=len(items),
            last_reported_at=items[0].created_at,
            reports=[
                ReportOut(id=r.id, reason=r.reason, note=r.note, status=r.status, reporter_name=r.user.full_name,
                          reporter_email=r.user.email, created_at=r.created_at, reviewed_at=r.reviewed_at,
                          reviewed_by=reviewers.get(r.reviewed_by_id) if r.reviewed_by_id else None)
                for r in items
            ],
        ))
    # Open first, then the most reported, then the most recent.
    queue.sort(key=lambda q: (q.open_count == 0, -q.open_count, -q.last_reported_at.timestamp()))
    return queue


@router.post("/reels/{reel_id}/hide", response_model=ReelOut)
def hide_reel(reel_id: int, admin: AdminUser, db: DbSession) -> ReelOut:
    reel = _reel(db, reel_id)
    if reel.status not in ("live", "hidden"):
        raise HTTPException(status.HTTP_409_CONFLICT, "Only a live reel can be hidden")
    reel.status = "hidden"
    reel.hidden_by_id, reel.hidden_at = admin.id, datetime.now(UTC)
    _close_reports(db, reel.id, admin, "resolved")
    db.commit()
    return owner_reels_out(db, [_reel(db, reel_id)], date.today())[0]


@router.post("/reels/{reel_id}/restore", response_model=ReelOut)
def restore_reel(reel_id: int, admin: AdminUser, db: DbSession) -> ReelOut:
    reel = _reel(db, reel_id)
    if reel.status != "hidden":
        raise HTTPException(status.HTTP_409_CONFLICT, "Only a hidden reel can be restored")
    reel.status = "live"
    reel.hidden_by_id, reel.hidden_at = None, None
    db.commit()
    return owner_reels_out(db, [_reel(db, reel_id)], date.today())[0]


@router.post("/reels/{reel_id}/dismiss", response_model=ReelOut)
def dismiss_reports(reel_id: int, admin: AdminUser, db: DbSession) -> ReelOut:
    reel = _reel(db, reel_id)
    _close_reports(db, reel.id, admin, "dismissed")
    db.commit()
    return owner_reels_out(db, [_reel(db, reel_id)], date.today())[0]
