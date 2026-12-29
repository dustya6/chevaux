create table if not exists hippodromes (
    code text primary key,
    libelle_court text not null,
    libelle_long text,
    latitude double precision,
    longitude double precision,
    geocode_source text,
    geocoded_at timestamptz
);

create table if not exists reunions (
    date_course date not null,
    num_officiel smallint not null,
    hippodrome_code text references hippodromes (code),
    pays text,
    nature text,
    audience text,
    statut text,
    specialites text[],
    meteo_temperature_c smallint,
    meteo_vent_kmh smallint,
    meteo_direction_vent text,
    meteo_nebulosite_code text,
    meteo_nebulosite text,
    meteo_prevision_at timestamptz,
    primary key (date_course, num_officiel)
);

create table if not exists courses (
    id bigint generated always as identity primary key,
    date_course date not null,
    num_reunion smallint not null,
    num_course smallint not null,
    hippodrome_code text references hippodromes (code),
    libelle text not null,
    libelle_court text,
    discipline text,
    specialite text,
    distance_m integer,
    allocation_eur bigint,
    heure_depart timestamptz,
    nb_declares_partants smallint,
    statut text,
    conditions text,
    arrivee_definitive boolean not null default false,
    ordre_arrivee jsonb,
    updated_at timestamptz not null default now(),
    unique (date_course, num_reunion, num_course)
);

create table if not exists chevaux (
    id_cheval text primary key,
    nom text not null,
    pere text,
    mere text,
    race text,
    sexe text,
    robe text,
    updated_at timestamptz not null default now()
);

create table if not exists partants (
    course_id bigint not null references courses (id) on delete cascade,
    num_pmu smallint not null,
    cheval_id text references chevaux (id_cheval),
    nom text not null,
    age smallint,
    sexe text,
    race text,
    driver text,
    entraineur text,
    eleveur text,
    proprietaire text,
    deferre text,
    oeilleres text,
    musique text,
    nb_courses integer,
    nb_victoires integer,
    nb_places integer,
    nb_places_2 integer,
    nb_places_3 integer,
    gains_carriere_centimes bigint,
    gains_victoires_centimes bigint,
    gains_place_centimes bigint,
    gains_annee_centimes bigint,
    gains_annee_precedente_centimes bigint,
    place smallint,
    statut text,
    cote_direct numeric(8, 2),
    reduction_km_ms integer,
    temps_obtenu_ms integer,
    primary key (course_id, num_pmu)
);

create table if not exists performances (
    id bigint generated always as identity primary key,
    cheval_id text references chevaux (id_cheval),
    nom_cheval text not null,
    date_course date not null,
    hippodrome text,
    nom_prix text,
    discipline text,
    allocation_eur bigint,
    distance_m integer,
    nb_participants smallint,
    temps_du_premier_ms integer,
    place smallint,
    statut_arrivee text,
    reduction_km_ms integer,
    distance_parcourue_m integer,
    jockey text
);

create table if not exists meteos (
    hippodrome_code text not null references hippodromes (code),
    date_course date not null,
    temperature_min_c numeric(4, 1),
    temperature_max_c numeric(4, 1),
    temperature_moyenne_c numeric(4, 1),
    precipitations_mm numeric(6, 1),
    vent_max_kmh numeric(5, 1),
    precipitations_7j_mm numeric(7, 1),
    source text not null default 'open-meteo-archive',
    collected_at timestamptz not null default now(),
    primary key (hippodrome_code, date_course)
);


create table if not exists pronostics (
    course_id bigint not null references courses (id) on delete cascade,
    num_pmu smallint not null,
    score double precision not null,
    probabilite double precision not null,
    cote double precision,
    proba_marche double precision,
    valeur double precision,
    modele text not null,
    calibre boolean not null default false,
    calcule_at timestamptz not null default now(),
    primary key (course_id, num_pmu)
);

create table if not exists evaluations_modele (
    id bigserial primary key,
    modele text not null,
    calcule_at timestamptz not null default now(),
    courses int not null,
    partants int not null,
    courses_ajustement int not null,
    courses_evaluation int not null,
    temperature double precision not null,
    calibre boolean not null,
    log_loss_modele double precision,
    log_loss_marche double precision,
    log_loss_uniforme double precision
);

alter table hippodromes add column if not exists latitude double precision;
alter table hippodromes add column if not exists longitude double precision;
alter table hippodromes add column if not exists geocode_source text;
alter table hippodromes add column if not exists geocoded_at timestamptz;
alter table reunions add column if not exists meteo_temperature_c smallint;
alter table reunions add column if not exists meteo_vent_kmh smallint;
alter table reunions add column if not exists meteo_direction_vent text;
alter table reunions add column if not exists meteo_nebulosite_code text;
alter table reunions add column if not exists meteo_nebulosite text;
alter table reunions add column if not exists meteo_prevision_at timestamptz;
alter table courses add column if not exists conditions text;
alter table partants add column if not exists reduction_km_ms integer;
alter table partants add column if not exists temps_obtenu_ms integer;
alter table partants add column if not exists cote_reference numeric(8, 2);

create table if not exists cotes_historique (
    course_id bigint not null references courses (id) on delete cascade,
    num_pmu smallint not null,
    releve_at timestamptz not null default now(),
    cote numeric(8, 2) not null,
    primary key (course_id, num_pmu, releve_at)
);

do $$
declare
    existing_constraint text;
begin
    select conname
    into existing_constraint
    from pg_constraint
    where conrelid = 'performances'::regclass
      and contype = 'u'
      and pg_get_constraintdef(oid) like '%nom_cheval%';
    if existing_constraint is not null then
        execute format('alter table performances drop constraint %I', existing_constraint);
    end if;
end $$;

create unique index if not exists uq_performances_identite
    on performances (nom_cheval, date_course, hippodrome, nom_prix) nulls not distinct;

create index if not exists idx_courses_date on courses (date_course);
create index if not exists idx_courses_specialite on courses (specialite, date_course);
create index if not exists idx_courses_hippodrome on courses (hippodrome_code, date_course);
create index if not exists idx_partants_cheval on partants (cheval_id);
create index if not exists idx_partants_driver on partants (driver);
create index if not exists idx_partants_entraineur on partants (entraineur);
create index if not exists idx_performances_cheval on performances (cheval_id, date_course);
create index if not exists idx_performances_nom on performances (nom_cheval, date_course);
create index if not exists idx_meteos_date on meteos (date_course);
create index if not exists idx_pronostics_course on pronostics (course_id);
create index if not exists idx_evaluations_modele on evaluations_modele (modele, id desc);
create index if not exists idx_cotes_historique on cotes_historique (course_id, num_pmu, releve_at desc);

-- Comptes et abonnement premium (utilises par l'interface web).
create table if not exists utilisateurs (
    id bigint generated always as identity primary key,
    email text not null unique,
    role text not null default 'membre',
    cree_le timestamptz not null default now(),
    derniere_connexion_at timestamptz
);

alter table utilisateurs add column if not exists mot_de_passe_hache text;
alter table utilisateurs add column if not exists mot_de_passe_maj_at timestamptz;

create table if not exists abonnements (
    utilisateur_id bigint primary key references utilisateurs (id) on delete cascade,
    formule text not null default 'gratuit',
    origine text not null default 'maquette',
    debut_at timestamptz not null default now(),
    fin_at timestamptz,
    maj_at timestamptz not null default now()
);

create table if not exists sessions (
    jeton_hache text primary key,
    utilisateur_id bigint not null references utilisateurs (id) on delete cascade,
    cree_le timestamptz not null default now(),
    expire_at timestamptz not null
);

create table if not exists jetons_connexion (
    jeton_hache text primary key,
    email text not null,
    cree_le timestamptz not null default now(),
    expire_at timestamptz not null,
    utilise_at timestamptz
);

create index if not exists idx_sessions_utilisateur on sessions (utilisateur_id);
create index if not exists idx_jetons_connexion_email on jetons_connexion (email, cree_le desc);

-- Codes cadeaux donnant un acces Premium temporaire. Le code n'est jamais stocke en clair,
-- seulement son empreinte : il est affiche une seule fois, a la creation.
create table if not exists codes_cadeaux (
    id bigint generated always as identity primary key,
    code_hache text not null unique,
    duree_jours integer not null check (duree_jours > 0),
    libelle text,
    cree_le timestamptz not null default now(),
    expire_le timestamptz,
    utilise_le timestamptz,
    utilisateur_id bigint references utilisateurs (id) on delete set null
);

create index if not exists idx_codes_cadeaux_utilisateur on codes_cadeaux (utilisateur_id);

-- Limitation de debit des tentatives (adresse IP hachee, jamais en clair).
create table if not exists tentatives (
    id bigint generated always as identity primary key,
    action text not null,
    ip_hache text not null,
    cree_le timestamptz not null default now()
);

create index if not exists idx_tentatives_action on tentatives (action, ip_hache, cree_le desc);
