import React, { useState } from 'react';
import { ToastProvider } from './context/ToastContext.jsx';
import { FeedProvider } from './context/FeedContext.jsx';
import { DiceProvider } from './context/DiceContext.jsx';
import { CharacterProvider } from './context/CharacterContext.jsx';
import { CombatProvider } from './context/CombatContext.jsx';
import Header from './components/common/Header.jsx';
import CharacterList from './components/characters/CharacterList.jsx';
import CombatView from './components/combat/CombatView.jsx';
import DiceRoller from './components/dice/DiceRoller.jsx';
import EventFeed from './components/feed/EventFeed.jsx';

function MainLayout() {
  const [activeTab, setActiveTab] = useState('chars');

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans flex flex-col selection:bg-red-900 selection:text-white">
      {/* Top Header Navigation */}
      <Header activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6 flex-1 w-full">
        {activeTab === 'chars' && <CharacterList />}
        {activeTab === 'combat' && <CombatView />}
        {activeTab === 'dice' && <DiceRoller />}
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-800 bg-zinc-950 py-4 text-center text-xs text-zinc-500">
        <p>Grimório Tático - Adaptado para o Sistema de RPG &copy; Ecos de Gaia</p>
      </footer>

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
          <CharacterProvider>
            <CombatProvider>
              <MainLayout />
            </CombatProvider>
          </CharacterProvider>
        </DiceProvider>
      </FeedProvider>
    </ToastProvider>
  );
}
