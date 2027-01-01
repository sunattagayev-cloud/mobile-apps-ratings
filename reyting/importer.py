"""Tarixiy ma'lumotlarni Excel fayllardan yuklash.

Ikki xil manba qo'llab-quvvatlanadi:
  • avvalgi skriptlar natijalari (google_play_*.xlsx, appstore_*.xlsx, app_downloads_c.xlsx);
  • tayyor reyting kitobi (Bank_mobile_apps_YYYY_MM.xlsx) — GooglePlay va AppStore varaqlari.
"""

from __future__ import annotations

import re
import warnings
from datetime import date
from pathlib import Path

from .config import Paths, to_date
from .storage import NO_RATING, OK, load_meta, read_snapshot, save_meta, write_snapshot

_UNITS = {"thousand": 1e3, "million": 1e6, "billion": 1e9}


def _load(path: Path):
    from openpyxl import load_workbook

    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        return load_workbook(path, data_only=True)


def _table(ws) -> list[dict]:
    """Birinchi qator — sarlavha. 'SHORTNAME' takrorlansa, oxirgi jadval olinadi."""
    rows = list(ws.iter_rows(values_only=True))
    head = [str(h).strip() if h is not None else "" for h in rows[0]]
    start = max((i for i, h in enumerate(head) if h == "SHORTNAME"), default=None)
    if start is None:
        raise ValueError(f"'{ws.title}' varag'ida SHORTNAME ustuni topilmadi")
    return [dict(zip(head[start:], r[start:])) for r in rows[1:] if r[start]]


def _num(v) -> float | None:
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return v
    try:
        return float(str(v).replace(" ", "").replace(",", "."))
    except (TypeError, ValueError):
        return None


def _day(v) -> str | None:
    d = to_date(v)
    return d.isoformat() if d and d.year > 2000 else None


def parse_downloads(text) -> int | None:
    """AppBrain matni: '5.2 million' → 5200000."""
    if (n := _num(text)) is not None:
        return round(n)
    m = re.match(r"\s*([\d.,]+)\s*(thousand|million|billion)?", str(text or ""), re.I)
    return round(float(m.group(1).replace(",", "")) * _UNITS.get((m.group(2) or "").lower(), 1)) if m else None


def _store_row(prefix: str, r: dict, stars: dict[int, str], total: str, avg: str, updated: str) -> dict:
    counts = {s: round(_num(r.get(c)) or 0) for s, c in stars.items()}
    return {
        f"{prefix}_holat": OK if sum(counts.values()) else NO_RATING,
        f"{prefix}_ball": _num(r.get(avg)),
        **{f"{prefix}_{s}": n for s, n in counts.items()},
        f"{prefix}_baholar": round(_num(r.get(total)) or 0) or None,
        f"{prefix}_yangilangan": _day(r.get(updated)),
    }


def read_gplay(path: Path) -> tuple[dict, dict]:
    rows, meta = {}, {}
    for r in _table(_load(path).worksheets[0]):
        if _num(r.get("Total Ratings")) is None:
            continue
        row = _store_row("gp", r, {s: f"{s}★" for s in range(1, 6)}, "Total Ratings", "Score", "Updated")
        row["gp_yuklash"] = _num(r.get("Installs (number)"))
        row["gp_versiya"] = r.get("Version")
        rows[r["SHORTNAME"].strip()] = row
        meta[r["SHORTNAME"].strip()] = {"title": r.get("Title"), "icon": r.get("Icon URL"), "developer": r.get("Developer")}
    return rows, meta


def read_appstore(path: Path) -> dict:
    return {
        r["SHORTNAME"].strip(): _store_row("as", r, {s: f"{s}_star_count" for s in range(1, 6)}, "total_ratings", "average_rating", "last_update")
        for r in _table(_load(path).worksheets[0])
        if _num(r.get("total_ratings"))
    }


def read_appbrain(path: Path) -> dict[str, int]:
    out = {}
    for r in _table(_load(path).worksheets[0]):
        n = parse_downloads(r.get("TD")) or parse_downloads(r.get("Total downloads"))
        if n:
            out[r["SHORTNAME"].strip()] = n
    return out


def read_workbook(path: Path) -> tuple[dict, dict, dict]:
    wb = _load(path)
    stars = {s: str(s) for s in range(1, 6)}
    gp, ios, meta = {}, {}, {}
    for r in _table(wb["GooglePlay"]):
        name = str(r["SHORTNAME"]).strip()
        if _num(r.get("Jami baholar")):
            gp[name] = _store_row("gp", r, stars, "Jami baholar", "O'rtacha baho", "Oxirgi yangilangan sana")
            gp[name]["gp_yuklash"] = _num(r.get("Yuklab olishlar soni"))
            meta[name] = {"title": r.get("Ilova nomi"), "icon": r.get("Logo_Url")}
    for r in _table(wb["AppStore"]):
        if _num(r.get("Jami baholar")):
            ios[str(r["SHORTNAME"]).strip()] = _store_row("as", r, stars, "Jami baholar", "O'rtacha baho", "Oxirgi yangilanish sanasi")
    return gp, ios, meta


def run(paths: Paths, day: date, known: set[str], gplay=None, appstore=None, appbrain=None, workbook=None) -> None:
    gp, ios, meta_new = {}, {}, {}
    if workbook:
        gp, ios, meta_new = read_workbook(workbook)
    if gplay:
        g, m = read_gplay(gplay)
        gp.update(g)
        meta_new.update(m)
    if appstore:
        ios.update(read_appstore(appstore))
    if appbrain:
        for name, n in read_appbrain(appbrain).items():
            if name in gp:
                gp[name]["gp_yuklash"] = n

    rows = read_snapshot(paths, day)
    names = sorted(set(gp) | set(ios))
    for name in names:
        rows[name] = {**rows.get(name, {}), **gp.get(name, {}), **ios.get(name, {}), "manba": "import"}
    write_snapshot(paths, day, rows)

    meta = load_meta(paths)
    for name, info in meta_new.items():
        # Kunlik yig'ishdan olingan yangi nom va logotip ustun turadi
        meta[name] = {**{k: str(v) for k, v in info.items() if v}, **meta.get(name, {})}
    save_meta(paths, meta)
    print(f"{day}: {len(gp)} ta Google Play, {len(ios)} ta App Store yozuvi yuklandi.")
    for name in names:
        if name not in known:
            print(f"  ogohlantirish: '{name}' config/ilovalar.xlsx ro'yxatida yo'q — reytingga kirmaydi")
