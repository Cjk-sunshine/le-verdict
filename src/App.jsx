import { useCallback, useState } from 'react';
import { loadSession, clearSession } from './services/session.js';
import { useGame, useWakeLock } from './services/useGame.js';
import Home from './screens/Home.jsx';
import Lobby from './screens/Lobby.jsx';
import Game from './screens/Game.jsx';
import { Busy, Toast } from './ui/bits.jsx';
import Icon from './ui/Icons.jsx';
import Music from './ui/Music.jsx';

function codeFromUrl() {
  const c = new URLSearchParams(window.location.search).get('salle');
  return c ? c.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) : '';
}

function Room({ session, onLeave }) {
  const { state: st, online, error, setError, act, now } = useGame(session, onLeave);
  const clear = useCallback(() => setError(null), [setError]);
  useWakeLock(!!st && st.room.phase !== 'salon');
  if (!st) return <Busy label="Connexion à la salle…" />;
  // Pour éviter la cacophonie : dans le salon seul l'organisateur a la musique,
  // et pendant le procès et la révélation seul le juge.
  const phase = st.room.phase;
  const track = phase === 'salon' ? (st.me.is_host ? 'intro' : null)
    : st.me.role !== 'juge' ? null : phase === 'revelation' ? 'victoire' : 'proces';
  return (
    <>
      <Music track={track} />
      {!online && <div className="offline"><Icon name="wifi" size={18} /> Connexion perdue, on réessaie… Tes données sont à l'abri.</div>}
      {st.room.phase === 'salon' ? <Lobby st={st} act={act} onLeave={onLeave} /> : <Game st={st} act={act} now={now} />}
      <Toast text={error} onClose={clear} />
    </>
  );
}

export default function App() {
  const urlCode = codeFromUrl();
  const [saved] = useState(loadSession);
  // Un QR code d'une autre salle prime sur la session enregistrée
  const [session, setSession] = useState(() => (saved && (!urlCode || urlCode === saved.code) ? saved : null));
  const leave = useCallback(() => {
    clearSession();
    setSession(null);
    if (window.location.search) window.history.replaceState(null, '', window.location.pathname);
  }, []);

  if (session) return <Room key={session.token} session={session} onLeave={leave} />;
  const resume = saved && saved.code !== urlCode ? { code: saved.code, go: () => setSession(saved) } : null;
  return (
    <>
      <Music track="intro" />
      <Home onJoined={setSession} resume={urlCode ? resume : null} initialCode={urlCode} />
    </>
  );
}
