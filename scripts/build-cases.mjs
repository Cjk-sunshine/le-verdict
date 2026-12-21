// Valide les affaires (JSON) et produit le SQL d'import.
// Usage : node build-cases.mjs <dossier_affaires> <sortie.sql>
import fs from 'node:fs';
import path from 'node:path';

const [dir, out] = process.argv.slice(2);
const files = fs.readdirSync(dir).filter(f => /^\d{3}-.*\.json$/.test(f)).sort();
const errors = [];
const q = s => "'" + String(s).replace(/'/g, "''") + "'";
const j = o => q(JSON.stringify(o)) + '::jsonb';
let sql = 'begin;\n';

for (const f of files) {
  const c = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const e = m => errors.push(`${f}: ${m}`);
  for (const k of ['id', 'titre', 'niveau', 'age', 'pitch', 'ouverture', 'cartes', 'solution']) if (c[k] == null) e(`champ manquant ${k}`);
  if (!['facile', 'intermediaire', 'difficile'].includes(c.niveau)) e('niveau invalide');
  const o = c.ouverture;
  for (const k of ['introduction', 'circonstances', 'question', 'accuse', 'personnages']) if (!o[k]) e(`ouverture.${k} manquant`);
  const persos = new Map(o.personnages.map(p => [p.id, p]));
  if (persos.size !== o.personnages.length) e('personnage en double');
  if (!persos.get(o.accuse)?.suspect) e('accusé absent des suspects');
  for (const p of o.personnages) for (const k of ['id', 'nom', 'qui', 'emoji', 'description']) if (!p[k]) e(`personnage ${p.id} : ${k} manquant`);
  const ids = new Set();
  const count = {};
  for (const k of c.cartes) {
    if (ids.has(k.id)) e(`carte en double ${k.id}`);
    ids.add(k.id);
    if (!['preuve', 'temoignage', 'evenement', 'question'].includes(k.type)) e(`type invalide ${k.id}`);
    if (!['public', 'accusation', 'defense', 'evenement', 'jures'].includes(k.visibilite)) e(`visibilité invalide ${k.id}`);
    if (!k.titre || !k.texte || k.texte.length < 10) e(`texte manquant ${k.id}`);
    count[k.visibilite] = (count[k.visibilite] || 0) + 1;
  }
  for (const v of ['public', 'accusation', 'defense', 'evenement', 'jures']) if (!count[v]) e(`aucune carte ${v}`);
  if ((count.accusation || 0) < 3 || (count.defense || 0) < 3) e('chaque avocat doit avoir au moins 3 pièces');
  const s = c.solution;
  if (typeof s.accuse_responsable !== 'boolean') e('solution.accuse_responsable doit être vrai ou faux');
  if (s.vrai_responsable && !persos.get(s.vrai_responsable)?.suspect) e('vrai responsable absent des suspects');
  if (s.accuse_responsable && s.vrai_responsable !== o.accuse) e('incohérence : accusé responsable mais autre vrai responsable');
  if (!s.accuse_responsable && s.vrai_responsable === o.accuse) e('incohérence : accusé non responsable mais désigné vrai responsable');
  for (const k of ['titre', 'histoire', 'lecon']) if (!s[k]) e(`solution.${k} manquant`);
  for (const i of s.indices_determinants || []) if (!ids.has(i.carte)) e(`indice ${i.carte} inexistant`);
  for (const x of s.contradictions || []) if (!ids.has(x.a) || !ids.has(x.b)) e(`contradiction ${x.a}/${x.b} inexistante`);
  if (!(s.pieges || []).length) e('aucun piège décrit');

  const meta = { id: c.id, sort: c.sort ?? 0 };
  sql += `delete from verdict.case_cards where case_id = ${q(c.id)};\n`;
  sql += `insert into verdict.cases (id, sort, titre, niveau, age, pitch, duree, ouverture, solution) values (${q(meta.id)}, ${meta.sort}, ${q(c.titre)}, ${q(c.niveau)}, ${c.age}, ${q(c.pitch)}, ${q(c.duree || '')}, ${j(o)}, ${j(s)})\n` +
    `on conflict (id) do update set sort = excluded.sort, titre = excluded.titre, niveau = excluded.niveau, age = excluded.age, pitch = excluded.pitch, duree = excluded.duree, ouverture = excluded.ouverture, solution = excluded.solution;\n`;
  c.cartes.forEach((k, i) => {
    sql += `insert into verdict.case_cards (case_id, id, type, visibilite, sort, titre, texte, details) values (${q(c.id)}, ${q(k.id)}, ${q(k.type)}, ${q(k.visibilite)}, ${i + 1}, ${q(k.titre)}, ${q(k.texte)}, ${j(k.details || {})});\n`;
  });
  console.log(`${f} : ${c.cartes.length} cartes, ${o.personnages.length} personnages ` +
    `(public ${count.public}, accusation ${count.accusation}, défense ${count.defense}, événement ${count.evenement}, questions ${count.jures})`);
}
sql += 'commit;\n';

if (errors.length) { console.error('ERREURS :\n' + errors.join('\n')); process.exit(1); }
fs.writeFileSync(out, sql);
console.log(`OK : ${files.length} affaires valides -> ${out} (${sql.length} caractères)`);
