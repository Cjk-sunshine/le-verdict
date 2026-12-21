-- Tests de sécurité et de déroulement : une partie complète simulée.
-- Tout est annulé à la fin (aucune donnée ne reste) : le bloc se termine par
-- une exception « TESTS_OK » si tout passe (résultat du 21/12 : 34 vérifications réussies), ou « ECHEC » avec le détail.
do $$
declare
  host jsonb; s jsonb; t uuid[] := '{}'; ids uuid[] := '{}'; i int; st jsonb; ok int := 0;
  tj uuid; ta uuid; td uuid; tr1 uuid; tr2 uuid; roles jsonb := '{}'; v_case text := '001';
  c record; v_truth boolean; v_culprit text;
begin
  -- La vérité est lue dans la base : elle n'apparaît jamais dans ce fichier public
  select (solution->>'accuse_responsable')::boolean, solution->>'vrai_responsable' into v_truth, v_culprit
    from verdict.cases where id = v_case;

  -- 0. Les joueurs (rôle anon) n'ont aucun accès direct aux tables
  for c in select tablename from pg_tables where schemaname = 'verdict' loop
    if has_table_privilege('anon', 'verdict.' || c.tablename, 'select') then
      raise exception 'ECHEC anon peut lire verdict.%', c.tablename; end if;
  end loop;
  if has_schema_privilege('anon', 'verdict', 'usage') then raise exception 'ECHEC anon voit le schéma verdict'; end if;
  if has_function_privilege('anon', 'verdict.close_vote(uuid)', 'execute') then raise exception 'ECHEC fonction interne appelable'; end if;
  ok := ok + 3;

  -- 1. Salle : organisateur + 8 joueurs
  host := public.create_room(v_case, 'Orga', 'hibou');
  t := t || (host->>'token')::uuid; ids := ids || (host->>'player_id')::uuid;
  for i in 1..8 loop
    s := public.join_room(host->>'code', 'Joueur' || i, 'renard');
    t := t || (s->>'token')::uuid; ids := ids || (s->>'player_id')::uuid;
  end loop;
  begin perform public.join_room(host->>'code', 'joueur1', 'chat'); raise exception 'ECHEC prénom en double accepté';
  exception when others then if sqlerrm not like '%prenom_pris%' then raise; end if; end;
  ok := ok + 1;

  -- 2. Un non-organisateur ne peut ni lancer ni attribuer les rôles
  begin perform public.host_start(t[2]); raise exception 'ECHEC lancement par un joueur';
  exception when others then if sqlerrm not like '%reserve_organisateur%' then raise; end if; end;
  -- Avant le lancement, un joueur ne voit pas les rôles des autres
  roles := jsonb_build_object(ids[1], 'juge', ids[2], 'accusation', ids[3], 'defense');
  for i in 4..9 loop roles := roles || jsonb_build_object(ids[i], 'jure'); end loop;
  perform public.host_set_roles(t[1], roles);
  st := public.get_state(t[4]);
  if exists (select 1 from jsonb_array_elements(st->'players') p where p->>'id' <> ids[4]::text and p->>'role' is not null) then
    raise exception 'ECHEC rôles visibles avant le lancement'; end if;
  if st ? 'ouverture' then raise exception 'ECHEC affaire visible dans le salon'; end if;
  ok := ok + 3;
  tj := t[1]; ta := t[2]; td := t[3]; tr1 := t[4]; tr2 := t[5];
  perform public.host_start(tj);
  begin perform public.join_room(host->>'code', 'Retard', 'chat'); raise exception 'ECHEC entrée après lancement';
  exception when others then if sqlerrm not like '%partie_commencee%' then raise; end if; end;
  ok := ok + 1;

  -- 3. Confidentialité des dossiers
  st := public.get_state(ta);
  if jsonb_array_length(st->'dossier') = 0 then raise exception 'ECHEC accusation sans dossier'; end if;
  if exists (select 1 from jsonb_array_elements(st->'dossier') d where d->>'id' not like 'A%') then
    raise exception 'ECHEC accusation voit des pièces qui ne sont pas les siennes'; end if;
  st := public.get_state(td);
  if exists (select 1 from jsonb_array_elements(st->'dossier') d where d->>'id' not like 'D%') then
    raise exception 'ECHEC défense voit des pièces qui ne sont pas les siennes'; end if;
  st := public.get_state(tr1);
  if st ? 'dossier' or st ? 'solution' or st ? 'all_cards' then raise exception 'ECHEC juré voit un dossier ou la solution'; end if;
  st := public.get_state(tj);
  if st ? 'dossier' or st ? 'solution' or st ? 'all_cards' then raise exception 'ECHEC juge voit un dossier ou la solution'; end if;
  if st::text ilike '%vrai_responsable%' or st::text ilike '%accuse_responsable%' then raise exception 'ECHEC trace de solution chez le juge'; end if;
  if exists (select 1 from jsonb_array_elements(st->'cards') d where d->>'source' <> 'public') then
    raise exception 'ECHEC pièce secrète publique avant dépôt'; end if;
  ok := ok + 6;

  -- 4. Phases : seul le juge avance
  begin perform public.judge_next_phase(tr1); raise exception 'ECHEC un juré avance la phase';
  exception when others then if sqlerrm not like '%reserve_juge%' then raise; end if; end;
  -- Dépôt interdit avant l'ouverture du procès
  begin perform public.lawyer_deposit(ta, 'A1'); raise exception 'ECHEC dépôt trop tôt';
  exception when others then if sqlerrm not like '%mauvaise_phase%' then raise; end if; end;
  perform public.judge_next_phase(tj); -- distribution
  perform public.judge_next_phase(tj); -- preparation
  perform public.juror_ask(tr1, 'Où était le chien à 16 h ?', 'tous');
  perform public.judge_next_phase(tj); -- plaidoirie_ouverture
  perform public.judge_next_phase(tj); -- debat
  ok := ok + 2;

  -- 5. Dépôts : chacun ses pièces, jamais celles de l'adversaire
  begin perform public.lawyer_deposit(ta, 'D1'); raise exception 'ECHEC accusation dépose une pièce de la défense';
  exception when others then if sqlerrm not like '%piece_inconnue%' then raise; end if; end;
  begin perform public.lawyer_deposit(tr1, 'A1'); raise exception 'ECHEC juré dépose une pièce';
  exception when others then if sqlerrm not like '%reserve_avocat%' then raise; end if; end;
  perform public.lawyer_deposit(ta, 'A1');
  perform public.lawyer_deposit(td, 'D2');
  st := public.get_state(tr1);
  if not exists (select 1 from jsonb_array_elements(st->'cards') d where d->>'id' = 'A1') then raise exception 'ECHEC pièce déposée invisible'; end if;
  if exists (select 1 from jsonb_array_elements(st->'cards') d where d->>'id' = 'A2') then raise exception 'ECHEC pièce non déposée visible'; end if;
  ok := ok + 4;

  -- 6. Objections : 2 jetons, jamais sur sa propre pièce, tranchées par le juge
  begin perform public.lawyer_object(ta, 'A1', 'x'); raise exception 'ECHEC objection sur sa propre pièce';
  exception when others then if sqlerrm not like '%propre_piece%' then raise; end if; end;
  perform public.lawyer_object(td, 'A1', 'Autre explication');
  begin perform public.judge_rule_objection(ta, 'A1', true); raise exception 'ECHEC avocat tranche une objection';
  exception when others then if sqlerrm not like '%reserve_juge%' then raise; end if; end;
  perform public.judge_rule_objection(tj, 'A1', false);
  perform public.flag_contradiction(tr1, 'A1', 'D2');
  perform public.judge_trigger_event(tj);
  ok := ok + 3;

  -- 7. Vote secret
  perform public.judge_next_phase(tj); -- plaidoiries_finales
  perform public.judge_next_phase(tj); -- deliberation
  begin perform public.juror_vote(tr1, true, ''); raise exception 'ECHEC vote avant la phase';
  exception when others then if sqlerrm not like '%mauvaise_phase%' then raise; end if; end;
  perform public.judge_predict(tj, v_truth, v_culprit);
  perform public.judge_next_phase(tj); -- vote
  begin perform public.juror_vote(ta, true, ''); raise exception 'ECHEC un avocat vote';
  exception when others then if sqlerrm not like '%reserve_jure%' then raise; end if; end;
  perform public.juror_vote(tr1, v_truth, v_culprit);
  begin perform public.juror_vote(tr1, true, ''); raise exception 'ECHEC double vote';
  exception when others then if sqlerrm not like '%deja_vote%' then raise; end if; end;
  for i in 5..9 loop perform public.juror_vote(t[i], i % 2 = 0, ''); end loop;
  st := public.get_state(tj);
  if (st->'vote'->>'votes')::int <> 6 then raise exception 'ECHEC décompte des bulletins'; end if;
  if st->'vote'->'mine' is not null and st->'vote'->'mine' <> 'null'::jsonb then raise exception 'ECHEC le juge voit un bulletin'; end if;
  st := public.get_state(tr2);
  if st->'vote'->'mine' is null or st->'vote'->'mine' = 'null'::jsonb then raise exception 'ECHEC le juré ne retrouve pas son bulletin'; end if;
  if st ? 'result' then raise exception 'ECHEC résultat visible avant clôture'; end if;
  ok := ok + 5;

  -- 8. Révélation
  perform public.judge_next_phase(tj); -- revelation
  st := public.get_state(tr1);
  if not st ? 'solution' or not st ? 'result' then raise exception 'ECHEC pas de solution à la révélation'; end if;
  if (st->'my_score'->>'points')::int <> 3 then raise exception 'ECHEC score du juré : %', st->'my_score'; end if;
  if exists (select 1 from jsonb_array_elements(st->'public_scores') p where p->>'role' = 'jure') then
    raise exception 'ECHEC scores des jurés publics'; end if;
  if (st->'result'->>'total')::int <> 6 then raise exception 'ECHEC total des votes'; end if;
  begin perform public.judge_next_phase(tj); raise exception 'ECHEC phase après révélation';
  exception when others then if sqlerrm not like '%mauvaise_phase%' then raise; end if; end;
  ok := ok + 5;

  -- 9. Jeton invalide
  begin perform public.get_state(gen_random_uuid()); raise exception 'ECHEC jeton inventé accepté';
  exception when others then if sqlerrm not like '%session_invalide%' then raise; end if; end;
  ok := ok + 1;

  raise exception 'TESTS_OK : % vérifications réussies (tout est annulé)', ok;
end $$;
