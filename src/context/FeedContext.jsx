import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase.js';
import { useProfiles } from './ProfileContext.jsx';
import { loadStoredFeed, saveStoredFeedDebounced } from '../utils/storage.js';

const FeedContext = createContext(null);

function getDefaultBadge(type) {
  if (type === 'combat') return { badge: '⚔️ Ataque', badgeColor: 'bg-red-950/80 text-red-400 border-red-800/60' };
  if (type === 'spell') return { badge: '🔮 Magia', badgeColor: 'bg-purple-950/80 text-purple-400 border-purple-800/60' };
  if (type === 'item') return { badge: '🧪 Item', badgeColor: 'bg-emerald-950/80 text-emerald-400 border-emerald-800/60' };
  if (type === 'heal') return { badge: '💚 Cura', badgeColor: 'bg-emerald-950/80 text-emerald-400 border-emerald-800/60' };
  if (type === 'dice') return { badge: '🎲 Dado', badgeColor: 'bg-blue-950/80 text-blue-400 border-blue-800/60' };
  if (type === 'turn') return { badge: '⚡ Turno', badgeColor: 'bg-amber-950/80 text-amber-400 border-amber-800/60' };
  if (type === 'condition') return { badge: '🛡️ Status', badgeColor: 'bg-orange-950/80 text-orange-400 border-orange-800/60' };
  return { badge: 'Ação', badgeColor: 'bg-zinc-800 text-zinc-300 border-zinc-700' };
}

function mapRowToEvent(row) {
  const defaults = getDefaultBadge(row.event_type);
  return {
    id: row.id,
    type: row.event_type || 'combat',
    title: row.title || '',
    detail: row.detail || '',
    reference: row.reference?.name && row.reference?.description ? row.reference : null,
    badge: row.badge || defaults.badge,
    badgeColor: row.badge_color || defaults.badgeColor,
    time: row.event_time || '',
    authorId: row.author_user_id || '',
    authorName: row.author_name || '',
    isPrivate: Boolean(row.is_private),
  };
}

export function FeedProvider({ children }) {
  const { activeCampaign, user, currentProfile, isMaster } = useProfiles();
  const useRemoteFeed = Boolean(supabase && activeCampaign?.id && user?.id);

  const [events, setEvents] = useState(() => (useRemoteFeed ? [] : loadStoredFeed()));
  const [filter, setFilter] = useState('ALL');
  const [isHeightExpanded, setIsHeightExpanded] = useState(false);
  const [isWidthExpanded, setIsWidthExpanded] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isAboveModal, setIsAboveModal] = useState(false);
  const [pulse, setPulse] = useState(false);
  const pulseTimeoutRef = useRef(null);

  const triggerPulse = useCallback(() => {
    setPulse(true);
    if (pulseTimeoutRef.current) clearTimeout(pulseTimeoutRef.current);
    pulseTimeoutRef.current = setTimeout(() => setPulse(false), 400);
  }, []);

  useEffect(() => () => {
    if (pulseTimeoutRef.current) clearTimeout(pulseTimeoutRef.current);
  }, []);

  useEffect(() => {
    if (!useRemoteFeed) {
      saveStoredFeedDebounced(events);
    }
  }, [events, useRemoteFeed]);

  useEffect(() => {
    if (!useRemoteFeed) {
      setEvents(loadStoredFeed());
      return undefined;
    }

    let active = true;
    const campaignId = activeCampaign.id;

    const loadCampaignFeed = async () => {
      const { data, error } = await supabase
        .from('campaign_feed_events')
        .select('*')
        .eq('campaign_id', campaignId)
        .order('created_at', { ascending: false })
        .limit(80);

      if (!active) return;
      if (error) {
        console.error('Erro ao carregar feed da campanha:', error);
        return;
      }
      setEvents((data || []).map(mapRowToEvent));
    };

    loadCampaignFeed();

    const channel = supabase
      .channel(`campaign-feed:${campaignId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'campaign_feed_events',
          filter: `campaign_id=eq.${campaignId}`,
        },
        (payload) => {
          if (!active || !payload?.new) return;
          const mapped = mapRowToEvent(payload.new);
          setEvents((prev) => {
            if (prev.some((ev) => ev.id === mapped.id)) return prev;
            return [mapped, ...prev.slice(0, 79)];
          });
          triggerPulse();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'campaign_feed_events',
          filter: `campaign_id=eq.${campaignId}`,
        },
        (payload) => {
          if (!active || !payload?.old?.id) return;
          setEvents((prev) => prev.filter((ev) => ev.id !== payload.old.id));
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [activeCampaign?.id, triggerPulse, useRemoteFeed]);

  const addFeedEvent = useCallback(({
    type = 'combat',
    title = '',
    detail = '',
    reference = null,
    badge = '',
    badgeColor = '',
    time = null,
    isPrivate = false,
  }) => {
    const eventTime = time || new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const defaults = getDefaultBadge(type);
    const validRef = reference?.name && reference?.description ? reference : null;
    const authorName = currentProfile?.name || '';
    const privateFlag = Boolean(isPrivate && isMaster);
    const eventId = useRemoteFeed && typeof crypto?.randomUUID === 'function'
      ? crypto.randomUUID()
      : 'ev_' + Math.random().toString(36).substr(2, 9);

    const newEvent = {
      id: eventId,
      type,
      title,
      detail,
      reference: validRef,
      badge: badge || defaults.badge,
      badgeColor: badgeColor || defaults.badgeColor,
      time: eventTime,
      authorId: user?.id || '',
      authorName,
      isPrivate: privateFlag,
    };

    setEvents((prev) => [newEvent, ...prev.slice(0, 79)]);
    triggerPulse();

    if (useRemoteFeed) {
      supabase
        .from('campaign_feed_events')
        .insert({
          id: eventId,
          campaign_id: activeCampaign.id,
          author_user_id: user.id,
          author_name: authorName,
          event_type: type,
          title,
          detail,
          reference: validRef,
          badge: newEvent.badge,
          badge_color: newEvent.badgeColor,
          event_time: eventTime,
          is_private: privateFlag,
        })
        .then(({ error }) => {
          if (error) {
            console.error('Erro ao publicar evento no feed compartilhado:', error);
          }
        });
    }
  }, [activeCampaign?.id, currentProfile?.name, isMaster, triggerPulse, useRemoteFeed, user?.id]);

  const clearFeed = useCallback(async () => {
    if (events.length === 0) return;
    if (useRemoteFeed && isMaster) {
      if (!window.confirm('Deseja limpar todos os acontecimentos do feed para toda a campanha?')) return;
      setEvents([]);
      const { error } = await supabase
        .from('campaign_feed_events')
        .delete()
        .eq('campaign_id', activeCampaign.id);
      if (error) {
        console.error('Erro ao limpar feed da campanha:', error);
      }
      return;
    }

    if (window.confirm('Deseja limpar os acontecimentos exibidos no seu feed?')) {
      setEvents([]);
    }
  }, [activeCampaign?.id, events.length, isMaster, useRemoteFeed]);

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
