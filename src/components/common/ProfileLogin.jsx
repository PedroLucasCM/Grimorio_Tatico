import React, { useState } from 'react';
import { useProfiles } from '../../context/ProfileContext.jsx';
import ThemeToggleButton from './ThemeToggleButton.jsx';

const inputClassName = 'w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-red-600 focus:outline-none';

export default function ProfileLogin() {
  const { login, signUp, error: workspaceError } = useProfiles();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);

    try {
      const result = mode === 'login'
        ? await login(email, password)
        : await signUp({ name, email, password });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      if (result.confirmationRequired) {
        setNotice('Conta criada. Confirme o e-mail e depois entre com sua senha.');
        setMode('login');
        setPassword('');
      }
    } catch (submitError) {
      console.error('Erro ao autenticar no Supabase:', submitError);
      setError('Não foi possível conectar. Verifique a internet e tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setNotice('');
  };

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center px-4 relative">
      <div className="fixed top-4 right-4">
        <ThemeToggleButton showLabel />
      </div>
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-5 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6 shadow-2xl"
      >
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-red-500/30 bg-red-950 text-red-400">
            <i className="fa-solid fa-dragon"></i>
          </div>
          <h1 className="text-xl font-extrabold">Grimório Tático</h1>
          <p className="mt-1 text-sm text-zinc-400">
            {mode === 'login' ? 'Entre com sua conta Supabase' : 'Crie uma conta para usar o Grimório'}
          </p>
        </div>

        {mode === 'signup' && (
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-zinc-300">Nome do perfil</span>
            <input
              required
              maxLength={60}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className={inputClassName}
            />
          </label>
        )}

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-zinc-300">E-mail</span>
          <input
            required
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={inputClassName}
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-zinc-300">Senha</span>
          <input
            required
            minLength={6}
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={inputClassName}
          />
        </label>

        {(error || workspaceError) && <p role="alert" className="text-sm text-red-400">{error || workspaceError}</p>}
        {notice && <p role="status" className="text-sm text-emerald-400">{notice}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-red-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-500 disabled:cursor-wait disabled:opacity-60"
        >
          {submitting ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Criar conta'}
        </button>

        <div className="text-center text-sm text-zinc-400">
          {mode === 'login' ? (
            <button type="button" onClick={() => switchMode('signup')} className="font-semibold text-red-300 hover:text-red-200">
              Criar conta
            </button>
          ) : (
            <button type="button" onClick={() => switchMode('login')} className="font-semibold text-red-300 hover:text-red-200">
              Já tenho conta
            </button>
          )}
        </div>
      </form>
    </main>
  );
}
