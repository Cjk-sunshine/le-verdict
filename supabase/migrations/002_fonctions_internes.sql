-- LE VERDICT — fonctions serveur
-- Fonctions internes : schéma "verdict" (non appelables par les joueurs).
-- Fonctions publiques : schéma "public", SECURITY DEFINER, chacune vérifie
-- le jeton du joueur, son rôle et la phase avant de lire ou d'écrire.

-- ================================================================ Internes

create or replace function verdict.phases() returns text[]
language sql immutable set search_path = '' as $$
  select array['salon','ouverture','distribution','preparation','plaidoirie_ouverture',
               'debat','plaidoiries_finales','deliberation','vote','revelation']::text[]
$$;

create or replace function verdict.phase_duration(p_niveau text, p_phase text) returns int
language sql immutable set search_path = '' as $$
  select case p_phase
    when 'preparation'  then case p_niveau when 'facile' then 180 when 'intermediaire' then 240 else 300 end
    when 'debat'        then case p_niveau when 'facile' then 600 when 'intermediaire' then 900 else 1200 end
    when 'deliberation' then case p_niveau when 'facile' then 180 when 'intermediaire' then 240 else 300 end
    else null end
$$;

create or replace function verdict.err(p_code text) returns void
language plpgsql set search_path = '' as $$
begin
  raise exception '%', p_code using errcode = 'P0001';
end $$;

-- Joueur correspondant au jeton (verrouille la salle pour éviter les courses)
create or replace function verdict.me(p_token uuid, p_lock boolean default false)
returns verdict.players
language plpgsql set search_path = '' as $$
declare v verdict.players;
begin
  if p_token is null then perform verdict.err('session_invalide'); end if;
  select * into v from verdict.players where token = p_token;
  if not found then perform verdict.err('session_invalide'); end if;
  if p_lock then perform 1 from verdict.rooms where id = v.room_id for update; end if;
  return v;
end $$;

create or replace function verdict.room(p_id uuid) returns verdict.rooms
language sql stable set search_path = '' as $$
  select * from verdict.rooms where id = p_id
$$;

-- Prévient tous les téléphones qu'il y a du nouveau (le message ne contient qu'un numéro)
create or replace function verdict.bump(p_room uuid) returns void
language plpgsql set search_path = '' as $$
declare v_code text; v_version bigint;
begin
  update verdict.rooms set version = version + 1, updated_at = now()
   where id = p_room returning code, version into v_code, v_version;
  begin
    perform realtime.send(jsonb_build_object('v', v_version), 'v', 'verdict-' || v_code, false);
  exception when others then null;  -- le relevé régulier prend le relais
  end;
end $$;

create or replace function verdict.add_log(p_room uuid, p_kind text, p_texte text) returns void
language sql set search_path = '' as $$
  insert into verdict.log (room_id, kind, texte) values (p_room, p_kind, p_texte)
$$;

create or replace function verdict.role_label(p_role text) returns text
language sql immutable set search_path = '' as $$
  select case p_role when 'juge' then 'le juge' when 'accusation' then 'l''accusation'
                     when 'defense' then 'la défense' when 'jure' then 'un juré' else '' end
$$;

create or replace function verdict.new_code() returns text
language plpgsql set search_path = '' as $$
declare v text; letters text := 'ABCDEFGHJKLMNPQRSTUVWXYZ'; i int;
begin
  loop
    v := '';
    for i in 1..4 loop
      v := v || substr(letters, 1 + floor(random() * length(letters))::int, 1);
    end loop;
    exit when not exists (select 1 from verdict.rooms where code = v);
  end loop;
  return v;
end $$;

create or replace function verdict.clean_name(p_name text) returns text
language plpgsql set search_path = '' as $$
declare v text := btrim(regexp_replace(coalesce(p_name,''), '\s+', ' ', 'g'));
begin
  if length(v) < 1 or length(v) > 20 then perform verdict.err('prenom_invalide'); end if;
  return v;
end $$;

create or replace function verdict.clean_avatar(p_avatar text) returns text
language sql immutable set search_path = '' as $$
  select case when p_avatar ~ '^[a-z0-9_-]{1,24}$' then p_avatar else 'hibou' end
$$;

create or replace function verdict.session_json(p verdict.players) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('code', r.code, 'token', p.token, 'recovery', p.recovery, 'player_id', p.id)
    from verdict.rooms r where r.id = p.room_id
$$;

-- Rend publiques les cartes d'une visibilité donnée (copie du contenu)
create or replace function verdict.reveal_cards(p_room uuid, p_case text, p_visibilite text) returns void
language sql set search_path = '' as $$
  insert into verdict.room_cards (room_id, card_id, type, titre, texte, details, source)
  select p_room, c.id, c.type, c.titre, c.texte, c.details, c.visibilite
    from verdict.case_cards c
   where c.case_id = p_case and c.visibilite = p_visibilite
   order by c.sort
  on conflict do nothing
$$;

-- Révèle le prochain événement non encore déclenché ; renvoie son titre ou null
create or replace function verdict.reveal_next_event(p_room uuid, p_case text) returns text
language plpgsql set search_path = '' as $$
declare c verdict.case_cards;
begin
  select * into c from verdict.case_cards cc
   where cc.case_id = p_case and cc.visibilite = 'evenement'
     and not exists (select 1 from verdict.room_cards rc where rc.room_id = p_room and rc.card_id = cc.id)
   order by cc.sort limit 1;
  if not found then return null; end if;
  insert into verdict.room_cards (room_id, card_id, type, titre, texte, details, source)
  values (p_room, c.id, c.type, c.titre, c.texte, c.details, 'evenement');
  perform verdict.add_log(p_room, 'evenement', 'Coup de théâtre : ' || c.titre);
  return c.titre;
end $$;

-- Clôture du scrutin : décompte public + points (individuels, privés)
create or replace function verdict.close_vote(p_room uuid) returns void
language plpgsql set search_path = '' as $$
declare
  r verdict.rooms; s jsonb; v_truth boolean; v_culprit text;
  n_oui int; n_non int; n_total int; v_jury text; v_coupables jsonb;
  pr verdict.predictions; p record; pts int; det jsonb;
begin
  select * into r from verdict.rooms where id = p_room;
  select solution into s from verdict.cases where id = r.case_id;
  v_truth   := (s->>'accuse_responsable')::boolean;
  v_culprit := s->>'vrai_responsable';

  select count(*) filter (where verdict), count(*) filter (where not verdict), count(*)
    into n_oui, n_non, n_total from verdict.votes where room_id = p_room;
  v_jury := case when n_oui > n_non then 'responsable' else 'non_responsable' end;
  select coalesce(jsonb_object_agg(coupable, n), '{}'::jsonb) into v_coupables
    from (select coupable, count(*) n from verdict.votes
           where room_id = p_room and coupable is not null group by coupable) t;

  update verdict.rooms set result = jsonb_build_object(
      'responsable', n_oui, 'non_responsable', n_non, 'total', n_total,
      'jures', (select count(*) from verdict.players where room_id = p_room and role = 'jure'),
      'verdict_jury', v_jury, 'egalite', n_oui = n_non, 'coupables', v_coupables)
   where id = p_room;

  delete from verdict.scores where room_id = p_room;
  select * into pr from verdict.predictions where room_id = p_room;

  for p in select * from verdict.players where room_id = p_room loop
    pts := 0; det := '[]'::jsonb;
    if p.role = 'jure' then
      if exists (select 1 from verdict.votes v where v.room_id = p_room and v.player_id = p.id and v.verdict = v_truth) then
        pts := pts + 2; det := det || jsonb_build_array('Ton vote correspond à la vérité : +2');
      elsif exists (select 1 from verdict.votes v where v.room_id = p_room and v.player_id = p.id) then
        det := det || jsonb_build_array('Ton vote ne correspond pas à la vérité : 0');
      else
        det := det || jsonb_build_array('Tu n''as pas voté : 0');
      end if;
      if v_culprit is not null and exists (select 1 from verdict.votes v where v.room_id = p_room and v.player_id = p.id and v.coupable = v_culprit) then
        pts := pts + 1; det := det || jsonb_build_array('Tu as trouvé le vrai responsable : +1');
      end if;
    elsif p.role = 'accusation' then
      pts := n_oui; det := jsonb_build_array(format('%s juré(s) convaincu(s) : +%s', n_oui, n_oui));
    elsif p.role = 'defense' then
      pts := n_non; det := jsonb_build_array(format('%s juré(s) convaincu(s) : +%s', n_non, n_non));
    elsif p.role = 'juge' then
      if pr.player_id is null then
        det := jsonb_build_array('Pas de prédiction scellée : 0');
      else
        if pr.verdict = v_truth then pts := pts + 2; det := det || jsonb_build_array('Ta prédiction était juste : +2');
        else det := det || jsonb_build_array('Ta prédiction était fausse : 0'); end if;
        if v_culprit is not null and pr.coupable = v_culprit then
          pts := pts + 1; det := det || jsonb_build_array('Tu avais deviné le vrai responsable : +1');
        end if;
      end if;
    end if;
    insert into verdict.scores (room_id, player_id, points, detail) values (p_room, p.id, pts, det);
  end loop;
end $$;

-- Entrée dans une phase : minuteur et effets automatiques
create or replace function verdict.enter_phase(p_room uuid, p_phase text) returns void
language plpgsql set search_path = '' as $$
declare r verdict.rooms; v_niveau text; d int;
begin
  select * into r from verdict.rooms where id = p_room;
  select niveau into v_niveau from verdict.cases where id = r.case_id;
  d := verdict.phase_duration(v_niveau, p_phase);
  update verdict.rooms
     set phase = p_phase, phase_started_at = now(),
         phase_ends_at = case when d is null then null else now() + make_interval(secs => d) end,
         speaker = null
   where id = p_room;

  if p_phase = 'ouverture' then
    perform verdict.reveal_cards(p_room, r.case_id, 'public');
  elsif p_phase = 'plaidoiries_finales' then
    -- un événement non déclenché pendant le débat surgit maintenant
    perform verdict.reveal_next_event(p_room, r.case_id);
  elsif p_phase = 'revelation' then
    perform verdict.close_vote(p_room);
  end if;

  perform verdict.add_log(p_room, 'phase', case p_phase
    when 'ouverture' then 'Ouverture du dossier'
    when 'distribution' then 'Distribution des informations'
    when 'preparation' then 'Préparation des avocats'
    when 'plaidoirie_ouverture' then 'Ouverture du procès'
    when 'debat' then 'Le débat commence'
    when 'plaidoiries_finales' then 'Plaidoiries finales'
    when 'deliberation' then 'Le jury délibère'
    when 'vote' then 'Vote secret'
    when 'revelation' then 'Le verdict est rendu'
    else p_phase end);
end $$;

-- Remise à zéro d'une salle pour une nouvelle affaire (mêmes joueurs)
create or replace function verdict.reset_room(p_room uuid, p_case text) returns void
language plpgsql set search_path = '' as $$
begin
  delete from verdict.room_cards where room_id = p_room;
  delete from verdict.contradictions where room_id = p_room;
  delete from verdict.questions where room_id = p_room;
  delete from verdict.votes where room_id = p_room;
  delete from verdict.predictions where room_id = p_room;
  delete from verdict.scores where room_id = p_room;
  delete from verdict.log where room_id = p_room;
  update verdict.players set role = null, objections_left = 2 where room_id = p_room;
  update verdict.rooms set case_id = p_case, phase = 'salon', phase_started_at = now(),
         phase_ends_at = null, speaker = null, result = null, manche = manche + 1
   where id = p_room;
end $$;

revoke all on all functions in schema verdict from public, anon, authenticated;
