"""Google Play: bitta so'rovda baholar taqsimoti, aniq yuklashlar soni va versiya olinadi."""

from __future__ import annotations

from datetime import datetime, timezone

from .storage import NO_RATING, NOT_FOUND, OK


class StoreError(RuntimeError):
    """Sahifa ochildi, lekin kutilgan ma'lumot topilmadi."""


def parse(info: dict) -> tuple[dict, dict]:
    if not info.get("title"):
        raise StoreError("Google Play sahifasi tahlil qilinmadi (title yo'q)")
    hist = list(info.get("histogram") or [])[:5]
    hist += [0] * (5 - len(hist))
    updated = info.get("updated")
    row = {
        "gp_holat": OK if sum(hist) else NO_RATING,
        # realInstalls — aniq son; installs — "1 000 000+" ko'rinishidagi pog'ona
        "gp_yuklash": info.get("realInstalls") or info.get("minInstalls"),
        "gp_ball": round(info["score"], 4) if info.get("score") else None,
        **{f"gp_{star}": hist[star - 1] for star in (5, 4, 3, 2, 1)},
        "gp_baholar": info.get("ratings") or sum(hist) or None,
        "gp_yangilangan": datetime.fromtimestamp(updated, timezone.utc).date().isoformat() if isinstance(updated, int) else None,
        "gp_versiya": None if info.get("version") == "Varies with device" else info.get("version"),
    }
    meta = {"title": info["title"], "icon": info.get("icon"), "developer": info.get("developer"), "gp_released": info.get("released")}
    return row, meta


def fetch(package: str, *, country: str, lang: str, timeout: float) -> tuple[dict, dict]:
    from google_play_scraper import app
    from google_play_scraper.exceptions import NotFoundError

    try:
        info = app(package, lang=lang, country=country, timeout=timeout)
    except NotFoundError:
        return {"gp_holat": NOT_FOUND}, {}
    return parse(info)
