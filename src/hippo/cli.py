from __future__ import annotations

import argparse
import hashlib
import re
import secrets
import sys
from datetime import date, timedelta
from typing import Any, Sequence

from . import db
from .config import Settings
from .geo import NominatimGeocoder, geocode_hippodromes
from .ingest import DayReport, Ingestor
from .meteo import OpenMeteoClient, sync_meteo
from .melange import (
    CourseEvaluee,
    log_loss_moyenne,
    melanger,
    poids_optimal,
    separer,
)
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

    cadeaux = subparsers.add_parser(
        "code-cadeau",
        parents=[common],
        help="genere des codes cadeaux donnant un acces Premium temporaire",
    )
    cadeaux.add_argument(
        "--jours", type=positive_int, required=True, help="duree du code en jours"
    )
    cadeaux.add_argument(
        "--nombre", type=positive_int, default=1, help="nombre de codes a generer"
    )
    cadeaux.add_argument(
        "--libelle", default=None, help="note interne, par exemple le destinataire"
    )
    cadeaux.add_argument(
        "--expire-dans-jours",
        type=positive_int,
        default=None,
        dest="expire_dans_jours",
        help="date limite pour utiliser le code",
    )

    melange = subparsers.add_parser(
        "melange",
        parents=[common],
        help="poids optimal du modele par rapport aux cotes du marche",
    )
    melange.add_argument("--pas", type=float, default=0.05)
    melange.add_argument("--part-ajustement", type=float, default=0.7)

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


def _charger_courses_evaluees(conn) -> tuple[list[CourseEvaluee], int]:
    lignes = conn.execute(
        """
        select pr.course_id, pr.probabilite, pr.proba_marche, p.place
        from pronostics pr
        join courses c on c.id = pr.course_id
        join partants p on p.course_id = pr.course_id and p.num_pmu = pr.num_pmu
        where c.arrivee_definitive
          and p.statut = 'PARTANT'
          and pr.probabilite is not null
          and pr.proba_marche is not null
        order by c.date_course, pr.course_id, pr.num_pmu
        """
    ).fetchall()

    par_course: dict[int, list[tuple[float, float, int | None]]] = {}
    for course_id, probabilite, proba_marche, place in lignes:
        par_course.setdefault(course_id, []).append(
            (float(probabilite), float(proba_marche), place)
        )

    courses: list[CourseEvaluee] = []
    ignorees = 0
    for partants in par_course.values():
        gagnants = [index for index, (_, _, place) in enumerate(partants) if place == 1]
        if len(gagnants) != 1 or len(partants) < 2:
            ignorees += 1
            continue
        courses.append(
            CourseEvaluee(
                modele=tuple(partant[0] for partant in partants),
                marche=tuple(partant[1] for partant in partants),
                gagnant=gagnants[0],
            )
        )
    return courses, ignorees


def _run_melange(args: argparse.Namespace, settings: Settings) -> int:
    with db.connect(settings.dsn) as conn:
        courses, ignorees = _charger_courses_evaluees(conn)
    if not courses:
        print("aucune course exploitable : lance d'abord les pronostics")
        return 1

    ajustement, evaluation = separer(courses, args.part_ajustement)
    if not ajustement or not evaluation:
        print("pas assez de courses pour separer ajustement et evaluation")
        return 1

    poids = poids_optimal(ajustement, pas=args.pas)
    print(
        f"courses exploitables: {len(courses)} ({ignorees} ignorees : sans gagnant unique)"
    )
    print(f"ajustement: {len(ajustement)} courses | evaluation: {len(evaluation)} courses")
    print()
    lignes = [
        ("marche seul", 0.0),
        (f"melange (poids={poids:.2f})", poids),
        ("modele seul", 1.0),
    ]
    entetes = ("scenario", "log-loss ajust.", "log-loss evaluation")
    resultats: list[tuple[str, str, str]] = []
    for libelle, valeur in lignes:
        perte_ajustement = log_loss_moyenne(ajustement, valeur)
        perte_evaluation = log_loss_moyenne(evaluation, valeur)
        resultats.append(
            (
                libelle,
                f"{perte_ajustement:.4f}" if perte_ajustement is not None else "—",
                f"{perte_evaluation:.4f}" if perte_evaluation is not None else "—",
            )
        )
    print(_table(resultats, entetes))
    print()
    reference = log_loss_moyenne(evaluation, 0.0)
    melange_evaluation = log_loss_moyenne(evaluation, poids)
    if reference is not None and melange_evaluation is not None:
        gain = reference - melange_evaluation
        if gain > 0.0005:
            print(
                f"le modele ameliore le marche de {gain:.4f} point sur l'evaluation : "
                f"un poids de {poids:.2f} est justifie"
            )
        else:
            print(
                "le modele n'ameliore pas le marche sur l'evaluation : "
                "classer par les cotes reste la bonne decision"
            )
    return 0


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


CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def normaliser_code_cadeau(code: str) -> str:
    return re.sub(r"[^A-Z0-9]", "", code.upper())


def hacher_code_cadeau(code: str) -> str:
    empreinte = hashlib.sha256(normaliser_code_cadeau(code).encode("utf-8")).hexdigest()
    return empreinte


def generer_code_cadeau() -> str:
    brut = "".join(secrets.choice(CODE_ALPHABET) for _ in range(12))
    return "-".join(brut[index : index + 4] for index in range(0, 12, 4))


def _run_codes_cadeaux(args: argparse.Namespace, settings: Settings) -> int:
    with db.connect(settings.dsn) as conn:
        db.init_db(conn)
        codes: list[str] = []
        for _ in range(args.nombre):
            code = generer_code_cadeau()
            conn.execute(
                """
                insert into codes_cadeaux (code_hache, duree_jours, libelle, expire_le)
                values (%s, %s, %s,
                        case when %s::int is null then null
                             else now() + make_interval(days => %s::int) end)
                """,
                (
                    hacher_code_cadeau(code),
                    args.jours,
                    args.libelle,
                    args.expire_dans_jours,
                    args.expire_dans_jours,
                ),
            )
            codes.append(code)
        conn.commit()

    print(f"{len(codes)} code(s) cadeau de {args.jours} jour(s) :")
    for code in codes:
        print(f"  {code}")
    if args.expire_dans_jours is not None:
        print(f"a utiliser dans les {args.expire_dans_jours} jours")
    print(
        "Note-les maintenant : la base ne conserve qu'une empreinte, "
        "le code ne pourra plus etre réaffiché."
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
    if args.command == "melange":
        return _run_melange(args, settings)
    if args.command == "code-cadeau":
        return _run_codes_cadeaux(args, settings)
    parser.error(f"commande inconnue: {args.command}")
    return 2


if __name__ == "__main__":
    sys.exit(main())
