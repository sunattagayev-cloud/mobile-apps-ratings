"""Sozlamalar va ilovalar ro'yxatini o'qish."""

from __future__ import annotations

import re
import tomllib
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent

# Sektor nomi har xil yozilishi mumkin (ORGANIZATION / ORGANIZATIONS)
SECTORS = {
    "BANK": {"uz": "Banklar", "ru": "Банки", "en": "Banks"},
    "PAYMENT ORGANIZATION": {"uz": "To'lov tashkilotlari", "ru": "Платёжные организации", "en": "Payment companies"},
    "MARKET PLACE": {"uz": "Marketpleyslar", "ru": "Маркетплейсы", "en": "Marketplaces"},
    "INSURANCE": {"uz": "Sug'urta", "ru": "Страхование", "en": "Insurance"},
}
SECTOR_ALIASES = {"PAYMENT ORGANIZATIONS": "PAYMENT ORGANIZATION", "MARKETPLACE": "MARKET PLACE"}

APP_COLUMNS = ["SHORTNAME", "Sektor", "Google Play URL", "App Store URL", "Chiqarilgan sana", "Faol", "Izoh"]


@dataclass(frozen=True)
class App:
    name: str
    sector: str
    gp_url: str | None
    as_url: str | None
    released: date | None
    note: str = ""
    hidden: bool = False  # yig'iladi va hisobda qatnashadi, lekin dashboardga chiqmaydi

    @property
    def package(self) -> str | None:
        m = re.search(r"[?&]id=([\w.\-]+)", self.gp_url or "")
        return m.group(1) if m else None

    @property
    def store_id(self) -> str | None:
        m = re.search(r"/id(\d+)", self.as_url or "")
        return m.group(1) if m else None

    @property
    def storefront(self) -> str | None:
        m = re.search(r"apps\.apple\.com/([a-z]{2})/", self.as_url or "")
        return m.group(1) if m else None


@dataclass(frozen=True)
class Paths:
    root: Path = field(default_factory=lambda: ROOT)

    @property
    def settings(self) -> Path:
        return self.root / "config" / "sozlamalar.toml"

    @property
    def apps(self) -> Path:
        return self.root / "config" / "ilovalar.xlsx"

    @property
    def snapshots(self) -> Path:
        return self.root / "data" / "snapshots"

    @property
    def meta(self) -> Path:
        return self.root / "data" / "meta.json"

    @property
    def log(self) -> Path:
        return self.root / "data" / "yigish_jurnali.csv"

    @property
    def docs(self) -> Path:
        return self.root / "docs"


def load_settings(paths: Paths) -> dict:
    with open(paths.settings, "rb") as f:
        return tomllib.load(f)


def report_day(settings: dict, now: datetime | None = None) -> date:
    """Hisobot kuni — har doim kecha (Toshkent vaqti bilan).

    01-yanvar ma'lumoti 02-yanvar 00:01 da yig'iladi. GitHub ishni bir necha soat kechiktirsa ham,
    sana o'zgarmaydi: 02-yanvar davomidagi har qanday yig'ish 01-yanvarga yoziladi."""
    tz = ZoneInfo(settings["umumiy"]["vaqt_mintaqasi"])
    now = now.astimezone(tz) if now else datetime.now(tz)
    return now.date() - timedelta(days=1)


def normalize_sector(value: str) -> str:
    s = re.sub(r"\s+", " ", str(value or "").strip().upper())
    return SECTOR_ALIASES.get(s, s)


def to_date(value) -> date | None:
    if value in (None, ""):
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    for fmt in ("%Y-%m-%d", "%d.%m.%Y", "%d/%m/%Y"):
        try:
            return datetime.strptime(str(value).strip()[:10], fmt).date()
        except ValueError:
            pass
    return None


def load_apps(paths: Paths, include_inactive: bool = False) -> list[App]:
    from openpyxl import load_workbook

    ws = load_workbook(paths.apps, read_only=True, data_only=True).active
    rows = ws.iter_rows(values_only=True)
    head = [str(h or "").strip() for h in next(rows)]
    missing = [c for c in APP_COLUMNS[:4] if c not in head]
    if missing:
        raise ValueError(f"{paths.apps.name}: ustun topilmadi: {', '.join(missing)}")
    apps: list[App] = []
    seen: set[str] = set()
    for values in rows:
        r = dict(zip(head, values))
        name = str(r.get("SHORTNAME") or "").strip()
        if not name:
            continue
        if name in seen:
            raise ValueError(f"{paths.apps.name}: '{name}' ikki marta yozilgan")
        seen.add(name)
        status = str(r.get("Faol") or "ha").strip().lower()
        if not include_inactive and status in {"yo'q", "yoq", "no", "0", "нет"}:
            continue
        apps.append(
            App(
                name=name,
                sector=normalize_sector(r.get("Sektor")),
                gp_url=(str(r.get("Google Play URL") or "").strip() or None),
                as_url=(str(r.get("App Store URL") or "").strip() or None),
                released=to_date(r.get("Chiqarilgan sana")),
                note=str(r.get("Izoh") or "").strip(),
                hidden=status == "yashirin",
            )
        )
    return apps


def validate_apps(apps: list[App], today: date) -> list[dict]:
    """Ro'yxatdagi shubhali joylar — yig'ishni to'xtatmaydi, ogohlantiradi.

    Har biri {"k": kod, "n": nom, "v": qiymat}: matnini dashboard uch tilda o'zi chiqaradi."""
    out = []
    for a in apps:
        if a.sector not in SECTORS:
            out.append({"k": "sektor", "n": a.name, "v": a.sector})
        if a.gp_url and not a.package:
            out.append({"k": "havola", "n": a.name, "v": "Google Play"})
        if a.as_url and not a.store_id:
            out.append({"k": "havola", "n": a.name, "v": "App Store"})
        if not a.released:
            out.append({"k": "sana_yoq", "n": a.name})
        elif a.released > today:
            out.append({"k": "sana_kelajak", "n": a.name, "v": a.released.isoformat()})
        if a.storefront and a.storefront != "uz":
            out.append({"k": "vitrina", "n": a.name, "v": a.storefront})
    return out


WARNING_TEXT = {
    "sektor": "noma'lum sektor '{v}'",
    "havola": "{v} havolasida ilova id'si topilmadi",
    "sana_yoq": "chiqarilgan sana ko'rsatilmagan",
    "sana_kelajak": "chiqarilgan sana kelajakda ({v})",
    "vitrina": "App Store havolasi '{v}' do'koniga tegishli (boshqalar — uz)",
}
