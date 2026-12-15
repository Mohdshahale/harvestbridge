from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, get_optional_current_user, require_roles
from app.database import get_db
from app.geospatial import bounding_box, haversine_km
from app.models import (
    Claim,
    ClaimStatus,
    ClosingPromptNotification,
    FoodCategory,
    ListingStatus,
    PromptStatus,
    RestaurantProfile,
    SurplusListing,
    User,
    UserRole,
)
from app.scheduler import expire_stale_listings
from app.schemas import ListingCreateRequest, ListingOut

router = APIRouter(prefix="/api/listings", tags=["Surplus Listings"])


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def serialize_listing(
    listing: SurplusListing,
    distance_km: float | None = None,
    include_pin_for_welfare_id: int | None = None,
) -> ListingOut:
    active_claim = next(
        (c for c in listing.claims if c.status in (ClaimStatus.ACTIVE, ClaimStatus.COMPLETED)),
        None,
    )
    pin = None
    if active_claim and include_pin_for_welfare_id is not None:
        if active_claim.welfare_id == include_pin_for_welfare_id:
            pin = active_claim.pickup_pin

    return ListingOut(
        id=listing.id,
        restaurant_id=listing.restaurant_id,
        restaurant_name=listing.restaurant.name,
        restaurant_address=listing.restaurant.address,
        restaurant_phone=listing.restaurant.phone,
        title=listing.title,
        description=listing.description,
        food_category=listing.food_category,
        dietary_tags=listing.dietary_tags,
        servings_count=listing.servings_count,
        estimated_weight_kg=listing.estimated_weight_kg,
        safe_until=_ensure_utc(listing.safe_until),
        pickup_instructions=listing.pickup_instructions,
        latitude=listing.latitude,
        longitude=listing.longitude,
        status=listing.status,
        created_at=_ensure_utc(listing.created_at),
        distance_km=distance_km,
        active_claim_id=active_claim.id if active_claim else None,
        claimed_by_welfare_name=active_claim.welfare.organization_name if active_claim and active_claim.welfare else None,
        pickup_pin=pin,
    )


@router.post("", response_model=ListingOut, status_code=status.HTTP_201_CREATED)
def create_listing(
    payload: ListingCreateRequest,
    current_user: User = Depends(require_roles(UserRole.RESTAURANT)),
    db: Session = Depends(get_db),
):
    profile = (
        db.query(RestaurantProfile)
        .filter(RestaurantProfile.user_id == current_user.id)
        .first()
    )
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant profile not found")

    now = datetime.now(timezone.utc)
    if payload.safe_until is not None:
        safe_until = _ensure_utc(payload.safe_until)
    elif payload.safe_window_minutes is not None:
        safe_until = now + timedelta(minutes=payload.safe_window_minutes)
    else:
        safe_until = now + timedelta(hours=3)

    if safe_until <= now:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="safe_until must be in the future",
        )

    listing = SurplusListing(
        restaurant_id=profile.id,
        title=payload.title,
        description=payload.description,
        food_category=payload.food_category,
        dietary_tags=payload.dietary_tags,
        servings_count=payload.servings_count,
        estimated_weight_kg=payload.estimated_weight_kg,
        safe_until=safe_until,
        pickup_instructions=payload.pickup_instructions,
        latitude=profile.latitude,
        longitude=profile.longitude,
        status=ListingStatus.AVAILABLE,
    )
    db.add(listing)

    # Auto-acknowledge today's pending closing prompt if present
    pending_prompt = (
        db.query(ClosingPromptNotification)
        .filter(
            ClosingPromptNotification.restaurant_id == profile.id,
            ClosingPromptNotification.status == PromptStatus.PENDING,
        )
        .first()
    )
    if pending_prompt:
        pending_prompt.status = PromptStatus.ACKNOWLEDGED
        pending_prompt.acknowledged_at = now

    db.commit()
    loaded = (
        db.query(SurplusListing)
        .options(
            joinedload(SurplusListing.restaurant),
            joinedload(SurplusListing.claims).joinedload(Claim.welfare),
        )
        .filter(SurplusListing.id == listing.id)
        .first()
    )
    return serialize_listing(loaded)


@router.get("", response_model=list[ListingOut])
def list_surplus_feed(
    lat: float | None = Query(default=None, ge=-90.0, le=90.0),
    lon: float | None = Query(default=None, ge=-180.0, le=180.0),
    radius_km: float | None = Query(default=None, gt=0, le=500),
    food_category: FoodCategory | None = Query(default=None),
    dietary: str | None = Query(default=None),
    max_minutes_until_expiry: int | None = Query(default=None, ge=5, le=2880),
    status_filter: ListingStatus | None = Query(default=ListingStatus.AVAILABLE, alias="status"),
    mine: bool = Query(default=False),
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    # Ensure expired items are never returned as active
    if expire_stale_listings(db) > 0:
        db.commit()

    query = db.query(SurplusListing).options(
        joinedload(SurplusListing.restaurant),
        joinedload(SurplusListing.claims).joinedload(Claim.welfare),
    )

    if mine:
        if current_user is None or current_user.role != UserRole.RESTAURANT or not current_user.restaurant_profile:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Restaurant account required for mine=true")
        query = query.filter(SurplusListing.restaurant_id == current_user.restaurant_profile.id)
        if status_filter is not None and status_filter != ListingStatus.AVAILABLE:
            query = query.filter(SurplusListing.status == status_filter)
    elif status_filter is not None:
        query = query.filter(SurplusListing.status == status_filter)

    if food_category is not None:
        query = query.filter(SurplusListing.food_category == food_category)

    if dietary:
        query = query.filter(SurplusListing.dietary_tags.ilike(f"%{dietary.strip()}%"))

    now = datetime.now(timezone.utc)
    if max_minutes_until_expiry is not None:
        deadline = now + timedelta(minutes=max_minutes_until_expiry)
        query = query.filter(SurplusListing.safe_until <= deadline)

    if lat is not None and lon is not None and radius_km is not None:
        min_lat, max_lat, min_lon, max_lon = bounding_box(lat, lon, radius_km)
        query = query.filter(
            SurplusListing.latitude.between(min_lat, max_lat),
            SurplusListing.longitude.between(min_lon, max_lon),
        )

    listings = query.order_by(SurplusListing.safe_until.asc(), SurplusListing.created_at.desc()).all()

    welfare_id = (
        current_user.welfare_profile.id
        if current_user and current_user.welfare_profile
        else None
    )

    results: list[ListingOut] = []
    for item in listings:
        dist = None
        if lat is not None and lon is not None:
            dist = haversine_km(lat, lon, item.latitude, item.longitude)
            if radius_km is not None and dist > radius_km:
                continue
        results.append(serialize_listing(item, distance_km=dist, include_pin_for_welfare_id=welfare_id))

    if lat is not None and lon is not None:
        results.sort(key=lambda x: (x.distance_km if x.distance_km is not None else 999999, x.safe_until))

    return results


@router.get("/{listing_id}", response_model=ListingOut)
def get_listing_detail(
    listing_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    listing = (
        db.query(SurplusListing)
        .options(
            joinedload(SurplusListing.restaurant),
            joinedload(SurplusListing.claims).joinedload(Claim.welfare),
        )
        .filter(SurplusListing.id == listing_id)
        .first()
    )
    if not listing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found")

    welfare_id = current_user.welfare_profile.id if current_user.welfare_profile else None
    return serialize_listing(listing, include_pin_for_welfare_id=welfare_id)


@router.delete("/{listing_id}", status_code=status.HTTP_200_OK)
def cancel_listing(
    listing_id: int,
    current_user: User = Depends(require_roles(UserRole.RESTAURANT)),
    db: Session = Depends(get_db),
):
    if not current_user.restaurant_profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant profile not found")

    listing = (
        db.query(SurplusListing)
        .filter(
            SurplusListing.id == listing_id,
            SurplusListing.restaurant_id == current_user.restaurant_profile.id,
        )
        .first()
    )
    if not listing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found")

    if listing.status != ListingStatus.AVAILABLE:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot cancel listing in '{listing.status.value}' status",
        )

    listing.status = ListingStatus.CANCELLED
    db.commit()
    return {"message": "Listing cancelled", "listing_id": listing.id}
