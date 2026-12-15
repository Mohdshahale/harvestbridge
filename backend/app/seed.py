from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.auth import hash_password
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
    WelfareProfile,
)


def seed_demo_data(db: Session) -> None:
    """Populate realistic demo kitchens, welfare partners, listings, and rescued history if DB is empty."""
    if db.query(User).count() > 0:
        return

    now = datetime.now(timezone.utc)

    # Demo Restaurants
    r1_user = User(
        email="kitchen@grandmeridian.demo",
        hashed_password=hash_password("demo1234"),
        full_name="Chef Elena Rostova",
        role=UserRole.RESTAURANT,
        is_verified=True,
    )
    r2_user = User(
        email="manager@saffronbistro.demo",
        hashed_password=hash_password("demo1234"),
        full_name="Marcus Vance",
        role=UserRole.RESTAURANT,
        is_verified=True,
    )
    r3_user = User(
        email="ops@artisanhearth.demo",
        hashed_password=hash_password("demo1234"),
        full_name="Priya Nair",
        role=UserRole.RESTAURANT,
        is_verified=True,
    )

    # Demo Welfare Organizations
    w1_user = User(
        email="dispatch@hopekitchen.demo",
        hashed_password=hash_password("demo1234"),
        full_name="David Morales",
        role=UserRole.WELFARE,
        is_verified=True,
    )
    w2_user = User(
        email="coordinator@harborshelter.demo",
        hashed_password=hash_password("demo1234"),
        full_name="Amara Okafor",
        role=UserRole.WELFARE,
        is_verified=True,
    )

    db.add_all([r1_user, r2_user, r3_user, w1_user, w2_user])
    db.flush()

    r1 = RestaurantProfile(
        user_id=r1_user.id,
        name="Grand Meridian Hotel Kitchen",
        cuisine_type="Continental & Banquet",
        address="120 Civic Center Plaza, Downtown",
        phone="+1-555-0142",
        latitude=40.7145,
        longitude=-74.0062,
        opening_time="07:00",
        closing_time="22:30",
        timezone_offset_minutes=-300,
        prompt_lead_minutes=30,
        auto_prompt_enabled=True,
        last_prompted_date=now.date(),
    )
    r2 = RestaurantProfile(
        user_id=r2_user.id,
        name="Saffron & Cedar Bistro",
        cuisine_type="Mediterranean & Grill",
        address="418 Mercer Ave, Midtown",
        phone="+1-555-0178",
        latitude=40.7282,
        longitude=-73.9942,
        opening_time="11:00",
        closing_time="23:00",
        timezone_offset_minutes=-300,
        prompt_lead_minutes=30,
        auto_prompt_enabled=True,
    )
    r3 = RestaurantProfile(
        user_id=r3_user.id,
        name="Artisan Hearth Bakery & Cafe",
        cuisine_type="Artisan Bakery",
        address="85 Riverwalk Blvd, Eastside",
        phone="+1-555-0194",
        latitude=40.7195,
        longitude=-73.9848,
        opening_time="06:30",
        closing_time="20:30",
        timezone_offset_minutes=-300,
        prompt_lead_minutes=30,
        auto_prompt_enabled=True,
    )

    w1 = WelfareProfile(
        user_id=w1_user.id,
        organization_name="Hope Community Kitchen",
        organization_type="Community Kitchen",
        address="210 Canal St, Downtown",
        phone="+1-555-0211",
        latitude=40.7180,
        longitude=-74.0010,
        is_verified_partner=True,
        capacity_meals_per_day=250,
    )
    w2 = WelfareProfile(
        user_id=w2_user.id,
        organization_name="Harbor Night Shelter",
        organization_type="Homeless Shelter",
        address="54 Delancey St, Lower East",
        phone="+1-555-0255",
        latitude=40.7189,
        longitude=-73.9890,
        is_verified_partner=True,
        capacity_meals_per_day=180,
    )

    db.add_all([r1, r2, r3, w1, w2])
    db.flush()

    # Active available listings
    l1 = SurplusListing(
        restaurant_id=r1.id,
        title="Banquet Herb-Roasted Chicken & Rice Trays",
        description="Unserved chafing-dish trays held at safe hot temperature from corporate dinner.",
        food_category=FoodCategory.COOKED_MEALS,
        dietary_tags="Halal, Gluten-Free",
        servings_count=48,
        estimated_weight_kg=18.5,
        safe_until=now + timedelta(hours=3, minutes=30),
        pickup_instructions="Call night chef at loading dock B upon arrival.",
        latitude=r1.latitude,
        longitude=r1.longitude,
        status=ListingStatus.AVAILABLE,
    )
    l2 = SurplusListing(
        restaurant_id=r2.id,
        title="Mediterranean Chickpea Bowls & Flatbread",
        description="Freshly prepared grain bowls, roasted vegetables, and warm pita wraps.",
        food_category=FoodCategory.COOKED_MEALS,
        dietary_tags="Vegetarian, Vegan-Option",
        servings_count=32,
        estimated_weight_kg=12.0,
        safe_until=now + timedelta(hours=2, minutes=45),
        pickup_instructions="Enter via alley door next to Mercer Ave signage.",
        latitude=r2.latitude,
        longitude=r2.longitude,
        status=ListingStatus.AVAILABLE,
    )
    l3 = SurplusListing(
        restaurant_id=r3.id,
        title="End-of-Day Sourdough Loaves & Savory Pastries",
        description="Unsold artisan boules, multigrain baguettes, and spinach feta pastries.",
        food_category=FoodCategory.BAKERY,
        dietary_tags="Vegetarian",
        servings_count=40,
        estimated_weight_kg=14.2,
        safe_until=now + timedelta(hours=8),
        pickup_instructions="Front counter staff has crates packed and labeled.",
        latitude=r3.latitude,
        longitude=r3.longitude,
        status=ListingStatus.AVAILABLE,
    )

    # Claimed listing awaiting PIN verification
    l4 = SurplusListing(
        restaurant_id=r1.id,
        title="Vegetable Minestrone & Dinner Rolls",
        description="Sealed insulated soup cambros plus packed rolls.",
        food_category=FoodCategory.COOKED_MEALS,
        dietary_tags="Vegan, Dairy-Free",
        servings_count=35,
        estimated_weight_kg=14.0,
        safe_until=now + timedelta(hours=2),
        pickup_instructions="Loading dock B, ask for Chef Elena.",
        latitude=r1.latitude,
        longitude=r1.longitude,
        status=ListingStatus.CLAIMED,
    )

    # Historical completed (picked_up) listings for analytics
    l5 = SurplusListing(
        restaurant_id=r2.id,
        title="Grilled Salmon & Quinoa Salad Trays",
        description="Conference lunch surplus chilled immediately.",
        food_category=FoodCategory.COOKED_MEALS,
        dietary_tags="High-Protein, Gluten-Free",
        servings_count=65,
        estimated_weight_kg=24.5,
        safe_until=now - timedelta(days=1),
        pickup_instructions="Side entrance.",
        latitude=r2.latitude,
        longitude=r2.longitude,
        status=ListingStatus.PICKED_UP,
    )
    l6 = SurplusListing(
        restaurant_id=r3.id,
        title="Assorted Brioche & Whole Wheat Loaves",
        description="Packed in food-grade paper bags.",
        food_category=FoodCategory.BAKERY,
        dietary_tags="Vegetarian",
        servings_count=55,
        estimated_weight_kg=19.0,
        safe_until=now - timedelta(days=2),
        pickup_instructions="Front counter.",
        latitude=r3.latitude,
        longitude=r3.longitude,
        status=ListingStatus.PICKED_UP,
    )

    db.add_all([l1, l2, l3, l4, l5, l6])
    db.flush()

    c_active = Claim(
        listing_id=l4.id,
        welfare_id=w1.id,
        pickup_pin="482910",
        status=ClaimStatus.ACTIVE,
        notes="Van #2 en route, ETA 15 mins",
        claimed_at=now - timedelta(minutes=10),
    )
    c_done1 = Claim(
        listing_id=l5.id,
        welfare_id=w1.id,
        pickup_pin="739104",
        status=ClaimStatus.COMPLETED,
        notes="Picked up on schedule",
        claimed_at=now - timedelta(days=1, hours=2),
        verified_at=now - timedelta(days=1, hours=1, minutes=30),
    )
    c_done2 = Claim(
        listing_id=l6.id,
        welfare_id=w2.id,
        pickup_pin="615298",
        status=ClaimStatus.COMPLETED,
        notes="Collected for evening shelter meal",
        claimed_at=now - timedelta(days=2, hours=3),
        verified_at=now - timedelta(days=2, hours=2, minutes=15),
    )
    db.add_all([c_active, c_done1, c_done2])

    # Pending automated closing prompt for r1 so restaurant dashboard showcases it right away
    prompt = ClosingPromptNotification(
        restaurant_id=r1.id,
        prompt_date=now.date(),
        scheduled_closing_time=r1.closing_time,
        message=(
            f"Automated reminder: {r1.name} closes at {r1.closing_time}. "
            "Log any unserved surplus portions, dietary details, and safe-consumption window."
        ),
        status=PromptStatus.PENDING,
    )
    db.add(prompt)
    db.commit()
