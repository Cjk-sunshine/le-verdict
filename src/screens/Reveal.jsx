import { useEffect, useState } from 'react';
import { rpc } from '../services/api.js';
import Card, { Face } from '../ui/Card.jsx';
import Icon from '../ui/Icons.jsx';
import { ROLE } from '../game/rules.js';
import { CaseList } from './Home.jsx';

const pct = (n, t) => (t ? Math.round((n / t) * 100) : 0);

export default function Reveal({ st, act }) {
  const [step, setStep] = useState(0);
  const [cases, setCases] = useState(null);
  const r = st.result || {};
  const s = st.solution || {};
  const o = st.ouverture;
  const accuse = o.personnages.find(p => p.id === o.accuse);
  const vrai = o.personnages.find(p => p.id === s.vrai_responsable);
  const card = id => (st.all_cards || []).find(c => c.id === id);
  const juryOk = (r.verdict_jury === 'responsable') === s.accuse_responsable;

  useEffect(() => { if (step >= 3 && st.me.is_host && !cases) rpc('list_cases').then(setCases).catch(() => {}); }, [step, st.me.is_host, cases]);

  return (
    <div className="view reveal">
      <section className="panel verdict-panel">
        <span className="eyebrow">Le verdict du jury</span>
        <h1 className="verdict-word">{r.verdict_jury === 'responsable' ? 'Responsable' : 'Non responsable'}</h1>
        {r.egalite && <p className="fine">Égalité des voix : le doute profite à l'accusé.</p>}
        <div className="tally">
          <div className="bar yes" style={{ '--w': pct(r.responsable, r.total) + '%' }}><span>Responsable</span><strong>{r.responsable}</strong></div>
          <div className="bar no" style={{ '--w': pct(r.non_responsable, r.total) + '%' }}><span>Non responsable</span><strong>{r.non_responsable}</strong></div>
        </div>
        <p className="muted">{r.total} bulletin{r.total > 1 ? 's' : ''} sur {r.jures} juré{r.jures > 1 ? 's' : ''}.</p>
        {step === 0 && <button className="btn gold wide" onClick={() => setStep(1)}>Découvrir la vérité</button>}
      </section>

      {step >= 1 && (
        <section className="panel truth">
          <span className="eyebrow">La vérité</span>
          <h2>{s.titre}</h2>
          <p className={'truth-line ' + (s.accuse_responsable ? 'yes' : 'no')}>
            {accuse && <Face caseId={st.case.id} p={accuse} size={44} />} {accuse?.nom} était <strong>{s.accuse_responsable ? 'responsable' : 'non responsable'}</strong>.
          </p>
          {vrai && !s.accuse_responsable && <p className="truth-line">Le vrai responsable : <Face caseId={st.case.id} p={vrai} size={44} /> <strong>{vrai.nom}</strong>.</p>}
          <p className={'jury-ok ' + (juryOk ? 'good' : 'bad')}>{juryOk ? 'Le jury a vu juste !' : 'Le jury s\'est trompé… Les avocats ont été convaincants !'}</p>
          <p className="story">{s.histoire}</p>
          {step === 1 && <button className="btn gold wide" onClick={() => setStep(2)}>Les indices décisifs</button>}
        </section>
      )}

      {step >= 2 && (
        <section className="panel">
          <h2>Les indices décisifs</h2>
          <div className="cards">
            {(s.indices_determinants || []).map(ind => {
              const c = card(ind.carte);
              return c ? (
                <Card key={ind.carte} card={c} compact showSource={false}>
                  <p className="why"><Icon name="star" size={16} /> {ind.explication}</p>
                  {!c.depose && c.source !== 'public' && c.source !== 'evenement' && <p className="hidden-note">Cette pièce n'a jamais été déposée pendant le procès !</p>}
                </Card>
              ) : null;
            })}
          </div>
          {(s.contradictions || []).length > 0 && (
            <>
              <h3 className="sub">Les contradictions</h3>
              <ul className="contras">
                {s.contradictions.map((x, k) => (
                  <li key={k}><Icon name="link" size={16} /><span><strong>« {card(x.a)?.titre} » / « {card(x.b)?.titre} »</strong> — {x.explication}</span></li>
                ))}
              </ul>
            </>
          )}
          <h3 className="sub">Les pièges de l'affaire</h3>
          <ul className="tips">{(s.pieges || []).map(p => <li key={p}>{p}</li>)}</ul>
          <div className="lesson"><Icon name="scales" size={28} /><p>{s.lecon}</p></div>
          {step === 2 && <button className="btn gold wide" onClick={() => setStep(3)}>Les points</button>}
        </section>
      )}

      {step >= 3 && (
        <section className="panel scores">
          <h2>Les points</h2>
          {st.my_score && (
            <div className="my-score">
              <span>Toi ({ROLE[st.me.role]?.nom})</span>
              <strong>{st.my_score.points} pt{st.my_score.points > 1 ? 's' : ''}</strong>
              <ul>{st.my_score.detail.map(d => <li key={d}>{d}</li>)}</ul>
            </div>
          )}
          <ul className="pub-scores">
            {(st.public_scores || []).map(p => <li key={p.role}><span>{ROLE[p.role].nom} · {p.name}</span><strong>{p.points} pt{p.points > 1 ? 's' : ''}</strong></li>)}
          </ul>
          {st.prediction_publique && (
            <p className="muted">Prédiction scellée du juge : {st.prediction_publique.verdict ? 'Responsable' : 'Non responsable'}.</p>
          )}
          <p className="fine">Les scores des jurés restent secrets : chacun voit le sien.</p>
        </section>
      )}

      {step >= 3 && st.me.is_host && (
        <section className="panel">
          <h2>Une nouvelle affaire ?</h2>
          <p className="muted">Les mêmes joueurs restent dans la salle. Tu redistribueras les rôles.</p>
          {cases ? <CaseList cases={cases} value={st.case.id} onChange={id => act('host_set_case', { p_case: id })} /> : null}
        </section>
      )}
    </div>
  );
}
