"""The customer's chats with the AI assistant (spec 014). Customers only, and only their own chats."""

from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel, Field, StringConstraints, model_validator
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import CustomerUser, DbSession
from app.chat import agent, llm
from app.chat.cards import ChatCard, Point, Ref, build_cards
from app.chat.tools import More
from app.core.config import get_settings
from app.models import Chat, ChatMessage, User

router = APIRouter(prefix="/customer/chats", tags=["chat"])

MAX_PER_MINUTE = 8
HISTORY = 10  # earlier messages the assistant remembers
MAX_CHATS_LISTED = 50

Latitude = Annotated[float | None, Query(ge=-90, le=90)]
Longitude = Annotated[float | None, Query(ge=-180, le=180)]


class ChatOut(BaseModel):
    id: int
    title: str
    updated_at: datetime


class ChatMessageOut(BaseModel):
    id: int
    role: Literal["user", "assistant"]
    text: str
    cards: list[ChatCard] = []
    # Cards of an old answer that can't be shown any more, e.g. offers that ended.
    gone: int = 0
    ask_location: bool = False
    more: More | None = None  # for the "See all" button
    created_at: datetime


class ChatDetail(ChatOut):
    messages: list[ChatMessageOut]


class AskIn(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]
    chat_id: int | None = None
    latitude: Annotated[float | None, Field(ge=-90, le=90)] = None
    longitude: Annotated[float | None, Field(ge=-180, le=180)] = None

    @model_validator(mode="after")
    def _both_or_neither(self) -> "AskIn":
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("Send latitude and longitude together")
        return self


class AskOut(BaseModel):
    chat: ChatOut
    question: ChatMessageOut
    answer: ChatMessageOut


def _own_chat(db: Session, user: User, chat_id: int) -> Chat:
    chat = db.scalar(select(Chat).where(Chat.id == chat_id, Chat.user_id == user.id))
    if chat is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Chat not found")
    return chat


def _refs(message: ChatMessage) -> list[Ref]:
    return [(r["kind"], r["id"]) for r in message.refs]


def _point(latitude: float | None, longitude: float | None) -> Point | None:
    return None if latitude is None or longitude is None else (latitude, longitude)


def _out(message: ChatMessage, cards: dict[Ref, ChatCard], *, fresh: bool = False) -> ChatMessageOut:
    refs = _refs(message)
    missing = [r.get("not_mentioned", []) for r in message.refs]
    shown = [cards[r].model_copy(update={"not_mentioned": m}) for r, m in zip(refs, missing, strict=True) if r in cards]
    return ChatMessageOut(
        id=message.id, role=message.role, text=message.text, cards=shown,  # type: ignore[arg-type]
        gone=len(refs) - len(shown), ask_location=message.ask_location, created_at=message.created_at,
        more=More(**message.more | ({} if fresh else {"total": None})) if message.more else None,
    )


def _check_limits(db: Session, user: User) -> None:
    def sent(within: timedelta) -> int:
        return db.scalar(
            select(func.count(ChatMessage.id)).join(Chat, Chat.id == ChatMessage.chat_id).where(
                Chat.user_id == user.id, ChatMessage.role == "user", ChatMessage.created_at > datetime.now(UTC) - within
            )
        ) or 0

    if sent(timedelta(minutes=1)) >= MAX_PER_MINUTE:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "That was fast! Wait a minute, then ask again.")
    if sent(timedelta(days=1)) >= get_settings().chat_daily_limit:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "You've reached today's chat limit. Try again tomorrow.")


@router.get("", response_model=list[ChatOut])
def my_chats(user: CustomerUser, db: DbSession) -> list[ChatOut]:
    rows = db.scalars(
        select(Chat).where(Chat.user_id == user.id).order_by(Chat.updated_at.desc(), Chat.id.desc()).limit(MAX_CHATS_LISTED)
    )
    return [ChatOut(id=c.id, title=c.title, updated_at=c.updated_at) for c in rows]


@router.get("/{chat_id}", response_model=ChatDetail)
def one_chat(
    chat_id: int, user: CustomerUser, db: DbSession, latitude: Latitude = None, longitude: Longitude = None
) -> ChatDetail:
    chat = _own_chat(db, user, chat_id)
    messages = db.scalars(select(ChatMessage).where(ChatMessage.chat_id == chat.id).order_by(ChatMessage.id)).all()
    cards = build_cards(db, user.id, [r for m in messages for r in _refs(m)], _point(latitude, longitude))
    return ChatDetail(
        id=chat.id, title=chat.title, updated_at=chat.updated_at, messages=[_out(m, cards) for m in messages]
    )


@router.delete("/{chat_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_chat(chat_id: int, user: CustomerUser, db: DbSession) -> None:
    db.delete(_own_chat(db, user, chat_id))
    db.commit()


@router.post("/messages", response_model=AskOut, status_code=status.HTTP_201_CREATED)
def ask(data: AskIn, user: CustomerUser, db: DbSession) -> AskOut:
    """Ask the assistant; starts a new chat without `chat_id`. Nothing is stored when no AI answers."""
    if not llm.models(db):
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "The assistant isn't set up on this server yet.")
    chat = _own_chat(db, user, data.chat_id) if data.chat_id is not None else None
    _check_limits(db, user)
    here = _point(data.latitude, data.longitude)

    history: list[agent.Turn] = []
    if chat is not None:
        recent = db.scalars(
            select(ChatMessage).where(ChatMessage.chat_id == chat.id).order_by(ChatMessage.id.desc()).limit(HISTORY)
        ).all()
        cards = build_cards(db, user.id, [r for m in recent for r in _refs(m)], here)
        history = [
            agent.Turn(m.role, m.text, [cards[r] for r in _refs(m) if r in cards]) for m in reversed(recent)
        ]

    asked_at = datetime.now(UTC)
    try:
        reply = agent.answer(db, user, data.text, history, here)
    except agent.NoAnswer:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "The assistant is busy right now. Please try again in a minute."
        ) from None

    now = datetime.now(UTC)
    if chat is None:
        chat = Chat(user_id=user.id, title=" ".join(data.text.split())[:80], updated_at=now)
        db.add(chat)
        db.flush()
    else:
        chat = _own_chat(db, user, chat.id)  # it may have been deleted meanwhile, on another device
        chat.updated_at = now
    question = ChatMessage(chat_id=chat.id, role="user", text=data.text, refs=[], ask_location=False, created_at=asked_at)
    db.add(question)
    db.flush()  # the question gets the lower id
    answered = ChatMessage(
        chat_id=chat.id, role="assistant", text=reply.text, ask_location=reply.ask_location, created_at=now,
        more=reply.more.model_dump(exclude_none=True) if reply.more else None,
        refs=[
            {"kind": ref[0], "id": ref[1]} | ({"not_mentioned": reply.not_mentioned[ref]} if ref in reply.not_mentioned else {})
            for ref in reply.refs
        ],
    )
    db.add(answered)
    db.commit()
    return AskOut(
        chat=ChatOut(id=chat.id, title=chat.title, updated_at=chat.updated_at),
        question=_out(question, {}),
        answer=_out(answered, build_cards(db, user.id, reply.refs, here), fresh=True),
    )
