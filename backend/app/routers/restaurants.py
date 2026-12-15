from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import require_roles
from app.database import get_db
from app.models import (
    ClosingPromptNotification,
    PromptStatus,
    RestaurantProfile,
    User,
    UserRole,
)
from app.schemas import (
    ClosingPromptOut,
    PromptActionRequest,
    RestaurantProfileOut,
    RestaurantScheduleUpdate,
)

router = APIRouter(prefix="/api/restaurants", tags=["Restaurants"])


def _get_restaurant_profile(user: User, db: Session) -> RestaurantProfile:
    profile = db.query(RestaurantProfile).filter(RestaurantProfile.user_id == user.id).first()
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant profile not found")
    return profile


@router.get("/profile", response_model=RestaurantProfileOut)
def get_my_profile(
    current_user: User = Depends(require_roles(UserRole.RESTAURANT)),
    db: Session = Depends(get_db),
):
    profile = _get_restaurant_profile(current_user, db)
    return RestaurantProfileOut.model_validate(profile)


@router.patch("/profile", response_model=RestaurantProfileOut)
def update_my_schedule_and_profile(
    payload: RestaurantScheduleUpdate,
    current_user: User = Depends(require_roles(UserRole.RESTAURANT)),
    db: Session = Depends(get_db),
):
    profile = _get_restaurant_profile(current_user, db)
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(profile, field, value)
    db.commit()
    db.refresh(profile)
    return RestaurantProfileOut.model_validate(profile)


@router.get("/prompts", response_model=list[ClosingPromptOut])
def list_closing_prompts(
    current_user: User = Depends(require_roles(UserRole.RESTAURANT)),
    db: Session = Depends(get_db),
):
    profile = _get_restaurant_profile(current_user, db)
    prompts = (
        db.query(ClosingPromptNotification)
        .filter(ClosingPromptNotification.restaurant_id == profile.id)
        .order_by(ClosingPromptNotification.created_at.desc())
        .limit(20)
        .all()
    )
    return [ClosingPromptOut.model_validate(p) for p in prompts]


@router.post("/prompts/trigger-now", response_model=ClosingPromptOut, status_code=status.HTTP_201_CREATED)
def trigger_manual_closing_prompt(
    current_user: User = Depends(require_roles(UserRole.RESTAURANT)),
    db: Session = Depends(get_db),
):
    """Allow testing or simulating an immediate closing-time prompt for the signed-in restaurant."""
    profile = _get_restaurant_profile(current_user, db)
    today = datetime.now(timezone.utc).date()
    existing = (
        db.query(ClosingPromptNotification)
        .filter(
            ClosingPromptNotification.restaurant_id == profile.id,
            ClosingPromptNotification.prompt_date == today,
        )
        .first()
    )
    if existing:
        existing.status = PromptStatus.PENDING
        existing.acknowledged_at = None
        existing.message = (
            f"Closing-time prompt for {profile.name} (closing {profile.closing_time}): "
            "Log any unserved food quantities, dietary tags, and safe-consumption window."
        )
        db.commit()
        db.refresh(existing)
        return ClosingPromptOut.model_validate(existing)

    prompt = ClosingPromptNotification(
        restaurant_id=profile.id,
        prompt_date=today,
        scheduled_closing_time=profile.closing_time,
        message=(
            f"Closing-time prompt for {profile.name} (closing {profile.closing_time}): "
            "Log any unserved food quantities, dietary tags, and safe-consumption window."
        ),
        status=PromptStatus.PENDING,
    )
    db.add(prompt)
    db.commit()
    db.refresh(prompt)
    return ClosingPromptOut.model_validate(prompt)


@router.patch("/prompts/{prompt_id}", response_model=ClosingPromptOut)
def update_prompt_status(
    prompt_id: int,
    payload: PromptActionRequest,
    current_user: User = Depends(require_roles(UserRole.RESTAURANT)),
    db: Session = Depends(get_db),
):
    profile = _get_restaurant_profile(current_user, db)
    prompt = (
        db.query(ClosingPromptNotification)
        .filter(
            ClosingPromptNotification.id == prompt_id,
            ClosingPromptNotification.restaurant_id == profile.id,
        )
        .first()
    )
    if not prompt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prompt notification not found")

    prompt.status = payload.status
    if payload.status in (PromptStatus.ACKNOWLEDGED, PromptStatus.DISMISSED):
        prompt.acknowledged_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(prompt)
    return ClosingPromptOut.model_validate(prompt)
