"""App Store: ilova sahifasidan baholar taqsimotini oladi.

Manbalar (ketma-ket sinab ko'riladi):
  1. sahifa ichidagi JSON (aniq sonlar);
  2. HTML belgilar (17K Ratings, 86% …) — avvalgi skriptdagi usul, zaxira sifatida.
"""

from __future__ import annotations

import html as html_lib
import json
import re

from .google_play import StoreError
from .storage import NO_RATING, NOT_FOUND, OK

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept-Language": "en-US,en;q=0.9",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
}
_MULT = {"K": 1e3, "M": 1e6, "B": 1e9, "ТЫС": 1e3, "МЛН": 1e6, "MING": 1e3, "MLN": 1e6}


def parse_count(text: str | None) -> int | None:
    """'17K Ratings' → 17000, '1,234 Ratings' → 1234, '1,9 тыс. оценок' → 1900."""
    if not text:
        return None
    t = html_lib.unescape(text).replace("\u00a0", " ").replace("\u202f", " ").upper()
    m = re.search(r"(\d[\d.,\s]*)\s*(K|M|B|ТЫС|МЛН|MING|MLN)?(?![A-ZА-Я])", t)
    if not m:
        return None
    num, unit = m.group(1).strip(), m.group(2)
    if unit:
        return round(float(re.sub(r"\s", "", num).replace(",", ".").rstrip(".")) * _MULT[unit])
    digits = re.sub(r"\D", "", num)
    return int(digits) if digits else None


def _walk(node):
    if isinstance(node, dict):
        yield node
        for v in node.values():
            yield from _walk(v)
    elif isinstance(node, list):
        for v in node:
            yield from _walk(v)


def _from_json(page: str, store_id: str | None) -> dict | None:
    """Sahifa ichidagi JSON'dan {avg, total, counts}."""
    for block in re.findall(r'<script[^>]*type="(?:application/json|fastboot/shoebox)"[^>]*>(.*?)</script>', page, re.S):
        try:
            data = json.loads(block)
        except ValueError:
            continue
        for node in _walk(data):
            counts = node.get("ratingCounts") or node.get("ratingCountList")
            total = node.get("totalNumberOfRatings") or node.get("ratingCount")
            if not (isinstance(counts, list) and len(counts) == 5 and total and sum(counts)):
                continue
            pid = str(node.get("productId") or "")
            if store_id and pid and pid != store_id:
                continue
            avg = node.get("ratingAverage") or node.get("value")
            by_star = _orient(counts, avg)
            return {"avg": avg, "total": int(total), "counts": by_star, "aniq": True}
    return None


def _orient(counts: list, avg) -> dict[int, int]:
    """Ro'yxat 5★→1★ yoki 1★→5★ tartibida bo'lishi mumkin — o'rtacha bahoga yaqinini tanlaymiz."""
    down = dict(zip((5, 4, 3, 2, 1), (int(c) for c in counts)))
    up = dict(zip((1, 2, 3, 4, 5), (int(c) for c in counts)))
    if not avg:
        return down

    def gap(c: dict[int, int]) -> float:
        return abs(sum(s * n for s, n in c.items()) / sum(c.values()) - float(avg))

    return down if gap(down) <= gap(up) else up


def _from_html(page: str) -> dict | None:
    """Sahifada ko'rinadigan matn va foizlar (avvalgi skript usuli)."""
    m = re.search(r'data-testid="amp-rating__rating-count-text"[^>]*>([^<]+)<', page, re.I) or re.search(
        r'class="[^"]*multiline-clamp__text[^"]*"[^>]*>([\d.,KMkm\s]*\s*Ratings?)<', page, re.I
    )
    total = parse_count(m.group(1)) if m else None
    m = re.search(r'data-testid="amp-rating__average-rating"[^>]*>\s*([\d.,]+)\s*<', page) or re.search(
        r'class="[^"]*text-container[^"]*"[^>]*aria-hidden="true"[^>]*>([\d.,]+)</span>', page
    )
    avg = float(m.group(1).replace(",", ".")) if m else None
    pairs = [(int(s), int(p)) for p, s in re.findall(r'style="width:\s*(\d+)%;?"\s*data-testid="star-row-(\d)"', page, re.I)]
    if not pairs:
        pairs = [(int(s), int(p)) for s, p in re.findall(r'aria-label="(\d)\s+star[^"]*,\s*(\d+)%', page, re.I)]
    percents = {s: p for s, p in pairs if 1 <= s <= 5}
    if not total or not percents:
        return None
    return {"avg": avg, "total": total, "counts": {s: round(total * percents.get(s, 0) / 100) for s in (5, 4, 3, 2, 1)}, "aniq": False}


def parse(page: str, store_id: str | None = None) -> tuple[dict, dict]:
    title = re.search(r'<meta property="og:title" content="([^"]*)"', page) or re.search(r"<title>([^<]*)</title>", page)
    if not title:
        raise StoreError("App Store sahifasi tahlil qilinmadi (title yo'q)")
    # Sharhlar sanasi "2023-09-11T10:00:00Z" ko'rinishida, versiya sanasi esa faqat "2026-12-30"
    updated = re.search(r'<time\b[^>]*\bdatetime="(\d{4}-\d{2}-\d{2})"', page)
    version = re.search(r">\s*Version\s+(\d[\w.\-]*)\s*<", page)
    row = {
        "as_yangilangan": updated.group(1) if updated else None,
        "as_versiya": version.group(1) if version else None,
    }
    found = _from_json(page, store_id) or _from_html(page)
    if found:
        row.update(
            as_holat=OK,
            as_ball=round(float(found["avg"]), 4) if found["avg"] else None,
            as_baholar=found["total"],
            **{f"as_{s}": n for s, n in found["counts"].items()},
        )
    elif re.search(r"not(?:\s|&nbsp;)+(?:received\s+)?enough\s+ratings|no ratings|hasn.t received enough", page, re.I):
        row["as_holat"] = NO_RATING
    else:
        raise StoreError("App Store: baholar bloki topilmadi (sahifa tuzilishi o'zgargan bo'lishi mumkin)")
    name = html_lib.unescape(title.group(1)).replace("\u200e", "")
    name = re.sub(r"\s*(?:-\s*|on the\s+|в\s+)App\s*Store.*$", "", name).strip()
    return row, {"as_title": name}


def fetch(url: str, store_id: str, *, session, timeout: float) -> tuple[dict, dict]:
    res = session.get(url, headers=HEADERS, timeout=timeout)
    if res.status_code == 404:
        return {"as_holat": NOT_FOUND}, {}
    res.raise_for_status()
    res.encoding = "utf-8"
    return parse(res.text, store_id)
