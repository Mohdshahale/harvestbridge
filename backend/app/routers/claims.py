from datetime import datetime, timezone
import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.auth import require_roles
from app.database import apply_row_lock, get_db
from app.models import (
    Claim,
    ClaimStatus,
    ListingStatus,
    SurplusListing,
    User,
    UserRole,
    WelfareProfile,
)
from app.schemas import ClaimCreateRequest, ClaimOut, VerifyHandoffRequest

router = APIRouter(prefix="/api/claims", tags=["Claims & Handoff"])


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _generate_pin() -> str:
    return f"{secrets.randbelow(900000) + 100000}"


def serialize_claim(claim: Claim) -> ClaimOut:
    return ClaimOut(
        id=claim.id,
        listing_id=claim.listing_id,
        welfare_id=claim.welfare_id,
        welfare_name=claim.welfare.organization_name,
        welfare_phone=claim.welfare.phone,
        pickup_pin=claim.pickup_pin,
        status=claim.status,
        notes=claim.notes,
        claimed_at=_ensure_utc(claim.claimed_at),
        verified_at=_ensure_utc(claim.verified_at) if claim.verified_at else None,
        listing_title=claim.listing.title,
        restaurant_name=claim.listing.restaurant.name,
        restaurant_address=claim.listing.restaurant.address,
        restaurant_phone=claim.listing.restaurant.phone,
        servings_count=claim.listing.servings_count,
        estimated_weight_kg=claim.listing.estimated_weight_kg,
        safe_until=_ensure_utc(claim.listing.safe_until),
        latitude=claim.listing.latitude,
        longitude=claim.listing.longitude,
    )


@router.post("", response_model=ClaimOut, status_code=status.HTTP_201_CREATED)
def claim_surplus_listing(
    payload: ClaimCreateRequest,
    current_user: User = Depends(require_roles(UserRole.WELFARE)),
    db: Session = Depends(get_db),
):
    """
    Atomically claim an available surplus batch using database-level row locking
    (SELECT ... FOR UPDATE on PostgreSQL) and partial unique index constraints.
    """
    welfare = db.query(WelfareProfile).filter(WelfareProfile.user_id == current_user.id).first()
    if not welfare:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Welfare profile not found")
    if not welfare.is_verified_partner:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only verified welfare organizations can claim surplus food",
        )

    now = datetime.now(timezone.utc)

    try:
        listing_query = db.query(SurplusListing).filter(SurplusListing.id == payload.listing_id)
        listing = apply_row_lock(listing_query, db).first()

        if not listing:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found")

        if _ensure_utc(listing.safe_until) <= now:
            listing.status = ListingStatus.EXPIRED
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Listing has passed its safe-consumption deadline and expired",
            )

        if listing.status != ListingStatus.AVAILABLE:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This surplus batch has already been claimed or is no longer available",
            )

        listing.status = ListingStatus.CLAIMED
        claim = Claim(
            listing_id=listing.id,
            welfare_id=welfare.id,
            pickup_pin=_generate_pin(),
            status=ClaimStatus.ACTIVE,
            notes=payload.notes.strip(),
            claimed_at=now,
        )
        db.add(claim)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Concurrent claim detected: this batch was just claimed by another partner",
        )

    loaded = (
        db.query(Claim)
        .options(
            joinedload(Claim.welfare),
            joinedload(Claim.listing).joinedload(SurplusListing.restaurant),
        )
        .filter(Claim.id == claim.id)
        .first()
    )
    return serialize_claim(loaded)


@router.get("/my", response_model=list[ClaimOut])
def get_my_claims(
    current_user: User = Depends(require_roles(UserRole.WELFARE)),
    db: Session = Depends(get_db),
):
    welfare = db.query(WelfareProfile).filter(WelfareProfile.user_id == current_user.id).first()
    if not welfare:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Welfare profile not found")

    claims = (
        db.query(Claim)
        .options(
            joinedload(Claim.welfare),
            joinedload(Claim.listing).joinedload(SurplusListing.restaurant),
        )
        .filter(Claim.welfare_id == welfare.id)
        .order_by(Claim.claimed_at.desc())
        .all()
    )
    return [serialize_claim(c) for c in claims]


@router.post("/{claim_id}/verify-handoff", response_model=ClaimOut)
def verify_pickup_handoff(
    claim_id: int,
    payload: VerifyHandoffRequest,
    current_user: User = Depends(require_roles(UserRole.RESTAURANT)),
    db: Session = Depends(get_db),
):
    """Restaurant manager verifies the welfare partner's 6-digit pickup PIN to complete custody transfer."""
    if not current_user.restaurant_profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant profile not found")

    claim = (
        db.query(Claim)
        .options(
            joinedload(Claim.welfare),
            joinedload(Claim.listing).joinedload(SurplusListing.restaurant),
        )
        .filter(Claim.id == claim_id)
        .first()
    )
    if not claim or claim.listing.restaurant_id != current_user.restaurant_profile.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Claim not found for your kitchen")

    if claim.status != ClaimStatus.ACTIVE:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Claim cannot be verified in '{claim.status.value}' status",
        )

    if claim.pickup_pin.strip() != payload.pickup_pin.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid pickup verification PIN",
        )

    now = datetime.now(timezone.utc)
    claim.status = ClaimStatus.COMPLETED
    claim.verified_at = now
    claim.listing.status = ListingStatus.PICKED_UP
    db.commit()
    db.refresh(claim)
    return serialize_claim(claim)


@router.post("/{claim_id}/cancel", response_model=ClaimOut)
def cancel_my_claim(
    claim_id: int,
    current_user: User = Depends(require_roles(UserRole.WELFARE)),
    db: Session = Depends(get_db),
):
    if not current_user.welfare_profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Welfare profile not found")

    claim = (
        db.query(Claim)
        .options(
            joinedload(Claim.welfare),
            joinedload(Claim.listing).joinedload(SurplusListing.restaurant),
        )
        .filter(Claim.id == claim_id, Claim.welfare_id == current_user.welfare_profile.id)
        .first()
    )
    if not claim:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Claim not found")

    if claim.status != ClaimStatus.ACTIVE:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only active claims can be cancelled (current: {claim.status.value})",
        )

    now = datetime.now(timezone.utc)
    claim.status = ClaimStatus.CANCELLED
    if _ensure_utc(claim.listing.safe_until) > now:
        claim.listing.status = ListingStatus.AVAILABLE
    else:
        claim.listing.status = ListingStatus.EXPIRED

    db.commit()
    db.refresh(claim)
    return serialize_claim(claim)
