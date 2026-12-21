import { useState } from 'react';
import { judgeScript, PHASE_LABEL, PHASES, phaseIndex, SPEAKER_LABEL } from '../game/rules.js';
import { Confirm, Countdown } from '../ui/bits.jsx';
import Icon from '../ui/Icons.jsx';
import { Prediction } from './Vote.jsx';

export default function Judge({ st, act, now }) {
  const phase = st.room.phase;
  const i = phaseIndex(phase);
  const next = PHASES[i + 1];
  const [confirm, setConfirm] = useState(false);
  const script = judgeScript(phase, st);
  const sp = st.room.speaker;
  const pendingObj = (st.cards || []).filter(c => c.objection?.statut === 'en_attente');
  const newQ = (st.questions || []).filter(q => q.statut === 'nouvelle');
  const v = st.vote || {};

  const nextLabel = phase === 'vote' ? 'Clore le scrutin et révéler la vérité' : `Étape suivante : ${PHASE_LABEL[next]}`;
  const needConfirm = phase === 'vote' || (phase === 'debat' && st.room.events_left > 0) || (phase === 'deliberation' && !v.prediction_faite);
  const confirmText = phase === 'vote'
    ? (v.votes < v.jures ? `Seulement ${v.votes} bulletin(s) sur ${v.jures}. Clore quand même le scrutin ?` : 'Tous les jurés ont voté. Clore le scrutin et révéler la vérité ?')
    : phase === 'debat' ? 'Le coup de théâtre n\'a pas encore été déclenché : il surgira au début des plaidoiries finales. Continuer ?'
    : 'Tu n\'as pas scellé ta prédiction : tu ne pourras pas marquer de points. Passer au vote quand même ?';

  const say = (who, seconds) => act('judge_set_speaker', { p_who: who, p_seconds: seconds });

  return (
    <div className="view">
      <section className="panel judge-script">
        <span className="eyebrow">Script du juge · étape {i} sur 9</span>
        <h2>{PHASE_LABEL[phase]}</h2>
        <ol className="script">
          {script.map((s, k) => s.say ? (
            <li key={k} className="say">
              <p>« {s.say} »</p>
              {s.speaker && <button className="btn small" onClick={() => say(s.speaker, s.seconds)}>Donner la parole à {SPEAKER_LABEL[s.speaker]} ({s.seconds} s)</button>}
            </li>
          ) : s.note ? <li key={k} className="note">{s.note}</li> : null)}
        </ol>
      </section>

      {phase !== 'ouverture' && phase !== 'vote' && (
        <section className="panel">
          <h2>La parole</h2>
          {sp ? (
            <p className="speaking">La parole est à <strong>{SPEAKER_LABEL[sp.who]}</strong> <Countdown endsAt={sp.ends_at} now={now} /></p>
          ) : <p className="muted">Personne n'a la parole pour l'instant.</p>}
          <div className="grid-btns">
            <button className="btn small" onClick={() => say('accusation', 60)}>Accusation · 1 min</button>
            <button className="btn small" onClick={() => say('defense', 60)}>Défense · 1 min</button>
            <button className="btn small" onClick={() => say('jures', 90)}>Jurés · 1 min 30</button>
            <button className="btn small" onClick={() => say('accusation', 30)}>Accusation · 30 s</button>
            <button className="btn small" onClick={() => say('defense', 30)}>Défense · 30 s</button>
            <button className="btn small ghost" onClick={() => say(null, 0)}>Silence</button>
          </div>
        </section>
      )}

      {phase === 'debat' && st.room.events_left > 0 && (
        <section className="panel event-box">
          <h2><Icon name="evenement" /> Le coup de théâtre</h2>
          <p className="muted">Déclenche-le au milieu du débat, pour relancer les discussions.</p>
          <button className="btn red wide" onClick={() => act('judge_trigger_event')}>Déclencher le coup de théâtre !</button>
        </section>
      )}

      {pendingObj.length > 0 && (
        <section className="panel alert">
          <h2>Objection{pendingObj.length > 1 ? 's' : ''} à trancher</h2>
          {pendingObj.map(c => (
            <div key={c.id} className="obj-row">
              <p><strong>« {c.titre} »</strong> : {c.objection.motif} ({c.objection.par === 'defense' ? 'défense' : 'accusation'})</p>
              <div className="row gap">
                <button className="btn small red" onClick={() => act('judge_rule_objection', { p_card: c.id, p_retenue: true })}>Retenue</button>
                <button className="btn small" onClick={() => act('judge_rule_objection', { p_card: c.id, p_retenue: false })}>Rejetée</button>
              </div>
            </div>
          ))}
          <p className="fine">Retenue : la pièce est écartée, car elle ne prouve pas ce qu'on lui fait dire. Rejetée : la pièce reste.</p>
        </section>
      )}

      {newQ.length > 0 && (
        <section className="panel">
          <h2>Questions des jurés <span className="count">{newQ.length}</span></h2>
          {newQ.map(q => (
            <div key={q.id} className="q-row">
              <p><strong>{q.auteur}</strong>{q.cible !== 'tous' && <> → {q.cible === 'defense' ? 'la défense' : 'l\'accusation'}</>} : {q.texte}</p>
              <div className="row gap">
                <button className="btn small gold" onClick={() => act('judge_question_status', { p_question: q.id, p_statut: 'posee' })}>Lue à voix haute</button>
                <button className="btn small ghost" onClick={() => act('judge_question_status', { p_question: q.id, p_statut: 'ecartee' })}>Écarter</button>
              </div>
            </div>
          ))}
        </section>
      )}

      {(phase === 'deliberation' || phase === 'vote') && <Prediction st={st} act={act} />}

      {phase === 'vote' && (
        <section className="panel urne">
          <Icon name="urne" size={34} />
          <p><strong>{v.votes}</strong> bulletin{v.votes > 1 ? 's' : ''} sur <strong>{v.jures}</strong> dans l'urne.</p>
          <p className="fine">Tu ne vois pas pour qui ils ont voté : personne ne le verra.</p>
        </section>
      )}

      <section className="panel next">
        <button className="btn gold wide" onClick={() => needConfirm ? setConfirm(true) : act('judge_next_phase')}>{nextLabel}</button>
      </section>
      <p className="recovery center-note">Ton code de reprise : <strong>{st.me.recovery}</strong> (salle {st.room.code}).</p>
      {confirm && <Confirm text={confirmText} yes="Continuer" onNo={() => setConfirm(false)}
        onYes={async () => { setConfirm(false); await act('judge_next_phase'); }} />}
    </div>
  );
}
