import React, { useEffect, useRef } from 'react';
import { useAuth } from '../auth/useAuth';
import { useSplitShared } from '../context/SplitSharedContext';
import { useTheme } from '../../theme/ThemeContext';

export type AppSection = 'dashboard' | 'archive' | 'budgets' | 'monthly' | 'create' | 'assistant' | 'categories';

interface AppLayoutProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  onRefresh: () => void;
  loading: boolean;
  children: React.ReactNode;
}

// "Nuova spesa" non è una sezione di navigazione: è l'azione principale nella topbar.
const NAV_ITEMS: { id: AppSection; label: string }[] = [
  { id: 'dashboard', label: 'Home' },
  { id: 'archive', label: 'Spese' },
  { id: 'budgets', label: 'Budget' },
  { id: 'monthly', label: 'Andamento' },
  { id: 'assistant', label: 'Assistente' },
];

export function AppLayout({
  activeSection,
  onSelectSection,
  onRefresh,
  loading,
  children,
}: AppLayoutProps) {
  const { userEmail, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { splitShared, toggleSplitShared } = useSplitShared();
  const menuRef = useRef<HTMLDetailsElement>(null);

  const closeMenu = () => menuRef.current?.removeAttribute('open');

  // Chiude il menu impostazioni cliccando fuori o premendo Esc
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current?.open && !menuRef.current.contains(e.target as Node)) closeMenu();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const navButtons = NAV_ITEMS.map((item) => (
    <button
      key={item.id}
      type="button"
      className="nav-pill"
      aria-current={activeSection === item.id ? 'page' : undefined}
      onClick={() => onSelectSection(item.id)}
    >
      {item.label}
    </button>
  ));

  return (
    <div className="app-shell">
      <header className="top-navbar" aria-label="Navigazione principale">
        <div className="top-navbar-inner">
          <div className="navbar-left">
            <button
              type="button"
              className="brand-logo-btn"
              onClick={() => onSelectSection('dashboard')}
              title="Torna alla Home"
            >
              <div className="brand-icon" aria-hidden="true">
                €
              </div>
              <span className="brand-title">Spese</span>
            </button>

            <nav className="navbar-nav" aria-label="Sezioni">
              {navButtons}
            </nav>
          </div>

          <div className="navbar-right">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              aria-current={activeSection === 'create' ? 'page' : undefined}
              onClick={() => onSelectSection('create')}
            >
              + Spesa
            </button>

            <details ref={menuRef} className="settings-menu">
              <summary className="btn btn-ghost btn-sm btn-icon" aria-label="Impostazioni" title="Impostazioni">
                ⚙{splitShared && <span className="settings-dot" aria-hidden="true" />}
              </summary>
              <div className="settings-menu-panel" role="menu">
                <label className="settings-menu-item">
                  <span>
                    Spese condivise al 50%
                    <small className="field-hint">Dimezza gli importi condivisi in tutte le viste</small>
                  </span>
                  <input type="checkbox" checked={splitShared} onChange={toggleSplitShared} />
                </label>
                <button
                  type="button"
                  className="settings-menu-item"
                  aria-current={activeSection === 'categories' ? 'page' : undefined}
                  onClick={() => {
                    onSelectSection('categories');
                    closeMenu();
                  }}
                >
                  🏷️ Gestisci categorie
                </button>
                <button
                  type="button"
                  className="settings-menu-item"
                  onClick={() => {
                    toggleTheme();
                    closeMenu();
                  }}
                >
                  {theme === 'light' ? '🌙 Tema scuro' : '☀️ Tema chiaro'}
                </button>
                <button
                  type="button"
                  className="settings-menu-item"
                  disabled={loading}
                  onClick={() => {
                    onRefresh();
                    closeMenu();
                  }}
                >
                  ↻ Aggiorna dati
                </button>
                <button type="button" className="settings-menu-item settings-menu-danger" onClick={logout}>
                  Esci{userEmail ? ` (${userEmail})` : ''}
                </button>
              </div>
            </details>
          </div>
        </div>

        <nav className="mobile-nav-strip" aria-label="Navigazione mobile">
          {navButtons}
        </nav>
      </header>

      <main className="main-container">{children}</main>
    </div>
  );
}
