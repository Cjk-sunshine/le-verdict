# Le Verdict

Jeu de société familial du tribunal, jouable à 5 à 12 joueurs (9 à 12 recommandés),
chacun sur son smartphone, dans un simple navigateur. Langue : français.

## Comment ça marche

- **Interface** : React + Vite (dossier `src/`), site statique.
- **Serveur** : Supabase gratuit. Toutes les données sont dans le schéma privé `verdict`,
  qui n'est pas exposé par l'API. Les téléphones n'appellent que des fonctions serveur
  (`supabase/migrations/003_fonctions_publiques.sql`) qui vérifient le jeton du joueur,
  son rôle et la phase du procès avant de répondre.
- **Temps réel** : à chaque action, le serveur diffuse un simple numéro de version ;
  chaque téléphone relit alors l'état qu'il a le droit de voir. Un relevé toutes les
  3 secondes prend le relais si le temps réel est coupé.

## Organisation

| Dossier | Contenu |
| --- | --- |
| `src/ui/` | Composants graphiques : cartes, icônes, minuteurs, fenêtres |
| `src/screens/` | Écrans : accueil, salon, tribunal, dossier, juge, vote, révélation |
| `src/game/` | Mécaniques : phases, rôles, script du juge, cartes arguments |
| `src/services/` | Connexion au serveur, session du joueur, synchronisation |
| `src/theme/` | Direction artistique (bleu nuit, or, ivoire, bois sombre) |
| `supabase/migrations/` | Tables, règles de sécurité, fonctions serveur, vote |
| `supabase/tests/` | Tests de sécurité : une partie complète simulée par rôle |
| `docs/` | Guide pour écrire une nouvelle affaire |

Les affaires (avec leurs solutions) ne sont **pas** dans ce dépôt : elles sont importées
directement dans la base. Voir `docs/ecrire-une-affaire.md`.

## Développement

```
npm install
npm run dev      # serveur local
npm run build    # site prêt à publier dans dist/
```

## Après Noël

Un projet Supabase gratuit est mis en pause après 7 jours sans activité. Avant de rejouer,
ouvrir le tableau de bord Supabase, choisir le projet « le-verdict » et cliquer sur
« Restore project ». Compter quelques minutes.
