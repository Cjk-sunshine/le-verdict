import { useState } from 'react';
import { Confirm } from '../ui/bits.jsx';
import Icon from '../ui/Icons.jsx';
import { Face } from '../ui/Card.jsx';

function Ballot({ st, onSubmit, submitLabel, intro, confirmLabel = 'Déposer dans l\'urne' }) {
  const o = st.ouverture;
  const [verdict, setVerdict] = useState(null);
  const [coupable, setCoupable] = useState('');
  const [ask, setAsk] = useState(false);
  const suspects = o.personnages.filter(p => p.suspect);
  return (
    <>
      {intro}
      <p className="ballot-q">{o.question}</p>
      <div className="ballot">
        <button className={'vote-btn yes' + (verdict === true ? ' on' : '')} onClick={() => setVerdict(true)}>Responsable</button>
        <button className={'vote-btn no' + (verdict === false ? ' on' : '')} onClick={() => setVerdict(false)}>Non responsable</button>
      </div>
      <p className="fine">Dans le doute, on vote « non responsable ».</p>
      {o.question_bonus && (
        <>
          <p className="ballot-q small">Question bonus : {o.question_bonus}</p>
          <div className="suspect-pick">
            {suspects.map(p => (
              <button key={p.id} className={'suspect-btn' + (coupable === p.id ? ' on' : '')} onClick={() => setCoupable(coupable === p.id ? '' : p.id)}>
                <Face caseId={st.case.id} p={p} size={64} />{p.nom}
              </button>
            ))}
          </div>
        </>
      )}
      <button className="btn gold wide" disabled={verdict === null} onClick={() => setAsk(true)}>{submitLabel}</button>
      {ask && <Confirm text={`Ton choix : « ${verdict ? 'Responsable' : 'Non responsable'} »${coupable ? `, et selon toi, c'est ${suspects.find(s => s.id === coupable)?.nom}` : ''}. Impossible de changer ensuite. On y va ?`}
        yes={confirmLabel} onNo={() => setAsk(false)} onYes={() => { setAsk(false); onSubmit(verdict, coupable); }} />}
    </>
  );
}

export function Prediction({ st, act }) {
  const v = st.vote || {};
  if (v.prediction) {
    return (
      <section className="panel sealed">
        <Icon name="lock" size={26} />
        <p>Ta prédiction est scellée : <strong>{v.prediction.verdict ? 'Responsable' : 'Non responsable'}</strong>. Elle sera révélée à la fin.</p>
      </section>
    );
  }
  return (
    <section className="panel">
      <h2>Ta prédiction scellée</h2>
      <Ballot st={st} submitLabel="Sceller ma prédiction" confirmLabel="Sceller"
        intro={<p className="muted">Qu'a vraiment fait l'accusé ? Personne ne verra ta réponse avant la révélation.</p>}
        onSubmit={(verdict, coupable) => act('judge_predict', { p_verdict: verdict, p_coupable: coupable })} />
    </section>
  );
}

export default function Vote({ st, act }) {
  const v = st.vote || {};
  if (st.me.role !== 'jure') {
    return (
      <div className="view">
        <section className="panel urne">
          <Icon name="urne" size={40} />
          <h2>Le jury vote en secret</h2>
          <p><strong>{v.votes}</strong> bulletin{v.votes > 1 ? 's' : ''} sur <strong>{v.jures}</strong>.</p>
        </section>
      </div>
    );
  }
  if (v.mine) {
    return (
      <div className="view">
        <section className="panel urne">
          <Icon name="urne" size={40} />
          <h2>Ton bulletin est dans l'urne</h2>
          <p>Tu as voté <strong>{v.mine.verdict ? 'Responsable' : 'Non responsable'}</strong>. Personne d'autre ne le saura.</p>
          <p className="muted">{v.votes} bulletin{v.votes > 1 ? 's' : ''} sur {v.jures}. Le juge clôt le scrutin quand tout le monde a voté.</p>
        </section>
      </div>
    );
  }
  return (
    <div className="view">
      <section className="panel vote-panel">
        <span className="eyebrow">Vote secret</span>
        <h2>À toi de juger</h2>
        <Ballot st={st} submitLabel="Voter"
          intro={<p className="muted">Pense aux preuves, pas aux soupçons. Ton vote reste secret.</p>}
          onSubmit={(verdict, coupable) => act('juror_vote', { p_verdict: verdict, p_coupable: coupable })} />
      </section>
    </div>
  );
}
