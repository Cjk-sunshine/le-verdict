import { useEffect, useState } from 'react';
import { PHASE_LABEL, phaseIndex, phaseHint, ROLE, SPEAKER_LABEL } from '../game/rules.js';
import { loadLocal, saveLocal } from '../services/session.js';
import { Countdown, Modal } from '../ui/bits.jsx';
import Icon from '../ui/Icons.jsx';
import Tribunal from './Tribunal.jsx';
import Dossier from './Dossier.jsx';
import Judge from './Judge.jsx';
import Vote from './Vote.jsx';
import Reveal from './Reveal.jsx';
import { Questions, Notes, Aide } from './Extras.jsx';

const TABS = {
  juge: [['conduite', 'Conduite', 'gavel'], ['tribunal', 'Tribunal', 'scales'], ['questions', 'Questions', 'question']],
  accusation: [['dossier', 'Dossier', 'dossier'], ['tribunal', 'Tribunal', 'scales'], ['questions', 'Questions', 'question'], ['aide', 'Aide', 'argument']],
  defense: [['dossier', 'Dossier', 'dossier'], ['tribunal', 'Tribunal', 'scales'], ['questions', 'Questions', 'question'], ['aide', 'Aide', 'argument']],
  jure: [['tribunal', 'Tribunal', 'scales'], ['questions', 'Questions', 'question'], ['notes', 'Carnet', 'notes'], ['aide', 'Aide', 'argument']],
};

function RoleReveal({ role, onClose }) {
  const r = ROLE[role];
  return (
    <Modal onClose={onClose} title="Ton rôle">
      <div className={'role-reveal role-' + role}>
        <Icon name={r.icon} size={56} />
        <span className="eyebrow">Ton rôle pour cette affaire</span>
        <h1>{r.nom}</h1>
        <p>{r.mission}</p>
        <button className="btn gold wide" onClick={onClose}>J'ai compris</button>
      </div>
    </Modal>
  );
}

export default function Game({ st, act, now }) {
  const role = st.me.role;
  const phase = st.room.phase;
  const tabs = TABS[role] || TABS.jure;
  const [tab, setTab] = useState(tabs[0][0]);
  const seenKey = `role:${st.room.code}:${st.room.manche}`;
  const [showRole, setShowRole] = useState(() => !loadLocal(seenKey, false));
  const unread = (st.questions || []).filter(q => q.statut === 'nouvelle').length;

  useEffect(() => { if (!tabs.some(t => t[0] === tab)) setTab(tabs[0][0]); }, [role]); // eslint-disable-line

  const closeRole = () => { saveLocal(seenKey, true); setShowRole(false); };
  const sp = st.room.speaker;
  const full = phase === 'vote' && role !== 'juge' ? 'vote' : phase === 'revelation' ? 'reveal' : null;

  return (
    <div className={'game role-' + role}>
      <header className="topbar">
        <div className="phase">
          <span className="step">{phaseIndex(phase)}/9</span>
          <strong>{PHASE_LABEL[phase]}</strong>
          <Countdown endsAt={st.room.phase_ends_at} now={now} />
        </div>
        <div className="who"><Icon name={ROLE[role]?.icon} size={16} /> {ROLE[role]?.nom}</div>
        <div className="progress"><i style={{ width: (phaseIndex(phase) / 9) * 100 + '%' }} /></div>
      </header>

      {sp && phase !== 'revelation' && (
        <div className={'speaker sp-' + sp.who}>
          <span>La parole est à <strong>{SPEAKER_LABEL[sp.who]}</strong></span>
          <Countdown endsAt={sp.ends_at} now={now} big />
        </div>
      )}
      {!full && phaseHint(phase, role) && <p className="phase-hint">{phaseHint(phase, role)}</p>}

      <div className="content">
        {full === 'vote' && <Vote st={st} act={act} />}
        {full === 'reveal' && <Reveal st={st} act={act} />}
        {!full && tab === 'conduite' && <Judge st={st} act={act} now={now} />}
        {!full && tab === 'tribunal' && <Tribunal st={st} act={act} />}
        {!full && tab === 'dossier' && <Dossier st={st} act={act} />}
        {!full && tab === 'questions' && <Questions st={st} act={act} />}
        {!full && tab === 'notes' && <Notes st={st} />}
        {!full && tab === 'aide' && <Aide st={st} />}
      </div>

      {!full && (
        <nav className="tabbar">
          {tabs.map(([k, l, i]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); window.scrollTo(0, 0); }}>
              <Icon name={i} size={22} />
              <span>{l}</span>
              {k === 'questions' && role === 'juge' && unread > 0 && <b className="pill">{unread}</b>}
            </button>
          ))}
        </nav>
      )}
      {showRole && role && <RoleReveal role={role} onClose={closeRole} />}
    </div>
  );
}
