// Page frame: header (safe-area aware), scrolling body, footer pinned at the bottom for thumb reach.

import type { ReactNode, Ref } from 'react';

interface Props {
  title?: ReactNode;
  /** Left header action, e.g. a ✕ or ← button. */
  left?: ReactNode;
  right?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyRef?: Ref<HTMLElement>;
}

export function Screen({ title, left, right, footer, children, className, bodyRef }: Props) {
  return (
    <div className={`screen ${className ?? ''}`}>
      {(title || left || right) && (
        <header className="screen-header">
          <div className="header-side">{left}</div>
          <div className="header-title">{title}</div>
          <div className="header-side header-side--right">{right}</div>
        </header>
      )}
      <main className="screen-body" ref={bodyRef}>
        {children}
      </main>
      {footer && <footer className="screen-footer">{footer}</footer>}
    </div>
  );
}

export function IconButton({ label, children, onClick, className }: { label: string; children: ReactNode; onClick: () => void; className?: string }) {
  return (
    <button type="button" className={`icon-btn ${className ?? ''}`} aria-label={label} title={label} onClick={onClick}>
      {children}
    </button>
  );
}

export function BackButton({ onClick, label = '戻る / Back' }: { onClick: () => void; label?: string }) {
  return (
    <IconButton label={label} onClick={onClick}>
      ←
    </IconButton>
  );
}

export function CloseButton({ onClick, label = '終了 / Close' }: { onClick: () => void; label?: string }) {
  return (
    <IconButton label={label} onClick={onClick}>
      ✕
    </IconButton>
  );
}
