from datetime import date

import pytest

from reyting.config import Paths, load_settings
from reyting.scoring import AppInput, StoreData, grade_index, horizontal_score, platform_scores, rank_asc, score_sector

M = load_settings(Paths())["metodika"]


def sd(c5, c4, c3, c2, c1, total=None, installs=None):
    return StoreData({5: c5, 4: c4, 3: c3, 2: c2, 1: c1}, total, installs)


def test_rank_excel_kabi_tenglar():
    assert rank_asc([10, 30, 10, 20]) == [1, 4, 1, 3]


@pytest.mark.parametrize("ball,daraja", [(100, 1), (94, 1), (93.99, 2), (88, 2), (82, 3), (64, 6), (46, 9), (45.99, 10), (20, 10), (0, 10)])
def test_shkala_chegaralari(ball, daraja):
    assert grade_index(ball) == daraja


def test_gorizontal_ball():
    assert horizontal_score(sd(1, 0, 0, 0, 1)) == pytest.approx(60)
    assert horizontal_score(sd(2, 0, 0, 1, 8, total=13)) == pytest.approx(20 / 13 / 5 * 100)
    assert horizontal_score(sd(0, 0, 0, 0, 0)) is None


def test_vertikal_ball_qolda_hisoblangan():
    # Ikki ilova: A har yulduzda yetakchi, B — yarmi. Birinchi o'rin = 2/2, ikkinchisi = 1/2
    a, b = platform_scores([sd(100, 100, 100, 100, 100), sd(50, 50, 50, 50, 50)], M)
    assert a.vertical == pytest.approx(100)
    # B: har yulduz uchun rank ulushi 0.5, son ulushi 0.5 → baza + (100−baza)·0.5
    kutilgan = (75 * 25 + 70 * 16 + 65 * 9 + 60 * 4 + 55 * 1) / 55
    assert b.vertical == pytest.approx(kutilgan)
    assert b.score == pytest.approx((kutilgan + 60) / 2)


def test_yakuniy_ball_va_orin():
    day = date(2026, 12, 31)
    apps = [
        AppInput("KATTA", date(2020, 1, 1), sd(900, 50, 20, 10, 20, installs=100_000), sd(90, 5, 2, 1, 2)),
        AppInput("KICHIK", date(2024, 1, 1), sd(10, 1, 1, 1, 7, installs=1_000), None),
        AppInput("BAHOSIZ", date(2024, 1, 1), None, None),
    ]
    res = score_sector(apps, day, M)
    assert [r.name for r in res] == ["KATTA", "KICHIK"]  # bahosizlar reytingga kirmaydi
    k = res[1]
    assert k.ios is None
    assert k.final == pytest.approx(k.gp.score * 0.9 + k.activity.score * 0.1)
    top = res[0]
    assert top.final == pytest.approx((top.gp.score * 1000 + top.ios.score * 100) / 1100 * 0.9 + top.activity.score * 0.1)
    assert all(0 <= r.final <= 100 for r in res)


def test_faqat_ios_va_nol_yuklash_buzmaydi():
    res = score_sector([AppInput("IOS", date(2024, 1, 1), None, sd(5, 1, 0, 0, 1)), AppInput("YANGI", date(2030, 1, 1), sd(1, 0, 0, 0, 0), None)], date(2026, 12, 31), M)
    assert len(res) == 2


def test_bosh_sektor():
    assert score_sector([], date(2026, 12, 31), M) == []
