"""Suratlardan reytinglarni hisoblab, dashboard uchun ma'lumot fayllarini tayyorlaydi.

docs/data/umumiy.js       — ilovalar, sanalar, barcha kunlar bo'yicha yakuniy ballar
docs/data/kun/<sana>.js   — bitta kunning to'liq tafsiloti

Fayllar .js ko'rinishida, chunki dashboard internetdan ham, kompyuterdagi fayldan ham ochilishi kerak.
"""

from __future__ import annotations

import base64
import json
import re
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from . import nashr
from .config import SECTORS, App, Paths, validate_apps
from .scoring import SCALE, STARS, AppInput, rank_desc, score_sector
from .storage import ERROR, NOT_FOUND, History, atomic_write, load_meta, read_log, snapshot_days


def _r(x: float | None, n: int = 2):
    return None if x is None else round(x, n)


def _num(v):
    return None if v in (None, "") else (float(v) if "." in str(v) else int(v))


def _store_json(row: dict, prefix: str, result, src: date | None, day: date) -> dict | None:
    if result is None:
        return None
    out = {
        "s": _r(result.score), "v": _r(result.vertical), "h": _r(result.horizontal),
        "avg": _num(row.get(f"{prefix}_ball")), "n": _num(row.get(f"{prefix}_baholar")),
        "c": [_num(row.get(f"{prefix}_{s}")) or 0 for s in STARS],
        "upd": row.get(f"{prefix}_yangilangan") or None, "ver": row.get(f"{prefix}_versiya") or None,
    }
    if prefix == "gp":
        out["inst"] = _num(row.get("gp_yuklash"))
    if src and src != day:
        out["eski"] = src.isoformat()
    return out


def compute_day(day: date, apps: list[App], hist: History, m: dict) -> dict:
    """Bir kun uchun barcha sektorlar reytingi.

    Yashirilgan ilova hisobda qatnashadi (shuning uchun boshqalarning bali o'zgarmaydi),
    lekin natijaga chiqmaydi va o'rinlar usiz, uzilishsiz beriladi."""
    hidden = {a.name for a in apps if a.hidden}
    inputs: dict[str, tuple] = {}
    by_sector: dict[str, list[AppInput]] = {}
    for a in apps:
        gp, gp_row, gp_src, gp_st = hist.store(day, a.name, "gp")
        ios, as_row, as_src, as_st = hist.store(day, a.name, "as")
        inputs[a.name] = (gp_row, gp_src, gp_st, as_row, as_src, as_st)
        by_sector.setdefault(a.sector, []).append(AppInput(a.name, a.released, gp, ios))

    out: dict[str, dict] = {}
    for sector_apps in by_sector.values():
        shown = [r for r in score_sector(sector_apps, day, m) if r.name not in hidden]
        for r, place in zip(shown, rank_desc([r.final for r in shown])):
            gp_row, gp_src, _, as_row, as_src, _ = inputs[r.name]
            u = r.activity
            out[r.name] = {
                "f": _r(r.final, 4), "r": place, "g": r.grade,
                "gp": _store_json(gp_row, "gp", r.gp, gp_src, day),
                "as": _store_json(as_row, "as", r.ios, as_src, day),
                "u": {"s": _r(u.score), "a": _r(u.age), "i": _r(u.installs), "n": _r(u.ratings), "p": _r(u.share),
                      "d": u.days, "ipd": _r(u.installs_per_day, 1), "rpd": _r(u.ratings_per_day)},
            }
    missing = {}
    for a in apps:
        if a.name not in out and not a.hidden:
            _, _, gp_st, _, _, as_st = inputs[a.name]
            missing[a.name] = [gp_st if a.package else "havola_yoq", as_st if a.store_id else "havola_yoq"]
    source = {hist.day(day).get(n, {}).get("manba") for n in out}
    return {"sana": day.isoformat(), "manba": "import" if source <= {"import", None} else "yigish", "ilovalar": out, "yoq": missing}


def _js(call: str, payload, *head: str) -> str:
    args = [json.dumps(h) for h in head] + [json.dumps(payload, ensure_ascii=False, separators=(",", ":"))]
    return f"{call}({','.join(args)});\n"


def build(paths: Paths, settings: dict, apps: list[App]) -> dict:
    """Barcha kunlarni qayta hisoblaydi (natija bir xil bo'lsa, fayllarga tegmaydi)."""
    hist = History(paths, settings["umumiy"]["max_eskirish_kun"])
    snapshots = set(snapshot_days(paths))
    archive = {d: rows for d, rows in nashr.load(paths).items() if d not in snapshots}
    days = sorted(snapshots | set(archive))
    everyone, apps = apps, [a for a in apps if not a.hidden]  # dashboardga faqat ko'rinadiganlari chiqadi
    known = {a.name for a in apps}
    meta = load_meta(paths)
    data = paths.docs / "data"
    (data / "kun").mkdir(parents=True, exist_ok=True)

    finals: dict[str, list] = {a.name: [] for a in apps}
    sources = []
    for d in days:
        if d in archive:
            last = nashr.day_json(d, archive[d], known, settings["metodika"]["shkala_qadami"])
        else:
            last = compute_day(d, everyone, hist, settings["metodika"])
        atomic_write(data / "kun" / f"{d.isoformat()}.js", _js("REYTING.kun", last, d.isoformat()))
        sources.append(last["manba"])
        for a in apps:
            r = last["ilovalar"].get(a.name)
            finals[a.name].append(_r(r["f"]) if r else None)
    keep = {f"{d.isoformat()}.js" for d in days}
    for f in (data / "kun").glob("*.js"):
        if f.name not in keep:
            f.unlink()

    tz = ZoneInfo(settings["umumiy"]["vaqt_mintaqasi"])
    log = read_log(paths)
    secret = {a.name for a in everyone if a.hidden}
    for entry in log:
        entry["xatolar"] = "; ".join(n for n in entry["xatolar"].split("; ") if n not in secret)
    warnings = validate_apps(apps, datetime.now(tz).date())
    if snapshots:
        errors = hist.day(max(snapshots))
        for a in apps:
            row = errors.get(a.name, {})
            for prefix, store, has in (("gp", "Google Play", a.package), ("as", "App Store", a.store_id)):
                st = row.get(f"{prefix}_holat")
                if has and st == NOT_FOUND:
                    warnings.append({"k": "topilmadi", "n": a.name, "v": store})
                elif has and st == ERROR:
                    warnings.append({"k": "xato", "n": a.name, "v": store})
    overview = {
        "yangilangan": log[-1]["tugadi"] if log else None,
        "sektorlar": [{"id": k, **v} for k, v in SECTORS.items() if any(a.sector == k for a in apps)],
        "shkala": [{"k": g, "uz": uz, "ru": ru, "en": en} for g, uz, ru, en in SCALE],
        "qadam": settings["metodika"]["shkala_qadami"],
        "metodika": settings["metodika"],
        "ilovalar": {
            a.name: {
                "s": a.sector, "t": meta.get(a.name, {}).get("title") or meta.get(a.name, {}).get("as_title"),
                "i": meta.get(a.name, {}).get("icon"), "gp": a.gp_url, "as": a.as_url,
                "ch": a.released.isoformat() if a.released else None,
            } for a in apps
        },
        "sanalar": [d.isoformat() for d in days],
        "manbalar": sources,
        "ballar": finals,
        "jurnal": log,
        "ogohlantirishlar": warnings,
    }
    atomic_write(data / "umumiy.js", _js("REYTING.umumiy", overview))
    return overview


def standalone(paths: Paths, target: Path) -> Path:
    """Hammasi bitta HTML faylda — email orqali yuborish yoki internetsiz ko'rish uchun."""
    docs = paths.docs
    html = (docs / "index.html").read_text(encoding="utf-8")
    css = (docs / "assets" / "style.css").read_text(encoding="utf-8")
    css = re.sub(
        r"url\(([^)]+\.woff2)\)",
        lambda m: "url(data:font/woff2;base64," + base64.b64encode((docs / "assets" / m.group(1).strip("'\"")).read_bytes()).decode() + ")",
        css,
    )
    days = "".join(p.read_text(encoding="utf-8") for p in sorted((docs / "data" / "kun").glob("*.js")))
    safe = lambda js: js.replace("</", "<\\/")  # noqa: E731 — </script> matni skriptni uzib qo'ymasligi uchun
    html = re.sub(r'<link rel="stylesheet"[^>]*>', lambda _: f"<style>{css}</style>", html)
    html = re.sub(
        r'<script src="(assets/[\w.]+)"></script>',
        lambda m: f"<script>{safe((docs / m.group(1)).read_text(encoding='utf-8'))}</script>", html,
    )
    html = html.replace('<script src="data/umumiy.js"></script>', f"<script>{safe(days)}{safe((docs / 'data' / 'umumiy.js').read_text(encoding='utf-8'))}</script>")
    logo = "data:image/svg+xml;base64," + base64.b64encode((docs / "assets" / "logo.svg").read_bytes()).decode()
    html = html.replace("assets/logo.svg", logo).replace("assets/belgi.svg", logo)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(html, encoding="utf-8")
    return target
