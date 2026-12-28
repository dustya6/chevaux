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
    round(100.0 * count(*) filter (where p.place = 1) / nullif(count(*), 0), 2) as taux_victoire_pct
from partants p
join courses c on c.id = p.course_id
where c.arrivee_definitive
  and p.statut = 'PARTANT'
  and p.place is not null
group by p.cheval_id, p.nom;

create or replace view v_stats_drivers as
select
    p.driver,
    count(*) as departs,
    count(*) filter (where p.place = 1) as victoires,
    count(*) filter (where p.place <= 3) as places,
    round(100.0 * count(*) filter (where p.place = 1) / nullif(count(*), 0), 2) as taux_victoire_pct
from partants p
join courses c on c.id = p.course_id
where c.arrivee_definitive
  and p.statut = 'PARTANT'
  and p.place is not null
  and p.driver is not null
group by p.driver;

create or replace view v_stats_entraineurs as
select
    p.entraineur,
    count(*) as departs,
    count(*) filter (where p.place = 1) as victoires,
    count(*) filter (where p.place <= 3) as places,
    round(100.0 * count(*) filter (where p.place = 1) / nullif(count(*), 0), 2) as taux_victoire_pct
from partants p
join courses c on c.id = p.course_id
where c.arrivee_definitive
  and p.statut = 'PARTANT'
  and p.place is not null
  and p.entraineur is not null
group by p.entraineur;

create or replace view v_stats_deferrage as
select
    p.deferre,
    count(*) as departs,
    count(*) filter (where p.place = 1) as victoires,
    round(100.0 * count(*) filter (where p.place = 1) / nullif(count(*), 0), 2) as taux_victoire_pct
from partants p
join courses c on c.id = p.course_id
where c.arrivee_definitive
  and c.specialite like 'TROT%'
  and p.statut = 'PARTANT'
  and p.place is not null
group by p.deferre;
