-- LE VERDICT — schéma privé
-- Toutes les données vivent dans le schéma "verdict", qui n'est PAS exposé par l'API.
-- Les joueurs n'y accèdent que par les fonctions publiques (002_fonctions.sql),
-- qui vérifient le jeton du joueur, son rôle et la phase du procès.

create schema if not exists verdict;
revoke all on schema verdict from public;
revoke all on schema verdict from anon, authenticated;

-- ---------------------------------------------------------------- Affaires
create table verdict.cases (
  id         text primary key,
  sort       int  not null default 0,
  titre      text not null,
  niveau     text not null check (niveau in ('facile','intermediaire','difficile')),
  age        int  not null,
  pitch      text not null,
  duree      text not null default '',
  ouverture  jsonb not null,   -- rendu public au lancement de la partie
  solution   jsonb not null    -- secret jusqu'à la phase Révélation
);

create table verdict.case_cards (
  case_id    text not null references verdict.cases(id) on delete cascade,
  id         text not null,
  type       text not null check (type in ('preuve','temoignage','evenement','question')),
  visibilite text not null check (visibilite in ('public','accusation','defense','evenement','jures')),
  sort       int  not null default 0,
  titre      text not null,
  texte      text not null,
  details    jsonb not null default '{}'::jsonb,
  primary key (case_id, id)
);

-- ---------------------------------------------------------------- Salles
create table verdict.rooms (
  id               uuid primary key default gen_random_uuid(),
  code             text not null unique,
  case_id          text not null references verdict.cases(id),
  phase            text not null default 'salon',
  phase_started_at timestamptz not null default now(),
  phase_ends_at    timestamptz,
  speaker          jsonb,
  manche           int not null default 1,
  result           jsonb,
  version          bigint not null default 1,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table verdict.players (
  id              uuid primary key default gen_random_uuid(),
  room_id         uuid not null references verdict.rooms(id) on delete cascade,
  token           uuid not null unique default gen_random_uuid(),
  recovery        text not null,
  recovery_fails  int  not null default 0,
  name            text not null,
  avatar          text not null,
  role            text check (role in ('juge','accusation','defense','jure')),
  is_host         boolean not null default false,
  objections_left int not null default 2,
  joined_at       timestamptz not null default now(),
  last_seen       timestamptz not null default now()
);
create unique index players_room_name on verdict.players (room_id, lower(name));
create index players_room on verdict.players (room_id);

-- Pièces rendues publiques dans une salle (copie, jamais de lien vers les secrets)
create table verdict.room_cards (
  room_id     uuid not null references verdict.rooms(id) on delete cascade,
  card_id     text not null,
  type        text not null,
  titre       text not null,
  texte       text not null,
  details     jsonb not null default '{}'::jsonb,
  source      text not null,        -- public | accusation | defense | evenement
  revealed_at timestamptz not null default clock_timestamp(),
  objection   jsonb,                -- {par, motif, statut: en_attente|retenue|rejetee}
  primary key (room_id, card_id)
);

create table verdict.contradictions (
  id         bigserial primary key,
  room_id    uuid not null references verdict.rooms(id) on delete cascade,
  a          text not null,
  b          text not null,
  par        text not null,
  par_nom    text not null,
  created_at timestamptz not null default now()
);

create table verdict.questions (
  id         bigserial primary key,
  room_id    uuid not null references verdict.rooms(id) on delete cascade,
  player_id  uuid references verdict.players(id) on delete set null,
  auteur     text not null,
  texte      text not null,
  cible      text not null default 'tous',
  statut     text not null default 'nouvelle' check (statut in ('nouvelle','posee','ecartee')),
  created_at timestamptz not null default now()
);

create table verdict.log (
  id         bigserial primary key,
  room_id    uuid not null references verdict.rooms(id) on delete cascade,
  kind       text not null,
  texte      text not null,
  created_at timestamptz not null default clock_timestamp()
);
create index log_room on verdict.log (room_id, id desc);

-- Bulletins : personne ne peut les lire, seule la clôture du scrutin les compte
create table verdict.votes (
  room_id    uuid not null references verdict.rooms(id) on delete cascade,
  player_id  uuid not null references verdict.players(id) on delete cascade,
  verdict    boolean not null,
  coupable   text,
  created_at timestamptz not null default now(),
  primary key (room_id, player_id)
);

create table verdict.predictions (
  room_id    uuid primary key references verdict.rooms(id) on delete cascade,
  player_id  uuid not null references verdict.players(id) on delete cascade,
  verdict    boolean not null,
  coupable   text
);

create table verdict.scores (
  room_id    uuid not null references verdict.rooms(id) on delete cascade,
  player_id  uuid not null references verdict.players(id) on delete cascade,
  points     int not null,
  detail     jsonb not null,
  primary key (room_id, player_id)
);

-- Défense en profondeur : RLS activée partout, aucune règle = aucun accès direct
do $$
declare t text;
begin
  foreach t in array array['cases','case_cards','rooms','players','room_cards','contradictions',
                           'questions','log','votes','predictions','scores'] loop
    execute format('alter table verdict.%I enable row level security', t);
    execute format('revoke all on verdict.%I from public, anon, authenticated', t);
  end loop;
end $$;
revoke all on all sequences in schema verdict from public, anon, authenticated;
