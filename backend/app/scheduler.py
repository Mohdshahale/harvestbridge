from datetime import datetime, timedelta, timezone
import logging

from apscheduler.schedulers.background import BackgroundScheduler
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import db_session_scope
from app.models import (
    Claim,
    ClaimStatus,
    ClosingPromptNotification,
    ListingStatus,
    PromptStatus,
    RestaurantProfile,
    SurplusListing,
)

logger = logging.getLogger(__name__)
settings = get_settings()

_scheduler: BackgroundScheduler | None = None


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def expire_stale_listings(db: Session, now_utc: datetime | None = None) -> int:
    """Automatically expire unclaimed or uncollected listings past their safe_until window."""
    now = _ensure_utc(now_utc or datetime.now(timezone.utc))
    candidates = (
        db.query(SurplusListing)
        .filter(SurplusListing.status.in_([ListingStatus.AVAILABLE, ListingStatus.CLAIMED]))
        .all()
    )

    expired_count = 0
    for listing in candidates:
        if _ensure_utc(listing.safe_until) <= now:
            listing.status = ListingStatus.EXPIRED
            expired_count += 1
            active_claims = (
                db.query(Claim)
                .filter(Claim.listing_id == listing.id, Claim.status == ClaimStatus.ACTIVE)
                .all()
            )
            for claim in active_claims:
                claim.status = ClaimStatus.EXPIRED

    if expired_count:
        db.flush()
    return expired_count


def dispatch_closing_prompts(db: Session, now_utc: datetime | None = None) -> int:
    """Monitor restaurant closing schedules and generate automated closing-time prompts."""
    now = _ensure_utc(now_utc or datetime.now(timezone.utc))
    restaurants = (
        db.query(RestaurantProfile)
        .filter(RestaurantProfile.auto_prompt_enabled.is_(True))
        .all()
    )

    created_count = 0
    for rest in restaurants:
        local_tz = timezone(timedelta(minutes=rest.timezone_offset_minutes))
        local_now = now.astimezone(local_tz)
        local_date = local_now.date()

        try:
            close_hour, close_minute = (int(part) for part in rest.closing_time.split(":"))
        except ValueError:
            continue

        closing_dt = datetime(
            local_date.year,
            local_date.month,
            local_date.day,
            close_hour,
            close_minute,
            tzinfo=local_tz,
        )
        lead_minutes = rest.prompt_lead_minutes or settings.closing_prompt_lead_minutes
        prompt_window_start = closing_dt - timedelta(minutes=lead_minutes)
        prompt_window_end = closing_dt + timedelta(minutes=15)

        if not (prompt_window_start <= local_now <= prompt_window_end):
            continue

        existing = (
            db.query(ClosingPromptNotification)
            .filter(
                ClosingPromptNotification.restaurant_id == rest.id,
                ClosingPromptNotification.prompt_date == local_date,
            )
            .first()
        )
        if existing:
            continue

        prompt = ClosingPromptNotification(
            restaurant_id=rest.id,
            prompt_date=local_date,
            scheduled_closing_time=rest.closing_time,
            message=(
                f"Closing time ({rest.closing_time}) is approaching for {rest.name}. "
                "Please log any unserved surplus meals, dietary tags, and safe-consumption window."
            ),
            status=PromptStatus.PENDING,
        )
        db.add(prompt)
        rest.last_prompted_date = local_date
        created_count += 1

    if created_count:
        db.flush()
    return created_count


def run_scheduled_maintenance() -> None:
    """Background tick executed by APScheduler."""
    try:
        with db_session_scope() as db:
            expired = expire_stale_listings(db)
            prompted = dispatch_closing_prompts(db)
            if expired or prompted:
                logger.info("Scheduler tick: expired=%s, prompts_created=%s", expired, prompted)
    except Exception:
        logger.exception("Error during scheduled maintenance tick")


def start_scheduler() -> BackgroundScheduler:
    global _scheduler
    if _scheduler is not None and _scheduler.running:
        return _scheduler

    _scheduler = BackgroundScheduler(timezone="UTC")
    _scheduler.add_job(
        run_scheduled_maintenance,
        trigger="interval",
        seconds=settings.scheduler_interval_seconds,
        id="surplus_lifecycle_and_prompts",
        replace_existing=True,
        max_instances=1,
    )
    _scheduler.start()
    logger.info(
        "APScheduler started (interval=%ss)", settings.scheduler_interval_seconds
    )
    return _scheduler


def shutdown_scheduler() -> None:
    global _scheduler
    if _scheduler is not None:
        _scheduler.shutdown(wait=False)
        _scheduler = None
        logger.info("APScheduler shut down")
