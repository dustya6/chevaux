import type { Sortie } from "@/lib/comparaison";
import type { SortieCheval } from "@/lib/dossier";
import type { TauxBrut } from "@/lib/ventilation";
import { query, querySouple } from "./db";

export type CourseRow = {
  id: number;
  date_course: string;
  num_reunion: number;
  num_course: number;
  hippodrome_code: string | null;
  libelle: string;
  discipline: string | null;
  specialite: string | null;
  distance_m: number | null;
  allocation_eur: number | null;
  heure_depart: string | null;
  nb_declares_partants: number | null;
  statut: string | null;
  conditions: string | null;
  arrivee_definitive: boolean;
  ordre_arrivee: number[][] | null;
  pays: string | null;
  nature: string | null;
  meteo_temperature_c: number | null;
  meteo_vent_kmh: number | null;
  meteo_direction_vent: string | null;
  meteo_nebulosite: string | null;
};

export type PartantRow = {
  num_pmu: number;
  nom: string;
  cheval_id: string | null;
  age: number | null;
  sexe: string | null;
  race: string | null;
  driver: string | null;
  entraineur: string | null;
  deferre: string | null;
  oeilleres: string | null;
  musique: string | null;
  nb_courses: number | null;
  nb_victoires: number | null;
  nb_places: number | null;
  gains_eur: number | null;
  place: number | null;
  statut: string | null;
  cote_direct: number | null;
  cote_reference: number | null;
  reduction_km_ms: number | null;
  temps_obtenu_ms: number | null;
};

export type ChevalRow = {
  id_cheval: string;
  nom: string;
  pere: string | null;
  mere: string | null;
  race: string | null;
  sexe: string | null;
  robe: string | null;
};

export type ChevalStats = {
  departs: number;
  victoires: number;
  podium: number;
  depuis: string | null;
  jusqu_a: string | null;
};

export type ChevalCourse = {
  course_id: number;
  date_course: string;
  hippodrome_code: string | null;
  libelle: string;
  specialite: string | null;
  distance_m: number | null;
  place: number | null;
  reduction_km_ms: number | null;
  driver: string | null;
  cote_direct: number | null;
  deferre: string | null;
  statut: string | null;
  arrivee_definitive: boolean;
};

export type ChevalPerformance = {
  date_course: string;
  hippodrome: string | null;
  nom_prix: string | null;
  discipline: string | null;
  place: number | null;
  reduction_km_ms: number | null;
  distance_m: number | null;
  jockey: string | null;
  statut_arrivee: string | null;
};

export type SearchHit = {
  id_cheval: string;
  nom: string;
  race: string | null;
  sexe: string | null;
};

export type BaseInfo = {
  courses: number;
  chevaux: number;
  partants: number;
  performances: number;
  maj: Date | null;
};

export type PerformerRow = {
  label: string;
  label_id: string | null;
  departs: number;
  victoires: number;
  places: number;
  non_classes: number;
  taux: number;
};

export type CourseMeteo = {
  temperature_c: number | null;
  temperature_archive_c: number | null;
  temperature_source: string | null;
  temperature_min_c: number | null;
  temperature_max_c: number | null;
  precipitations_jour_mm: number | null;
  precipitations_7j_mm: number | null;
  humidite: string | null;
};

export type AffiniteMeteo = {
  tranche: string;
  courses: number;
  victoires: number;
  places: number;
  non_classes: number;
  taux: number;
};

export type DeferrageRow = {
  deferre: string | null;
  departs: number;
  victoires: number;
  taux: number;
};

export type PronosticRow = {
  course_id: number;
  date_course: string;
  num_reunion: number;
  num_course: number;
  hippodrome_code: string | null;
  libelle: string;
  specialite: string | null;
  distance_m: number | null;
  heure_depart: string | null;
  num_pmu: number;
  nom: string | null;
  driver: string | null;
  entraineur: string | null;
  deferre: string | null;
  rang: number;
  probabilite: number;
  cote: number | null;
  cote_reference: number | null;
  proba_marche: number | null;
  valeur: number | null;
  score: number;
  modele: string;
  calibre: boolean;
  calcule_at: Date | null;
};

export type EvaluationModele = {
  modele: string;
  calcule_at: string | null;
  courses: number;
  partants: number;
  courses_ajustement: number;
  courses_evaluation: number;
  temperature: number;
  calibre: boolean;
  log_loss_modele: number | null;
  log_loss_marche: number | null;
  log_loss_uniforme: number | null;
};

const PRONOSTIC_COLUMNS = `
  course_id,
  to_char(date_course, 'YYYY-MM-DD') as date_course,
  num_reunion,
  num_course,
  hippodrome_code,
  libelle,
  specialite,
  distance_m,
  heure_depart,
  num_pmu,
  nom,
  driver,
  entraineur,
  deferre,
  rang,
  probabilite,
  cote,
  cote_reference,
  proba_marche,
  valeur,
  score,
  modele,
  calibre,
  calcule_at
`;

const COURSE_COLUMNS = `
  c.id::int as id,
  to_char(c.date_course, 'YYYY-MM-DD') as date_course,
  c.num_reunion,
  c.num_course,
  c.hippodrome_code,
  c.libelle,
  c.discipline,
  c.specialite,
  c.distance_m,
  c.allocation_eur::float8 as allocation_eur,
  c.heure_depart,
  c.nb_declares_partants,
  c.statut,
  c.conditions,
  c.arrivee_definitive,
  c.ordre_arrivee,
  c.pays,
  c.nature,
  c.meteo_temperature_c,
  c.meteo_vent_kmh,
  c.meteo_direction_vent,
  c.meteo_nebulosite
`;

export async function listDates(limit = 60): Promise<string[]> {
  const rows = await query<{ day: string }>(
    `select to_char(date_course, 'YYYY-MM-DD') as day
     from courses
     group by date_course
     order by date_course desc
     limit $1`,
    [limit],
  );
  return rows.map((row) => row.day);
}

export async function latestDate(): Promise<string | null> {
  const rows = await query<{ day: string | null }>(
    `select to_char(max(date_course), 'YYYY-MM-DD') as day from courses`,
  );
  return rows[0]?.day ?? null;
}

export async function nextDateFrom(day: string): Promise<string | null> {
  const rows = await query<{ day: string | null }>(
    `select to_char(min(date_course), 'YYYY-MM-DD') as day
     from courses
     where date_course >= $1::date`,
    [day],
  );
  return rows[0]?.day ?? null;
}

export async function coursesForDate(day: string): Promise<CourseRow[]> {
  return query<CourseRow>(
    `select ${COURSE_COLUMNS} from v_courses c where c.date_course = $1::date
     order by c.num_reunion, c.num_course`,
    [day],
  );
}

export async function coursesVitrines(day: string, limite = 2): Promise<number[]> {
  const lignes = await querySouple<{ id: number }>(
    `select id::int as id from v_courses
     where date_course = $1::date
     order by allocation_eur desc nulls last, num_reunion, num_course
     limit $2`,
    [day, limite],
  );
  return lignes.map((ligne) => ligne.id);
}

export async function sortiesDesPartants(courseId: number): Promise<SortieCheval[]> {
  return querySouple<SortieCheval>(
    `select p.cheval_id,
            c.date_course::text as date_course,
            c.hippodrome_code,
            c.distance_m,
            p.place,
            p.driver
     from partants p
     join courses c on c.id = p.course_id
     where p.cheval_id in (
             select cheval_id from partants where course_id = $1 and cheval_id is not null
           )
       and c.arrivee_definitive
       and p.statut = 'PARTANT'
       and p.course_id <> $1
     order by p.cheval_id, c.date_course desc`,
    [courseId],
  );
}

export async function courseById(id: number): Promise<CourseRow | null> {  const rows = await query<CourseRow>(
    `select ${COURSE_COLUMNS} from v_courses c where c.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function partantsForCourse(courseId: number): Promise<PartantRow[]> {
  return query<PartantRow>(
    `select num_pmu, nom, cheval_id, age, sexe, race, driver, entraineur, deferre,
            oeilleres, musique, nb_courses, nb_victoires, nb_places,
            (gains_carriere_centimes::float8 / 100) as gains_eur,
            place, statut, cote_direct::float8 as cote_direct,
            cote_reference::float8 as cote_reference,
            reduction_km_ms, temps_obtenu_ms
     from partants
     where course_id = $1
     order by place nulls last, cote_direct nulls last, num_pmu`,
    [courseId],
  );
}

export async function chevalById(idCheval: string): Promise<ChevalRow | null> {
  const rows = await query<ChevalRow>(
    `select id_cheval, nom, pere, mere, race, sexe, robe from chevaux where id_cheval = $1`,
    [idCheval],
  );
  return rows[0] ?? null;
}

export async function chevalStats(idCheval: string): Promise<ChevalStats> {
  const rows = await query<ChevalStats>(
    `select count(*)::int as departs,
            count(*) filter (where p.place = 1)::int as victoires,
            count(*) filter (where p.place is not null and p.place <= 3)::int as podium,
            to_char(min(c.date_course), 'YYYY-MM-DD') as depuis,
            to_char(max(c.date_course), 'YYYY-MM-DD') as jusqu_a
     from partants p
     join courses c on c.id = p.course_id
     where p.cheval_id = $1 and p.statut = 'PARTANT'`,
    [idCheval],
  );
  return rows[0] ?? { departs: 0, victoires: 0, podium: 0, depuis: null, jusqu_a: null };
}

export async function chevalCourses(idCheval: string, limit = 50): Promise<ChevalCourse[]> {
  return query<ChevalCourse>(
    `select c.id as course_id,
            to_char(c.date_course, 'YYYY-MM-DD') as date_course,
            c.hippodrome_code, c.libelle, c.specialite, c.distance_m,
            p.place, p.reduction_km_ms, p.driver,
            p.cote_direct::float8 as cote_direct, p.deferre, p.statut,
            c.arrivee_definitive
     from partants p
     join courses c on c.id = p.course_id
     where p.cheval_id = $1
     order by c.date_course desc, c.num_course desc
     limit $2`,
    [idCheval, limit],
  );
}

export async function chevalPerformances(
  idCheval: string,
  nom: string,
  limit = 25,
): Promise<ChevalPerformance[]> {
  return query<ChevalPerformance>(
    `select to_char(date_course, 'YYYY-MM-DD') as date_course, hippodrome, nom_prix,
            discipline, place, reduction_km_ms, distance_m, jockey, statut_arrivee
     from performances
     where cheval_id = $1 or nom_cheval = $2
     order by date_course desc
     limit $3`,
    [idCheval, nom, limit],
  );
}

export async function searchChevaux(term: string): Promise<SearchHit[]> {
  return query<SearchHit>(
    `select id_cheval, nom, race, sexe
     from chevaux
     where nom ilike $1
     order by nom
     limit 40`,
    [`%${term}%`],
  );
}

export async function courseMeteo(courseId: number): Promise<CourseMeteo | null> {
  const rows = await query<CourseMeteo>(
    `select temperature_c, temperature_archive_c, temperature_source, temperature_min_c,
            temperature_max_c, precipitations_jour_mm, precipitations_7j_mm, humidite
     from v_meteo_courses
     where course_id = $1`,
    [courseId],
  );
  return rows[0] ?? null;
}

export async function chevalAffiniteMeteo(
  idCheval: string,
  nom: string,
): Promise<AffiniteMeteo[]> {
  return query<AffiniteMeteo>(
    `select tranche, courses::int as courses, victoires::int as victoires,
            places::int as places, non_classes::int as non_classes,
            taux_victoire_pct::float8 as taux
     from v_affinite_meteo_cheval
     where cheval_id = $1 or (cheval_id is null and nom = $2)
     order by case tranche when 'froid' then 1 when 'doux' then 2 else 3 end`,
    [idCheval, nom],
  );
}

export async function baseInfo(): Promise<BaseInfo> {
  const rows = await query<BaseInfo>(
    `select (select count(*)::int from courses) as courses,
            (select count(*)::int from chevaux) as chevaux,
            (select count(*)::int from partants) as partants,
            (select count(*)::int from performances) as performances,
            (select max(updated_at) from courses) as maj`,
  );
  return rows[0] ?? { courses: 0, chevaux: 0, partants: 0, performances: 0, maj: null };
}

export type FraicheurJour = {
  dernier_ingest: Date | null;
};

export async function fraicheurJour(day: string): Promise<FraicheurJour> {
  const rows = await query<FraicheurJour>(
    `select max(updated_at) as dernier_ingest from courses where date_course = $1::date`,
    [day],
  );
  return rows[0] ?? { dernier_ingest: null };
}

export async function topChevaux(minDeparts: number, limit = 15): Promise<PerformerRow[]> {
  return query<PerformerRow>(
    `select nom as label, cheval_id as label_id,
            departs::int as departs, victoires::int as victoires,
            places::int as places, non_classes::int as non_classes,
            taux_victoire_pct::float8 as taux
     from v_stats_chevaux
     where departs >= $1
     order by victoires desc, taux_victoire_pct desc
     limit $2`,
    [minDeparts, limit],
  );
}

export async function topDrivers(minDeparts: number, limit = 15): Promise<PerformerRow[]> {
  return query<PerformerRow>(
    `select driver as label, null as label_id,
            departs::int as departs, victoires::int as victoires,
            places::int as places, non_classes::int as non_classes,
            taux_victoire_pct::float8 as taux
     from v_stats_drivers
     where departs >= $1
     order by taux_victoire_pct desc, victoires desc
     limit $2`,
    [minDeparts, limit],
  );
}

export async function topEntraineurs(minDeparts: number, limit = 15): Promise<PerformerRow[]> {
  return query<PerformerRow>(
    `select entraineur as label, null as label_id,
            departs::int as departs, victoires::int as victoires,
            places::int as places, non_classes::int as non_classes,
            taux_victoire_pct::float8 as taux
     from v_stats_entraineurs
     where departs >= $1
     order by taux_victoire_pct desc, victoires desc
     limit $2`,
    [minDeparts, limit],
  );
}

export async function deferrageStats(): Promise<DeferrageRow[]> {
  return query<DeferrageRow>(
    `select deferre, departs::int as departs, victoires::int as victoires,
            taux_victoire_pct::float8 as taux
     from v_stats_deferrage
     order by departs desc`,
  );
}

export async function ventilationGlobaleParDistance(): Promise<TauxBrut[]> {
  return querySouple<TauxBrut>(
    `select (floor(c.distance_m / 500.0) * 500)::int::text as cle,
            count(*)::int as departs,
            (count(*) filter (where p.place = 1))::int as victoires,
            (count(*) filter (where p.place is not null and p.place <= 3))::int as podiums,
            round(100.0 * count(*) filter (where p.place = 1) / nullif(count(*), 0), 2)::float8 as taux
     from partants p
     join courses c on c.id = p.course_id
     where c.arrivee_definitive
       and p.statut = 'PARTANT'
       and c.distance_m is not null
     group by floor(c.distance_m / 500.0)
     order by floor(c.distance_m / 500.0)`,
  );
}

export async function ventilationGlobaleParHippodrome(limit = 20): Promise<TauxBrut[]> {
  return querySouple<TauxBrut>(
    `select coalesce(h.libelle_court, c.hippodrome_code) as cle,
            count(*)::int as departs,
            (count(*) filter (where p.place = 1))::int as victoires,
            (count(*) filter (where p.place is not null and p.place <= 3))::int as podiums,
            round(100.0 * count(*) filter (where p.place = 1) / nullif(count(*), 0), 2)::float8 as taux
     from partants p
     join courses c on c.id = p.course_id
     left join hippodromes h on h.code = c.hippodrome_code
     where c.arrivee_definitive
       and p.statut = 'PARTANT'
       and c.hippodrome_code is not null
     group by 1
     order by departs desc
     limit $1`,
    [limit],
  );
}

export type CoteMouvement = {
  num_pmu: number;
  cote_ouverture: number | null;
  cote_derniere: number | null;
  cote_min: number | null;
  cote_max: number | null;
  releves: number;
};

export async function mouvementsCotes(courseId: number): Promise<CoteMouvement[]> {
  return querySouple<CoteMouvement>(
    `select num_pmu,
            cote_ouverture::float8 as cote_ouverture,
            cote_derniere::float8 as cote_derniere,
            cote_min::float8 as cote_min,
            cote_max::float8 as cote_max,
            releves
     from v_cote_mouvement
     where course_id = $1`,
    [courseId],
  );
}

export type FerrageCheval = {
  num_pmu: number;
  courses: number;
  victoires: number;
};

export async function ferrageDesPartants(courseId: number): Promise<FerrageCheval[]> {
  return querySouple<FerrageCheval>(
    `select p.num_pmu, f.courses, f.victoires
     from partants p
     join v_stats_ferrage_cheval f
       on f.cheval_id = p.cheval_id and f.deferre = p.deferre
     where p.course_id = $1`,
    [courseId],
  );
}

export async function pronosticsForCourse(courseId: number): Promise<PronosticRow[]> {
  return querySouple<PronosticRow>(
    `select ${PRONOSTIC_COLUMNS} from v_pronostics where course_id = $1 order by rang`,
    [courseId],
  );
}

export async function derniereEvaluationModele(): Promise<EvaluationModele | null> {
  const rows = await querySouple<EvaluationModele>(
    `select modele, to_char(calcule_at, 'YYYY-MM-DD HH24:MI') as calcule_at,
            courses::int as courses, partants::int as partants,
            courses_ajustement::int as courses_ajustement,
            courses_evaluation::int as courses_evaluation,
            temperature, calibre, log_loss_modele, log_loss_marche, log_loss_uniforme
     from v_evaluations_modele
     order by id desc
     limit 1`,
  );
  return rows[0] ?? null;
}

export type PodiumRow = PronosticRow & {
  rang_marche: number;
  avec_cotes: boolean;
};

export async function podiumsDuJour(day: string, parCourse = 3): Promise<PodiumRow[]> {
  return querySouple<PodiumRow>(
    `select * from (
       select ${PRONOSTIC_COLUMNS},
              proba_marche is not null as avec_cotes,
              row_number() over (
                partition by course_id
                order by proba_marche desc nulls last, probabilite desc
              )::int as rang_marche
       from v_pronostics
       where date_course = $1::date
     ) t
     where rang_marche <= $2
     order by num_reunion, num_course, rang_marche`,
    [day, parCourse],
  );
}

export type HippodromeRow = {
  code: string;
  libelle: string;
  libelle_court: string;
};

export async function listHippodromes(): Promise<HippodromeRow[]> {
  return query<HippodromeRow>(
    `select code,
            coalesce(libelle_long, libelle_court) as libelle,
            libelle_court
     from hippodromes
     order by libelle_court`,
  );
}

export async function hippodromeParCode(code: string): Promise<string | null> {
  const lignes = await querySouple<{ libelle: string }>(
    `select coalesce(libelle_court, code) as libelle from hippodromes where code = $1`,
    [code],
  );
  return lignes[0]?.libelle ?? null;
}

export type Famille = "trot" | "galop";

export async function coursesFiltrees(options: {
  date?: string | null;
  famille?: Famille | null;
  hippodrome?: string | null;
  limite?: number;
}): Promise<CourseRow[]> {
  const { date = null, famille = null, hippodrome = null, limite = 200 } = options;
  return query<CourseRow>(
    `select ${COURSE_COLUMNS} from v_courses c
     where ($1::date is null or c.date_course = $1::date)
       and ($2::text is null
            or ($2 = 'trot' and c.specialite like 'TROT%')
            or ($2 = 'galop' and c.specialite not like 'TROT%'))
       and ($3::text is null or c.hippodrome_code = $3)
     order by c.date_course desc, c.num_reunion, c.num_course
     limit $4`,
    [date, famille, hippodrome, limite],
  );
}

export type ChevalCatalogue = {
  id_cheval: string;
  nom: string;
  departs: number;
  victoires: number;
  places: number;
  taux: number | null;
};

export async function catalogueChevaux(
  recherche: string | null,
  limite = 120,
): Promise<ChevalCatalogue[]> {
  return query<ChevalCatalogue>(
    `select ch.id_cheval,
            ch.nom,
            coalesce(s.departs, 0)::int as departs,
            coalesce(s.victoires, 0)::int as victoires,
            coalesce(s.places, 0)::int as places,
            s.taux_victoire_pct::float8 as taux
     from chevaux ch
     left join v_stats_chevaux s on s.cheval_id = ch.id_cheval
     where ($1::text is null or ch.nom ilike '%' || $1 || '%')
     order by coalesce(s.victoires, 0) desc, coalesce(s.taux_victoire_pct, 0) desc, ch.nom
     limit $2`,
    [recherche, limite],
  );
}

export type FiltresChevaux = {
  pluie: boolean;
  terrainHumide: boolean;
  terrainSec: boolean;
  chaud: boolean;
  froid: boolean;
  vent: boolean;
  courte: boolean;
  longue: boolean;
  attele: boolean;
  monte: boolean;
  petitPeloton: boolean;
  grosPeloton: boolean;
  weekEnd: boolean;
  parisien: boolean;
  jeune: boolean;
  age: boolean;
  peuCouru: boolean;
  deferreQuatre: boolean;
  deferreAnterieurs: boolean;
  protege: boolean;
  favori: boolean;
  outsider: boolean;
  driverEnVue: boolean;
  entraineurEnVue: boolean;
  minimum: number;
};

export const FILTRES_VIDES: FiltresChevaux = {
  pluie: false,
  terrainHumide: false,
  terrainSec: false,
  chaud: false,
  froid: false,
  vent: false,
  courte: false,
  longue: false,
  attele: false,
  monte: false,
  petitPeloton: false,
  grosPeloton: false,
  weekEnd: false,
  parisien: false,
  jeune: false,
  age: false,
  peuCouru: false,
  deferreQuatre: false,
  deferreAnterieurs: false,
  protege: false,
  favori: false,
  outsider: false,
  driverEnVue: false,
  entraineurEnVue: false,
  minimum: 3,
};

export type ChevalFiltre = {
  id_cheval: string;
  nom: string;
  courses: number;
  victoires: number;
  podiums: number;
  taux: number | null;
};

export type ResultatFiltres = {
  chevaux: ChevalFiltre[];
  courses: number;
  libelles: string[];
};

function conditionsFiltres(filtres: FiltresChevaux): {
  clauses: string[];
  libelles: string[];
} {
  const clauses: string[] = [];
  const libelles: string[] = [];
  const ajouter = (actif: boolean, clause: string, libelle: string) => {
    if (!actif) return;
    clauses.push(clause);
    libelles.push(libelle);
  };

  ajouter(filtres.pluie, "v.precipitations_jour_mm >= 3", "jour de pluie");
  ajouter(filtres.terrainHumide, "v.precipitations_7j_mm >= 20", "terrain humide");
  ajouter(filtres.terrainSec, "v.precipitations_7j_mm < 5", "terrain sec");
  ajouter(filtres.vent, "v.meteo_vent_kmh >= 30", "vent fort");

  ajouter(filtres.chaud, "v.temperature_c >= 25", "chaleur");
  ajouter(filtres.froid, "v.temperature_c <= 5", "froid");

  ajouter(filtres.courte, "c.distance_m <= 2200", "distance courte");
  ajouter(filtres.longue, "c.distance_m >= 3000", "distance longue");
  ajouter(filtres.attele, "c.specialite like 'TROT\\_ATTELE%'", "trot attelé");
  ajouter(filtres.monte, "c.specialite like 'TROT\\_MONTE%'", "trot monté");
  ajouter(filtres.petitPeloton, "c.nb_declares_partants <= 11", "petit peloton");
  ajouter(filtres.grosPeloton, "c.nb_declares_partants >= 16", "gros peloton");
  ajouter(filtres.weekEnd, "extract(isodow from c.date_course) >= 6", "le week-end");
  ajouter(
    filtres.parisien,
    "c.hippodrome_code in ('VIN', 'ENG')",
    "hippodrome parisien",
  );

  ajouter(filtres.jeune, "p.age <= 5", "cheval jeune (5 ans ou moins)");
  ajouter(filtres.age, "p.age >= 9", "cheval d'âge (9 ans ou plus)");
  ajouter(filtres.peuCouru, "coalesce(p.nb_courses, 0) <= 5", "cheval peu couru");
  ajouter(
    filtres.deferreQuatre,
    "p.deferre like 'DEFERRE\\_ANTERIEURS\\_POSTERIEURS%'",
    "déferré des quatre pieds",
  );
  ajouter(
    filtres.deferreAnterieurs,
    "p.deferre like '%ANTERIEURS%'",
    "déferré des antérieurs",
  );
  ajouter(filtres.protege, "p.deferre like 'PROTEGE%'", "protégé aux pieds");

  ajouter(filtres.favori, "p.cote_direct <= 4", "favori des cotes");
  ajouter(filtres.outsider, "p.cote_direct >= 15", "outsider");

  ajouter(
    filtres.driverEnVue,
    `exists (
       select 1 from v_stats_drivers d
       where d.driver = p.driver and d.departs >= 30 and d.taux_victoire_pct >= 15
     )`,
    "driver en vue",
  );
  ajouter(
    filtres.entraineurEnVue,
    `exists (
       select 1 from v_stats_entraineurs e
       where e.entraineur = p.entraineur and e.departs >= 30 and e.taux_victoire_pct >= 15
     )`,
    "entraîneur en vue",
  );

  return { clauses, libelles };
}

export function nombreFiltres(filtres: FiltresChevaux): number {
  return conditionsFiltres(filtres).libelles.length;
}

export async function chevauxFiltres(
  filtres: FiltresChevaux,
  recherche: string | null,
  limite = 80,
): Promise<ResultatFiltres> {
  const { clauses, libelles } = conditionsFiltres(filtres);
  const minimum = Math.max(1, Math.min(50, Math.trunc(filtres.minimum)));
  const restrictions = clauses.length > 0 ? ` and ${clauses.join(" and ")}` : "";
  const rechercheFiltre =
    recherche === null ? "" : " and ch.nom ilike '%' || $2 || '%'";

  const base = `from partants p
     join courses c on c.id = p.course_id
     join chevaux ch on ch.id_cheval = p.cheval_id
     left join v_meteo_courses v on v.course_id = c.id
     where p.statut = 'PARTANT'
       and c.arrivee_definitive
       and c.specialite like 'TROT%'${restrictions}${rechercheFiltre}`;

  const parametres: unknown[] = [minimum];
  if (recherche !== null) parametres.push(recherche);
  parametres.push(limite);

  const chevaux = await query<ChevalFiltre>(
    `select ch.id_cheval,
            ch.nom,
            count(*)::int as courses,
            count(*) filter (where p.place = 1)::int as victoires,
            count(*) filter (where p.place <= 3)::int as podiums,
            round(100.0 * count(*) filter (where p.place = 1) / count(*), 1)::float8 as taux
     ${base}
     group by ch.id_cheval, ch.nom
     having count(*) >= $1
     order by taux desc, victoires desc, courses desc, ch.nom
     limit $${parametres.length}`,
    parametres,
  );

  const parametresTotal: unknown[] = [];
  if (recherche !== null) parametresTotal.push(recherche);
  const totaux = await query<{ courses: number }>(
    `select count(distinct c.id)::int as courses
     ${base}`,
    parametresTotal,
  );

  return { chevaux, courses: totaux[0]?.courses ?? 0, libelles };
}

export type Professionnel = "drivers" | "entraineurs";

export type ProfessionnelRow = {
  nom: string;
  departs: number;
  victoires: number;
  places: number;
  non_classes: number;
  taux: number;
  taux_place: number;
};

function colonneProfessionnel(role: Professionnel): string {
  return role === "drivers" ? "driver" : "entraineur";
}

function vueProfessionnel(role: Professionnel): string {
  return role === "drivers" ? "v_stats_drivers" : "v_stats_entraineurs";
}

export async function listeProfessionnels(
  role: Professionnel,
  recherche: string | null,
  limite = 200,
): Promise<ProfessionnelRow[]> {
  const colonne = colonneProfessionnel(role);
  return query<ProfessionnelRow>(
    `select ${colonne} as nom,
            departs::int as departs, victoires::int as victoires, places::int as places,
            non_classes::int as non_classes,
            taux_victoire_pct::float8 as taux, taux_place_pct::float8 as taux_place
     from ${vueProfessionnel(role)}
     where ($1::text is null or ${colonne} ilike '%' || $1 || '%')
     order by victoires desc, taux_victoire_pct desc
     limit $2`,
    [recherche, limite],
  );
}

export async function ficheProfessionnel(
  role: Professionnel,
  nom: string,
): Promise<ProfessionnelRow | null> {
  const colonne = colonneProfessionnel(role);
  const lignes = await querySouple<ProfessionnelRow>(
    `select ${colonne} as nom,
            departs::int as departs, victoires::int as victoires, places::int as places,
            non_classes::int as non_classes,
            taux_victoire_pct::float8 as taux, taux_place_pct::float8 as taux_place
     from ${vueProfessionnel(role)}
     where ${colonne} = $1`,
    [nom],
  );
  return lignes[0] ?? null;
}

export type VentilationRow = {
  cle: string;
  departs: number;
  victoires: number;
  places: number;
  taux: number | null;
};

export async function ventilationProfessionnel(
  role: Professionnel,
  nom: string,
  par: "hippodrome" | "discipline",
): Promise<VentilationRow[]> {
  const colonne = colonneProfessionnel(role);
  const groupe = par === "hippodrome" ? "c.hippodrome_code" : "c.specialite";
  return querySouple<VentilationRow>(
    `select ${groupe} as cle,
            count(*)::int as departs,
            (count(*) filter (where p.place = 1))::int as victoires,
            (count(*) filter (where p.place <= 3))::int as places,
            round(100.0 * count(*) filter (where p.place = 1) / nullif(count(*), 0), 2)::float8 as taux
     from partants p
     join courses c on c.id = p.course_id
     where c.arrivee_definitive
       and p.statut = 'PARTANT'
       and p.${colonne} = $1
       and ${groupe} is not null
     group by ${groupe}
     order by victoires desc, departs desc
     limit 20`,
    [nom],
  );
}

export async function sortiesDesChevaux(ids: string[]): Promise<Sortie[]> {
  if (ids.length === 0) return [];
  return querySouple<Sortie>(
    `select p.cheval_id,
            c.date_course::text as date_course,
            coalesce(h.libelle_court, c.hippodrome_code) as hippodrome,
            c.distance_m,
            p.place,
            p.driver,
            p.entraineur,
            m.humidite
     from partants p
     join courses c on c.id = p.course_id
     left join hippodromes h on h.code = c.hippodrome_code
     left join v_meteo_courses m on m.course_id = c.id
     where p.cheval_id = any($1::text[])
       and c.arrivee_definitive
       and p.statut = 'PARTANT'
     order by p.cheval_id, c.date_course desc`,
    [ids],
  );
}

export type ChevalNom = {
  id_cheval: string;
  nom: string;
};

export async function nomsChevaux(ids: string[]): Promise<ChevalNom[]> {
  if (ids.length === 0) return [];
  return querySouple<ChevalNom>(
    `select id_cheval, nom from chevaux where id_cheval = any($1::text[])`,
    [ids],
  );
}

export type PartantComparaison = {
  id_cheval: string;
  nom: string;
  num_pmu: number;
};

export async function partantsDeLaCourse(courseId: number): Promise<PartantComparaison[]> {
  return querySouple<PartantComparaison>(
    `select p.cheval_id as id_cheval, p.nom, p.num_pmu
     from partants p
     where p.course_id = $1 and p.cheval_id is not null and p.statut = 'PARTANT'
     order by p.num_pmu`,
    [courseId],
  );
}

export type StatsProfessionnel = {
  nom: string;
  courses: number;
  victoires: number;
  taux: number;
};

export async function statsProfessionnelsPeriode(
  role: "drivers" | "entraineurs",
  noms: string[],
  mois = 12,
): Promise<StatsProfessionnel[]> {
  if (noms.length === 0) return [];
  const colonne = role === "drivers" ? "p.driver" : "p.entraineur";
  return querySouple<StatsProfessionnel>(
    `select ${colonne} as nom,
            count(*)::int as courses,
            (count(*) filter (where p.place = 1))::int as victoires,
            round(100.0 * count(*) filter (where p.place = 1) / nullif(count(*), 0), 1)::float8 as taux
     from partants p
     join courses c on c.id = p.course_id
     where c.arrivee_definitive
       and p.statut = 'PARTANT'
       and ${colonne} = any($1::text[])
       and c.date_course >= current_date - make_interval(months => $2)
     group by ${colonne}`,
    [noms, mois],
  );
}
