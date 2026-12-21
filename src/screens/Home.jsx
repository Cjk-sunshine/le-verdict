import { useEffect, useState } from 'react';
import { rpc, messageFor } from '../services/api.js';
import { saveSession } from '../services/session.js';
import { AVATARS } from '../game/avatars.js';
import { NIVEAU } from '../game/rules.js';
import { Brand, Busy, OptionalImg } from '../ui/bits.jsx';
import Icon from '../ui/Icons.jsx';
import Rules from './Rules.jsx';

function AvatarPicker({ value, onChange }) {
  return (
    <div className="avatar-grid" role="radiogroup" aria-label="Choisis ton avatar">
      {AVATARS.map(([k, e]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} aria-label={k}
          className={'avatar-pick' + (value === k ? ' on' : '')} onClick={() => onChange(k)}>{e}</button>
      ))}
    </div>
  );
}

export function CaseList({ cases, value, onChange }) {
  return (
    <div className="case-list">
      {cases.map(c => (
        <button key={c.id} type="button" className={'case-item lvl-' + c.niveau + (value === c.id ? ' on' : '')}
          onClick={() => onChange(c.id)}>
          <OptionalImg className="case-cover" src={`covers/${c.id}.webp?v=1`} />
          <span className="case-no">Affaire {c.id}</span>
          <strong>{c.titre}</strong>
          <span className="case-pitch">{c.pitch}</span>
          <span className="case-tags">
            <span className={'lvl lvl-' + c.niveau}>{NIVEAU[c.niveau]}</span>
            <span>{c.age} ans et +</span><span>{c.duree}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

export default function Home({ onJoined, resume, initialCode }) {
  const [mode, setMode] = useState(initialCode ? 'join' : 'menu');
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[Math.floor(Math.random() * AVATARS.length)][0]);
  const [code, setCode] = useState(initialCode || '');
  const [recovery, setRecovery] = useState('');
  const [cases, setCases] = useState(null);
  const [caseId, setCaseId] = useState('001');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (mode !== 'create' || cases) return;
    rpc('list_cases').then(setCases).catch(e => setErr(messageFor(e)));
  }, [mode, cases]);

  const go = async fn => {
    setErr(''); setBusy(true);
    try {
      const s = await fn();
      saveSession({ code: s.code, token: s.token });
      onJoined({ code: s.code, token: s.token });
    } catch (e) { setErr(messageFor(e)); }
    setBusy(false);
  };

  const submit = e => {
    e.preventDefault();
    if (mode === 'create') go(() => rpc('create_room', { p_case: caseId, p_name: name, p_avatar: avatar }));
    if (mode === 'join') go(() => rpc('join_room', { p_code: code, p_name: name, p_avatar: avatar }));
    if (mode === 'recover') go(() => rpc('recover_seat', { p_code: code, p_name: name, p_recovery: recovery }));
  };

  if (mode === 'rules') return <Rules onBack={() => setMode('menu')} />;

  return (
    <main className="home">
      <section className="hero">
        <OptionalImg className="hero-img" src="accueil.webp?v=1" />
        <Brand />
        <p className="hero-text">Un procès, des secrets, un verdict. Chaque joueur devient juge, avocat ou juré sur son propre téléphone.</p>
      </section>

      {mode === 'menu' && (
        <section className="panel menu">
          {resume && (
            <button className="btn gold wide" onClick={resume.go}>Revenir à la partie {resume.code}</button>
          )}
          <button className="btn gold wide" onClick={() => setMode('create')}>Créer une partie</button>
          <button className="btn wide" onClick={() => setMode('join')}>Rejoindre une partie</button>
          <button className="btn ghost wide" onClick={() => setMode('recover')}>Reprendre ma place</button>
          <button className="btn ghost wide" onClick={() => setMode('rules')}><Icon name="help" size={18} /> Règles du jeu</button>
          <p className="fine">De 5 à 12 joueurs, 9 à 12 recommandés. À partir de 6 ans. Aucun compte à créer.</p>
        </section>
      )}

      {mode !== 'menu' && (
        <form className="panel" onSubmit={submit}>
          <button type="button" className="link-back" onClick={() => { setMode('menu'); setErr(''); }}>← Retour</button>
          <h2>{{ create: 'Créer une partie', join: 'Rejoindre une partie', recover: 'Reprendre ma place' }[mode]}</h2>

          {mode !== 'create' && (
            <label className="field">
              <span>Code de la salle</span>
              <input className="code-input" value={code} maxLength={4} autoCapitalize="characters" autoComplete="off"
                onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} placeholder="ABCD" required />
            </label>
          )}

          <label className="field">
            <span>Ton prénom</span>
            <input id="prenom" value={name} maxLength={20} onChange={e => setName(e.target.value)} placeholder="Ex. Camille" required />
          </label>

          {mode === 'recover' && (
            <label className="field">
              <span>Ton code de reprise (4 chiffres)</span>
              <input value={recovery} inputMode="numeric" maxLength={4}
                onChange={e => setRecovery(e.target.value.replace(/\D/g, ''))} placeholder="0000" required />
              <small>Il s'affichait dans le salon, sous ton prénom.</small>
            </label>
          )}

          {mode !== 'recover' && (
            <div className="field">
              <span>Ton avatar</span>
              <AvatarPicker value={avatar} onChange={setAvatar} />
            </div>
          )}

          {mode === 'create' && (
            <div className="field">
              <span>L'affaire à juger</span>
              {cases ? <CaseList cases={cases} value={caseId} onChange={setCaseId} /> : <Busy label="Chargement des affaires…" />}
            </div>
          )}

          {err && <p className="err">{err}</p>}
          <button className="btn gold wide" disabled={busy}>{busy ? 'Un instant…' : mode === 'create' ? 'Ouvrir la salle' : mode === 'join' ? 'Entrer dans la salle' : 'Reprendre ma place'}</button>
        </form>
      )}
    </main>
  );
}
