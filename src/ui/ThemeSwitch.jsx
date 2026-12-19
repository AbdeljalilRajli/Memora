import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../theme/ThemeProvider';

/** Light / dark switch with a sliding thumb. Always visible, never tucked in a menu. */
export function ThemeSwitch({ className = '' }) {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === 'dark';
  const pick = (want) => (e) => {
    if ((want === 'dark') !== dark) toggleTheme(e);
  };
  return (
    <div className={`tswitch${dark ? ' is-dark' : ''} ${className}`} role="group" aria-label="Theme" data-tip={dark ? 'Dark theme' : 'Light theme'}>
      <span className="tswitch__thumb" aria-hidden="true" />
      <button type="button" className="tswitch__opt" aria-pressed={!dark} onClick={pick('light')}>
        <Sun size={14} strokeWidth={1.75} />
        <span className="tswitch__label">Light</span>
      </button>
      <button type="button" className="tswitch__opt" aria-pressed={dark} onClick={pick('dark')}>
        <Moon size={14} strokeWidth={1.75} />
        <span className="tswitch__label">Dark</span>
      </button>
    </div>
  );
}
