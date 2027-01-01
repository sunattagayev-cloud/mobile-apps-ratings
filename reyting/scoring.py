"""Reyting metodikasi — Bank_mobile_apps_*.xlsx formulalarining aynan nusxasi.

Excel varaqlari bilan moslik:
    GooglePlayRating / AppStoreRating → platform_scores()
    User_act_Rating                   → activity_scores()
    Ratings                           → score_sector()
    SCALE                             → grade_index()

Ball sektor ichida nisbiy: har bir ilova o'z sektoridagi boshqa ilovalar bilan solishtiriladi.
Modul tashqi kutubxonalarsiz ishlaydi.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from datetime import date

STARS = (5, 4, 3, 2, 1)

SCALE = [  # belgi, o'zbekcha, ruscha, inglizcha
    ("AAA", "Ideal", "Превосходно", "Ideal"),
    ("AA", "Namunali", "Отлично", "Exemplary"),
    ("A", "Deyarli namunali", "Почти отлично", "Almost exemplary"),
    ("BBB", "Juda yaxshi", "Очень хорошо", "Very good"),
    ("BB", "Yaxshiroq", "Лучше", "Better"),
    ("B", "Yaxshi", "Хорошо", "Good"),
    ("CCC", "Deyarli yaxshi", "Почти хорошо", "Almost good"),
    ("CC", "Qoniqarli", "Удовлетворительно", "Satisfactory"),
    ("C", "Deyarli qoniqarli", "Почти удовлетворительно", "Almost satisfactory"),
    ("D", "Qoniqarsiz", "Неудовлетворительно", "Unsatisfactory"),
]


@dataclass
class StoreData:
    """Bitta do'kondagi ko'rsatkichlar. counts — {5: n, 4: n, 3: n, 2: n, 1: n}."""

    counts: dict[int, int]
    total: int | None = None  # do'kon ko'rsatgan jami baholar
    installs: float | None = None  # faqat Google Play

    @property
    def rated(self) -> int:
        return sum(self.counts.get(s) or 0 for s in STARS)


@dataclass
class AppInput:
    name: str
    released: date | None
    gp: StoreData | None = None
    ios: StoreData | None = None

    @property
    def rated(self) -> int:
        return (self.gp.rated if self.gp else 0) + (self.ios.rated if self.ios else 0)


@dataclass
class PlatformScore:
    score: float
    vertical: float
    horizontal: float


@dataclass
class Activity:
    score: float
    age: float
    installs: float
    ratings: float
    share: float
    days: int
    installs_per_day: float
    ratings_per_day: float


@dataclass
class Result:
    name: str
    final: float
    rank: int = 0
    grade: int = 10  # 1 = AAA ... 10 = D
    gp: PlatformScore | None = None
    ios: PlatformScore | None = None
    activity: Activity | None = None
    extra: dict = field(default_factory=dict)


def rank_asc(values: list[float]) -> list[int]:
    """Excel RANK(x; range; 1): eng kichigi 1, tenglar bir xil o'rin oladi."""
    ordered = sorted(values)
    first: dict[float, int] = {}
    for i, v in enumerate(ordered, 1):
        first.setdefault(v, i)
    return [first[v] for v in values]


def rank_desc(values: list[float]) -> list[int]:
    return rank_asc([-v for v in values])


def grade_index(score: float, step: float = 6) -> int:
    """SCALE: ROUNDUP((100 − ball) / 6). 46 dan past ballar ham D bo'lib qoladi."""
    return min(max(math.ceil((100 - score) / step), 1), len(SCALE))


def horizontal_score(store: StoreData) -> float | None:
    """O'rtacha yulduz / 5 × 100."""
    total = store.total or store.rated
    if not total:
        return None
    return sum(s * (store.counts.get(s) or 0) for s in STARS) / total / 5 * 100


def platform_scores(stores: list[StoreData | None], m: dict) -> list[PlatformScore | None]:
    """Vertikal va gorizontal ball. Do'konda yo'q ilova 0 baho bilan qatnashadi (IFERROR(…;0))."""
    vertical = [0.0] * len(stores)
    weight_sum = sum(m[f"yulduz_{s}"]["ogirlik"] for s in STARS)
    for star in STARS:
        p = m[f"yulduz_{star}"]
        base, span, weight = p["baza"], 100 - p["baza"], p["ogirlik"]
        values = [(s.counts.get(star) or 0) if s else 0 for s in stores]
        ranks = rank_asc(values)
        top_rank, top_value = max(ranks), max(values)
        for i, (v, r) in enumerate(zip(values, ranks)):
            by_rank = r / top_rank * span + base
            by_share = (v / top_value if top_value else 0) * span + base
            vertical[i] += weight * (by_rank * m["orin_salmogi"] + by_share * m["ulush_salmogi"])
    out: list[PlatformScore | None] = []
    for store, vsum in zip(stores, vertical):
        h = horizontal_score(store) if store else None
        if h is None:
            out.append(None)
            continue
        v = vsum / weight_sum
        out.append(PlatformScore(v * m["vertikal_salmogi"] + h * m["gorizontal_salmogi"], v, h))
    return out


def activity_scores(apps: list[AppInput], asof: date, m: dict) -> list[Activity]:
    """Foydalanuvchilar faolligi. N-darajali ildiz — N = reytingdagi ilovalar soni."""
    n = len(apps)
    days = [max((asof - a.released).days, 1) if a.released else 1 for a in apps]
    ipd = [((a.gp.installs or 0) if a.gp else 0) / d for a, d in zip(apps, days)]
    rpd = [a.rated / d for a, d in zip(apps, days)]
    share = [r / i if i else 0.0 for r, i in zip(rpd, ipd)]

    def norm(xs: list[float], root: bool = True) -> list[float]:
        ys = [x ** (1 / n) if root and x > 0 else x for x in xs]
        top = max(ys)
        return [y / top if top else 0.0 for y in ys]

    base = m["ulush_baza"]
    a_, i_, r_ = ([x * 100 for x in norm(xs)] for xs in (days, ipd, rpd))
    s_ = [x * (100 - base) + base for x in norm(share, root=False)]
    return [
        Activity(
            score=a * m["faollik_yosh"] + i * m["faollik_yuklash"] + r * m["faollik_baholar"] + s * m["faollik_ulush"],
            age=a, installs=i, ratings=r, share=s,
            days=d, installs_per_day=pi, ratings_per_day=pr,
        )
        for a, i, r, s, d, pi, pr in zip(a_, i_, r_, s_, days, ipd, rpd)
    ]


def score_sector(apps: list[AppInput], asof: date, m: dict) -> list[Result]:
    """Bitta sektor reytingi. Hech qaysi do'konda bahosi yo'q ilovalar reytingga kirmaydi."""
    apps = [a for a in apps if a.rated > 0]
    if not apps:
        return []
    gp = platform_scores([a.gp for a in apps], m)
    ios = platform_scores([a.ios for a in apps], m)
    act = activity_scores(apps, asof, m)

    results = []
    for a, g, s, u in zip(apps, gp, ios, act):
        wg = a.gp.rated if a.gp and g else 0
        ws = a.ios.rated if a.ios and s else 0
        stores = ((g.score * wg if g else 0) + (s.score * ws if s else 0)) / (wg + ws)
        final = stores * m["yakuniy_dokonlar"] + u.score * m["yakuniy_faollik"]
        results.append(Result(a.name, final, gp=g, ios=s, activity=u))

    for r, place in zip(results, rank_desc([r.final for r in results])):
        r.rank = place
        r.grade = grade_index(r.final, m["shkala_qadami"])
    return sorted(results, key=lambda r: (r.rank, r.name))
