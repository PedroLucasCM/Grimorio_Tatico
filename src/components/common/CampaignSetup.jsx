import React, { useState } from 'react';
import { useProfiles } from '../../context/ProfileContext.jsx';
import ThemeToggleButton from './ThemeToggleButton.jsx';

const inputClassName = 'w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-red-600 focus:outline-none';

export default function CampaignSetup() {
  const {
    user,
    campaigns,
    error: workspaceError,
    selectCampaign,
    createCampaign,
    joinCampaign,
    logout,
    retryWorkspace,
  } = useProfiles();
  const [campaignName, setCampaignName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const handleCreate = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const result = await createCampaign(campaignName);
      if (!result.ok) {
        setError(result.error);
        return;
      }
    } catch (submitError) {
      console.error('Erro ao criar campanha:', submitError);
      setError('Não foi possível criar a campanha.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoin = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const result = await joinCampaign(inviteCode);
      if (!result.ok) setError(result.error);
    } catch (submitError) {
      console.error('Erro ao entrar na campanha:', submitError);
      setError('Não foi possível entrar na campanha.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    const result = await logout();
    if (!result.ok) setError(result.error);
  };

  const handleRetry = async () => {
    setRetrying(true);
    try {
      const result = await retryWorkspace();
      if (!result.ok) setError(result.error);
      else setError('');
    } finally {
      setRetrying(false);
    }
  };

  return (
    <main className="min-h-screen bg-zinc-950 px-4 py-12 text-zinc-100">
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold">Mesas & Campanhas</h1>
            <p className="mt-1 text-sm text-zinc-400">Conectado como {user?.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggleButton showLabel />
            <button type="button" onClick={handleLogout} className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800">
              Sair
            </button>
          </div>
        </header>

        {workspaceError && (
          <div className="space-y-2 rounded-lg border border-red-900 bg-red-950/30 p-3">
            <p role="alert" className="text-sm text-red-300">{workspaceError}</p>
            <button type="button" onClick={handleRetry} disabled={retrying} className="rounded-md border border-red-800 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-950 disabled:opacity-60">
              {retrying ? 'Atualizando...' : 'Tentar novamente'}
            </button>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

        {!workspaceError && (
          <>
            {campaigns.length > 0 ? (
              <section className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
                <h2 className="font-bold">Suas Mesas</h2>
                <div className="space-y-2">
                  {campaigns.map((campaign) => {
                    const isMasterRole = campaign.memberRole === 'master';
                    return (
                      <div
                        key={campaign.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950/70 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold text-sm text-zinc-100">{campaign.name}</p>
                          <span
                            className={`mt-1 inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                              isMasterRole
                                ? 'border border-red-800/60 bg-red-950/70 text-red-300'
                                : 'border border-zinc-700 bg-zinc-800 text-zinc-300'
                            }`}
                          >
                            {isMasterRole ? 'Mestre' : 'Jogador'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => selectCampaign(campaign.id)}
                          className="shrink-0 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500 transition"
                        >
                          Entrar
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            ) : (
              <p className="rounded-lg border border-amber-900/70 bg-amber-950/30 p-3 text-sm text-amber-200">
                Sua conta ainda não está em uma campanha. Criar uma campanha torna você o Mestre; ou entre com um código de convite.
              </p>
            )}

            <form onSubmit={handleCreate} className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
              <h2 className="font-bold">Criar campanha como Mestre</h2>
              <input required maxLength={100} value={campaignName} onChange={(event) => setCampaignName(event.target.value)} placeholder="Nome da campanha" className={inputClassName} />
              <button type="submit" disabled={submitting} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold hover:bg-red-500 disabled:opacity-60">
                Criar campanha
              </button>
            </form>

            <form onSubmit={handleJoin} className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
              <h2 className="font-bold">Entrar com convite</h2>
              <input required value={inviteCode} onChange={(event) => setInviteCode(event.target.value)} placeholder="Código UUID do convite" className={inputClassName} />
              <button type="submit" disabled={submitting} className="rounded-lg border border-zinc-700 px-4 py-2 text-sm font-bold text-zinc-200 hover:bg-zinc-800 disabled:opacity-60">
                Entrar na campanha
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
