import { useState } from 'react';
import Card, { Portrait } from '../ui/Card.jsx';
import Icon from '../ui/Icons.jsx';
import { Modal } from '../ui/bits.jsx';
import { canObject, canContradict } from '../game/rules.js';

export function CasePanel({ st, open: initialOpen = false }) {
  const [open, setOpen] = useState(initialOpen);
  const o = st.ouverture;
  if (!o) return null;
  return (
    <section className="panel case-panel">
      <button className="case-head" onClick={() => setOpen(v => !v)} aria-expanded={open}>
        <span className="eyebrow">L'affaire</span>
        <strong>{st.case.titre}</strong>
        <span className="chev">{open ? 'Masquer' : 'Relire'}</span>
      </button>
      {open && (
        <div className="case-text">
          <p>{o.introduction}</p>
          <p className="circ"><Icon name="clock" size={16} /> {o.circonstances}</p>
          <p className="question-box"><strong>La question posée au jury</strong>{o.question}</p>
        </div>
      )}
      <h3 className="sub">Les personnages</h3>
      <div className="portraits">
        {o.personnages.map(p => <Portrait key={p.id} p={p} accuse={p.id === o.accuse} caseId={st.case.id} />)}
      </div>
    </section>
  );
}

export default function Tribunal({ st, act }) {
  const me = st.me;
  const phase = st.room.phase;
  const lawyer = me.role === 'accusation' || me.role === 'defense';
  const [pick, setPick] = useState(null);     // mode contradiction : première carte
  const [linking, setLinking] = useState(false);
  const [objFor, setObjFor] = useState(null);
  const [motif, setMotif] = useState('');
  const cards = [...(st.cards || [])].reverse();
  const byId = Object.fromEntries((st.cards || []).map(c => [c.id, c]));
  const mayLink = me.role !== 'juge' && canContradict(phase) && (st.cards || []).length >= 2;

  const clickCard = async c => {
    if (!linking) return;
    if (!pick) { setPick(c.id); return; }
    if (pick === c.id) { setPick(null); return; }
    const ok = await act('flag_contradiction', { p_a: pick, p_b: c.id });
    if (ok) { setLinking(false); setPick(null); }
  };

  return (
    <div className="view">
      <CasePanel key={phase === 'ouverture' ? 'ouvert' : 'replie'} st={st} open={phase === 'ouverture'} />

      <section className="panel">
        <div className="row-between">
          <h2>Pièces publiques <span className="count">{cards.length}</span></h2>
          {mayLink && (
            <button className={'btn small' + (linking ? ' gold' : '')} onClick={() => { setLinking(v => !v); setPick(null); }}>
              <Icon name="link" size={16} /> {linking ? 'Annuler' : 'Contradiction'}
            </button>
          )}
        </div>
        {linking && <p className="hint">{pick ? 'Touche la deuxième pièce qui contredit la première.' : 'Touche une première pièce.'}</p>}
        {lawyer && <p className="fine">Jetons d'objection : <strong>{me.objections_left}</strong> sur 2</p>}

        <div className="cards">
          {cards.map(c => {
            const mine = c.source === me.role;
            return (
              <Card key={c.id} card={c} selected={pick === c.id} onClick={linking ? () => clickCard(c) : undefined}>
                {!linking && lawyer && !mine && !c.objection && canObject(phase) && me.objections_left > 0 && c.source !== 'public' && c.source !== 'evenement' && (
                  <button className="btn small red" onClick={() => { setObjFor(c); setMotif(''); }}>Objection !</button>
                )}
                {!linking && me.role === 'juge' && c.objection?.statut === 'en_attente' && (
                  <div className="row gap">
                    <button className="btn small red" onClick={() => act('judge_rule_objection', { p_card: c.id, p_retenue: true })}>Objection retenue</button>
                    <button className="btn small" onClick={() => act('judge_rule_objection', { p_card: c.id, p_retenue: false })}>Rejetée</button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </section>

      {(st.contradictions || []).length > 0 && (
        <section className="panel">
          <h2>Contradictions signalées</h2>
          <ul className="contras">
            {st.contradictions.map(x => (
              <li key={x.id}><Icon name="link" size={16} /> <span>« {byId[x.a]?.titre} » ↔ « {byId[x.b]?.titre} »</span><em>par {x.par_nom}</em></li>
            ))}
          </ul>
        </section>
      )}

      <section className="panel">
        <h2>Journal du procès</h2>
        <ul className="log">
          {(st.log || []).slice(0, 15).map(l => <li key={l.id} className={'log-' + l.kind}>{l.texte}</li>)}
        </ul>
      </section>

      {objFor && (
        <Modal onClose={() => setObjFor(null)} title="Objection">
          <h2>Objection contre « {objFor.titre} »</h2>
          <p className="muted">Explique au juge pourquoi cette pièce ne prouve pas ce que dit l'autre camp.</p>
          <div className="chips">
            {['Cette pièce ne prouve rien', 'C\'est un soupçon, pas une preuve', 'Il y a une autre explication', 'Le témoin n\'a pas pu voir ça', 'L\'heure ne colle pas'].map(m => (
              <button key={m} className={'chip' + (motif === m ? ' on' : '')} onClick={() => setMotif(m)}>{m}</button>
            ))}
          </div>
          <textarea value={motif} maxLength={160} onChange={e => setMotif(e.target.value)} placeholder="Ou écris ton motif…" rows={3} />
          <div className="row-end">
            <button className="btn ghost" onClick={() => setObjFor(null)}>Annuler</button>
            <button className="btn red" onClick={async () => { if (await act('lawyer_object', { p_card: objFor.id, p_motif: motif })) setObjFor(null); }}>Objection !</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
