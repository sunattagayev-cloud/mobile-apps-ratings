import json
from datetime import date

from reyting import nashr
from reyting.build import build
from reyting.config import App, Paths, load_settings
from reyting.storage import write_snapshot

REC = {"Davr": "2026_11", "Bank nomi": "BIR"}
DB = {
    "Play Market": [{**REC, "1": 1, "2": 0, "3": 0, "4": 0, "5": 9, "Gorizontal baho": 92.0, "Vertikal baho": 80.0, "Yakuniy ball": 86.0}],
    "App Store": [],
    "Ilovalar faolligi": [],
    "Yakuniy natija": [
        {**REC, "Google Play": 86.0, "App Store": None, "Faollik": 90.0, "Yakuniy ball": 86.4},
        {"Davr": "2026_11", "Bank nomi": "IKKI", "Google Play": None, "App Store": None, "Faollik": None, "Yakuniy ball": 47.9},
        {"Davr": "2026_12", "Bank nomi": "BIR", "Google Play": 86.0, "App Store": None, "Faollik": 90.0, "Yakuniy ball": 99.9},
    ],
}
APPS = [App("BIR", "BANK", "https://play.google.com/store/apps/details?id=a.b", None, date(2020, 1, 1)), App("IKKI", "BANK", None, None, None)]


def test_arxiv_ozgarishsiz_chiqadi_va_surat_ustun_turadi(tmp_path):
    src = tmp_path / "db.json"
    src.write_text(json.dumps(DB).replace("null", "NaN"), encoding="utf-8")  # eski fayl NaN yozadi
    paths = Paths(tmp_path)
    assert nashr.import_json(paths, src) == 3
    write_snapshot(paths, date(2026, 12, 31), {"BIR": {"gp_holat": "ok", "gp_yuklash": 10, "gp_5": 5, "gp_4": 1, "gp_3": 1, "gp_2": 1, "gp_1": 1, "gp_baholar": 9}})
    o = build(paths, load_settings(Paths()), APPS)
    assert o["sanalar"] == ["2026-11-30", "2026-12-31"] and o["manbalar"][0] == "nashr"
    assert o["ballar"]["BIR"][0] == 86.4 and o["ballar"]["BIR"][1] != 99.9
    assert o["ballar"]["IKKI"] == [47.9, None]
    text = (paths.docs / "data" / "kun" / "2026-11-30.js").read_text(encoding="utf-8")
    day = json.loads(text[text.index("{") : text.rindex("}") + 1])
    assert [day["ilovalar"][n]["r"] for n in ("BIR", "IKKI")] == [1, 2]
    assert day["ilovalar"]["IKKI"]["g"] == 9 and day["ilovalar"]["BIR"]["gp"]["avg"] == 4.6


def test_oy_oxiri():
    assert nashr.month_end("2028_02") == date(2028, 2, 29)
