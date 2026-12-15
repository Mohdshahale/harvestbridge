from datetime import datetime, timezone
import enum

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class UserRole(str, enum.Enum):
    RESTAURANT = "restaurant"
    WELFARE = "welfare"
    ADMIN = "admin"


class ListingStatus(str, enum.Enum):
    AVAILABLE = "available"
    CLAIMED = "claimed"
    PICKED_UP = "picked_up"
    EXPIRED = "expired"
    CANCELLED = "cancelled"


class FoodCategory(str, enum.Enum):
    COOKED_MEALS = "cooked_meals"
    BAKERY = "bakery"
    PRODUCE = "produce"
    PACKAGED = "packaged"
    BEVERAGES = "beverages"


class ClaimStatus(str, enum.Enum):
    ACTIVE = "active"
    COMPLETED = "completed"
    CANCELLED = "cancelled"
    EXPIRED = "expired"


class PromptStatus(str, enum.Enum):
    PENDING = "pending"
    ACKNOWLEDGED = "acknowledged"
    DISMISSED = "dismissed"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    role: Mapped[UserRole] = mapped_column(Enum(UserRole, native_enum=False), nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    restaurant_profile: Mapped["RestaurantProfile | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    welfare_profile: Mapped["WelfareProfile | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )


class RestaurantProfile(Base):
    __tablename__ = "restaurant_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    cuisine_type: Mapped[str] = mapped_column(String(100), default="Multi-Cuisine", nullable=False)
    address: Mapped[str] = mapped_column(String(300), nullable=False)
    phone: Mapped[str] = mapped_column(String(40), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    longitude: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    opening_time: Mapped[str] = mapped_column(String(5), default="09:00", nullable=False)  # HH:MM 24h
    closing_time: Mapped[str] = mapped_column(String(5), default="22:30", nullable=False)  # HH:MM 24h
    timezone_offset_minutes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    prompt_lead_minutes: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    auto_prompt_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    last_prompted_date: Mapped[datetime | None] = mapped_column(Date, nullable=True)

    user: Mapped["User"] = relationship(back_populates="restaurant_profile")
    listings: Mapped[list["SurplusListing"]] = relationship(
        back_populates="restaurant", cascade="all, delete-orphan"
    )
    prompts: Mapped[list["ClosingPromptNotification"]] = relationship(
        back_populates="restaurant", cascade="all, delete-orphan"
    )


class WelfareProfile(Base):
    __tablename__ = "welfare_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    organization_name: Mapped[str] = mapped_column(String(200), nullable=False)
    organization_type: Mapped[str] = mapped_column(String(100), default="Community Kitchen", nullable=False)
    address: Mapped[str] = mapped_column(String(300), nullable=False)
    phone: Mapped[str] = mapped_column(String(40), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    longitude: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    is_verified_partner: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    capacity_meals_per_day: Mapped[int] = mapped_column(Integer, default=150, nullable=False)

    user: Mapped["User"] = relationship(back_populates="welfare_profile")
    claims: Mapped[list["Claim"]] = relationship(back_populates="welfare", cascade="all, delete-orphan")


class SurplusListing(Base):
    __tablename__ = "surplus_listings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    restaurant_id: Mapped[int] = mapped_column(
        ForeignKey("restaurant_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    food_category: Mapped[FoodCategory] = mapped_column(
        Enum(FoodCategory, native_enum=False), default=FoodCategory.COOKED_MEALS, nullable=False
    )
    dietary_tags: Mapped[str] = mapped_column(String(255), default="Standard", nullable=False)
    servings_count: Mapped[int] = mapped_column(Integer, nullable=False)
    estimated_weight_kg: Mapped[float] = mapped_column(Float, nullable=False)
    safe_until: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    pickup_instructions: Mapped[str] = mapped_column(String(300), default="Collect at service entrance", nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    longitude: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    status: Mapped[ListingStatus] = mapped_column(
        Enum(ListingStatus, native_enum=False), default=ListingStatus.AVAILABLE, nullable=False, index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    restaurant: Mapped["RestaurantProfile"] = relationship(back_populates="listings")
    claims: Mapped[list["Claim"]] = relationship(back_populates="listing", cascade="all, delete-orphan")


class Claim(Base):
    __tablename__ = "claims"
    __table_args__ = (
        Index(
            "ix_claims_unique_active_listing",
            "listing_id",
            unique=True,
            sqlite_where=text("status IN ('active', 'completed')"),
            postgresql_where=text("status IN ('active', 'completed')"),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    listing_id: Mapped[int] = mapped_column(
        ForeignKey("surplus_listings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    welfare_id: Mapped[int] = mapped_column(
        ForeignKey("welfare_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    pickup_pin: Mapped[str] = mapped_column(String(8), nullable=False)
    status: Mapped[ClaimStatus] = mapped_column(
        Enum(ClaimStatus, native_enum=False), default=ClaimStatus.ACTIVE, nullable=False, index=True
    )
    notes: Mapped[str] = mapped_column(String(300), default="", nullable=False)
    claimed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    listing: Mapped["SurplusListing"] = relationship(back_populates="claims")
    welfare: Mapped["WelfareProfile"] = relationship(back_populates="claims")


class ClosingPromptNotification(Base):
    __tablename__ = "closing_prompt_notifications"
    __table_args__ = (
        UniqueConstraint("restaurant_id", "prompt_date", name="uq_restaurant_prompt_date"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    restaurant_id: Mapped[int] = mapped_column(
        ForeignKey("restaurant_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    prompt_date: Mapped[datetime] = mapped_column(Date, nullable=False)
    scheduled_closing_time: Mapped[str] = mapped_column(String(5), nullable=False)
    message: Mapped[str] = mapped_column(String(400), nullable=False)
    status: Mapped[PromptStatus] = mapped_column(
        Enum(PromptStatus, native_enum=False), default=PromptStatus.PENDING, nullable=False, index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    restaurant: Mapped["RestaurantProfile"] = relationship(back_populates="prompts")
