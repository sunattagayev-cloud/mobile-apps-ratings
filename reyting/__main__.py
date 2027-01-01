"""Buyruqlar:  python -m reyting <buyruq> --help"""

from __future__ import annotations

import argparse
import sys
from datetime import date
from pathlib import Path

from . import build as build_mod
from . import importer, nashr
from .collect import collect, main_run_done
from .config import WARNING_TEXT, Paths, load_apps, load_settings, report_day, validate_apps


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="python -m reyting", description="Mobil ilovalar reytingi")
    p.add_argument("--root", type=Path, help=argparse.SUPPRESS)
    sub = p.add_subparsers(dest="cmd", required=True)

    c = sub.add_parser("collect", help="kechagi kun ma'lumotini do'konlardan yig'ish")
    c.add_argument("--missing", action="store_true", help="faqat yig'ilmay qolganlarini")
    c.add_argument("--auto", action="store_true", help="jadval uchun: asosiy yig'ish bajarilgan bo'lsa — faqat qolganlari, aks holda to'liq")
    c.add_argument("--only", nargs="+", metavar="NOM", help="faqat shu tashkilotlar (sinov uchun)")

    b = sub.add_parser("build", help="reytinglarni hisoblash va dashboardni yangilash")
    b.add_argument("--standalone", type=Path, metavar="FAYL", help="bitta mustaqil HTML fayl ham yaratish")

    i = sub.add_parser("import", help="o'tgan oylar ma'lumotini Excel'dan yuklash")
    i.add_argument("--sana", type=date.fromisoformat, help="YYYY-MM-DD (--arxiv dan boshqa hamma holatda shart)")
    i.add_argument("--workbook", type=Path, help="Bank_mobile_apps_YYYY_MM.xlsx")
    i.add_argument("--gplay", type=Path, help="google_play_ilovalar_statistikasi_*.xlsx")
    i.add_argument("--appstore", type=Path, help="appstore_*.xlsx")
    i.add_argument("--appbrain", type=Path, help="app_downloads_c.xlsx")

    i.add_argument("--arxiv", type=Path, help="bank_apps_database.json: avval e'lon qilingan oylik reytinglar")

    sub.add_parser("check", help="ilovalar ro'yxatini tekshirish")
    args = p.parse_args(argv)

    paths = Paths(args.root.resolve()) if args.root else Paths()
    settings = load_settings(paths)
    apps = load_apps(paths)

    if args.cmd == "collect":
        only = set(args.only or [])
        if unknown := only - {a.name for a in apps}:
            print("Ro'yxatda yo'q:", ", ".join(sorted(unknown)), file=sys.stderr)
            return 2
        day = report_day(settings)
        missing = args.missing or (args.auto and main_run_done(paths, day))
        return 0 if collect(paths, settings, apps, day, missing, only or None) else 1

    if args.cmd == "build":
        o = build_mod.build(paths, settings, apps)
        print(f"Hisoblandi: {len(o['sanalar'])} kun, {len(apps)} ta tashkilot → {paths.docs / 'index.html'}")
        if args.standalone:
            print("Mustaqil fayl:", build_mod.standalone(paths, args.standalone))
        return 0

    if args.cmd == "import":
        if args.arxiv:
            print(f"Arxiv: {nashr.import_json(paths, args.arxiv)} ta oylik natija → {nashr.archive_path(paths)}")
            return 0
        if not args.sana or not any((args.workbook, args.gplay, args.appstore)):
            p.error("import uchun --sana va --workbook yoki --gplay/--appstore kerak")
        importer.run(paths, args.sana, {a.name for a in load_apps(paths, include_inactive=True)}, args.gplay, args.appstore, args.appbrain, args.workbook)
        return 0

    problems = validate_apps(apps, report_day(settings))
    hidden = [a.name for a in apps if a.hidden]
    print(f"{len(apps)} ta faol tashkilot" + (f", dashboardda yashirilgan: {', '.join(hidden)}" if hidden else ""))
    for x in problems:
        print("  ⚠", f"{x['n']}:", WARNING_TEXT[x["k"]].format(**x))
    return 0


if __name__ == "__main__":
    sys.exit(main())
