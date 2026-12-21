export const AVATARS = [
  ['hibou', '🦉'], ['renard', '🦊'], ['chat', '🐱'], ['lion', '🦁'], ['ours', '🐻'], ['panda', '🐼'],
  ['lapin', '🐰'], ['tortue', '🐢'], ['grenouille', '🐸'], ['koala', '🐨'], ['tigre', '🐯'], ['pingouin', '🐧'],
  ['licorne', '🦄'], ['singe', '🐵'], ['herisson', '🦔'], ['dauphin', '🐬'],
];
const MAP = Object.fromEntries(AVATARS);
export const avatarEmoji = k => MAP[k] || '🦉';
