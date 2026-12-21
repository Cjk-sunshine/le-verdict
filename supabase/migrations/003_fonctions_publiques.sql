-- LE VERDICT — fonctions publiques (appelées par les téléphones)
-- ================================================================ Publiques

-- Catalogue des affaires (aucune donnée secrète)
create or replace function public.list_cases() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'titre', titre, 'niveau', niveau,
           'age', age, 'pitch', pitch, 'duree', duree) order by sort), '[]'::jsonb)
    from verdict.cases
$$;

create or replace function public.create_room(p_case text, p_name text, p_avatar text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_room uuid; p verdict.players;
begin
  if not exists (select 1 from verdict.cases where id = p_case) then perform verdict.err('affaire_inconnue'); end if;
  insert into verdict.rooms (code, case_id) values (verdict.new_code(), p_case) returning id into v_room;
  insert into verdict.players (room_id, recovery, name, avatar, is_host)
  values (v_room, lpad((floor(random() * 10000))::int::text, 4, '0'),
          verdict.clean_name(p_name), verdict.clean_avatar(p_avatar), true)
  returning * into p;
  perform verdict.add_log(v_room, 'salon', p.name || ' a ouvert la salle');
  return verdict.session_json(p);
end $$;

create or replace function public.join_room(p_code text, p_name text, p_avatar text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r verdict.rooms; p verdict.players; v_name text := verdict.clean_name(p_name);
begin
  select * into r from verdict.rooms where code = upper(btrim(p_code)) for update;
  if not found then perform verdict.err('salle_introuvable'); end if;
  if r.phase <> 'salon' then perform verdict.err('partie_commencee'); end if;
  if (select count(*) from verdict.players where room_id = r.id) >= 12 then perform verdict.err('salle_pleine'); end if;
  if exists (select 1 from verdict.players where room_id = r.id and lower(name) = lower(v_name)) then
    perform verdict.err('prenom_pris');
  end if;
  insert into verdict.players (room_id, recovery, name, avatar)
  values (r.id, lpad((floor(random() * 10000))::int::text, 4, '0'), v_name, verdict.clean_avatar(p_avatar))
  returning * into p;
  perform verdict.add_log(r.id, 'salon', p.name || ' a rejoint la salle');
  perform verdict.bump(r.id);
  return verdict.session_json(p);
end $$;

-- Reprendre sa place depuis un autre appareil : prénom + code personnel à 4 chiffres
create or replace function public.recover_seat(p_code text, p_name text, p_recovery text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r verdict.rooms; p verdict.players;
begin
  select * into r from verdict.rooms where code = upper(btrim(p_code));
  if not found then perform verdict.err('salle_introuvable'); end if;
  select * into p from verdict.players where room_id = r.id and lower(name) = lower(btrim(p_name)) for update;
  if not found then perform verdict.err('joueur_introuvable'); end if;
  if p.recovery_fails >= 5 then perform verdict.err('reprise_bloquee'); end if;
  if p.recovery <> btrim(p_recovery) then
    update verdict.players set recovery_fails = recovery_fails + 1 where id = p.id;
    return jsonb_build_object('error', 'code_reprise_faux');
  end if;
  update verdict.players set recovery_fails = 0, token = gen_random_uuid() where id = p.id returning * into p;
  return verdict.session_json(p);
end $$;

-- L'état de la partie tel que CE joueur a le droit de le voir
create or replace function public.get_state(p_token uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me verdict.players; r verdict.rooms; c verdict.cases; started boolean; is_lawyer boolean;
  v_reveal boolean; v_out jsonb;
begin
  me := verdict.me(p_token);
  update verdict.players set last_seen = now() where id = me.id;
  r := verdict.room(me.room_id);
  select * into c from verdict.cases where id = r.case_id;
  started  := r.phase <> 'salon';
  is_lawyer := coalesce(me.role in ('accusation','defense'), false);
  v_reveal := r.phase = 'revelation';

  v_out := jsonb_build_object(
    'server_now', now(),
    'room', jsonb_build_object('code', r.code, 'case_id', r.case_id, 'phase', r.phase,
       'phase_started_at', r.phase_started_at, 'phase_ends_at', r.phase_ends_at,
       'speaker', r.speaker, 'version', r.version, 'manche', r.manche,
       'events_left', (select count(*) from verdict.case_cards cc where cc.case_id = r.case_id and cc.visibilite = 'evenement'
                         and not exists (select 1 from verdict.room_cards rc where rc.room_id = r.id and rc.card_id = cc.id))),
    'case', jsonb_build_object('id', c.id, 'titre', c.titre, 'niveau', c.niveau, 'age', c.age,
                               'pitch', c.pitch, 'duree', c.duree),
    'me', jsonb_build_object('id', me.id, 'name', me.name, 'avatar', me.avatar, 'role', me.role,
                             'is_host', me.is_host, 'recovery', me.recovery,
                             'objections_left', me.objections_left),
    'players', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', p.id, 'name', p.name, 'avatar', p.avatar, 'is_host', p.is_host,
          'role', case when started or me.is_host or p.id = me.id then p.role end,
          'online', p.last_seen > now() - interval '20 seconds' or p.id = me.id,
          'objections_left', p.objections_left) order by p.joined_at), '[]'::jsonb)
        from verdict.players p where p.room_id = r.id)
  );

  if started then
    v_out := v_out || jsonb_build_object(
      'ouverture', c.ouverture,
      'cards', (select coalesce(jsonb_agg(jsonb_build_object('id', rc.card_id, 'type', rc.type,
                  'titre', rc.titre, 'texte', rc.texte, 'details', rc.details, 'source', rc.source,
                  'objection', rc.objection, 'revealed_at', rc.revealed_at) order by rc.revealed_at, rc.card_id), '[]'::jsonb)
                 from verdict.room_cards rc where rc.room_id = r.id),
      'question_cards', (select coalesce(jsonb_agg(jsonb_build_object('id', cc.id, 'texte', cc.texte) order by cc.sort), '[]'::jsonb)
                 from verdict.case_cards cc where cc.case_id = r.case_id and cc.visibilite = 'jures'),
      'questions', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'auteur', q.auteur, 'texte', q.texte,
                  'cible', q.cible, 'statut', q.statut, 'mine', q.player_id = me.id) order by q.id), '[]'::jsonb)
                 from verdict.questions q where q.room_id = r.id),
      'contradictions', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'a', x.a, 'b', x.b,
                  'par', x.par, 'par_nom', x.par_nom) order by x.id), '[]'::jsonb)
                 from verdict.contradictions x where x.room_id = r.id),
      'log', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'kind', l.kind, 'texte', l.texte,
                  'at', l.created_at) order by l.id desc), '[]'::jsonb)
                 from (select * from verdict.log where room_id = r.id order by id desc limit 40) l),
      'vote', jsonb_build_object(
          'jures', (select count(*) from verdict.players where room_id = r.id and role = 'jure'),
          'votes', (select count(*) from verdict.votes where room_id = r.id),
          'mine', case when me.role = 'jure' then
                    (select jsonb_build_object('verdict', v.verdict, 'coupable', v.coupable)
                       from verdict.votes v where v.room_id = r.id and v.player_id = me.id) end,
          'prediction', case when me.role = 'juge' then
                    (select jsonb_build_object('verdict', pr.verdict, 'coupable', pr.coupable)
                       from verdict.predictions pr where pr.room_id = r.id) end,
          'prediction_faite', exists (select 1 from verdict.predictions pr where pr.room_id = r.id))
    );
  end if;

  -- Dossier confidentiel : uniquement celui du rôle de l'appelant
  if started and is_lawyer and not v_reveal then
    v_out := v_out || jsonb_build_object('dossier', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', cc.id, 'type', cc.type, 'titre', cc.titre, 'texte', cc.texte, 'details', cc.details,
          'depose', exists (select 1 from verdict.room_cards rc where rc.room_id = r.id and rc.card_id = cc.id))
          order by cc.sort), '[]'::jsonb)
        from verdict.case_cards cc where cc.case_id = r.case_id and cc.visibilite = me.role));
  end if;

  -- Révélation : solution, toutes les cartes, résultats
  if v_reveal then
    v_out := v_out || jsonb_build_object(
      'result', r.result,
      'solution', c.solution,
      'all_cards', (select coalesce(jsonb_agg(jsonb_build_object('id', cc.id, 'type', cc.type,
                  'titre', cc.titre, 'texte', cc.texte, 'details', cc.details, 'source', cc.visibilite,
                  'depose', exists (select 1 from verdict.room_cards rc where rc.room_id = r.id and rc.card_id = cc.id))
                  order by cc.sort), '[]'::jsonb)
                 from verdict.case_cards cc where cc.case_id = r.case_id and cc.visibilite <> 'jures'),
      'my_score', (select jsonb_build_object('points', s.points, 'detail', s.detail)
                     from verdict.scores s where s.room_id = r.id and s.player_id = me.id),
      'public_scores', (select coalesce(jsonb_agg(jsonb_build_object('role', p.role, 'name', p.name,
                  'points', s.points)), '[]'::jsonb)
                 from verdict.scores s join verdict.players p on p.id = s.player_id
                where s.room_id = r.id and p.role in ('juge','accusation','defense')),
      'prediction_publique', (select jsonb_build_object('verdict', pr.verdict, 'coupable', pr.coupable)
                 from verdict.predictions pr where pr.room_id = r.id)
    );
  end if;
  return v_out;
end $$;

-- ---------------------------------------------------------------- Organisateur

create or replace function public.host_set_case(p_token uuid, p_case text) returns void
language plpgsql security definer set search_path = '' as $$
declare me verdict.players := verdict.me(p_token, true); r verdict.rooms;
begin
  r := verdict.room(me.room_id);
  if not me.is_host then perform verdict.err('reserve_organisateur'); end if;
  if r.phase not in ('salon','revelation') then perform verdict.err('mauvaise_phase'); end if;
  if not exists (select 1 from verdict.cases where id = p_case) then perform verdict.err('affaire_inconnue'); end if;
  if r.phase = 'revelation' then
    perform verdict.reset_room(r.id, p_case);
  else
    update verdict.rooms set case_id = p_case where id = r.id;
  end if;
  perform verdict.bump(r.id);
end $$;

-- p_roles : {"<player_id>": "juge" | "accusation" | "defense" | "jure"}
create or replace function public.host_set_roles(p_token uuid, p_roles jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me verdict.players := verdict.me(p_token, true); r verdict.rooms; k text; v text;
begin
  r := verdict.room(me.room_id);
  if not me.is_host then perform verdict.err('reserve_organisateur'); end if;
  if r.phase <> 'salon' then perform verdict.err('mauvaise_phase'); end if;
  for k, v in select * from jsonb_each_text(p_roles) loop
    if v is not null and v not in ('juge','accusation','defense','jure') then perform verdict.err('role_invalide'); end if;
    update verdict.players set role = v where id = k::uuid and room_id = r.id;
  end loop;
  perform verdict.bump(r.id);
end $$;

create or replace function public.host_random_roles(p_token uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me verdict.players := verdict.me(p_token, true); r verdict.rooms; p record; i int := 0;
begin
  r := verdict.room(me.room_id);
  if not me.is_host then perform verdict.err('reserve_organisateur'); end if;
  if r.phase <> 'salon' then perform verdict.err('mauvaise_phase'); end if;
  for p in select id from verdict.players where room_id = r.id order by random() loop
    i := i + 1;
    update verdict.players set role = case i when 1 then 'juge' when 2 then 'accusation'
                                             when 3 then 'defense' else 'jure' end
     where id = p.id;
  end loop;
  perform verdict.bump(r.id);
end $$;

create or replace function public.host_kick(p_token uuid, p_player uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me verdict.players := verdict.me(p_token, true); r verdict.rooms; v_name text;
begin
  r := verdict.room(me.room_id);
  if not me.is_host then perform verdict.err('reserve_organisateur'); end if;
  if r.phase <> 'salon' then perform verdict.err('mauvaise_phase'); end if;
  if p_player = me.id then perform verdict.err('action_impossible'); end if;
  delete from verdict.players where id = p_player and room_id = r.id returning name into v_name;
  if v_name is not null then perform verdict.add_log(r.id, 'salon', v_name || ' a quitté la salle'); end if;
  perform verdict.bump(r.id);
end $$;

create or replace function public.host_start(p_token uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me verdict.players := verdict.me(p_token, true); r verdict.rooms;
        n int; nj int; na int; nd int; nr int; nnull int;
begin
  r := verdict.room(me.room_id);
  if not me.is_host then perform verdict.err('reserve_organisateur'); end if;
  if r.phase <> 'salon' then perform verdict.err('mauvaise_phase'); end if;
  select count(*), count(*) filter (where role = 'juge'), count(*) filter (where role = 'accusation'),
         count(*) filter (where role = 'defense'), count(*) filter (where role = 'jure'),
         count(*) filter (where role is null)
    into n, nj, na, nd, nr, nnull from verdict.players where room_id = r.id;
  if n < 5 then perform verdict.err('pas_assez_de_joueurs'); end if;
  if nnull > 0 then perform verdict.err('roles_incomplets'); end if;
  if nj <> 1 or na <> 1 or nd <> 1 or nr < 2 then perform verdict.err('roles_invalides'); end if;
  perform verdict.enter_phase(r.id, 'ouverture');
  perform verdict.bump(r.id);
end $$;

-- ---------------------------------------------------------------- Juge

create or replace function public.judge_next_phase(p_token uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me verdict.players := verdict.me(p_token, true); r verdict.rooms; i int; v_next text;
begin
  r := verdict.room(me.room_id);
  if me.role is distinct from 'juge' then perform verdict.err('reserve_juge'); end if;
  i := array_position(verdict.phases(), r.phase);
  if r.phase in ('salon','revelation') then perform verdict.err('mauvaise_phase'); end if;
  v_next := (verdict.phases())[i + 1];
  perform verdict.enter_phase(r.id, v_next);
  perform verdict.bump(r.id);
end $$;

-- p_who : accusation | defense | jures | juge | null (personne)
create or replace function public.judge_set_speaker(p_token uuid, p_who text, p_seconds int) returns void
language plpgsql security definer set search_path = '' as $$
declare me verdict.players := verdict.me(p_token, true); r verdict.rooms;
begin
  r := verdict.room(me.room_id);
  if me.role is distinct from 'juge' then perform verdict.err('reserve_juge'); end if;
  if r.phase in ('salon','revelation') then perform verdict.err('mauvaise_phase'); end if;
  if p_who is null then
    update verdict.rooms set speaker = null where id = r.id;
  else
    if p_who not in ('accusation','defense','jures','juge') then perform verdict.err('action_impossible'); end if;
    update verdict.rooms set speaker = jsonb_build_object('who', p_who,
        'ends_at', case when coalesce(p_seconds, 0) > 0 then now() + make_interval(secs => least(p_seconds, 600)) end)
     where id = r.id;
  end if;
  perform verdict.bump(r.id);
end $$;

create or replace function public.judge_trigger_event(p_token uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me verdict.players := verdict.me(p_token, true); r verdict.rooms;
begin
  r := verdict.room(me.room_id);
  if me.role is distinct from 'juge' then perform verdict.err('reserve_juge'); end if;
  if r.phase <> 'debat' then perform verdict.err('mauvaise_phase'); end if;
  if verdict.reveal_next_event(r.id, r.case_id) is null then perform verdict.err('plus_d_evenement'); end if;
  perform verdict.bump(r.id);
end $$;

create or replace function public.judge_rule_objection(p_token uuid, p_card text, p_retenue boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me verdict.players := verdict.me(p_token, true); r verdict.rooms; rc verdict.room_cards;
begin
  r := verdict.room(me.room_id);
  if me.role is distinct from 'juge' then perform verdict.err('reserve_juge'); end if;
  select * into rc from verdict.room_cards where room_id = r.id and card_id = p_card;
  if not found or rc.objection is null or rc.objection->>'statut' <> 'en_attente' then
    perform verdict.err('pas_d_objection');
  end if;
  update verdict.room_cards
     set objection = objection || jsonb_build_object('statut', case when p_retenue then 'retenue' else 'rejetee' end)
   where room_id = r.id and card_id = p_card;
  perform verdict.add_log(r.id, 'objection', format('Objection %s : « %s »',
          case when p_retenue then 'retenue' else 'rejetée' end, rc.titre));
  perform verdict.bump(r.id);
end $$;

create or replace function public.judge_question_status(p_token uuid, p_question bigint, p_statut text) returns void
language plpgsql security definer set search_path = '' as $$
declare me verdict.players := verdict.me(p_token, true);
begin
  if me.role is distinct from 'juge' then perform verdict.err('reserve_juge'); end if;
  if p_statut not in ('nouvelle','posee','ecartee') then perform verdict.err('action_impossible'); end if;
  update verdict.questions set statut = p_statut where id = p_question and room_id = me.room_id;
  perform verdict.bump(me.room_id);
end $$;

create or replace function public.judge_predict(p_token uuid, p_verdict boolean, p_coupable text) returns void
language plpgsql security definer set search_path = '' as $$
declare me verdict.players := verdict.me(p_token, true); r verdict.rooms;
begin
  r := verdict.room(me.room_id);
  if me.role is distinct from 'juge' then perform verdict.err('reserve_juge'); end if;
  if r.phase not in ('deliberation','vote') then perform verdict.err('mauvaise_phase'); end if;
  if p_verdict is null then perform verdict.err('vote_invalide'); end if;
  if exists (select 1 from verdict.predictions where room_id = r.id) then perform verdict.err('deja_scellee'); end if;
  insert into verdict.predictions (room_id, player_id, verdict, coupable) values (r.id, me.id, p_verdict, nullif(p_coupable, ''));
  perform verdict.add_log(r.id, 'vote', 'Le juge a scellé sa prédiction');
  perform verdict.bump(r.id);
end $$;

-- ---------------------------------------------------------------- Avocats

create or replace function public.lawyer_deposit(p_token uuid, p_card text) returns void
language plpgsql security definer set search_path = '' as $$
declare me verdict.players := verdict.me(p_token, true); r verdict.rooms; c verdict.case_cards;
begin
  r := verdict.room(me.room_id);
  if me.role is null or me.role not in ('accusation','defense') then perform verdict.err('reserve_avocat'); end if;
  if r.phase not in ('plaidoirie_ouverture','debat','plaidoiries_finales') then perform verdict.err('mauvaise_phase'); end if;
  select * into c from verdict.case_cards where case_id = r.case_id and id = p_card and visibilite = me.role;
  if not found then perform verdict.err('piece_inconnue'); end if;  -- impossible de déposer la pièce de l'adversaire
  insert into verdict.room_cards (room_id, card_id, type, titre, texte, details, source)
  values (r.id, c.id, c.type, c.titre, c.texte, c.details, me.role)
  on conflict do nothing;
  if found then
    perform verdict.add_log(r.id, 'piece', format('%s dépose : « %s »',
            upper(left(verdict.role_label(me.role), 1)) || substr(verdict.role_label(me.role), 2), c.titre));
  end if;
  perform verdict.bump(r.id);
end $$;

create or replace function public.lawyer_object(p_token uuid, p_card text, p_motif text) returns void
language plpgsql security definer set search_path = '' as $$
declare me verdict.players := verdict.me(p_token, true); r verdict.rooms; rc verdict.room_cards;
begin
  r := verdict.room(me.room_id);
  if me.role is null or me.role not in ('accusation','defense') then perform verdict.err('reserve_avocat'); end if;
  if r.phase not in ('plaidoirie_ouverture','debat','plaidoiries_finales') then perform verdict.err('mauvaise_phase'); end if;
  if me.objections_left <= 0 then perform verdict.err('plus_d_objection'); end if;
  select * into rc from verdict.room_cards where room_id = r.id and card_id = p_card;
  if not found then perform verdict.err('piece_inconnue'); end if;
  if rc.source = me.role then perform verdict.err('propre_piece'); end if;
  if rc.objection is not null then perform verdict.err('deja_contestee'); end if;
  update verdict.room_cards set objection = jsonb_build_object('par', me.role,
         'motif', left(coalesce(nullif(btrim(p_motif), ''), 'Cette pièce ne prouve rien'), 160), 'statut', 'en_attente')
   where room_id = r.id and card_id = p_card;
  update verdict.players set objections_left = objections_left - 1 where id = me.id;
  perform verdict.add_log(r.id, 'objection', format('Objection de %s sur « %s » !', verdict.role_label(me.role), rc.titre));
  perform verdict.bump(r.id);
end $$;

-- Avocats et jurés peuvent relier deux pièces publiques qui se contredisent
create or replace function public.flag_contradiction(p_token uuid, p_a text, p_b text) returns void
language plpgsql security definer set search_path = '' as $$
declare me verdict.players := verdict.me(p_token, true); r verdict.rooms; ta text; tb text;
begin
  r := verdict.room(me.room_id);
  if me.role is null or me.role not in ('accusation','defense','jure') then perform verdict.err('action_impossible'); end if;
  if r.phase not in ('plaidoirie_ouverture','debat','plaidoiries_finales','deliberation') then perform verdict.err('mauvaise_phase'); end if;
  if p_a = p_b then perform verdict.err('action_impossible'); end if;
  select titre into ta from verdict.room_cards where room_id = r.id and card_id = p_a;
  select titre into tb from verdict.room_cards where room_id = r.id and card_id = p_b;
  if ta is null or tb is null then perform verdict.err('piece_inconnue'); end if;
  if exists (select 1 from verdict.contradictions where room_id = r.id
              and ((a = p_a and b = p_b) or (a = p_b and b = p_a))) then perform verdict.err('deja_signalee'); end if;
  if (select count(*) from verdict.contradictions where room_id = r.id) >= 30 then perform verdict.err('action_impossible'); end if;
  insert into verdict.contradictions (room_id, a, b, par, par_nom) values (r.id, p_a, p_b, me.role, me.name);
  perform verdict.add_log(r.id, 'contradiction', format('%s signale une contradiction : « %s » / « %s »', me.name, ta, tb));
  perform verdict.bump(r.id);
end $$;

-- ---------------------------------------------------------------- Jurés

create or replace function public.juror_ask(p_token uuid, p_texte text, p_cible text) returns void
language plpgsql security definer set search_path = '' as $$
declare me verdict.players := verdict.me(p_token, true); r verdict.rooms; v text := btrim(coalesce(p_texte, ''));
begin
  r := verdict.room(me.room_id);
  if me.role is distinct from 'jure' then perform verdict.err('reserve_jure'); end if;
  if r.phase not in ('preparation','plaidoirie_ouverture','debat','plaidoiries_finales') then perform verdict.err('mauvaise_phase'); end if;
  if length(v) < 3 or length(v) > 200 then perform verdict.err('question_invalide'); end if;
  if (select count(*) from verdict.questions where room_id = r.id and player_id = me.id) >= 8 then
    perform verdict.err('trop_de_questions');
  end if;
  insert into verdict.questions (room_id, player_id, auteur, texte, cible)
  values (r.id, me.id, me.name, v, case when p_cible in ('accusation','defense','tous') then p_cible else 'tous' end);
  perform verdict.add_log(r.id, 'question', me.name || ' pose une question');
  perform verdict.bump(r.id);
end $$;

create or replace function public.juror_vote(p_token uuid, p_verdict boolean, p_coupable text) returns void
language plpgsql security definer set search_path = '' as $$
declare me verdict.players := verdict.me(p_token, true); r verdict.rooms;
begin
  r := verdict.room(me.room_id);
  if me.role is distinct from 'jure' then perform verdict.err('reserve_jure'); end if;
  if r.phase <> 'vote' then perform verdict.err('mauvaise_phase'); end if;
  if p_verdict is null then perform verdict.err('vote_invalide'); end if;
  if exists (select 1 from verdict.votes where room_id = r.id and player_id = me.id) then perform verdict.err('deja_vote'); end if;
  insert into verdict.votes (room_id, player_id, verdict, coupable) values (r.id, me.id, p_verdict, nullif(p_coupable, ''));
  perform verdict.bump(r.id);
end $$;

-- ================================================================ Droits


do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in (
              'list_cases','create_room','join_room','recover_seat','get_state',
              'host_set_case','host_set_roles','host_random_roles','host_kick','host_start',
              'judge_next_phase','judge_set_speaker','judge_trigger_event','judge_rule_objection',
              'judge_question_status','judge_predict','lawyer_deposit','lawyer_object',
              'flag_contradiction','juror_ask','juror_vote') loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;
