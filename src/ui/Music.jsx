// Musique d'ambiance : un seul lecteur pour toute l'application.
// Les navigateurs (iPhone surtout) n'autorisent le son qu'après un premier toucher.
import { useEffect, useState } from 'react';
import { loadLocal, saveLocal } from '../services/session.js';

const audio = new Audio();
audio.loop = true;
audio.preload = 'auto';
let wanted = null;
let muted = !!loadLocal('musique:coupee', false);

function sync() {
  if (!wanted || muted || document.hidden) { audio.pause(); return; }
  const src = `musique/${wanted}.mp3?v=1`;
  if (audio.getAttribute('src') !== src) audio.setAttribute('src', src);
  audio.loop = wanted !== 'victoire'; // le morceau de victoire ne joue qu'une fois
  if (audio.ended) return;
  if (audio.paused) audio.play().catch(() => {}); // bloqué : on réessaiera au prochain toucher
}

const onTouch = e => { if (!e.target.closest?.('.music-btn')) sync(); };
document.addEventListener('click', onTouch, true);
document.addEventListener('touchend', onTouch, true);
document.addEventListener('visibilitychange', sync);

export default function Music({ track }) {
  const [off, setOff] = useState(muted);
  const [playing, setPlaying] = useState(!audio.paused);
  useEffect(() => { wanted = track; sync(); }, [track]);
  useEffect(() => {
    const update = () => setPlaying(!audio.paused);
    audio.addEventListener('play', update);
    audio.addEventListener('pause', update);
    update();
    return () => { audio.removeEventListener('play', update); audio.removeEventListener('pause', update); };
  }, []);
  if (!track) return null;
  const toggle = () => {
    if (!off && !playing) { if (audio.ended) audio.currentTime = 0; sync(); return; }
    muted = !off; setOff(muted); saveLocal('musique:coupee', muted); sync();
  };
  return (
    <button type="button" className={'music-btn' + (off || !playing ? ' off' : '')} onClick={toggle}
      aria-label={off || !playing ? 'Activer la musique' : 'Couper la musique'}>♪</button>
  );
}
