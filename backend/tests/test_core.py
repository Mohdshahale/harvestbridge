from datetime import datetime, timedelta, timezone
import os
import sys

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Ensure backend root is importable
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

os.environ["AUTO_SEED_DEMO_DATA"] = "false"

from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import ListingStatus, RestaurantProfile, SurplusListing  # noqa: E402
from app.scheduler import dispatch_closing_prompts, expire_stale_listings  # noqa: E402
from app.seed import seed_demo_data  # noqa: E402


@pytest.fixture()
def test_db(tmp_path):
    db_file = tmp_path / "test_foodrescue.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    yield TestingSessionLocal
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture()
def client(test_db):
    with TestClient(app) as c:
        yield c


def _register_restaurant(client: TestClient, email: str, name: str, lat: float, lon: float, closing_time: str = "22:30"):
    res = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": "password123",
            "full_name": "Chef Manager",
            "role": "restaurant",
            "restaurant": {
                "name": name,
                "cuisine_type": "Continental",
                "address": "100 Main St",
                "phone": "+1-555-1000",
                "latitude": lat,
                "longitude": lon,
                "opening_time": "08:00",
                "closing_time": closing_time,
                "timezone_offset_minutes": 0,
                "prompt_lead_minutes": 30,
                "auto_prompt_enabled": True,
            },
        },
    )
    assert res.status_code == 201, res.text
    return res.json()["access_token"]


def _register_welfare(client: TestClient, email: str, org_name: str, lat: float, lon: float):
    res = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": "password123",
            "full_name": "Welfare Coordinator",
            "role": "welfare",
            "welfare": {
                "organization_name": org_name,
                "organization_type": "Community Kitchen",
                "address": "200 Oak Ave",
                "phone": "+1-555-2000",
                "latitude": lat,
                "longitude": lon,
                "capacity_meals_per_day": 200,
            },
        },
    )
    assert res.status_code == 201, res.text
    return res.json()["access_token"]


def test_end_to_end_rescue_lifecycle_and_atomic_claiming(client: TestClient):
    rest_token = _register_restaurant(client, "rest1@demo.org", "Grand Kitchen", 40.7145, -74.0062)
    w1_token = _register_welfare(client, "w1@demo.org", "Hope Kitchen", 40.7180, -74.0010)
    w2_token = _register_welfare(client, "w2@demo.org", "City Shelter", 40.7200, -73.9980)

    # RBAC check: welfare cannot post surplus listing
    forbidden = client.post(
        "/api/listings",
        headers={"Authorization": f"Bearer {w1_token}"},
        json={
            "title": "Unauthorized Batch",
            "servings_count": 10,
            "estimated_weight_kg": 4.0,
            "safe_window_minutes": 120,
        },
    )
    assert forbidden.status_code == 403

    # Restaurant creates a surplus batch
    create_res = client.post(
        "/api/listings",
        headers={"Authorization": f"Bearer {rest_token}"},
        json={
            "title": "Roasted Veg & Grain Trays",
            "description": "Freshly prepared banquet surplus",
            "food_category": "cooked_meals",
            "dietary_tags": "Vegan, Gluten-Free",
            "servings_count": 40,
            "estimated_weight_kg": 16.5,
            "safe_window_minutes": 180,
            "pickup_instructions": "Back loading bay",
        },
    )
    assert create_res.status_code == 201, create_res.text
    listing_id = create_res.json()["id"]

    # Geospatial query within 5 km finds the listing with distance_km populated
    feed_near = client.get(
        "/api/listings?lat=40.7180&lon=-74.0010&radius_km=5&dietary=Vegan",
        headers={"Authorization": f"Bearer {w1_token}"},
    )
    assert feed_near.status_code == 200
    assert len(feed_near.json()) == 1
    assert feed_near.json()[0]["distance_km"] < 2.0

    # Geospatial query far away returns empty
    feed_far = client.get(
        "/api/listings?lat=34.0522&lon=-118.2437&radius_km=10",
        headers={"Authorization": f"Bearer {w1_token}"},
    )
    assert feed_far.status_code == 200
    assert len(feed_far.json()) == 0

    # Welfare 1 claims the listing atomically and receives a 6-digit PIN
    claim_res = client.post(
        "/api/claims",
        headers={"Authorization": f"Bearer {w1_token}"},
        json={"listing_id": listing_id, "notes": "Arriving in 15 mins"},
    )
    assert claim_res.status_code == 201, claim_res.text
    claim_data = claim_res.json()
    assert len(claim_data["pickup_pin"]) == 6
    claim_id = claim_data["id"]

    # Welfare 2 attempts to claim the same listing -> 409 Conflict
    conflict_res = client.post(
        "/api/claims",
        headers={"Authorization": f"Bearer {w2_token}"},
        json={"listing_id": listing_id},
    )
    assert conflict_res.status_code == 409

    # Wrong PIN fails verification
    bad_pin = client.post(
        f"/api/claims/{claim_id}/verify-handoff",
        headers={"Authorization": f"Bearer {rest_token}"},
        json={"pickup_pin": "000000" if claim_data["pickup_pin"] != "000000" else "111111"},
    )
    assert bad_pin.status_code == 400

    # Correct PIN confirms handoff & updates analytics
    ok_pin = client.post(
        f"/api/claims/{claim_id}/verify-handoff",
        headers={"Authorization": f"Bearer {rest_token}"},
        json={"pickup_pin": claim_data["pickup_pin"]},
    )
    assert ok_pin.status_code == 200
    assert ok_pin.json()["status"] == "completed"

    analytics = client.get("/api/analytics/overview")
    assert analytics.status_code == 200
    stats = analytics.json()
    assert stats["picked_up_batches"] == 1
    assert stats["total_meals_rescued"] == 40
    assert stats["total_waste_diverted_kg"] == 16.5


def test_scheduler_closing_prompts_and_listing_expiry(client: TestClient, test_db):
    rest_token = _register_restaurant(client, "sched@demo.org", "Night Owl Diner", 40.71, -74.00, closing_time="22:30")

    with test_db() as db:
        # Simulate 22:10 UTC (20 minutes before 22:30 closing, inside 30-min lead window)
        simulated_now = datetime(2026, 12, 15, 22, 10, tzinfo=timezone.utc)
        created = dispatch_closing_prompts(db, now_utc=simulated_now)
        db.commit()
        assert created == 1

        # Running again on the same day does not duplicate prompt
        created_again = dispatch_closing_prompts(db, now_utc=simulated_now)
        assert created_again == 0

        # Insert an already-past-deadline listing and verify expiry worker marks it expired
        rest = db.query(RestaurantProfile).first()
        stale = SurplusListing(
            restaurant_id=rest.id,
            title="Past Window Soup",
            description="Old batch",
            servings_count=12,
            estimated_weight_kg=5.0,
            safe_until=datetime.now(timezone.utc) - timedelta(minutes=10),
            latitude=rest.latitude,
            longitude=rest.longitude,
            status=ListingStatus.AVAILABLE,
        )
        db.add(stale)
        db.commit()

        expired = expire_stale_listings(db)
        db.commit()
        assert expired == 1
        db.refresh(stale)
        assert stale.status == ListingStatus.EXPIRED

    prompts_res = client.get(
        "/api/restaurants/prompts",
        headers={"Authorization": f"Bearer {rest_token}"},
    )
    assert prompts_res.status_code == 200
    assert len(prompts_res.json()) == 1
    assert prompts_res.json()[0]["status"] == "pending"


def test_seed_public_feed_and_claim_cancellation(client: TestClient, test_db):
    with test_db() as db:
        seed_demo_data(db)

    # Public feed works without authentication
    public_feed = client.get("/api/listings")
    assert public_feed.status_code == 200
    available = public_feed.json()
    assert len(available) == 3

    # Demo welfare account logs in, claims an item, and cancels claim to release it
    login_res = client.post(
        "/api/auth/login",
        json={"email": "dispatch@hopekitchen.demo", "password": "demo1234"},
    )
    assert login_res.status_code == 200
    w_token = login_res.json()["access_token"]

    target_id = available[0]["id"]
    claim_res = client.post(
        "/api/claims",
        headers={"Authorization": f"Bearer {w_token}"},
        json={"listing_id": target_id},
    )
    assert claim_res.status_code == 201
    claim_id = claim_res.json()["id"]

    cancel_res = client.post(
        f"/api/claims/{claim_id}/cancel",
        headers={"Authorization": f"Bearer {w_token}"},
    )
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "cancelled"

    # Released listing is available again
    refetched = client.get("/api/listings")
    assert any(item["id"] == target_id for item in refetched.json())

