import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { rpc } from '../services/api.js';
import { ROLE, NIVEAU } from '../game/rules.js';
import { Avatar, Confirm, OptionalImg } from '../ui/bits.jsx';
import { CaseList } from './Home.jsx';

const ROLE_OPTIONS = [['', 'Rôle ?'], ['juge', 'Juge'], ['accusation', 'Accusation'], ['defense', 'Défense'], ['jure', 'Juré']];

export function joinUrl(code) {
  const u = new URL(window.location.href);
  u.search = '?salle=' + code;
  u.hash = '';
  return u.toString();
}

function check(players) {
  const n = players.length;
  const c = r => players.filter(p => p.role === r).length;
  if (n < 5) return `Encore ${5 - n} joueur${5 - n > 1 ? 's' : ''} au minimum (9 à 12 recommandés).`;
  if (players.some(p => !p.role)) return 'Chaque joueur doit recevoir un rôle.';
  if (c('juge') !== 1) return 'Il faut exactement 1 juge.';
  if (c('accusation') !== 1) return 'Il faut exactement 1 avocat de l\'accusation.';
  if (c('defense') !== 1) return 'Il faut exactement 1 avocat de la défense.';
  if (c('jure') < 2) return 'Il faut au moins 2 jurés.';
  return '';
}

export default function Lobby({ st, act, onLeave }) {
  const me = st.me;
  const [qr, setQr] = useState('');
  const [cases, setCases] = useState(null);
  const [pickCase, setPickCase] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const url = joinUrl(st.room.code);
  const problem = useMemo(() => check(st.players), [st.players]);

  useEffect(() => {
    QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: '#14213d', light: '#fbf6ea' } }).then(setQr).catch(() => {});
  }, [url]);

  useEffect(() => {
    if (pickCase && !cases) rpc('list_cases').then(setCases).catch(() => {});
  }, [pickCase, cases]);

  const setRole = (id, role) => act('host_set_roles', { p_roles: { [id]: role || null } });

  return (
    <main className="page lobby">
      <section className="join-card">
        <div className="join-code">
          <span>Code de la salle</span>
          <strong>{st.room.code}</strong>
          <small>Scanne le QR code ou va sur le site et tape ce code.</small>
        </div>
        {qr && <img className="qr" src={qr} alt={'QR code pour rejoindre la salle ' + st.room.code} width="180" height="180" />}
      </section>

      <section className="panel">
        <div className="row-between">
          <div>
            <span className="eyebrow">Affaire {st.case.id} · {NIVEAU[st.case.niveau]} · {st.case.age} ans et +</span>
            <h2 className="case-title">{st.case.titre}</h2>
          </div>
          {me.is_host && <button className="btn small" onClick={() => setPickCase(v => !v)}>{pickCase ? 'Fermer' : 'Changer'}</button>}
        </div>
        <OptionalImg className="lobby-cover" src={`covers/${st.case.id}.webp?v=1`} />
        <p className="muted">{st.case.pitch}</p>
        {pickCase && cases && <CaseList cases={cases} value={st.case.id} onChange={id => { act('host_set_case', { p_case: id }); setPickCase(false); }} />}
      </section>

      <section className="panel">
        <div className="row-between">
          <h2>Joueurs <span className="count">{st.players.length}/12</span></h2>
          {me.is_host && st.players.length >= 3 && (
            <button className="btn small gold" onClick={() => act('host_random_roles')}>Tirer les rôles au sort</button>
          )}
        </div>
        <ul className="players">
          {st.players.map(p => (
            <li key={p.id} className={p.id === me.id ? 'me' : ''}>
              <Avatar k={p.avatar} online={p.online} />
              <span className="pname">{p.name}{p.is_host && <em> · organisateur</em>}{p.id === me.id && <em> · toi</em>}</span>
              {me.is_host ? (
                <select value={p.role || ''} aria-label={'Rôle de ' + p.name} onChange={e => setRole(p.id, e.target.value)}>
                  {ROLE_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              ) : p.id === me.id && p.role ? <span className="role-chip">{ROLE[p.role].nom}</span> : null}
              {me.is_host && p.id !== me.id && (
                <button className="icon-btn" aria-label={'Retirer ' + p.name} onClick={() => act('host_kick', { p_player: p.id })}>×</button>
              )}
            </li>
          ))}
        </ul>
        <p className="recovery">Ton code de reprise : <strong>{me.recovery}</strong>. Garde-le : il te permet de retrouver ta place depuis un autre téléphone.</p>
      </section>

      {me.is_host ? (
        <section className="panel start">
          {problem ? <p className="warn">{problem}</p> : <p className="ok">Tout est prêt. Les rôles restent secrets jusqu'au lancement.</p>}
          <button className="btn gold wide" disabled={!!problem} onClick={() => act('host_start')}>Ouvrir le procès</button>
          <p className="fine">Conseil : confie les rôles d'avocat aux joueurs de 10 ans et plus ; les plus jeunes font d'excellents jurés.</p>
        </section>
      ) : (
        <section className="panel start"><p className="ok">En attente de l'organisateur… Le procès va bientôt commencer.</p></section>
      )}

      <button className="btn ghost small center" onClick={() => setConfirmLeave(true)}>Quitter la salle sur ce téléphone</button>
      {confirmLeave && <Confirm text="Quitter la salle sur ce téléphone ? Tu pourras revenir avec le code de la salle et ton code de reprise."
        yes="Quitter" onYes={onLeave} onNo={() => setConfirmLeave(false)} />}
    </main>
  );
}
