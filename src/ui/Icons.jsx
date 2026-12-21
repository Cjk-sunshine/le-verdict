// Icônes dessinées à la main (SVG), une par catégorie de carte et par rôle.
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };

const paths = {
  scales: <><path {...P} d="M12 3v18M7 21h10M4 7h16" /><path {...P} d="M6 7l-3 7a3 3 0 0 0 6 0zM18 7l-3 7a3 3 0 0 0 6 0z" /><circle cx="12" cy="4" r="1.3" fill="currentColor" /></>,
  gavel: <><path {...P} d="M14.5 4.5l5 5M12 7l5 5M10.5 8.5l5 5" /><path {...P} d="M13 10.5L5 18.5a1.4 1.4 0 0 0 2 2l8-8" /><path {...P} d="M3 21h9" /></>,
  shield: <><path {...P} d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" /><path {...P} d="M8.5 12l2.5 2.5 4.5-5" /></>,
  people: <><circle {...P} cx="8" cy="8" r="3" /><circle {...P} cx="16.5" cy="9" r="2.5" /><path {...P} d="M2.5 20c.5-3.5 2.8-5.5 5.5-5.5s5 2 5.5 5.5M14 15c2.8-.6 6 .8 7 5" /></>,
  preuve: <><circle {...P} cx="10.5" cy="10.5" r="6" /><path {...P} d="M15 15l5.5 5.5" /><path {...P} d="M8 9a3 3 0 0 1 3-2" /></>,
  temoignage: <><path {...P} d="M4 5h16v10H10l-4 4v-4H4z" /><path {...P} d="M8 9h8M8 12h5" /></>,
  evenement: <path {...P} d="M13 2L5 14h6l-1 8 8-12h-6z" />,
  question: <><circle {...P} cx="12" cy="12" r="9" /><path {...P} d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7" /><circle cx="12" cy="16.8" r="1" fill="currentColor" /></>,
  argument: <><path {...P} d="M5 4h14v12H8l-3 3z" /><path {...P} d="M9 8.5h6M9 11.5h4" /></>,
  suspect: <><circle {...P} cx="12" cy="8" r="4" /><path {...P} d="M4 21c1-4.5 4-7 8-7s7 2.5 8 7" /></>,
  dossier: <><path {...P} d="M3 6h6l2 2h10v11H3z" /><path {...P} d="M3 10h18" /></>,
  lock: <><rect {...P} x="5" y="11" width="14" height="10" rx="2" /><path {...P} d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  notes: <><path {...P} d="M6 3h9l4 4v14H6z" /><path {...P} d="M9 11h7M9 15h7M9 7h4" /></>,
  link: <><path {...P} d="M9 15l6-6" /><path {...P} d="M11 6l1-1a4 4 0 0 1 6 6l-1 1M13 18l-1 1a4 4 0 0 1-6-6l1-1" /></>,
  clock: <><circle {...P} cx="12" cy="12" r="9" /><path {...P} d="M12 7v5l3 2" /></>,
  pin: <><path {...P} d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z" /><circle {...P} cx="12" cy="10" r="2" /></>,
  user: <><circle {...P} cx="12" cy="8" r="3.5" /><path {...P} d="M5 20c.8-3.8 3.6-6 7-6s6.2 2.2 7 6" /></>,
  check: <path {...P} d="M5 12.5l4.5 4.5L19 7" />,
  close: <path {...P} d="M6 6l12 12M18 6L6 18" />,
  wifi: <><path {...P} d="M2.5 9a14 14 0 0 1 19 0M6 12.5a9 9 0 0 1 12 0M9.5 16a4 4 0 0 1 5 0" /><circle cx="12" cy="19.5" r="1.2" fill="currentColor" /></>,
  help: <><circle {...P} cx="12" cy="12" r="9" /><path {...P} d="M12 8v5M12 16.5v.5" /></>,
  urne: <><path {...P} d="M4 10h16v10H4z" /><path {...P} d="M9 10V4h6v6M8 14h8" /></>,
  star: <path {...P} d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
};

export default function Icon({ name, size = 22, className = '' }) {
  return (
    <svg className={'icon ' + className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {paths[name] || paths.help}
    </svg>
  );
}
