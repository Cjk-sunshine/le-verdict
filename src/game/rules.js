// Mécaniques de jeu côté interface : libellés, phases, rôles, script du juge.
// Aucune donnée secrète ici : tout ce qui est secret reste sur le serveur.

export const PHASES = [
  'salon', 'ouverture', 'distribution', 'preparation', 'plaidoirie_ouverture',
  'debat', 'plaidoiries_finales', 'deliberation', 'vote', 'revelation',
];

export const PHASE_LABEL = {
  salon: 'Salon',
  ouverture: 'Ouverture du dossier',
  distribution: 'Distribution des informations',
  preparation: 'Préparation',
  plaidoirie_ouverture: 'Ouverture du procès',
  debat: 'Débat',
  plaidoiries_finales: 'Plaidoiries finales',
  deliberation: 'Délibération',
  vote: 'Vote secret',
  revelation: 'Révélation',
};

export const phaseIndex = p => PHASES.indexOf(p);
export const canDeposit = p => ['plaidoirie_ouverture', 'debat', 'plaidoiries_finales'].includes(p);
export const canObject = canDeposit;
export const canContradict = p => ['plaidoirie_ouverture', 'debat', 'plaidoiries_finales', 'deliberation'].includes(p);
export const canAsk = p => ['preparation', 'plaidoirie_ouverture', 'debat', 'plaidoiries_finales'].includes(p);

export const ROLE = {
  juge: { nom: 'Juge', article: 'le juge', icon: 'gavel',
    mission: 'Tu diriges le procès. Tu lis le script, tu fais avancer les étapes, tu donnes la parole et tu tranches les objections. Tu ne connais pas la solution : à la fin, tu marques des points si ta prédiction scellée est juste.' },
  accusation: { nom: 'Avocat de l\'accusation', article: 'l\'accusation', icon: 'scales',
    mission: 'Tu cherches à montrer que l\'accusé est responsable. Ton dossier confidentiel contient des pièces que personne d\'autre ne voit. À toi de choisir lesquelles déposer, et quand. Tu marques 1 point par juré convaincu.' },
  defense: { nom: 'Avocat de la défense', article: 'la défense', icon: 'shield',
    mission: 'Tu défends l\'accusé : montre son innocence, ou au moins un doute raisonnable. Ton dossier confidentiel est différent de celui de l\'accusation. Tu marques 1 point par juré convaincu.' },
  jure: { nom: 'Juré', article: 'un juré', icon: 'people',
    mission: 'Tu écoutes les deux avocats, tu examines les pièces publiques et tu poses des questions. À la fin, tu votes en secret. Tu marques 2 points si ton vote correspond à la vérité, +1 si tu trouves le vrai responsable.' },
};

export const SPEAKER_LABEL = {
  accusation: 'l\'accusation', defense: 'la défense', jures: 'les jurés', juge: 'le juge',
};

export const NIVEAU = { facile: 'Facile', intermediaire: 'Intermédiaire', difficile: 'Difficile' };

// Ce que chaque rôle fait pendant une phase
export function phaseHint(phase, role) {
  const h = {
    ouverture: { juge: 'Lis l\'affaire à voix haute.', default: 'Écoute le juge présenter l\'affaire.' },
    distribution: { accusation: 'Découvre ton dossier confidentiel. Ne le montre à personne !',
      defense: 'Découvre ton dossier confidentiel. Ne le montre à personne !',
      juge: 'Les avocats lisent leur dossier.', jure: 'Regarde les pièces publiques.' },
    preparation: { accusation: 'Prépare ta stratégie : quelles pièces, dans quel ordre ?',
      defense: 'Prépare ta stratégie : quelles pièces, dans quel ordre ?',
      jure: 'Prépare tes questions pour les avocats.', juge: 'Le minuteur tourne. Les avocats se préparent.' },
    plaidoirie_ouverture: { accusation: 'Présente ta thèse en une minute.', defense: 'Réponds à l\'accusation en une minute.',
      jure: 'Écoute les deux thèses.', juge: 'Donne la parole à l\'accusation, puis à la défense.' },
    debat: { accusation: 'Dépose tes pièces, interroge, objecte.', defense: 'Dépose tes pièces, interroge, objecte.',
      jure: 'Pose tes questions et repère les contradictions.', juge: 'Distribue la parole et lis les questions des jurés.' },
    plaidoiries_finales: { accusation: 'Ta dernière plaidoirie : convaincs le jury !', defense: 'Ta dernière plaidoirie : la défense parle en dernier.',
      jure: 'Écoute les derniers arguments.', juge: 'Accusation d\'abord, défense en dernier.' },
    deliberation: { jure: 'Discutez entre jurés. Que disent vraiment les preuves ?',
      juge: 'Scelle ta prédiction en secret.', default: 'Les avocats ne parlent plus : le jury délibère.' },
    vote: { jure: 'Vote en secret.', juge: 'Scelle ta prédiction si ce n\'est pas fait, puis clos le scrutin.', default: 'Le jury vote en secret.' },
  }[phase] || {};
  return h[role] || h.default || '';
}

// Script lu par le juge, phase par phase
export function judgeScript(phase, st) {
  const o = st.ouverture || {};
  const accuse = (o.personnages || []).find(p => p.id === o.accuse);
  const nbJ = (st.players || []).filter(p => p.role === 'jure').length;
  switch (phase) {
    case 'ouverture': return [
      { say: 'Mesdames et messieurs, la séance est ouverte !' },
      { say: `Nous jugeons aujourd'hui « ${st.case.titre} ».` },
      { say: o.introduction },
      { say: o.circonstances },
      { say: accuse ? `L'accusé est ${accuse.nom}, ${accuse.qui}.` : '' },
      { say: 'Rappelez-vous : une personne accusée est présumée innocente, tant que sa responsabilité n\'est pas prouvée.' },
      { note: 'Laisse chacun regarder les personnages et les premières pièces, puis passe à l\'étape suivante.' },
    ];
    case 'distribution': return [
      { say: 'Les avocats reçoivent maintenant leur dossier confidentiel. Avocats, lisez vos pièces, sans les montrer à personne.' },
      { say: `Mesdames et messieurs les jurés, vous êtes ${nbJ}. Examinez les pièces publiques sur vos écrans.` },
    ];
    case 'preparation': return [
      { say: 'Les avocats ont quelques minutes pour préparer leur stratégie. Jurés, préparez vos questions.' },
      { note: 'Le minuteur s\'affiche chez tout le monde. Passe à la suite quand il est écoulé ou quand les avocats sont prêts.' },
    ];
    case 'plaidoirie_ouverture': return [
      { say: 'Le procès commence. La parole est à l\'accusation, pour présenter sa thèse.', speaker: 'accusation', seconds: 60 },
      { say: 'La parole est maintenant à la défense, pour répondre.', speaker: 'defense', seconds: 60 },
      { note: 'Les avocats peuvent déjà déposer des pièces pendant leur temps de parole.' },
    ];
    case 'debat': return [
      { say: 'Le débat est ouvert. Avocats, présentez vos preuves et vos témoins. Jurés, vous pouvez poser vos questions.' },
      { note: 'Donne la parole à tour de rôle avec les boutons. Lis les questions des jurés et attribue-les.' },
      { note: 'Au milieu du débat, déclenche le coup de théâtre avec le bouton prévu.' },
      { say: 'Objection ? Je vais trancher : est-ce que cette pièce prouve vraiment quelque chose ?' },
    ];
    case 'plaidoiries_finales': return [
      { say: 'Place aux plaidoiries finales. L\'accusation d\'abord.', speaker: 'accusation', seconds: 60 },
      { say: 'Et pour finir, la défense : dans un procès, la défense a toujours la parole en dernier.', speaker: 'defense', seconds: 60 },
    ];
    case 'deliberation': return [
      { say: 'Le jury se retire pour délibérer. Avocats, vous n\'avez plus la parole. Jurés, discutez entre vous.' },
      { say: 'Demandez-vous : qu\'est-ce qui est prouvé ? Qu\'est-ce qui n\'est qu\'un soupçon ?' },
      { note: 'Pendant ce temps, scelle ta prédiction ci-dessous. Personne ne la verra avant la révélation.' },
    ];
    case 'vote': return [
      { say: `Mesdames et messieurs les jurés, votez en secret sur votre téléphone. ${o.question || ''}` },
      { note: 'Quand tous les bulletins sont dans l\'urne, clos le scrutin.' },
    ];
    default: return [];
  }
}

export const ARGUMENTS = [
  { titre: 'Je pense que…', texte: 'Je pense que… parce que…' },
  { titre: 'Ma preuve est…', texte: 'Ma preuve est la pièce… Elle montre que…' },
  { titre: 'Et si… ?', texte: 'Et si ce n\'était pas lui ? Et si quelqu\'un d\'autre était entré ?' },
  { titre: 'Je ne suis pas d\'accord parce que…', texte: 'Je ne suis pas d\'accord, parce que la pièce… dit le contraire.' },
  { titre: 'Une autre explication', texte: 'Cet indice pourrait aussi s\'expliquer autrement : …' },
  { titre: 'Soupçon ou preuve ?', texte: 'C\'est un soupçon, pas une preuve. Qu\'est-ce qui le prouve vraiment ?' },
  { titre: 'À quelle heure ?', texte: 'À quelle heure exactement ? Est-ce que les heures collent entre elles ?' },
  { titre: 'Le doute', texte: 'Il reste un doute raisonnable, parce que… Dans le doute, on ne condamne pas.' },
];

export const ROLE_TIPS = {
  accusation: [
    'Une pièce déposée devient visible de tous : garde tes meilleures pour le bon moment.',
    'Relie tes pièces entre elles : une seule ne suffit pas, plusieurs qui se répondent convainquent.',
    'Ton dossier contient peut-être une pièce gênante. La cacher est permis… mais l\'autre camp a peut-être la même information.',
  ],
  defense: [
    'Ton but n\'est pas forcément de trouver le coupable : un doute raisonnable suffit.',
    'Cherche une autre explication pour chaque pièce de l\'accusation.',
    'Tu parles en dernier aux plaidoiries finales : profites-en pour résumer.',
  ],
  jure: [
    'Note les heures : beaucoup d\'affaires se jouent sur un horaire.',
    'Demande-toi toujours : est-ce une preuve, ou seulement un soupçon ?',
    'Tu peux signaler une contradiction entre deux pièces publiques.',
  ],
  juge: [
    'Tu ne connais pas la solution : reste neutre.',
    'Une objection est retenue si la pièce ne prouve pas ce qu\'on lui fait dire.',
    'Laisse parler les plus jeunes et aide-les avec les cartes arguments.',
  ],
};
