-- Import d'une affaire (JSON) : appelé uniquement par l'administrateur via SQL.
create or replace function verdict.import_case(c jsonb) returns text
language plpgsql set search_path = '' as $$
declare k jsonb; i int := 0;
begin
  insert into verdict.cases (id, sort, titre, niveau, age, pitch, duree, ouverture, solution)
  values (c->>'id', coalesce((c->>'sort')::int, 0), c->>'titre', c->>'niveau', (c->>'age')::int,
          c->>'pitch', coalesce(c->>'duree', ''), c->'ouverture', c->'solution')
  on conflict (id) do update set sort = excluded.sort, titre = excluded.titre, niveau = excluded.niveau,
     age = excluded.age, pitch = excluded.pitch, duree = excluded.duree,
     ouverture = excluded.ouverture, solution = excluded.solution;
  delete from verdict.case_cards where case_id = c->>'id';
  for k in select * from jsonb_array_elements(c->'cartes') loop
    i := i + 1;
    insert into verdict.case_cards (case_id, id, type, visibilite, sort, titre, texte, details)
    values (c->>'id', k->>'id', k->>'type', k->>'visibilite', i, k->>'titre', k->>'texte', coalesce(k->'details', '{}'::jsonb));
  end loop;
  return format('%s : %s cartes', c->>'titre', i);
end $$;
revoke all on function verdict.import_case(jsonb) from public, anon, authenticated;
