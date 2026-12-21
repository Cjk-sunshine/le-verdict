import { useState } from 'react';
import Card from '../ui/Card.jsx';
import { ARGUMENTS, ROLE_TIPS, canAsk } from '../game/rules.js';
import { loadLocal, saveLocal } from '../services/session.js';

const STATUT = { nouvelle: 'En attente', posee: 'Lue par le juge', ecartee: 'Écartée' };
const CIBLE = { tous: 'Tout le monde', accusation: 'L\'accusation', defense: 'La défense' };

export function Questions({ st, act }) {
  const [texte, setTexte] = useState('');
  const [cible, setCible] = useState('tous');
  const juror = st.me.role === 'jure';
  const open = canAsk(st.room.phase);
  const send = async e => {
    e.preventDefault();
    if (await act('juror_ask', { p_texte: texte, p_cible: cible })) setTexte('');
  };
  return (
    <div className="view">
      {juror && (
        <form className="panel" onSubmit={send}>
          <h2>Poser une question</h2>
          {!open && <p className="hint">Les questions s'ouvrent à la phase de préparation et se ferment avant les délibérations.</p>}
          <p className="fine">Des idées pour commencer :</p>
          <div className="qcards">
            {(st.question_cards || []).map(q => (
              <button type="button" key={q.id} className="qcard" onClick={() => setTexte(q.texte)}>{q.texte}</button>
            ))}
          </div>
          <label className="field">
            <span>Ma question</span>
            <textarea rows={3} maxLength={200} value={texte} onChange={e => setTexte(e.target.value)} placeholder="Je voudrais savoir…" />
          </label>
          <div className="seg" role="radiogroup" aria-label="À qui ?">
            {Object.entries(CIBLE).map(([k, l]) => (
              <button type="button" key={k} role="radio" aria-checked={cible === k} className={cible === k ? 'on' : ''} onClick={() => setCible(k)}>{l}</button>
            ))}
          </div>
          <button className="btn gold wide" disabled={!open || texte.trim().length < 3}>Envoyer au juge</button>
        </form>
      )}
      <section className="panel">
        <h2>Toutes les questions</h2>
        {(st.questions || []).length === 0 && <p className="muted">Aucune question pour l'instant.</p>}
        <ul className="qlist">
          {[...(st.questions || [])].reverse().map(q => (
            <li key={q.id} className={'q-' + q.statut}>
              <p><strong>{q.auteur}</strong> → {CIBLE[q.cible]} : {q.texte}</p>
              <span className="qstat">{STATUT[q.statut]}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function Notes({ st }) {
  const key = `notes:${st.room.code}:${st.room.manche}`;
  const [txt, setTxt] = useState(() => loadLocal(key, ''));
  const [avis, setAvis] = useState(() => loadLocal(key + ':avis', 50));
  return (
    <div className="view">
      <section className="panel">
        <h2>Mon carnet de juré</h2>
        <p className="fine">Ces notes restent sur ton téléphone. Personne d'autre ne les voit.</p>
        <textarea rows={9} value={txt} placeholder={'Heures importantes…\nQui était où ?\nCe qui est prouvé / ce qui n\'est qu\'un soupçon…'}
          onChange={e => { setTxt(e.target.value); saveLocal(key, e.target.value); }} />
        <label className="field">
          <span>Mon avis du moment</span>
          <input type="range" min="0" max="100" value={avis} onChange={e => { setAvis(+e.target.value); saveLocal(key + ':avis', +e.target.value); }} />
          <div className="range-labels"><span>Non responsable</span><span>Je doute</span><span>Responsable</span></div>
        </label>
      </section>
    </div>
  );
}

export function Aide({ st }) {
  return (
    <div className="view">
      <section className="panel">
        <h2>Cartes arguments</h2>
        <p className="fine">Pour t'aider à parler devant tout le monde. Choisis une carte et complète la phrase à voix haute.</p>
        <div className="cards args">
          {ARGUMENTS.map((a, i) => <Card key={i} card={{ id: 'A' + (i + 1), type: 'argument', titre: a.titre, texte: a.texte }} compact showSource={false} />)}
        </div>
      </section>
      <section className="panel">
        <h2>Conseils</h2>
        <ul className="tips">{(ROLE_TIPS[st.me.role] || []).map(t => <li key={t}>{t}</li>)}</ul>
      </section>
      <p className="recovery center-note">Ton code de reprise : <strong>{st.me.recovery}</strong> (salle {st.room.code}). Il te permet de retrouver ta place sur un autre téléphone.</p>
    </div>
  );
}
