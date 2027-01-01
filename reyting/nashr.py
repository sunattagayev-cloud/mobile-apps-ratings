"""Avval e'lon qilingan oylik reytinglar arxivi (Bank-apps-rating saytidagi bank_apps_database.json).

Bu yerda ballar qayta hisoblanmaydi: e'lon qilingan natija qanday bo'lsa, shunday ko'rsatiladi.
Xuddi shu sana uchun xom surat (data/snapshots) bo'lsa, surat ustun turadi.
"""

from __future__ import annotations

import calendar
import csv
import io
import json
import re
from datetime import date
from pathlib import Path

from .config import Paths
from .scoring import STARS, grade_index, rank_desc
from .storage import atomic_write

FIELDS = (
    ["sana", "nom", "yakuniy"]
    + ["gp_ball", "gp_vertikal", "gp_gorizontal"] + [f"gp_{s}" for s in STARS]
    + ["as_ball", "as_vertikal", "as_gorizontal"] + [f"as_{s}" for s in STARS]
    + ["faollik", "f_yosh", "f_yuklash", "f_baholar", "f_ulush"]
)


def archive_path(paths: Paths) -> Path:
    return paths.root / "data" / "nashr" / "oylik.csv"


def month_end(period: str) -> date:
    y, m = (int(x) for x in re.split(r"[_\-]", period)[:2])
    return date(y, m, calendar.monthrange(y, m)[1])


def import_json(paths: Paths, source: Path) -> int:
    """bank_apps_database.json → data/nashr/oylik.csv"""
    raw = json.loads(re.sub(r":\s*NaN", ": null", source.read_text(encoding="utf-8")))
    by_key = lambda table: {(r["Davr"], r["Bank nomi"].strip()): r for r in raw.get(table, [])}  # noqa: E731
    gp, ios, act = by_key("Play Market"), by_key("App Store"), by_key("Ilovalar faolligi")
    buf = io.StringIO()
    w = csv.DictWriter(buf, FIELDS, lineterminator="\n")
    w.writeheader()
    count = 0
    for (period, name), r in sorted(by_key("Yakuniy natija").items()):
        if not r.get("Yakuniy ball"):
            continue
        row = {"sana": month_end(period).isoformat(), "nom": name, "yakuniy": r["Yakuniy ball"], "faollik": r.get("Faollik")}
        for prefix, table, score in (("gp", gp, "Google Play"), ("as", ios, "App Store")):
            s = table.get((period, name))
            if s and r.get(score) and any(s.get(str(x)) for x in STARS):
                row.update({f"{prefix}_ball": r[score], f"{prefix}_vertikal": s.get("Vertikal baho"), f"{prefix}_gorizontal": s.get("Gorizontal baho")})
                row.update({f"{prefix}_{x}": int(s.get(str(x)) or 0) for x in STARS})
        if a := act.get((period, name)):
            row.update(
                f_yosh=a.get("Ilova yoshi bo'yicha ball"), f_yuklash=a.get("Yuklanishlar soni bo'yicha ball"),
                f_baholar=a.get("Kunlik izohlar soni bo'yicha ball"), f_ulush=a.get("Izohlar salmog'i bo'yicha ball"),
            )
        w.writerow({k: ("" if row.get(k) is None else row[k]) for k in FIELDS})
        count += 1
    atomic_write(archive_path(paths), buf.getvalue())
    return count


def load(paths: Paths) -> dict[date, dict[str, dict]]:
    p = archive_path(paths)
    out: dict[date, dict[str, dict]] = {}
    if p.exists():
        with open(p, encoding="utf-8", newline="") as f:
            for r in csv.DictReader(f):
                out.setdefault(date.fromisoformat(r["sana"]), {})[r["nom"]] = r
    return out


def day_json(day: date, rows: dict[str, dict], known: set[str], step: float) -> dict:
    """Dashboard formatidagi kun: build.compute_day() natijasi bilan bir xil tuzilish."""
    num = lambda v: None if v in (None, "") else float(v)  # noqa: E731
    rows = {n: r for n, r in rows.items() if n in known}

    def store(r: dict, p: str) -> dict | None:
        if num(r[f"{p}_ball"]) is None:
            return None
        counts = [int(r[f"{p}_{s}"] or 0) for s in STARS]
        total = sum(counts)
        return {
            "s": num(r[f"{p}_ball"]), "v": num(r[f"{p}_vertikal"]), "h": num(r[f"{p}_gorizontal"]),
            "avg": round(sum(s * c for s, c in zip(STARS, counts)) / total, 2), "n": total, "c": counts,
        }

    names = list(rows)
    places = rank_desc([float(rows[n]["yakuniy"]) for n in names])
    apps = {}
    for place, n in sorted(zip(places, names)):
        r, f = rows[n], float(rows[n]["yakuniy"])
        apps[n] = {
            "f": f, "r": place, "g": grade_index(f, step), "gp": store(r, "gp"), "as": store(r, "as"),
            "u": {"s": num(r["faollik"]), "a": num(r["f_yosh"]), "i": num(r["f_yuklash"]), "n": num(r["f_baholar"]), "p": num(r["f_ulush"])},
        }
    return {"sana": day.isoformat(), "manba": "nashr", "ilovalar": apps, "yoq": {}}
