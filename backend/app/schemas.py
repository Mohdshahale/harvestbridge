from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models import ClaimStatus, FoodCategory, ListingStatus, PromptStatus, UserRole


# --- Auth & Profiles ---


class RestaurantRegisterData(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    cuisine_type: str = Field(default="Multi-Cuisine", max_length=100)
    address: str = Field(min_length=4, max_length=300)
    phone: str = Field(min_length=5, max_length=40)
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    opening_time: str = Field(default="09:00", pattern=r"^\d{2}:\d{2}$")
    closing_time: str = Field(default="22:30", pattern=r"^\d{2}:\d{2}$")
    timezone_offset_minutes: int = Field(default=0, ge=-720, le=840)
    prompt_lead_minutes: int = Field(default=30, ge=5, le=180)
    auto_prompt_enabled: bool = True


class WelfareRegisterData(BaseModel):
    organization_name: str = Field(min_length=2, max_length=200)
    organization_type: str = Field(default="Community Kitchen", max_length=100)
    address: str = Field(min_length=4, max_length=300)
    phone: str = Field(min_length=5, max_length=40)
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    capacity_meals_per_day: int = Field(default=150, ge=1, le=50000)


class UserRegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    full_name: str = Field(min_length=2, max_length=160)
    role: UserRole
    restaurant: RestaurantRegisterData | None = None
    welfare: WelfareRegisterData | None = None


class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str


class RestaurantProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    cuisine_type: str
    address: str
    phone: str
    latitude: float
    longitude: float
    opening_time: str
    closing_time: str
    timezone_offset_minutes: int
    prompt_lead_minutes: int
    auto_prompt_enabled: bool


class RestaurantScheduleUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=200)
    cuisine_type: str | None = Field(default=None, max_length=100)
    address: str | None = Field(default=None, min_length=4, max_length=300)
    phone: str | None = Field(default=None, min_length=5, max_length=40)
    latitude: float | None = Field(default=None, ge=-90.0, le=90.0)
    longitude: float | None = Field(default=None, ge=-180.0, le=180.0)
    opening_time: str | None = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    closing_time: str | None = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    timezone_offset_minutes: int | None = Field(default=None, ge=-720, le=840)
    prompt_lead_minutes: int | None = Field(default=None, ge=5, le=180)
    auto_prompt_enabled: bool | None = None


class WelfareProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    organization_name: str
    organization_type: str
    address: str
    phone: str
    latitude: float
    longitude: float
    is_verified_partner: bool
    capacity_meals_per_day: int


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    full_name: str
    role: UserRole
    is_verified: bool
    created_at: datetime
    restaurant_profile: RestaurantProfileOut | None = None
    welfare_profile: WelfareProfileOut | None = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Listings ---


class ListingCreateRequest(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(default="", max_length=1000)
    food_category: FoodCategory = FoodCategory.COOKED_MEALS
    dietary_tags: str = Field(default="Standard", max_length=255)
    servings_count: int = Field(ge=1, le=10000)
    estimated_weight_kg: float = Field(gt=0, le=5000)
    safe_window_minutes: int | None = Field(default=None, ge=15, le=1440)
    safe_until: datetime | None = None
    pickup_instructions: str = Field(default="Collect at service entrance", max_length=300)

    @field_validator("safe_until")
    @classmethod
    def ensure_timezone(cls, v: datetime | None) -> datetime | None:
        return v


class ListingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    restaurant_id: int
    restaurant_name: str
    restaurant_address: str
    restaurant_phone: str
    title: str
    description: str
    food_category: FoodCategory
    dietary_tags: str
    servings_count: int
    estimated_weight_kg: float
    safe_until: datetime
    pickup_instructions: str
    latitude: float
    longitude: float
    status: ListingStatus
    created_at: datetime
    distance_km: float | None = None
    active_claim_id: int | None = None
    claimed_by_welfare_name: str | None = None
    pickup_pin: str | None = None


# --- Claims ---


class ClaimCreateRequest(BaseModel):
    listing_id: int
    notes: str = Field(default="", max_length=300)


class VerifyHandoffRequest(BaseModel):
    pickup_pin: str = Field(min_length=4, max_length=8)


class ClaimOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    listing_id: int
    welfare_id: int
    welfare_name: str
    welfare_phone: str
    pickup_pin: str
    status: ClaimStatus
    notes: str
    claimed_at: datetime
    verified_at: datetime | None
    listing_title: str
    restaurant_name: str
    restaurant_address: str
    restaurant_phone: str
    servings_count: int
    estimated_weight_kg: float
    safe_until: datetime
    latitude: float
    longitude: float


# --- Closing-Time Prompts ---


class ClosingPromptOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    restaurant_id: int
    prompt_date: date
    scheduled_closing_time: str
    message: str
    status: PromptStatus
    created_at: datetime
    acknowledged_at: datetime | None


class PromptActionRequest(BaseModel):
    status: PromptStatus


# --- Analytics ---


class CategoryBreakdownItem(BaseModel):
    category: str
    listings_count: int
    servings_rescued: int
    weight_kg_diverted: float


class PartnerImpactItem(BaseModel):
    name: str
    role: str
    rescued_batches: int
    servings_rescued: int
    weight_kg_diverted: float


class AnalyticsOverviewOut(BaseModel):
    total_listings: int
    active_listings: int
    claimed_listings: int
    picked_up_batches: int
    expired_listings: int
    total_meals_rescued: int
    total_waste_diverted_kg: float
    estimated_co2_saved_kg: float
    participating_restaurants: int
    participating_welfare_partners: int
    category_breakdown: list[CategoryBreakdownItem]
    top_restaurants: list[PartnerImpactItem]
    top_welfare_partners: list[PartnerImpactItem]
