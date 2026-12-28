from __future__ import annotations

import argparse
import sys
from datetime import date, timedelta
from typing import Any, Sequence

from . import db
from .config import Settings
from .geo import NominatimGeocoder, geocode_hippodromes
from .ingest import DayReport, Ingestor
from .meteo import OpenMeteoClient, sync_meteo
from .model import MIN_COURSES_CALIBRATION
from .model import compute as compute_pronostics
from .pmu import PmuClient


def parse_date(value: str) -> date:
    try:
        return date.fromisoformat(value)
    except ValueError as exc:
        raise argparse.ArgumentTypeError(f"date invalide: {value}") from exc


def positive_int(value: str) -> int:
    try:
        entier = int(value)
    except ValueError as exc:
        raise argparse.ArgumentTypeError(f"entier attendu: {value}") from exc
    if entier < 1:
        raise argparse.ArgumentTypeError(f"valeur positive attendue: {value}")
    return entier


def build_parser() -> argparse.ArgumentParser:
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument(
        "--dsn",
        help="chaine de connexion PostgreSQL (defaut: HIPPO_DSN ou DATABASE_URL)",
    )

    parser = argparse.ArgumentParser(
        prog="hippo",
        description="Collecte hippique PMU vers PostgreSQL",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    subparsers.add_parser("init-db", parents=[common], help="cree le schema et les vues")

    ingest_day = subparsers.add_parser(
        "ingest-day", parents=[common], help="collecte une journee"
    )
    ingest_day.add_argument("--date", type=parse_date, default=date.today())
    ingest_day.add_argument(
        "--days",
        type=positive_int,
        default=1,
        help="nombre de journees consecutives a collecter a partir de --date",
    )
    _add_collect_options(ingest_day)

    backfill = subparsers.add_parser(
        "backfill", parents=[common], help="collecte une plage de dates"
    )
    backfill.add_argument("--start", type=parse_date, required=True)
    backfill.add_argument("--end", type=parse_date, default=date.today())
    _add_collect_options(backfill)

    stats = subparsers.add_parser("stats", parents=[common], help="resume des donnees")
    stats.add_argument("--limit", type=int, default=10)
    stats.add_argument("--min-departs", type=int, default=1)

    geocode = subparsers.add_parser(
        "geocode", parents=[common], help="geocode les hippodromes"
    )
    geocode.add_argument("--limit", type=int, default=None)
    geocode.add_argument("--force", action="store_true")
    geocode.add_argument("--interval", type=float, default=1.1)

    meteo = subparsers.add_parser(
        "meteo", parents=[common], help="collecte la meteo historique des hippodromes"
    )
    meteo.add_argument("--limit", type=int, default=None)
    meteo.add_argument("--force", action="store_true")

    pronostics = subparsers.add_parser(
        "pronostics", parents=[common], help="calcule les pronostics des courses collectees"
    )
    pronostics.add_argument("--since", type=parse_date, default=None)

    return parser


def _add_collect_options(parser: argparse.ArgumentParser) -> None:
    parser.add_argument(
        "--all",
        action="store_true",
        help="tout collecter (par defaut: trot francais uniquement)",
    )
    parser.add_argument(
        "--no-performances",
        action="store_true",
        help="ne pas collecter l'historique detaille des chevaux",
    )
    parser.add_argument("--api-version", default=None)


def _settings(args: argparse.Namespace) -> Settings:
    return Settings.from_env(
        dsn=args.dsn,
        api_version=getattr(args, "api_version", None),
    )


def _print_report(report: DayReport) -> None:
    state = "vide" if report.skipped else "ok"
    line = (
        f"{report.day.isoformat()} {state:<5} "
        f"reunions={report.reunions:<3} courses={report.courses:<3} "
        f"partants={report.partants:<4} performances={report.performances:<4}"
    )
    if report.errors:
        line += f" erreurs={len(report.errors)}"
    print(line, flush=True)


def _run_collection(args: argparse.Namespace, settings: Settings) -> int:
    reports: list[DayReport] = []
    with db.connect(settings.dsn) as conn:
        with PmuClient(
            base_urls=settings.base_urls,
            api_version=settings.api_version,
            timeout=settings.timeout,
            retries=settings.retries,
            min_interval=settings.min_interval,
        ) as client:
            ingestor = Ingestor(
                conn,
                client,
                trot_france_only=not args.all,
                with_performances=not args.no_performances,
            )
            if args.command == "ingest-day":
                if args.days == 1:
                    _print_report(ingestor.ingest_day(args.date))
                    return 0
                fin = args.date + timedelta(days=args.days - 1)
                reports = ingestor.ingest_range(args.date, fin, on_report=_print_report)
            else:
                reports = ingestor.ingest_range(
                    args.start, args.end, on_report=_print_report
                )
    errors = sum(len(report.errors) for report in reports)
    print(
        f"termine: {sum(1 for r in reports if not r.skipped)} journees collectees, "
        f"{sum(r.courses for r in reports)} courses, "
        f"{sum(r.partants for r in reports)} partants, "
        f"{sum(r.performances for r in reports)} performances, "
        f"{errors} erreurs"
    )
    return 0


def _table(rows: Sequence[Sequence[Any]], headers: Sequence[str]) -> str:
    widths = [len(str(header)) for header in headers]
    for row in rows:
        for index, value in enumerate(row):
            widths[index] = max(widths[index], len(str(value)))
    lines = ["  ".join(str(h).ljust(widths[i]) for i, h in enumerate(headers))]
    lines.append("  ".join("-" * width for width in widths))
    for row in rows:
        lines.append("  ".join(str(value).ljust(widths[i]) for i, value in enumerate(row)))
    return "\n".join(lines)


def _run_stats(args: argparse.Namespace, settings: Settings) -> int:
    with db.connect(settings.dsn) as conn:
        cur = conn.execute(
            """
            select
                (select count(*) from courses),
                (select count(*) from v_trot_france),
                (select count(*) from partants),
                (select count(*) from performances),
                (select count(distinct date_course) from courses),
                (select min(date_course) from courses),
                (select max(date_course) from courses)
            """
        )
        courses, trot, partants, performances, jours, first, last = cur.fetchone()
        print(
            f"courses={courses} trot_france={trot} partants={partants} "
            f"performances={performances} jours={jours} periode={first}..{last}"
        )
        queries = [
            (
                "Meilleurs taux de victoire : drivers",
                """
                select d.driver, d.departs, d.victoires, d.taux_victoire_pct
                from v_stats_drivers d
                where d.departs >= %(min_departs)s
                order by d.taux_victoire_pct desc, d.victoires desc
                limit %(limit)s
                """,
                ("driver", "departs", "victoires", "taux %"),
            ),
            (
                "Meilleurs taux de victoire : entraineurs",
                """
                select e.entraineur, e.departs, e.victoires, e.taux_victoire_pct
                from v_stats_entraineurs e
                where e.departs >= %(min_departs)s
                order by e.taux_victoire_pct desc, e.victoires desc
                limit %(limit)s
                """,
                ("entraineur", "departs", "victoires", "taux %"),
            ),
            (
                "Chevaux les plus victorieux",
                """
                select c.nom, c.departs, c.victoires, c.taux_victoire_pct
                from v_stats_chevaux c
                where c.departs >= %(min_departs)s
                order by c.victoires desc, c.taux_victoire_pct desc
                limit %(limit)s
                """,
                ("cheval", "departs", "victoires", "taux %"),
            ),
            (
                "Impact du deferrage (trot)",
                """
                select d.deferre, d.departs, d.victoires, d.taux_victoire_pct
                from v_stats_deferrage d
                order by d.departs desc
                """,
                ("deferrage", "departs", "victoires", "taux %"),
            ),
        ]
        params = {"limit": args.limit, "min_departs": args.min_departs}
        for title, sql, headers in queries:
            print(f"\n{title}")
            cur = conn.execute(sql, params)
            rows = [tuple(row) for row in cur.fetchall()]
            print(_table(rows, headers) if rows else "(aucune donnee)")
    return 0


def _run_geocode(args: argparse.Namespace, settings: Settings) -> int:
    with db.connect(settings.dsn) as conn:
        with NominatimGeocoder(min_interval=args.interval) as geocoder:
            report = geocode_hippodromes(
                conn, geocoder, limit=args.limit, force=args.force
            )
    print(
        f"geocodage: {report.trouves} hippodromes localises sur {report.demandes} "
        f"tentes, {report.echecs} introuvables, {len(report.erreurs)} erreurs"
    )
    for message in report.erreurs[:5]:
        print(f"  erreur: {message}")
    return 0


def _run_meteo(args: argparse.Namespace, settings: Settings) -> int:
    with db.connect(settings.dsn) as conn:
        with OpenMeteoClient() as client:
            report = sync_meteo(conn, client, limit=args.limit, force=args.force)
    print(
        f"meteo: {report.hippodromes} hippodromes mis a jour, "
        f"{report.jours} jours enregistres, {report.ignores} deja a jour, "
        f"{len(report.erreurs)} erreurs"
    )
    for message in report.erreurs[:5]:
        print(f"  erreur: {message}")
    return 0


def _run_pronostics(args: argparse.Namespace, settings: Settings) -> int:
    with db.connect(settings.dsn) as conn:
        rapport = compute_pronostics(conn, since=args.since)
    etat = "calibre" if rapport.calibre else "non calibre (historique insuffisant)"
    print(
        f"pronostics: {rapport.courses} courses, {rapport.partants} partants, "
        f"{rapport.courses_avec_resultat} courses avec resultat"
    )
    print(
        f"  temperature={rapport.temperature} ajustee sur "
        f"{rapport.echantillons_ajustement} courses ({etat})"
    )
    if rapport.log_loss_modele is not None:
        print(
            f"  log-loss sur {rapport.courses_marche} courses hors ajustement : "
            f"modele={rapport.log_loss_modele} marche={rapport.log_loss_marche} "
            f"uniforme={rapport.log_loss_uniforme}"
        )
    if not rapport.calibre:
        print(
            f"  historique insuffisant : {rapport.courses_avec_resultat} courses avec resultat, "
            f"{MIN_COURSES_CALIBRATION} necessaires pour calibrer. "
            "Lancer 'hippo backfill' pour charger le passe."
        )
    return 0


def main(argv: Sequence[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        settings = _settings(args)
    except RuntimeError as exc:
        print(f"erreur de configuration: {exc}", file=sys.stderr)
        return 2
    if args.command == "init-db":
        with db.connect(settings.dsn) as conn:
            db.init_db(conn)
        print("schema et vues initialises")
        return 0
    if args.command in {"ingest-day", "backfill"}:
        return _run_collection(args, settings)
    if args.command == "stats":
        return _run_stats(args, settings)
    if args.command == "geocode":
        return _run_geocode(args, settings)
    if args.command == "meteo":
        return _run_meteo(args, settings)
    if args.command == "pronostics":
        return _run_pronostics(args, settings)
    parser.error(f"commande inconnue: {args.command}")
    return 2


if __name__ == "__main__":
    sys.exit(main())
