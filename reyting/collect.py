"""Kunlik yig'ish: ikkala do'kon parallel, har bir ilova alohida nazorat bilan."""

from __future__ import annotations

import random
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from . import app_store, google_play
from .config import App, Paths
from .storage import (
    ERROR, FINAL, NO_RATING, NO_URL, NOT_FOUND, OK, append_log, load_meta, read_log, read_snapshot, save_meta, snapshot_days, write_snapshot,
)


def say(msg: str) -> None:
    print(msg, flush=True)


def with_retry(fn, tries: int, pause: float):
    last: Exception | None = None
    for attempt in range(tries):
        try:
            return fn()
        except Exception as e:  # tarmoq xatosi, 429/5xx, tahlil xatosi
            last = e
            if attempt + 1 < tries:
                time.sleep(pause * (2 ** (attempt + 1)) + random.random())
    raise last  # type: ignore[misc]


def _had_ratings(history: list[dict[str, dict]], name: str, prefix: str) -> bool:
    for day in history:
        st = day.get(name, {}).get(f"{prefix}_holat")
        if st in (OK, NO_RATING):
            return st == OK
    return False


def _run_store(prefix: str, apps: list[App], key, fetch, cfg: dict, tz, history) -> dict[str, tuple[dict, dict]]:
    """Bir xil ilova ikki tashkilotda bo'lsa (SELLO), bitta so'rov yuboriladi."""
    label = {"gp": "Google Play", "as": "App Store"}[prefix]
    cache: dict[str, tuple[dict, dict]] = {}
    out: dict[str, tuple[dict, dict]] = {}
    for i, a in enumerate(apps, 1):
        k = key(a)
        if not k:
            out[a.name] = ({f"{prefix}_holat": NO_URL}, {})
            continue
        if k not in cache:
            try:
                row, meta = with_retry(lambda: fetch(a), cfg["urinishlar"], cfg["kutish_soniya"])
                if row.get(f"{prefix}_holat") == NO_RATING and _had_ratings(history, a.name, prefix):
                    raise google_play.StoreError("avval baholar bor edi, bugun ko'rinmadi")
            except Exception as e:
                row, meta = {f"{prefix}_holat": ERROR, "xato": f"{label}: {type(e).__name__}: {e}"[:200]}, {}
            row[f"{prefix}_vaqt"] = datetime.now(tz).strftime("%Y-%m-%d %H:%M")
            cache[k] = (row, meta)
            time.sleep(cfg["kutish_soniya"])
        out[a.name] = cache[k]
        row = cache[k][0]
        mark = {OK: "✓", NO_RATING: "·", NOT_FOUND: "∅", ERROR: "✗"}[row[f"{prefix}_holat"]]
        detail = row.get("xato") or f"{row.get(prefix + '_baholar') or 0:,} baho".replace(",", " ")
        say(f"  {label:<11} {i:>3}/{len(apps)} {mark} {a.name:<45.45} {detail}")
    return out


def main_run_done(paths: Paths, day: date) -> bool:
    """Shu kun tugagandan keyin (ertasi kuni 00:00 dan so'ng) to'liq yig'ish bajarilganmi?"""
    closed = f"{day + timedelta(days=1)} 00:00"
    return any(r["hisobot_kuni"] == day.isoformat() and r["rejim"] == "asosiy" and r["boshlandi"] >= closed for r in read_log(paths))


def collect(paths: Paths, settings: dict, apps: list[App], day: date, only_missing: bool = False, only: set[str] | None = None) -> bool:
    """True — yetarli foiz muvaffaqiyatli yig'ildi."""
    import requests

    cfg = settings["yigish"]
    tz = ZoneInfo(settings["umumiy"]["vaqt_mintaqasi"])
    started = datetime.now(tz)
    rows = read_snapshot(paths, day)
    if rows and all(r.get("manba") == "import" for r in rows.values()):
        say(f"{day} ma'lumoti Excel'dan yuklangan — ustidan yozilmaydi.")
        return True
    history = [read_snapshot(paths, d) for d in reversed([d for d in snapshot_days(paths) if d < day][-7:])]

    def needed(prefix: str) -> list[App]:
        chosen = [a for a in apps if not only or a.name in only]
        if not only_missing:
            return chosen
        return [a for a in chosen if rows.get(a.name, {}).get(f"{prefix}_holat") not in FINAL]

    todo = {"gp": needed("gp"), "as": needed("as")}
    say(f"Hisobot kuni: {day}  |  Google Play: {len(todo['gp'])} ta, App Store: {len(todo['as'])} ta ilova")
    if not todo["gp"] and not todo["as"]:
        say(f"{day} ma'lumotlari to'liq — qo'shimcha yig'ish kerak emas.")
        return True

    session = requests.Session()
    jobs = {
        "gp": lambda: _run_store(
            "gp", todo["gp"], lambda a: a.package,
            lambda a: google_play.fetch(a.package, country=cfg["mamlakat"], lang=cfg["til"], timeout=cfg["timeout_soniya"]),
            cfg, tz, history,
        ),
        "as": lambda: _run_store(
            "as", todo["as"], lambda a: a.store_id,
            lambda a: app_store.fetch(a.as_url, a.store_id, session=session, timeout=cfg["timeout_soniya"]),
            cfg, tz, history,
        ),
    }
    with ThreadPoolExecutor(2) as pool:
        done = {k: pool.submit(fn) for k, fn in jobs.items()}
        fetched = {k: f.result() for k, f in done.items()}

    meta = load_meta(paths)
    for prefix, result in fetched.items():
        for name, (new, info) in result.items():
            old = rows.get(name, {})
            # Kunning ikkinchi urinishi xato bersa, birinchi yaxshi natija saqlanib qoladi
            if new[f"{prefix}_holat"] == ERROR and old.get(f"{prefix}_holat") == OK:
                continue
            kept = {k: v for k, v in old.items() if not k.startswith(f"{prefix}_") and k != "xato"}
            errors = [e for e in (old.get("xato") or "").split(" | ") if e and not e.startswith({"gp": "Google Play", "as": "App Store"}[prefix])]
            if new.get("xato"):
                errors.append(new["xato"])
            rows[name] = {**kept, **new, "xato": " | ".join(errors), "manba": "yigish"}
            if info:
                meta[name] = {**meta.get(name, {}), **{k: v for k, v in info.items() if v}}

    active = {a.name for a in apps}
    rows = {n: r for n, r in rows.items() if n in active}
    path = write_snapshot(paths, day, rows)
    save_meta(paths, meta)

    stats = {}
    for prefix, has in (("gp", lambda a: a.package), ("as", lambda a: a.store_id)):
        expected = [a for a in apps if has(a) and (not only or a.name in only)]
        # 404 yoki "baho yo'q" — to'g'ri javob; faqat xatolar hisobga olinadi
        good = sum(rows.get(a.name, {}).get(f"{prefix}_holat") in FINAL for a in expected)
        stats[prefix] = (good, len(expected))
    failed = [n for n, r in rows.items() if ERROR in (r.get("gp_holat"), r.get("as_holat"))]
    append_log(paths, {
        "hisobot_kuni": day.isoformat(), "boshlandi": started.strftime("%Y-%m-%d %H:%M"), "tugadi": datetime.now(tz).strftime("%Y-%m-%d %H:%M"),
        "rejim": "qisman" if only else "qayta" if only_missing else "asosiy",
        "gp_ok": stats["gp"][0], "gp_jami": stats["gp"][1], "as_ok": stats["as"][0], "as_jami": stats["as"][1], "xatolar": "; ".join(sorted(failed)),
    })
    say(f"\nSaqlandi: {path}")
    say(f"Google Play: {stats['gp'][0]}/{stats['gp'][1]}   App Store: {stats['as'][0]}/{stats['as'][1]}")
    share = min(g / max(n, 1) * 100 for g, n in stats.values())
    if share < cfg["min_muvaffaqiyat_foiz"]:
        print(f"DIQQAT: muvaffaqiyat {share:.0f}% — chegara {cfg['min_muvaffaqiyat_foiz']}%", file=sys.stderr)
        return False
    return True
