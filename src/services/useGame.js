import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, rpc, ApiError, messageFor } from './api.js';
import { clearSession } from './session.js';

const POLL_MS = 3000;

// Synchronise l'état de la partie : temps réel (signal de version) + relevé régulier.
// Le serveur renvoie uniquement ce que CE joueur a le droit de voir.
export function useGame(session, onLost) {
  const [state, setState] = useState(null);
  const [online, setOnline] = useState(true);
  const [error, setError] = useState(null);
  const offset = useRef(0);
  const inflight = useRef(false);
  const again = useRef(false);
  const token = session?.token;

  const refresh = useCallback(async () => {
    if (!token) return;
    if (inflight.current) { again.current = true; return; }
    inflight.current = true;
    try {
      const t0 = Date.now();
      const s = await rpc('get_state', { p_token: token });
      const t1 = Date.now();
      offset.current = new Date(s.server_now).getTime() - (t0 + t1) / 2;
      setState(s);
      setOnline(true);
    } catch (e) {
      if (e instanceof ApiError && e.code.includes('session_invalide')) {
        clearSession();
        onLost?.();
      } else {
        setOnline(false);
      }
    } finally {
      inflight.current = false;
      if (again.current) { again.current = false; refresh(); }
    }
  }, [token, onLost]);

  useEffect(() => {
    if (!token) return;
    refresh();
    const id = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, POLL_MS);
    const onVis = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('online', refresh);
    let channel;
    if (session.code) {
      channel = supabase.channel('verdict-' + session.code)
        .on('broadcast', { event: 'v' }, () => refresh())
        .subscribe();
    }
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('online', refresh);
      if (channel) supabase.removeChannel(channel);
    };
  }, [token, session?.code, refresh]);

  // Action de jeu : appel serveur puis relecture immédiate de l'état
  const act = useCallback(async (name, params = {}) => {
    setError(null);
    try {
      await rpc(name, { p_token: token, ...params });
      await refresh();
      return true;
    } catch (e) {
      setError(messageFor(e));
      return false;
    }
  }, [token, refresh]);

  const now = useCallback(() => Date.now() + offset.current, []);

  return { state, online, error, setError, act, refresh, now };
}

// Garde l'écran allumé pendant la partie quand le navigateur le permet
export function useWakeLock(active) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock = null;
    let stop = false;
    const req = async () => {
      try { lock = await navigator.wakeLock.request('screen'); } catch { /* refusé : sans gravité */ }
    };
    const onVis = () => { if (document.visibilityState === 'visible' && !stop) req(); };
    req();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop = true;
      document.removeEventListener('visibilitychange', onVis);
      lock?.release?.().catch(() => {});
    };
  }, [active]);
}
