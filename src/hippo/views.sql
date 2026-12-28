drop view if exists
    v_courses,
    v_trot_france,
    v_meteo_courses,
    v_partants_courses,
    v_stats_chevaux,
    v_stats_drivers,
    v_stats_entraineurs,
    v_stats_deferrage,
    v_stats_ferrage_cheval,
    v_affinite_meteo_cheval,
    v_pronostics,
    v_cote_mouvement,
    v_evaluations_modele
cascade;

create or replace view v_courses as
select
    c.id,
    c.date_course,
    c.num_reunion,
    c.num_course,
    c.hippodrome_code,
    c.libelle,
    c.discipline,
    c.specialite,
    c.distance_m,
    c.allocation_eur,
    c.heure_depart,
    c.nb_declares_partants,
    c.statut,
    c.conditions,
    c.arrivee_definitive,
    c.ordre_arrivee,
    r.pays,
    r.nature,
    r.meteo_temperature_c,
    r.meteo_vent_kmh,
    r.meteo_direction_vent,
    r.meteo_nebulosite,
    r.meteo_nebulosite_code
from courses c
join reunions r
    on r.date_course = c.date_course
   and r.num_officiel = c.num_reunion;

create or replace view v_trot_france as
select *
from v_courses
where pays = 'FRA'
  and specialite like 'TROT%';

create or replace view v_meteo_courses as
select
    c.id as course_id,
    c.date_course,
    c.hippodrome_code,
    coalesce(r.meteo_temperature_c, m.temperature_moyenne_c)::float8 as temperature_c,
    m.temperature_moyenne_c::float8 as temperature_archive_c,
    case
        when r.meteo_temperature_c is not null then 'pmu'
        when m.temperature_moyenne_c is not null then 'open-meteo'
        else null
    end as temperature_source,
    m.temperature_min_c::float8 as temperature_min_c,
    m.temperature_max_c::float8 as temperature_max_c,
    m.precipitations_mm::float8 as precipitations_jour_mm,
    m.precipitations_7j_mm::float8 as precipitations_7j_mm,
    case
        when m.precipitations_7j_mm is null then null
        when m.precipitations_7j_mm < 5 then 'sec'
        when m.precipitations_7j_mm < 20 then 'humide'
        when m.precipitations_7j_mm < 40 then 'tres_humide'
        else 'detrempe'
    end as humidite,
    r.meteo_nebulosite,
    r.meteo_vent_kmh
from courses c
join reunions r
    on r.date_course = c.date_course
   and r.num_officiel = c.num_reunion
left join meteos m
    on m.hippodrome_code = c.hippodrome_code
   and m.date_course = c.date_course;

create or replace view v_partants_courses as
select
    c.date_course,
    c.id as course_id,
    c.specialite,
    c.distance_m,
    p.num_pmu,
    p.cheval_id,
    p.nom,
    p.age,
    p.driver,
    p.entraineur,
    p.deferre,
    p.place,
    p.cote_direct,
    p.cote_reference,
    p.reduction_km_ms,
    p.gains_carriere_centimes
from partants p
join courses c on c.id = p.course_id
where p.statut = 'PARTANT';

create or replace view v_stats_chevaux as
select
    p.cheval_id,
    p.nom,
    count(*) as departs,
    count(*) filter (where p.place = 1) as victoires,
    count(*) filter (where p.place <= 3) as places,
    count(*) filter (where p.place is null) as non_classes,
    round(100.0 * count(*) filter (where p.place = 1) / nullif(count(*), 0), 2) as taux_victoire_pct,
    round(100.0 * count(*) filter (where p.place <= 3) / nullif(count(*), 0), 2) as taux_place_pct
from partants p
join courses c on c.id = p.course_id
where c.arrivee_definitive
  and p.statut = 'PARTANT'
group by p.cheval_id, p.nom;

create or replace view v_stats_drivers as
select
    p.driver,
    count(*) as departs,
    count(*) filter (where p.place = 1) as victoires,
    count(*) filter (where p.place <= 3) as places,
    count(*) filter (where p.place is null) as non_classes,
    round(100.0 * count(*) filter (where p.place = 1) / nullif(count(*), 0), 2) as taux_victoire_pct,
    round(100.0 * count(*) filter (where p.place <= 3) / nullif(count(*), 0), 2) as taux_place_pct
from partants p
join courses c on c.id = p.course_id
where c.arrivee_definitive
  and p.statut = 'PARTANT'
  and p.driver is not null
group by p.driver;

create or replace view v_stats_entraineurs as
select
    p.entraineur,
    count(*) as departs,
    count(*) filter (where p.place = 1) as victoires,
    count(*) filter (where p.place <= 3) as places,
    count(*) filter (where p.place is null) as non_classes,
    round(100.0 * count(*) filter (where p.place = 1) / nullif(count(*), 0), 2) as taux_victoire_pct,
    round(100.0 * count(*) filter (where p.place <= 3) / nullif(count(*), 0), 2) as taux_place_pct
from partants p
join courses c on c.id = p.course_id
where c.arrivee_definitive
  and p.statut = 'PARTANT'
  and p.entraineur is not null
group by p.entraineur;

create or replace view v_stats_deferrage as
select
    p.deferre,
    count(*) as departs,
    count(*) filter (where p.place = 1) as victoires,
    count(*) filter (where p.place is null) as non_classes,
    round(100.0 * count(*) filter (where p.place = 1) / nullif(count(*), 0), 2) as taux_victoire_pct
from partants p
join courses c on c.id = p.course_id
where c.arrivee_definitive
  and c.specialite like 'TROT%'
  and p.statut = 'PARTANT'
group by p.deferre;

create or replace view v_stats_ferrage_cheval as
select
    p.cheval_id,
    p.deferre,
    count(*)::int as courses,
    count(*) filter (where p.place = 1)::int as victoires,
    round(100.0 * count(*) filter (where p.place = 1) / nullif(count(*), 0), 2) as taux_victoire_pct
from partants p
join courses c on c.id = p.course_id
where c.arrivee_definitive
  and c.specialite like 'TROT%'
  and p.statut = 'PARTANT'
  and p.cheval_id is not null
  and p.deferre is not null
group by p.cheval_id, p.deferre;

create or replace view v_affinite_meteo_cheval as
select
    t.cheval_id,
    t.nom,
    t.tranche,
    count(*) as courses,
    count(*) filter (where t.place = 1) as victoires,
    count(*) filter (where t.place <= 3) as places,
    count(*) filter (where t.place is null) as non_classes,
    round(100.0 * count(*) filter (where t.place = 1) / nullif(count(*), 0), 2) as taux_victoire_pct
from (
    select
        p.cheval_id,
        p.nom,
        p.place,
        case
            when v.temperature_archive_c <= 8 then 'froid'
            when v.temperature_archive_c <= 18 then 'doux'
            else 'chaud'
        end as tranche
    from partants p
    join courses c on c.id = p.course_id
    join v_meteo_courses v on v.course_id = c.id
    where c.arrivee_definitive
      and p.statut = 'PARTANT'
      and v.temperature_archive_c is not null
) t
group by t.cheval_id, t.nom, t.tranche;

create or replace view v_pronostics as
select
    pr.course_id,
    c.date_course,
    c.num_reunion,
    c.num_course,
    c.hippodrome_code,
    c.libelle,
    c.specialite,
    c.distance_m,
    c.heure_depart,
    pr.num_pmu,
    p.nom,
    p.driver,
    p.entraineur,
    p.deferre,
    row_number() over (partition by pr.course_id order by pr.probabilite desc, pr.num_pmu)::int as rang,
    pr.probabilite::float8 as probabilite,
    pr.cote::float8 as cote,
    p.cote_reference::float8 as cote_reference,
    pr.proba_marche::float8 as proba_marche,
    pr.valeur::float8 as valeur,
    pr.score::float8 as score,
    pr.modele,
    pr.calibre,
    pr.calcule_at
from pronostics pr
join courses c on c.id = pr.course_id
left join partants p on p.course_id = pr.course_id and p.num_pmu = pr.num_pmu;

create or replace view v_cote_mouvement as
select
    h.course_id,
    h.num_pmu,
    (array_agg(h.cote order by h.releve_at))[1] as cote_ouverture,
    (array_agg(h.cote order by h.releve_at desc))[1] as cote_derniere,
    min(h.cote) as cote_min,
    max(h.cote) as cote_max,
    min(h.releve_at) as premier_releve_at,
    max(h.releve_at) as dernier_releve_at,
    count(*)::int as releves
from cotes_historique h
group by h.course_id, h.num_pmu;

create or replace view v_evaluations_modele as
select
    id,
    modele,
    calcule_at,
    courses,
    partants,
    courses_ajustement,
    courses_evaluation,
    temperature::float8 as temperature,
    calibre,
    log_loss_modele::float8 as log_loss_modele,
    log_loss_marche::float8 as log_loss_marche,
    log_loss_uniforme::float8 as log_loss_uniforme
from evaluations_modele;
