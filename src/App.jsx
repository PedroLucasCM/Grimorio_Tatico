import React, { useState } from 'react';
import { ThemeProvider } from './context/ThemeContext.jsx';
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
import CampaignMusicPlayer from './components/common/CampaignMusicPlayer.jsx';
import CampaignMap from './components/map/CampaignMap.jsx';
import DocumentsView from './components/documents/DocumentsView.jsx';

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
      <main
        className={`${
          activeTab === 'map'
            ? 'w-full px-0 py-4'
            : activeTab === 'combat'
            ? 'max-w-[1600px] mx-auto w-full px-4 py-6'
            : 'max-w-7xl mx-auto w-full px-4 py-6'
        } space-y-6 flex-1`}
      >
        {error && (
          <p role="alert" className="rounded-lg border border-red-900 bg-red-950/50 p-3 text-sm text-red-300">
            {error}
          </p>
        )}
        {activeTab === 'chars' && <CharacterList />}
        {activeTab === 'map' && <CampaignMap />}
        {activeTab === 'combat' && <CombatView />}
        {activeTab === 'dice' && <DiceRoller />}
        {activeTab === 'documents' && <DocumentsView />}
        {activeTab === 'settings' && isMaster && <ProfileSettings />}
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-800 bg-zinc-950 py-4 text-center text-xs text-zinc-500">
        <p>Grimório Tático - Adaptado para o Sistema de RPG &copy; Ecos de Gaia</p>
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
    <ThemeProvider>
      <ToastProvider>
        <ProfileProvider>
          <FeedProvider>
            <DiceProvider>
              <CharacterProvider>
                <CombatProvider>
                  <>
                    <MainLayout />
                    <CampaignMusicPlayer />
                  </>
                </CombatProvider>
              </CharacterProvider>
            </DiceProvider>
          </FeedProvider>
        </ProfileProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
