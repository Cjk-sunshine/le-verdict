import { useState } from 'react';
import Card from '../ui/Card.jsx';
import { Confirm } from '../ui/bits.jsx';
import { canDeposit, ROLE, ROLE_TIPS } from '../game/rules.js';
import { loadLocal, saveLocal } from '../services/session.js';

export default function Dossier({ st, act }) {
  const me = st.me;
  const phase = st.room.phase;
  const [ask, setAsk] = useState(null);
  const key = `these:${st.room.code}:${st.room.manche}`;
  const [these, setThese] = useState(() => loadLocal(key, ''));
  const dossier = st.dossier || [];
  const left = dossier.filter(c => !c.depose);
  const done = dossier.filter(c => c.depose);

  return (
    <div className="view">
      <section className="panel secret">
        <span className="eyebrow">Dossier confidentiel · {ROLE[me.role].nom}</span>
        <h2>Tes pièces secrètes</h2>
        <p className="muted">Personne d'autre ne voit ces pièces. Quand tu en déposes une, elle apparaît sur tous les écrans.</p>
        {!canDeposit(phase) && <p className="hint">Tu pourras déposer tes pièces à partir de l'ouverture du procès.</p>}
        <div className="cards">
          {left.map(c => (
            <Card key={c.id} card={c} privateBadge showSource={false}>
              {canDeposit(phase) && <button className="btn small gold" onClick={() => setAsk(c)}>Déposer au tribunal</button>}
            </Card>
          ))}
          {left.length === 0 && <p className="muted">Toutes tes pièces sont déposées.</p>}
        </div>
      </section>

      {done.length > 0 && (
        <section className="panel">
          <h2>Déjà déposées</h2>
          <div className="cards">{done.map(c => <Card key={c.id} card={c} compact showSource={false} />)}</div>
        </section>
      )}

      <section className="panel">
        <h2>Ma thèse</h2>
        <p className="fine">Tes notes restent sur ton téléphone.</p>
        <textarea rows={5} value={these} placeholder="Ce que je veux prouver, dans quel ordre…"
          onChange={e => { setThese(e.target.value); saveLocal(key, e.target.value); }} />
        <ul className="tips">{ROLE_TIPS[me.role].map(t => <li key={t}>{t}</li>)}</ul>
      </section>

      {ask && <Confirm text={`Déposer « ${ask.titre} » ? Tout le monde pourra la lire.`} yes="Déposer"
        onNo={() => setAsk(null)} onYes={async () => { await act('lawyer_deposit', { p_card: ask.id }); setAsk(null); }} />}
    </div>
  );
}
