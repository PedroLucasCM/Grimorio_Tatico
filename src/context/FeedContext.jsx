import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { loadStoredFeed, saveStoredFeedDebounced } from '../utils/storage.js';

const FeedContext = createContext(null);

export function FeedProvider({ children }) {
  const [events, setEvents] = useState(() => loadStoredFeed());
  const [filter, setFilter] = useState('ALL');
  const [isHeightExpanded, setIsHeightExpanded] = useState(false);
  const [isWidthExpanded, setIsWidthExpanded] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isAboveModal, setIsAboveModal] = useState(false);
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    saveStoredFeedDebounced(events);
  }, [events]);

  const addFeedEvent = useCallback(({
    type = 'combat',
    title = '',
    detail = '',
    reference = null,
    badge = '',
    badgeColor = '',
    time = null
  }) => {
    const eventTime = time || new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    let defaultBadge = 'Ação';
    let defaultBadgeColor = 'bg-zinc-800 text-zinc-300 border-zinc-700';

    if (type === 'combat') {
      defaultBadge = '⚔️ Ataque';
      defaultBadgeColor = 'bg-red-950/80 text-red-400 border-red-800/60';
    } else if (type === 'spell') {
      defaultBadge = '🔮 Magia';
      defaultBadgeColor = 'bg-purple-950/80 text-purple-400 border-purple-800/60';
    } else if (type === 'item') {
      defaultBadge = '🧪 Item';
      defaultBadgeColor = 'bg-emerald-950/80 text-emerald-400 border-emerald-800/60';
    } else if (type === 'heal') {
      defaultBadge = '💚 Cura';
      defaultBadgeColor = 'bg-emerald-950/80 text-emerald-400 border-emerald-800/60';
    } else if (type === 'dice') {
      defaultBadge = '🎲 Dado';
      defaultBadgeColor = 'bg-blue-950/80 text-blue-400 border-blue-800/60';
    } else if (type === 'turn') {
      defaultBadge = '⚡ Turno';
      defaultBadgeColor = 'bg-amber-950/80 text-amber-400 border-amber-800/60';
    } else if (type === 'condition') {
      defaultBadge = '🛡️ Status';
      defaultBadgeColor = 'bg-orange-950/80 text-orange-400 border-orange-800/60';
    }

    const newEvent = {
      id: 'ev_' + Math.random().toString(36).substr(2, 9),
      type,
      title,
      detail,
      reference: reference?.name && reference?.description ? reference : null,
      badge: badge || defaultBadge,
      badgeColor: badgeColor || defaultBadgeColor,
      time: eventTime
    };

    setEvents(prev => [newEvent, ...prev.slice(0, 79)]);

    setPulse(true);
    setTimeout(() => setPulse(false), 400);
  }, []);

  const clearFeed = useCallback(() => {
    if (events.length === 0) return;
    if (window.confirm("Deseja limpar todos os acontecimentos do feed?")) {
      setEvents([]);
    }
  }, [events.length]);

  const toggleHeight = useCallback(() => {
    setIsMinimized(false);
    setIsHeightExpanded(prev => !prev);
  }, []);

  const toggleWidth = useCallback(() => {
    setIsMinimized(false);
    setIsWidthExpanded(prev => !prev);
  }, []);

  const toggleMinimize = useCallback(() => {
    setIsMinimized(prev => !prev);
  }, []);

  const revealDiceFeed = useCallback(() => {
    setFilter('dice');
    setIsMinimized(false);
    setIsAboveModal(true);
  }, []);

  const lowerFeed = useCallback(() => {
    setIsAboveModal(false);
  }, []);

  return (
    <FeedContext.Provider
      value={{
        events,
        filter,
        setFilter,
        addFeedEvent,
        clearFeed,
        isHeightExpanded,
        isWidthExpanded,
        isMinimized,
        isAboveModal,
        toggleHeight,
        toggleWidth,
        toggleMinimize,
        revealDiceFeed,
        lowerFeed,
        pulse
      }}
    >
      {children}
    </FeedContext.Provider>
  );
}

export function useFeed() {
  const ctx = useContext(FeedContext);
  if (!ctx) throw new Error('useFeed must be used within FeedProvider');
  return ctx;
}
