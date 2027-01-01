"""Kunlik suratlar (snapshot) — har kun uchun bitta CSV. Git tarixida oson ko'rinadi."""

from __future__ import annotations

import csv
import json
import os
import tempfile
from datetime import date, timedelta
from pathlib import Path

from .config import Paths
from .scoring import STARS, StoreData

FIELDS = (
    ["sana", "nom", "manba"]
    + ["gp_holat", "gp_yuklash", "gp_ball"] + [f"gp_{s}" for s in STARS] + ["gp_baholar", "gp_yangilangan", "gp_versiya"]
    + ["as_holat", "as_ball"] + [f"as_{s}" for s in STARS] + ["as_baholar", "as_yangilangan", "as_versiya"]
    + ["gp_vaqt", "as_vaqt", "xato"]
)
# Holatlar
OK = "ok"                 # baholar bor
NO_RATING = "baho_yoq"    # sahifa bor, baho hali yo'q
NOT_FOUND = "topilmadi"   # do'konda sahifa yo'q (404)
ERROR = "xato"            # tarmoq / tahlil xatosi
NO_URL = "havola_yoq"
FINAL = {OK, NO_RATING, NOT_FOUND, NO_URL}


def atomic_write(path: Path, text: str) -> bool:
    """Faqat mazmun o'zgarganda yozadi (git tarixida ortiqcha commit bo'lmasligi uchun)."""
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists() and path.read_text(encoding="utf-8") == text:
        return False
    fd, tmp = tempfile.mkstemp(dir=path.parent, suffix=".tmp")
    with os.fdopen(fd, "w", encoding="utf-8", newline="") as f:
        f.write(text)
    os.chmod(tmp, 0o644)
    os.replace(tmp, path)
    return True


def snapshot_path(paths: Paths, day: date) -> Path:
    return paths.snapshots / f"{day:%Y}" / f"{day.isoformat()}.csv"


def read_snapshot(paths: Paths, day: date) -> dict[str, dict]:
    p = snapshot_path(paths, day)
    if not p.exists():
        return {}
    with open(p, encoding="utf-8", newline="") as f:
        return {r["nom"]: r for r in csv.DictReader(f)}


def write_snapshot(paths: Paths, day: date, rows: dict[str, dict]) -> Path:
    import io

    buf = io.StringIO()
    w = csv.DictWriter(buf, FIELDS, extrasaction="ignore", lineterminator="\n")
    w.writeheader()
    for name in sorted(rows):
        w.writerow({**{k: "" for k in FIELDS}, **{k: ("" if v is None else v) for k, v in rows[name].items()}, "sana": day.isoformat(), "nom": name})
    p = snapshot_path(paths, day)
    atomic_write(p, buf.getvalue())
    return p


def snapshot_days(paths: Paths) -> list[date]:
    return sorted(date.fromisoformat(p.stem) for p in paths.snapshots.glob("*/????-??-??.csv"))


def _int(v) -> int | None:
    return int(float(v)) if v not in (None, "") else None


def store_data(row: dict, prefix: str) -> StoreData | None:
    if not row or row.get(f"{prefix}_holat") != OK:
        return None
    return StoreData(
        counts={s: _int(row.get(f"{prefix}_{s}")) or 0 for s in STARS},
        total=_int(row.get(f"{prefix}_baholar")),
        installs=_int(row.get("gp_yuklash")) if prefix == "gp" else None,
    )


class History:
    """Suratlarni o'qiydi va bir kunlik uzilishlarni oxirgi yaxshi ma'lumot bilan to'ldiradi."""

    def __init__(self, paths: Paths, max_stale: int):
        self.paths, self.max_stale = paths, max_stale
        self._cache: dict[date, dict[str, dict]] = {}

    def day(self, d: date) -> dict[str, dict]:
        if d not in self._cache:
            self._cache[d] = read_snapshot(self.paths, d)
        return self._cache[d]

    def store(self, d: date, name: str, prefix: str) -> tuple[StoreData | None, dict, date | None, str]:
        """(ma'lumot, xom qator, ma'lumot sanasi, bugungi holat) qaytaradi."""
        row = self.day(d).get(name, {})
        status = row.get(f"{prefix}_holat") or ERROR
        if status in (OK, NO_URL):
            return store_data(row, prefix), row, d, status
        for back in range(1, self.max_stale + 1):
            prev_day = d - timedelta(days=back)
            prev = self.day(prev_day).get(name)
            if prev and prev.get(f"{prefix}_holat") == OK:
                return store_data(prev, prefix), prev, prev_day, status
        return None, row, None, status


def load_meta(paths: Paths) -> dict:
    return json.loads(paths.meta.read_text(encoding="utf-8")) if paths.meta.exists() else {}


def save_meta(paths: Paths, meta: dict) -> None:
    atomic_write(paths.meta, json.dumps(meta, ensure_ascii=False, indent=1, sort_keys=True) + "\n")


def append_log(paths: Paths, entry: dict) -> None:
    cols = ["hisobot_kuni", "boshlandi", "tugadi", "rejim", "gp_ok", "gp_jami", "as_ok", "as_jami", "xatolar"]
    paths.log.parent.mkdir(parents=True, exist_ok=True)
    new = not paths.log.exists()
    with open(paths.log, "a", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, cols, lineterminator="\n")
        if new:
            w.writeheader()
        w.writerow({c: entry.get(c, "") for c in cols})


def read_log(paths: Paths, last: int = 30) -> list[dict]:
    if not paths.log.exists():
        return []
    with open(paths.log, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))[-last:]


