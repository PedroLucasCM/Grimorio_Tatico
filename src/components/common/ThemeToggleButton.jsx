import React from 'react';
import { useTheme } from '../../context/ThemeContext.jsx';

export default function ThemeToggleButton({ className = '', showLabel = false }) {
  const { isLight, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isLight ? 'Ativar modo escuro' : 'Ativar modo claro'}
      aria-label={isLight ? 'Ativar modo escuro' : 'Ativar modo claro'}
      className={`p-2 text-xs bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-lg border border-zinc-800 transition flex items-center gap-1.5 ${className}`}
    >
      <i className={`fa-solid ${isLight ? 'fa-moon text-indigo-400' : 'fa-sun text-amber-400'}`}></i>
      {showLabel && <span>{isLight ? 'Escuro' : 'Claro'}</span>}
    </button>
  );
}
