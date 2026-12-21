import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
  realtime: { params: { eventsPerSecond: 5 } },
});

const MESSAGES = {
  session_invalide: 'Ta session a expiré. Rejoins à nouveau la partie.',
  salle_introuvable: 'Aucune salle ne porte ce code. Vérifie les 4 lettres.',
  partie_commencee: 'La partie a déjà commencé. Si tu étais inscrit, utilise « Reprendre ma place ».',
  salle_pleine: 'La salle est complète (12 joueurs au maximum).',
  prenom_pris: 'Ce prénom est déjà pris dans la salle. Ajoute une initiale.',
  prenom_invalide: 'Ton prénom doit faire entre 1 et 20 caractères.',
  affaire_inconnue: 'Cette affaire est introuvable.',
  joueur_introuvable: 'Aucun joueur de ce prénom dans la salle.',
  reprise_bloquee: 'Trop d\'essais : demande à l\'organisateur de t\'aider.',
  code_reprise_faux: 'Code de reprise incorrect.',
  reserve_organisateur: 'Seul l\'organisateur peut faire cela.',
  reserve_juge: 'Seul le juge peut faire cela.',
  reserve_avocat: 'Seuls les avocats peuvent faire cela.',
  reserve_jure: 'Seuls les jurés peuvent faire cela.',
  mauvaise_phase: 'Ce n\'est pas possible à ce moment du procès.',
  pas_assez_de_joueurs: 'Il faut au moins 5 joueurs pour commencer.',
  roles_incomplets: 'Chaque joueur doit avoir un rôle.',
  roles_invalides: 'Il faut exactement 1 juge, 1 avocat de l\'accusation, 1 avocat de la défense et au moins 2 jurés.',
  role_invalide: 'Rôle inconnu.',
  piece_inconnue: 'Cette pièce n\'existe pas.',
  plus_d_objection: 'Tu n\'as plus de jeton d\'objection.',
  propre_piece: 'On ne peut pas objecter contre sa propre pièce.',
  deja_contestee: 'Cette pièce est déjà contestée.',
  pas_d_objection: 'Aucune objection en attente sur cette pièce.',
  deja_signalee: 'Cette contradiction est déjà signalée.',
  question_invalide: 'Ta question doit faire entre 3 et 200 caractères.',
  trop_de_questions: 'Tu as déjà posé 8 questions.',
  vote_invalide: 'Choisis une réponse avant de voter.',
  deja_vote: 'Tu as déjà voté.',
  deja_scellee: 'La prédiction est déjà scellée.',
  plus_d_evenement: 'Il n\'y a plus d\'événement dans cette affaire.',
  action_impossible: 'Action impossible.',
};

export function messageFor(err) {
  const raw = (err && (err.message || err.error || err)) || '';
  for (const k of Object.keys(MESSAGES)) if (String(raw).includes(k)) return MESSAGES[k];
  if (/fetch|network|Failed/i.test(raw)) return 'Connexion perdue. Vérifie le Wi-Fi, on réessaie…';
  return 'Oups, quelque chose a coincé. Réessaie.';
}

export class ApiError extends Error {
  constructor(code) { super(code); this.code = code; }
}

export async function rpc(name, params = {}) {
  const { data, error } = await supabase.rpc(name, params);
  if (error) throw new ApiError(error.message || 'erreur');
  if (data && data.error) throw new ApiError(data.error);
  return data;
}
