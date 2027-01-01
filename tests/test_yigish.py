import json
from datetime import date, datetime, timezone

import pytest

from reyting import app_store, collect as col, google_play
from reyting.config import App, Paths, load_apps, load_settings, report_day
from reyting.importer import parse_downloads
from reyting.storage import History, read_snapshot, write_snapshot

SETTINGS = load_settings(Paths())


# ── Sana ────────────────────────────────────────────────────
@pytest.mark.parametrize("utc,kun", [
    ("2027-01-01T19:01", date(2027, 1, 1)),   # 02.01 00:01 Toshkent → 01-yanvar
    ("2027-01-02T19:01", date(2027, 1, 2)),   # 03.01 00:01 → 02-yanvar
    ("2027-01-02T05:40", date(2027, 1, 1)),   # 02.01 10:40 — GitHub kechiktirgan, baribir 01-yanvar
    ("2027-01-31T19:01", date(2027, 1, 31)),  # 01.02 00:01 → oy yakuni
    ("2027-12-31T19:01", date(2027, 12, 31)), # 01.01.2028 00:01 → yil yakuni
])
def test_hisobot_kuni(utc, kun):
    assert report_day(SETTINGS, datetime.fromisoformat(utc).replace(tzinfo=timezone.utc)) == kun


# ── App Store ───────────────────────────────────────────────
@pytest.mark.parametrize("matn,son", [
    ("17K Ratings", 17000), ("1.2K Ratings", 1200), ("116K Ratings", 116000), ("1.1M Ratings", 1100000), ("38 Ratings", 38),
    ("1,234 Ratings", 1234), ("1 Rating", 1), ("Оценок: 1,9 тыс.", 1900), ("2,3\u00a0млн оценок", 2300000), ("", None), (None, None),
])
def test_baholar_soni(matn, son):
    assert app_store.parse_count(matn) == son


HEAD = (
    '<title>\u200eMilliy App - App Store</title><h2>Version History</h2><time datetime="2023-09-11T10:00:00Z">sharh</time>'
    '<h4>Version 3.2.29</h4><time datetime="2026-12-31">'
)


def test_appstore_html():
    page = HEAD + '<div data-testid="amp-rating__average-rating" class="x">4.6</div><div data-testid="amp-rating__rating-count-text">17K Ratings</div>' + "".join(
        f'<div style="width: {p}%" data-testid="star-row-{s}"></div>' for s, p in ((5, 86), (4, 2), (3, 1), (2, 1), (1, 9)))
    row, meta = app_store.parse(page)
    assert (row["as_holat"], row["as_baholar"], row["as_5"], row["as_1"], row["as_ball"]) == ("ok", 17000, 14620, 1530, 4.6)
    assert row["as_yangilangan"] == "2026-12-31" and row["as_versiya"] == "3.2.29" and meta["as_title"] == "Milliy App"


@pytest.mark.parametrize("counts", [[80, 10, 5, 2, 3], [3, 2, 5, 10, 80]])
def test_appstore_json_tartibi(counts):
    data = {"a": [{"productId": "1", "ratingAverage": 4.62, "totalNumberOfRatings": 100, "ratingCounts": counts}]}
    row, _ = app_store.parse(HEAD + f'<script type="application/json" id="d">{json.dumps(data)}</script>', "1")
    assert (row["as_5"], row["as_1"], row["as_baholar"]) == (80, 3, 100)


def test_appstore_notanish_sahifa_xato_beradi():
    with pytest.raises(google_play.StoreError):
        app_store.parse(HEAD + "<p>boshqa narsa</p>")


# ── Google Play ─────────────────────────────────────────────
def test_google_play():
    row, meta = google_play.parse({"title": "X", "histogram": [5, 4, 3, 2, 1], "score": 2.33333, "ratings": 16, "realInstalls": 1234, "installs": "1,000+", "updated": 1767139200, "version": "1.0"})
    assert (row["gp_1"], row["gp_5"], row["gp_baholar"], row["gp_yuklash"], row["gp_yangilangan"]) == (5, 1, 16, 1234, "2025-12-31")
    assert google_play.parse({"title": "X", "histogram": [0] * 5})[0]["gp_holat"] == "baho_yoq"
    with pytest.raises(google_play.StoreError):
        google_play.parse({"title": None})


def test_appbrain_matni():
    assert [parse_downloads(x) for x in ("5.2 million", "800 thousand", "1.2 billion", 5200000, None)] == [5200000, 800000, 1200000000, 5200000, None]


# ── To'liq jarayon ──────────────────────────────────────────
APPS = [
    App("BIR", "BANK", "https://play.google.com/store/apps/details?id=a.b&hl=uz", "https://apps.apple.com/uz/app/x/id11", date(2020, 1, 1)),
    App("IKKI", "BANK", "https://play.google.com/store/apps/details?id=c.d", None, date(2021, 1, 1)),
]


def _ok(n):
    return {"gp_holat": "ok", "gp_yuklash": 1000, "gp_ball": 4.0, "gp_5": n, "gp_4": 1, "gp_3": 1, "gp_2": 1, "gp_1": 1, "gp_baholar": n + 4}


@pytest.fixture
def env(tmp_path, monkeypatch):
    s = {**SETTINGS, "yigish": {**SETTINGS["yigish"], "kutish_soniya": 0, "urinishlar": 2}}
    monkeypatch.setattr(col.time, "sleep", lambda *_: None)
    monkeypatch.setattr(app_store, "fetch", lambda *a, **k: ({"as_holat": "ok", "as_ball": 5, "as_5": 3, "as_4": 0, "as_3": 0, "as_2": 0, "as_1": 0, "as_baholar": 3}, {"as_title": "Bir"}))
    return Paths(tmp_path), s


def test_xato_bolsa_eski_qiymat_olinadi_va_qayta_yigiladi(env, monkeypatch):
    paths, s = env
    d1, d2 = date(2026, 12, 30), date(2026, 12, 31)
    monkeypatch.setattr(google_play, "fetch", lambda p, **k: (_ok(10), {"title": p}))
    assert col.collect(paths, s, APPS, d1)

    def flaky(p, **k):
        if p == "c.d":
            raise OSError("uzildi")
        return _ok(20), {"title": p}

    monkeypatch.setattr(google_play, "fetch", flaky)
    assert not col.collect(paths, s, APPS, d2)  # 1/2 = 50% < 80% → ish xato deb belgilanadi
    snap = read_snapshot(paths, d2)
    assert snap["IKKI"]["gp_holat"] == "xato" and "uzildi" in snap["IKKI"]["xato"]

    data, _, src, _ = History(paths, 7).store(d2, "IKKI", "gp")
    assert src == d1 and data.counts[5] == 10

    calls = []
    monkeypatch.setattr(google_play, "fetch", lambda p, **k: calls.append(p) or (_ok(30), {"title": p}))
    assert col.collect(paths, s, APPS, d2, only_missing=True)
    assert calls == ["c.d"]  # faqat yig'ilmay qolgani
    snap = read_snapshot(paths, d2)
    assert (snap["BIR"]["gp_5"], snap["IKKI"]["gp_5"], snap["IKKI"]["xato"]) == ("20", "30", "")


def test_asosiy_yigish_otib_ketsa_keyingisi_toliq_yigadi(tmp_path):
    from reyting.storage import append_log

    paths, day = Paths(tmp_path), date(2027, 1, 1)
    yoz = lambda t, r="asosiy": append_log(paths, {"hisobot_kuni": "2027-01-01", "boshlandi": t, "rejim": r})  # noqa: E731
    assert not col.main_run_done(paths, day)
    yoz("2027-01-01 21:28")  # kun hali tugamagan edi — hisobga olinmaydi
    yoz("2027-01-02 00:31", "qayta")
    assert not col.main_run_done(paths, day)
    yoz("2027-01-02 01:41")  # kun tugagandan keyingi to'liq yig'ish
    assert col.main_run_done(paths, day)


def test_exceldan_yuklangan_kun_ustidan_yozilmaydi(env, monkeypatch):
    paths, s = env
    day = date(2026, 12, 31)
    write_snapshot(paths, day, {"BIR": {**_ok(7), "manba": "import"}})
    monkeypatch.setattr(google_play, "fetch", lambda *a, **k: pytest.fail("yig'ish boshlanmasligi kerak"))
    assert col.collect(paths, s, APPS, day)
    assert read_snapshot(paths, day)["BIR"]["gp_5"] == "7"


def test_yashirin_ilova_yigiladi_lekin_dashboardga_chiqmaydi(env, monkeypatch):
    from dataclasses import replace

    from reyting.build import build

    paths, s = env
    monkeypatch.setattr(google_play, "fetch", lambda p, **k: (_ok(10 if p == "a.b" else 500 if p == "c.d" else 3), {"title": p}))
    apps = [*APPS, App("UCH", "BANK", "https://play.google.com/store/apps/details?id=e.f", None, date(2022, 1, 1))]
    day = date(2027, 1, 1)
    col.collect(paths, s, apps, day)
    ochiq = build(paths, s, apps)["ballar"]
    berk = [replace(a, hidden=a.name == "IKKI") for a in apps]
    col.collect(paths, s, berk, day)
    assert read_snapshot(paths, day)["IKKI"]["gp_5"] == "500"  # yig'ilyapti
    o = build(paths, s, berk)
    files = "".join(p.read_text(encoding="utf-8") for p in (paths.docs / "data").rglob("*.js"))
    assert "IKKI" not in files and "IKKI" not in o["ballar"]
    assert o["ballar"]["BIR"] == ochiq["BIR"] and o["ballar"]["UCH"] == ochiq["UCH"]  # boshqalarning bali o'zgarmaydi
    text = (paths.docs / "data" / "kun" / "2027-01-01.js").read_text(encoding="utf-8")
    assert sorted(r["r"] for r in json.loads(text[text.index("{") : text.rindex("}") + 1])["ilovalar"].values()) == [1, 2]


def test_baholar_birdan_yoqolsa_xato_deb_qaraladi(env, monkeypatch):
    paths, s = env
    monkeypatch.setattr(google_play, "fetch", lambda p, **k: (_ok(10), {}))
    col.collect(paths, s, APPS, date(2026, 12, 30))
    monkeypatch.setattr(google_play, "fetch", lambda p, **k: ({"gp_holat": "baho_yoq"}, {}))
    col.collect(paths, s, APPS, date(2026, 12, 31))
    assert read_snapshot(paths, date(2026, 12, 31))["BIR"]["gp_holat"] == "xato"


def test_eskirish_chegarasi(tmp_path):
    paths = Paths(tmp_path)
    write_snapshot(paths, date(2026, 12, 1), {"BIR": _ok(5)})
    write_snapshot(paths, date(2026, 12, 20), {"BIR": {"gp_holat": "xato"}})
    assert History(paths, 7).store(date(2026, 12, 20), "BIR", "gp")[0] is None


def test_royxat_toliq():
    apps = load_apps(Paths())
    assert len(apps) >= 77 and {a.sector for a in apps} == {"BANK", "PAYMENT ORGANIZATION", "MARKET PLACE", "INSURANCE"}
    assert all(a.package or a.store_id for a in apps)
