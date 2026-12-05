import React, { useState } from 'react';
import { ToastProvider } from './context/ToastContext.jsx';
import { FeedProvider } from './context/FeedContext.jsx';
import { DiceProvider } from './context/DiceContext.jsx';
import { CharacterProvider } from './context/CharacterContext.jsx';
import { CombatProvider } from './context/CombatContext.jsx';
import { useToast } from './context/ToastContext.jsx';
import { ProfileProvider, useProfiles } from './context/ProfileContext.jsx';
import Header from './components/common/Header.jsx';
import ProfileLogin from './components/common/ProfileLogin.jsx';
import ProfileSettings from './components/common/ProfileSettings.jsx';
import CampaignSetup from './components/common/CampaignSetup.jsx';
import CharacterList from './components/characters/CharacterList.jsx';
import CombatView from './components/combat/CombatView.jsx';
import DiceRoller from './components/dice/DiceRoller.jsx';
import EventFeed from './components/feed/EventFeed.jsx';
import MasterEffectsButton from './components/common/MasterEffectsButton.jsx';
import { getGameSystem } from './systems/index.js';

function MainLayout() {
  const [activeTab, setActiveTab] = useState('chars');
  const {
    configured,
    loading,
    error,
    user,
    currentProfile,
    campaigns,
    activeCampaign,
    isMaster,
    logout,
    selectCampaign,
    exitCampaign,
  } = useProfiles();
  const { showToast } = useToast();
  const handleSelectCampaign = (campaignId) => {
    setActiveTab('chars');
    selectCampaign(campaignId);
  };

  if (!configured) {
    return (
      <main className="min-h-screen bg-zinc-950 px-4 py-12 text-zinc-100">
        <section className="mx-auto max-w-xl space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6">
          <h1 className="text-xl font-extrabold">Configure a conexão Supabase</h1>
          <p className="text-sm text-zinc-300">
            Copie <code className="text-red-300">.env.example</code> para <code className="text-red-300">.env.local</code>,
            preencha a URL do projeto e a chave Publishable do Supabase e reinicie o Vite.
          </p>
        </section>
      </main>
    );
  }
  if (loading) {
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-300 flex items-center justify-center">
        <p><i className="fa-solid fa-spinner fa-spin me-2"></i>Conectando ao Supabase...</p>
      </main>
    );
  }
  if (!user) return <ProfileLogin />;
  if (!activeCampaign) return <CampaignSetup />;
  const activeSystem = getGameSystem(activeCampaign.system_id);
  if (!activeSystem?.available) {
    return (
      <main className="min-h-screen bg-zinc-950 px-4 py-12 text-zinc-100">
        <section className="mx-auto max-w-xl space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6">
          <h1 className="text-xl font-extrabold">Sistema ainda não disponível</h1>
          <p className="text-sm text-zinc-300">
            Esta campanha usa um sistema sem ficha e regras implementadas. Volte às campanhas para escolher uma mesa compatível.
          </p>
          <button
            type="button"
            onClick={exitCampaign}
            className="rounded-lg border border-zinc-700 px-4 py-2 text-sm font-bold text-zinc-200 hover:bg-zinc-800"
          >
            Voltar às campanhas
          </button>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans flex flex-col selection:bg-red-900 selection:text-white">
      {/* Top Header Navigation */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentProfile={currentProfile}
        isMaster={isMaster}
        currentCampaign={activeCampaign}
        campaigns={campaigns}
        onSelectCampaign={handleSelectCampaign}
        onExitCampaign={() => {
          setActiveTab('chars');
          exitCampaign();
        }}
        onLogout={async () => {
          setActiveTab('chars');
          const result = await logout();
          if (!result.ok) showToast(result.error, 'error');
        }}
      />

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6 flex-1 w-full">
        {error && (
          <p role="alert" className="rounded-lg border border-red-900 bg-red-950/50 p-3 text-sm text-red-300">
            {error}
          </p>
        )}
        {activeTab === 'chars' && <CharacterList />}
        {activeTab === 'combat' && (activeSystem.id === 'tormenta20' ? (
          <section className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-8 text-center">
            <h2 className="text-lg font-bold text-zinc-100">Combate de Tormenta20 em desenvolvimento</h2>
            <p className="mt-2 text-sm text-zinc-400">As fichas de jogador já podem ser criadas. A adaptação do combate virá em uma próxima etapa.</p>
          </section>
        ) : <CombatView />)}
        {activeTab === 'dice' && <DiceRoller />}
        {activeTab === 'settings' && isMaster && <ProfileSettings />}
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-800 bg-zinc-950 py-4 text-center text-xs text-zinc-500">
        <p>Grimório Tático — {activeSystem?.name || 'Sistema não reconhecido'}</p>
      </footer>

      {/* Floating Master Effects Widget */}
      {isMaster && <MasterEffectsButton />}

      {/* Floating Event Feed Widget */}
      <EventFeed />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <FeedProvider>
        <DiceProvider>
          <ProfileProvider>
            <CharacterProvider>
              <CombatProvider>
                <MainLayout />
              </CombatProvider>
            </CharacterProvider>
          </ProfileProvider>
        </DiceProvider>
      </FeedProvider>
    </ToastProvider>
  );
}
