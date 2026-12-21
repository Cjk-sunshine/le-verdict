import { useEffect, useState } from 'react';
import Icon from './Icons.jsx';
import { avatarEmoji } from '../game/avatars.js';

export function Countdown({ endsAt, now, big }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!endsAt) return;
    const id = setInterval(() => tick(t => t + 1), 500);
    return () => clearInterval(id);
  }, [endsAt]);
  if (!endsAt) return null;
  const left = Math.max(0, Math.round((new Date(endsAt).getTime() - now()) / 1000));
  const m = Math.floor(left / 60), s = left % 60;
  const cls = left === 0 ? 'over' : left <= 30 ? 'soon' : '';
  return (
    <span className={`countdown ${cls}${big ? ' big' : ''}`} aria-live="off">
      <Icon name="clock" size={big ? 20 : 16} />
      {left === 0 ? 'Temps écoulé' : `${m}:${String(s).padStart(2, '0')}`}
    </span>
  );
}

export function Avatar({ k, size = 40, online }) {
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.58 }}>
      {avatarEmoji(k)}
      {online !== undefined && <i className={'dot ' + (online ? 'on' : 'off')} title={online ? 'Connecté' : 'Déconnecté'} />}
    </span>
  );
}

export function Modal({ children, onClose, title }) {
  useEffect(() => {
    const k = e => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        {onClose && <button className="modal-x" onClick={onClose} aria-label="Fermer"><Icon name="close" /></button>}
        {children}
      </div>
    </div>
  );
}

export function Confirm({ text, yes = 'Confirmer', onYes, onNo }) {
  return (
    <Modal onClose={onNo} title="Confirmation">
      <p className="confirm-text">{text}</p>
      <div className="row-end">
        <button className="btn ghost" onClick={onNo}>Annuler</button>
        <button className="btn gold" onClick={onYes}>{yes}</button>
      </div>
    </Modal>
  );
}

export function Toast({ text, onClose }) {
  useEffect(() => {
    if (!text) return;
    const id = setTimeout(onClose, 4500);
    return () => clearTimeout(id);
  }, [text, onClose]);
  if (!text) return null;
  return <div className="toast" role="alert" onClick={onClose}>{text}</div>;
}

export function Busy({ label = 'Un instant…' }) {
  return <div className="busy"><div className="spinner" />{label}</div>;
}

export function Brand({ small }) {
  return (
    <div className={'brand' + (small ? ' small' : '')}>
      <svg viewBox="0 0 120 96" className="brand-mark" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M60 10v70M40 84h40M18 26h84" />
          <path d="M28 26L14 56h28zM92 26L78 56h28z" />
          <path d="M14 56a14 8 0 0 0 28 0M78 56a14 8 0 0 0 28 0" />
        </g>
        <circle cx="60" cy="12" r="5" fill="currentColor" />
      </svg>
      <div>
        <div className="brand-name">Le Verdict</div>
        {!small && <div className="brand-sub">Le jeu de société du tribunal</div>}
      </div>
    </div>
  );
}

// Image facultative : disparaît sans laisser de trou si le fichier n'existe pas encore
export function OptionalImg({ src, alt = '', className }) {
  const [ok, setOk] = useState(true);
  if (!ok) return null;
  return <img className={className} src={src} alt={alt} loading="lazy" onError={() => setOk(false)} />;
}
