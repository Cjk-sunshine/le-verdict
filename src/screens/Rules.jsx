import { ROLE } from '../game/rules.js';
import Icon from '../ui/Icons.jsx';

export default function Rules({ onBack }) {
  return (
    <main className="page rules">
      <button className="link-back" onClick={onBack}>← Retour</button>
      <h1>Les règles du Verdict</h1>
      <p className="lead">Une affaire est jugée autour de la table. Chacun parle à voix haute ; le téléphone garde les secrets, donne le tempo et recueille les votes.</p>

      <h2>Les rôles</h2>
      <div className="role-list">
        {Object.entries(ROLE).map(([k, r]) => (
          <div key={k} className={'role-line role-' + k}>
            <Icon name={r.icon} size={26} />
            <div><strong>{r.nom}</strong><p>{r.mission}</p></div>
          </div>
        ))}
      </div>

      <h2>Le déroulement</h2>
      <ol className="steps">
        <li><strong>Ouverture du dossier.</strong> Le juge lit l'affaire. Tout le monde découvre l'accusé, les suspects et les premières pièces.</li>
        <li><strong>Distribution.</strong> Chaque avocat reçoit un dossier confidentiel, différent de celui de l'autre.</li>
        <li><strong>Préparation.</strong> Quelques minutes pour préparer sa stratégie et ses questions.</li>
        <li><strong>Ouverture du procès.</strong> L'accusation présente sa thèse, la défense répond.</li>
        <li><strong>Débat.</strong> Les avocats déposent leurs pièces, qui deviennent publiques. Objections, questions des jurés, contradictions… et un coup de théâtre !</li>
        <li><strong>Plaidoiries finales.</strong> L'accusation, puis la défense, qui parle toujours en dernier.</li>
        <li><strong>Délibération.</strong> Les jurés discutent entre eux. Le juge scelle sa prédiction.</li>
        <li><strong>Vote secret.</strong> Chaque juré vote sur son téléphone.</li>
        <li><strong>Révélation.</strong> La vraie histoire, les indices décisifs, les pièges, et les points.</li>
      </ol>

      <h2>Les objections</h2>
      <p>Chaque avocat a 2 jetons d'objection. Il conteste une pièce de l'autre camp, et le juge tranche : si l'objection est retenue, la pièce est écartée.</p>

      <h2>La règle d'or</h2>
      <p className="golden">Une accusation n'est pas une preuve. Dans le doute, on ne condamne pas.</p>
    </main>
  );
}
