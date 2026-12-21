import { useState } from 'react';
import Icon from './Icons.jsx';

// Portrait illustré du personnage, avec l'emoji en secours si l'image manque
export function Face({ caseId, p, size = 54 }) {
  const [ok, setOk] = useState(true);
  if (!ok || !caseId) return <span className="face-emoji" style={{ fontSize: size * 0.6 }}>{p.emoji}</span>;
  return <img className="face" src={`portraits/${caseId}-${p.id}.webp?v=3`} alt="" width={size} height={size} loading="lazy" onError={() => setOk(false)} />;
}

export const CATEGORY = {
  preuve: { label: 'Preuve', icon: 'preuve' },
  temoignage: { label: 'Témoignage', icon: 'temoignage' },
  evenement: { label: 'Événement', icon: 'evenement' },
  question: { label: 'Question', icon: 'question' },
  argument: { label: 'Argument', icon: 'argument' },
  suspect: { label: 'Suspect', icon: 'suspect' },
};

const SOURCE = {
  public: 'Pièce publique', accusation: 'Déposée par l\'accusation', defense: 'Déposée par la défense',
  evenement: 'Coup de théâtre',
};

const OBJ = { en_attente: 'Contestée', retenue: 'Objection retenue', rejetee: 'Objection rejetée' };

// Carte de jeu : chaque catégorie a sa couleur, son icône et son bandeau.
export default function Card({ card, selected, onClick, children, compact, showSource = true, privateBadge }) {
  const cat = CATEGORY[card.type] || CATEGORY.preuve;
  const d = card.details || {};
  const obj = card.objection;
  return (
    <article className={`card cat-${card.type}${selected ? ' selected' : ''}${obj?.statut === 'retenue' ? ' struck' : ''}${compact ? ' compact' : ''}`}
      onClick={onClick} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined}>
      <header className="card-band">
        <Icon name={cat.icon} size={18} />
        <span>{cat.label}</span>
        {privateBadge && <span className="badge-private"><Icon name="lock" size={13} /> Confidentiel</span>}
        <span className="card-id">{card.id}</span>
      </header>
      <div className="card-body">
        <h3>{card.titre}</h3>
        <p>{card.texte}</p>
        {(d.heure || d.lieu || d.auteur) && (
          <ul className="card-meta">
            {d.auteur && <li><Icon name="user" size={14} />{d.auteur}</li>}
            {d.heure && <li><Icon name="clock" size={14} />{d.heure}</li>}
            {d.lieu && <li><Icon name="pin" size={14} />{d.lieu}</li>}
          </ul>
        )}
        {showSource && card.source && <div className={'card-source src-' + card.source}>{SOURCE[card.source]}</div>}
        {obj && (
          <div className={'objection obj-' + obj.statut}>
            <strong>{OBJ[obj.statut]}</strong>
            <span>« {obj.motif} » ({obj.par === 'defense' ? 'défense' : 'accusation'})</span>
          </div>
        )}
        {children}
      </div>
      {obj?.statut === 'retenue' && <div className="stamp">Écartée</div>}
    </article>
  );
}

export function Portrait({ p, accuse, caseId }) {
  return (
    <article className={'portrait' + (accuse ? ' accuse' : '')}>
      <div className="medal" aria-hidden="true"><Face caseId={caseId} p={p} size={76} /></div>
      <div>
        <h3>{p.nom}{accuse && <span className="tag-accuse">Accusé</span>}{!accuse && p.suspect && <span className="tag-suspect">Suspect</span>}</h3>
        <div className="qui">{p.qui}</div>
        <p>{p.description}</p>
      </div>
    </article>
  );
}
