"""Area names: the customer's current area on the Nearby map, search to pick another one, and the
same lookups for a shopkeeper placing their shop on the map (spec 005)."""

from dataclasses import asdict
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status

from app import places
from app.api.deps import CustomerUser, ShopkeeperUser
from app.schemas import PlaceOut

router = APIRouter(prefix="/customer/places", tags=["places"])
shopkeeper_router = APIRouter(prefix="/shopkeeper/places", tags=["places"])

_unavailable = HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Couldn't look up places right now. Try again.")


@router.get("/reverse", response_model=PlaceOut)
def reverse_place(
    _: CustomerUser,
    latitude: Annotated[float, Query(ge=-90, le=90)],
    longitude: Annotated[float, Query(ge=-180, le=180)],
) -> PlaceOut:
    try:
        place = places.reverse(latitude, longitude)
    except places.PlaceLookupError:
        raise _unavailable from None
    if place is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No named area here")
    return PlaceOut(**asdict(place))


@router.get("/search", response_model=list[PlaceOut])
def search_places(
    _: CustomerUser,
    q: Annotated[str, Query(min_length=2, max_length=100)],
) -> list[PlaceOut]:
    query = " ".join(q.split())
    if len(query) < 2:
        return []
    try:
        return [PlaceOut(**asdict(p)) for p in places.search(query)]
    except places.PlaceLookupError:
        raise _unavailable from None


@shopkeeper_router.get("/reverse", response_model=PlaceOut)
def shopkeeper_reverse_place(
    _: ShopkeeperUser,
    latitude: Annotated[float, Query(ge=-90, le=90)],
    longitude: Annotated[float, Query(ge=-180, le=180)],
) -> PlaceOut:
    return reverse_place(None, latitude, longitude)  # type: ignore[arg-type]


@shopkeeper_router.get("/search", response_model=list[PlaceOut])
def shopkeeper_search_places(
    _: ShopkeeperUser,
    q: Annotated[str, Query(min_length=2, max_length=100)],
) -> list[PlaceOut]:
    return search_places(None, q)  # type: ignore[arg-type]
