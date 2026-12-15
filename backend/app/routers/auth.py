from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.auth import create_access_token, get_current_user, hash_password, verify_password
from app.database import get_db
from app.models import RestaurantProfile, User, UserRole, WelfareProfile
from app.schemas import TokenResponse, UserLoginRequest, UserOut, UserRegisterRequest

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    if payload.role == UserRole.RESTAURANT and payload.restaurant is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Restaurant registration requires restaurant profile details",
        )
    if payload.role == UserRole.WELFARE and payload.welfare is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Welfare registration requires organization profile details",
        )

    user = User(
        email=payload.email.lower(),
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name,
        role=payload.role,
        is_verified=True,
    )
    db.add(user)
    db.flush()

    if payload.role == UserRole.RESTAURANT and payload.restaurant:
        r = payload.restaurant
        db.add(
            RestaurantProfile(
                user_id=user.id,
                name=r.name,
                cuisine_type=r.cuisine_type,
                address=r.address,
                phone=r.phone,
                latitude=r.latitude,
                longitude=r.longitude,
                opening_time=r.opening_time,
                closing_time=r.closing_time,
                timezone_offset_minutes=r.timezone_offset_minutes,
                prompt_lead_minutes=r.prompt_lead_minutes,
                auto_prompt_enabled=r.auto_prompt_enabled,
            )
        )
    elif payload.role == UserRole.WELFARE and payload.welfare:
        w = payload.welfare
        db.add(
            WelfareProfile(
                user_id=user.id,
                organization_name=w.organization_name,
                organization_type=w.organization_type,
                address=w.address,
                phone=w.phone,
                latitude=w.latitude,
                longitude=w.longitude,
                is_verified_partner=True,
                capacity_meals_per_day=w.capacity_meals_per_day,
            )
        )

    db.commit()
    loaded_user = (
        db.query(User)
        .options(joinedload(User.restaurant_profile), joinedload(User.welfare_profile))
        .filter(User.id == user.id)
        .first()
    )
    token = create_access_token(loaded_user.id, loaded_user.role)
    return TokenResponse(access_token=token, user=UserOut.model_validate(loaded_user))


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLoginRequest, db: Session = Depends(get_db)):
    user = (
        db.query(User)
        .options(joinedload(User.restaurant_profile), joinedload(User.welfare_profile))
        .filter(User.email == payload.email.lower())
        .first()
    )
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    token = create_access_token(user.id, user.role)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)
