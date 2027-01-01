"""Rasmiy Excel bilan solishtirish.

Repo ochiq bo'lgani uchun Excel fayl bu yerda saqlanmaydi. Tekshirish uchun:
    REYTING_ETALON=/yo'l/Bank_mobile_apps_2026_12.xlsx python -m pytest
"""

import os
import warnings
from datetime import date
from pathlib import Path

import pytest

from reyting.config import Paths, load_settings
from reyting.scoring import SCALE, AppInput, StoreData, score_sector

ETALON = os.environ.get("REYTING_ETALON")
pytestmark = pytest.mark.skipif(not ETALON, reason="REYTING_ETALON ko'rsatilmagan")


def _sheets():
    from openpyxl import load_workbook

    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        return load_workbook(Path(ETALON), data_only=True)


def test_excel_bilan_bir_xil():
    wb = _sheets()
    gp, ios, ratings, act = wb["GooglePlay"], wb["AppStore"], wb["Ratings"], wb["User_act_Rating"]

    def stores(ws, installs):
        out = {}
        for r in range(2, ws.max_row + 1):
            if name := ws.cell(r, 11).value:
                v = [ws.cell(r, c).value for c in range(17, 26)]
                out[name] = (StoreData(dict(zip((5, 4, 3, 2, 1), v[2:7])), v[7], v[0] if installs else None), v[8])
        return out

    g, a = stores(gp, True), stores(ios, False)
    released = {gp.cell(r, 1).value: gp.cell(r, 3).value.date() for r in range(2, gp.max_row + 1) if gp.cell(r, 1).value}
    asof: date = act["B10"].value.date()
    apps = [AppInput(n, released[n], g[n][0], a[n][0]) for n in g]
    got = {r.name: r for r in score_sector(apps, asof, load_settings(Paths())["metodika"])}

    # Excel'da gorizontal ball formula emas, qo'lda yozilgan qatorlar yakuniy ballda taqqoslanmaydi
    manual = {n for n in a if abs(got[n].ios.horizontal - a[n][1]) > 1e-9} | {n for n in g if abs(got[n].gp.horizontal - g[n][1]) > 1e-9}
    checked = 0
    for r in range(10, ratings.max_row + 1):
        name = ratings.cell(r, 3).value
        if not name:
            continue
        mine = got[name]
        assert mine.gp.score == pytest.approx(ratings.cell(r, 6).value, abs=1e-9), name
        assert mine.activity.score == pytest.approx(ratings.cell(r, 8).value, abs=1e-9), name
        assert mine.rank == ratings.cell(r, 10).value, name
        if name not in manual:
            assert mine.ios.score == pytest.approx(ratings.cell(r, 7).value, abs=1e-9), name
            assert mine.final == pytest.approx(ratings.cell(r, 9).value, abs=1e-9), name
            assert "(uz) " + SCALE[mine.grade - 1][0] == ratings.cell(r, 11).value, name
        checked += 1
    assert checked == len(g)
    print(f"\n{checked} ta bank tekshirildi; qo'lda yozilgan qatorlar: {sorted(manual) or 'yoq'}")
