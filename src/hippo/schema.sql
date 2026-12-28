create table if not exists hippodromes (
    code text primary key,
    libelle_court text not null,
    libelle_long text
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
    jockey text,
    unique (nom_cheval, date_course, hippodrome, nom_prix)
);

create index if not exists idx_courses_date on courses (date_course);
create index if not exists idx_courses_specialite on courses (specialite, date_course);
create index if not exists idx_partants_cheval on partants (cheval_id);
create index if not exists idx_partants_driver on partants (driver);
create index if not exists idx_partants_entraineur on partants (entraineur);
create index if not exists idx_performances_cheval on performances (nom_cheval, date_course);
