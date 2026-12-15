from collections import defaultdict
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import (
    Claim,
    ClaimStatus,
    ListingStatus,
    RestaurantProfile,
    SurplusListing,
    WelfareProfile,
)
from app.scheduler import expire_stale_listings
from app.schemas import AnalyticsOverviewOut, CategoryBreakdownItem, PartnerImpactItem

router = APIRouter(prefix="/api/analytics", tags=["Impact Analytics"])

CO2_KG_PER_KG_FOOD_WASTE = 2.5


@router.get("/overview", response_model=AnalyticsOverviewOut)
def get_analytics_overview(db: Session = Depends(get_db)):
    if expire_stale_listings(db) > 0:
        db.commit()

    listings = (
        db.query(SurplusListing)
        .options(joinedload(SurplusListing.restaurant))
        .all()
    )
    completed_claims = (
        db.query(Claim)
        .options(
            joinedload(Claim.welfare),
            joinedload(Claim.listing).joinedload(SurplusListing.restaurant),
        )
        .filter(Claim.status == ClaimStatus.COMPLETED)
        .all()
    )

    total_listings = len(listings)
    active_listings = sum(1 for l in listings if l.status == ListingStatus.AVAILABLE)
    claimed_listings = sum(1 for l in listings if l.status == ListingStatus.CLAIMED)
    picked_up_batches = sum(1 for l in listings if l.status == ListingStatus.PICKED_UP)
    expired_listings = sum(1 for l in listings if l.status == ListingStatus.EXPIRED)

    rescued = [l for l in listings if l.status == ListingStatus.PICKED_UP]
    total_meals_rescued = sum(l.servings_count for l in rescued)
    total_waste_diverted_kg = round(sum(l.estimated_weight_kg for l in rescued), 2)
    estimated_co2_saved_kg = round(total_waste_diverted_kg * CO2_KG_PER_KG_FOOD_WASTE, 2)

    cat_map: dict[str, dict] = defaultdict(lambda: {"count": 0, "servings": 0, "weight": 0.0})
    rest_map: dict[str, dict] = defaultdict(lambda: {"batches": 0, "servings": 0, "weight": 0.0})

    for item in rescued:
        c_key = item.food_category.value
        cat_map[c_key]["count"] += 1
        cat_map[c_key]["servings"] += item.servings_count
        cat_map[c_key]["weight"] += item.estimated_weight_kg

        r_name = item.restaurant.name
        rest_map[r_name]["batches"] += 1
        rest_map[r_name]["servings"] += item.servings_count
        rest_map[r_name]["weight"] += item.estimated_weight_kg

    welfare_map: dict[str, dict] = defaultdict(lambda: {"batches": 0, "servings": 0, "weight": 0.0})
    for claim in completed_claims:
        w_name = claim.welfare.organization_name
        welfare_map[w_name]["batches"] += 1
        welfare_map[w_name]["servings"] += claim.listing.servings_count
        welfare_map[w_name]["weight"] += claim.listing.estimated_weight_kg

    category_breakdown = [
        CategoryBreakdownItem(
            category=cat,
            listings_count=vals["count"],
            servings_rescued=vals["servings"],
            weight_kg_diverted=round(vals["weight"], 2),
        )
        for cat, vals in sorted(cat_map.items(), key=lambda kv: kv[1]["servings"], reverse=True)
    ]

    top_restaurants = [
        PartnerImpactItem(
            name=name,
            role="restaurant",
            rescued_batches=vals["batches"],
            servings_rescued=vals["servings"],
            weight_kg_diverted=round(vals["weight"], 2),
        )
        for name, vals in sorted(rest_map.items(), key=lambda kv: kv[1]["servings"], reverse=True)[:5]
    ]

    top_welfare_partners = [
        PartnerImpactItem(
            name=name,
            role="welfare",
            rescued_batches=vals["batches"],
            servings_rescued=vals["servings"],
            weight_kg_diverted=round(vals["weight"], 2),
        )
        for name, vals in sorted(welfare_map.items(), key=lambda kv: kv[1]["servings"], reverse=True)[:5]
    ]

    return AnalyticsOverviewOut(
        total_listings=total_listings,
        active_listings=active_listings,
        claimed_listings=claimed_listings,
        picked_up_batches=picked_up_batches,
        expired_listings=expired_listings,
        total_meals_rescued=total_meals_rescued,
        total_waste_diverted_kg=total_waste_diverted_kg,
        estimated_co2_saved_kg=estimated_co2_saved_kg,
        participating_restaurants=db.query(RestaurantProfile).count(),
        participating_welfare_partners=db.query(WelfareProfile).count(),
        category_breakdown=category_breakdown,
        top_restaurants=top_restaurants,
        top_welfare_partners=top_welfare_partners,
    )
