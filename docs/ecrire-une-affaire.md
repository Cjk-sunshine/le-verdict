# Écrire une nouvelle affaire

Une affaire est un fichier JSON (ex. `004-cirque.json`) rangé **hors du dépôt public**.
Le jeu n'a pas besoin d'être modifié : il suffit d'importer le fichier dans la base.

## Structure

- `id`, `sort`, `titre`, `niveau` (`facile` | `intermediaire` | `difficile`), `age`, `duree`, `pitch`
- `ouverture` (rendu public au lancement) :
  `introduction`, `circonstances`, `question`, `question_bonus`, `accuse` (id d'un personnage),
  `personnages` : `id`, `nom`, `qui`, `emoji`, `description`, `suspect` (vrai/faux)
- `cartes` : `id`, `type` (`preuve` | `temoignage` | `evenement` | `question`),
  `visibilite`, `titre`, `texte`, `details` (`heure`, `lieu`, `auteur`)
  - `public` : visible de tous dès l'ouverture
  - `accusation` / `defense` : dossier confidentiel d'un avocat, visible de tous une fois déposée
  - `evenement` : coup de théâtre déclenché par le juge pendant le débat
  - `jures` : idées de questions proposées aux jurés
- `solution` (secrète jusqu'à la révélation) : `accuse_responsable` (vrai/faux),
  `vrai_responsable` (id), `titre`, `histoire`, `indices_determinants` (`carte`, `explication`),
  `contradictions` (`a`, `b`, `explication`), `pieges`, `lecon`

## Règles d'écriture

1. Chaque avocat a au moins 3 pièces, dont une forte et une qui le gêne.
2. Les indices décisifs doivent pouvoir être trouvés en rapprochant des pièces des deux dossiers.
3. Une accusation n'est jamais présentée comme une preuve : la solution doit pouvoir s'expliquer.
4. Alterner les affaires où l'accusé est responsable et celles où il ne l'est pas.
5. Ton familial : pas de violence, pas de peur ; une fin qui répare.

## Import

1. Valider : `node scripts/build-cases.mjs affaires sortie.sql` (refuse une affaire incomplète).
2. Importer dans Supabase (éditeur SQL) : `select verdict.import_case('<contenu du JSON>'::jsonb);`
