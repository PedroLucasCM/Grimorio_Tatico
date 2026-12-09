import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase.js';
import { useProfiles } from '../../context/ProfileContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

const MUSIC_STORAGE_KEY_PREFIX = 'grimorio_campaign_music_';
const MUSIC_PLAYBACK_KEY_PREFIX = 'grimorio_campaign_music_playback_';
const MUSIC_REPEAT_KEY_PREFIX = 'grimorio_campaign_music_repeat_';
const MUSIC_VOLUME_KEY_PREFIX = 'grimorio_campaign_music_volume_';
const MUSIC_WIDGET_POSITION_KEY = 'grimorio_music_widget_position';
const YOUTUBE_EMBED_ORIGIN = 'https://www.youtube-nocookie.com';
const MUSIC_WIDGET_SIZE = 56;

function getYouTubeVideoId(value) {
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (url.protocol !== 'https:' || !['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'].includes(host)) {
      return null;
    }

    let videoId = '';
    if (host === 'youtu.be') {
      videoId = url.pathname.split('/').filter(Boolean)[0] || '';
    } else if (url.pathname === '/watch') {
      videoId = url.searchParams.get('v') || '';
    } else {
      videoId = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1] || '';
    }

    return /^[\w-]{11}$/.test(videoId) ? videoId : null;
  } catch {
    return null;
  }
}

function loadStoredVideoId(campaignId) {
  try {
    const videoId = window.localStorage.getItem(`${MUSIC_STORAGE_KEY_PREFIX}${campaignId}`);
    return videoId && /^[\w-]{11}$/.test(videoId) ? videoId : '';
  } catch (error) {
    console.error('Erro ao recuperar a música da campanha:', error);
    return '';
  }
}

function storeVideoId(campaignId, videoId) {
  try {
    window.localStorage.setItem(`${MUSIC_STORAGE_KEY_PREFIX}${campaignId}`, videoId);
  } catch (error) {
    console.error('Erro ao salvar a música da campanha:', error);
  }
}

function loadStoredPlaybackState(campaignId) {
  try {
    return window.localStorage.getItem(`${MUSIC_PLAYBACK_KEY_PREFIX}${campaignId}`) !== 'paused';
  } catch (error) {
    console.error('Erro ao recuperar o estado da música:', error);
    return true;
  }
}

function storePlaybackState(campaignId, isPlaying) {
  try {
    window.localStorage.setItem(
      `${MUSIC_PLAYBACK_KEY_PREFIX}${campaignId}`,
      isPlaying ? 'playing' : 'paused'
    );
  } catch (error) {
    console.error('Erro ao salvar o estado da música:', error);
  }
}

function loadStoredRepeatState(campaignId) {
  try {
    return window.localStorage.getItem(`${MUSIC_REPEAT_KEY_PREFIX}${campaignId}`) === 'on';
  } catch (error) {
    console.error('Erro ao recuperar a repetição da música:', error);
    return false;
  }
}

function storeRepeatState(campaignId, isRepeating) {
  try {
    window.localStorage.setItem(
      `${MUSIC_REPEAT_KEY_PREFIX}${campaignId}`,
      isRepeating ? 'on' : 'off'
    );
  } catch (error) {
    console.error('Erro ao salvar a repetição da música:', error);
  }
}

function loadStoredVolume(campaignId) {
  try {
    const volume = Number(window.localStorage.getItem(`${MUSIC_VOLUME_KEY_PREFIX}${campaignId}`));
    return Number.isFinite(volume) ? Math.min(Math.max(volume, 0), 100) : 100;
  } catch (error) {
    console.error('Erro ao recuperar o volume da música:', error);
    return 100;
  }
}

function storeVolume(campaignId, volume) {
  try {
    window.localStorage.setItem(`${MUSIC_VOLUME_KEY_PREFIX}${campaignId}`, String(volume));
  } catch (error) {
    console.error('Erro ao salvar o volume da música:', error);
  }
}

function clampWidgetPosition(position) {
  const margin = 8;
  return {
    x: Math.min(Math.max(position.x, margin), Math.max(margin, window.innerWidth - MUSIC_WIDGET_SIZE - margin)),
    y: Math.min(Math.max(position.y, margin), Math.max(margin, window.innerHeight - MUSIC_WIDGET_SIZE - margin)),
  };
}

function loadWidgetPosition() {
  try {
    const storedPosition = window.localStorage.getItem(MUSIC_WIDGET_POSITION_KEY);
    if (storedPosition) {
      const position = JSON.parse(storedPosition);
      if (Number.isFinite(position.x) && Number.isFinite(position.y)) {
        return clampWidgetPosition(position);
      }
    }
  } catch (error) {
    console.error('Erro ao recuperar a posição do player de música:', error);
  }

  return clampWidgetPosition({ x: window.innerWidth - 72, y: 96 });
}

function storeWidgetPosition(position) {
  try {
    window.localStorage.setItem(MUSIC_WIDGET_POSITION_KEY, JSON.stringify(position));
  } catch (error) {
    console.error('Erro ao salvar a posição do player de música:', error);
  }
}

export default function CampaignMusicPlayer() {
  const { activeCampaign, isMaster, user } = useProfiles();
  const { showToast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [videoId, setVideoId] = useState('');
  const [isPlaying, setIsPlaying] = useState(true);
  const [isRepeating, setIsRepeating] = useState(false);
  const [volume, setVolume] = useState(100);
  const [isMuted, setIsMuted] = useState(false);
  const [position, setPosition] = useState(loadWidgetPosition);
  const channelRef = useRef(null);
  const channelReadyRef = useRef(false);
  const iframeRef = useRef(null);
  const playbackStateRef = useRef(true);
  const repeatStateRef = useRef(false);
  const lastNonZeroVolumeRef = useRef(100);
  const positionRef = useRef(position);
  const dragRef = useRef(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    const handleResize = () => {
      const nextPosition = clampWidgetPosition(positionRef.current);
      positionRef.current = nextPosition;
      setPosition(nextPosition);
      storeWidgetPosition(nextPosition);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const campaignId = activeCampaign?.id;
    if (!campaignId) {
      setVideoId('');
      playbackStateRef.current = true;
      setIsPlaying(true);
      repeatStateRef.current = false;
      setIsRepeating(false);
      return undefined;
    }

    setVideoId(loadStoredVideoId(campaignId));
    const storedRepeatState = loadStoredRepeatState(campaignId);
    repeatStateRef.current = storedRepeatState;
    setIsRepeating(storedRepeatState);
    const storedVolume = loadStoredVolume(campaignId);
    setVolume(storedVolume);
    if (storedVolume > 0) lastNonZeroVolumeRef.current = storedVolume;
    setIsMuted(false);
    const storedIsPlaying = loadStoredPlaybackState(campaignId);
    playbackStateRef.current = storedIsPlaying;
    setIsPlaying(storedIsPlaying);
    if (!supabase) return undefined;

    const channel = supabase
      .channel(`campaign-music:${campaignId}`)
      .on('broadcast', { event: 'play-youtube' }, ({ payload }) => {
        if (typeof payload?.videoId === 'string' && /^[\w-]{11}$/.test(payload.videoId)) {
          setVideoId(payload.videoId);
          storeVideoId(campaignId, payload.videoId);
          playbackStateRef.current = true;
          setIsPlaying(true);
          storePlaybackState(campaignId, true);
          if (typeof payload.repeat === 'boolean') {
            repeatStateRef.current = payload.repeat;
            setIsRepeating(payload.repeat);
            storeRepeatState(campaignId, payload.repeat);
          }
        }
      })
      .on('broadcast', { event: 'playback-state' }, ({ payload }) => {
        if (typeof payload?.isPlaying === 'boolean') {
          playbackStateRef.current = payload.isPlaying;
          setIsPlaying(payload.isPlaying);
          storePlaybackState(campaignId, payload.isPlaying);
          iframeRef.current?.contentWindow?.postMessage(
            JSON.stringify({
              event: 'command',
              func: payload.isPlaying ? 'playVideo' : 'pauseVideo',
              args: [],
            }),
            YOUTUBE_EMBED_ORIGIN
          );
        }
      })
      .on('broadcast', { event: 'repeat-state' }, ({ payload }) => {
        if (typeof payload?.isRepeating === 'boolean') {
          repeatStateRef.current = payload.isRepeating;
          setIsRepeating(payload.isRepeating);
          storeRepeatState(campaignId, payload.isRepeating);
          sendPlayerCommand('setLoop', payload.isRepeating);
        }
      });

    channelRef.current = channel;
    channel.subscribe((status, error) => {
      channelReadyRef.current = status === 'SUBSCRIBED';
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.error('Erro ao conectar o player de música da campanha:', error);
      }
    });

    return () => {
      channelRef.current = null;
      channelReadyRef.current = false;
      supabase.removeChannel(channel);
    };
  }, [activeCampaign?.id]);

  const sendPlayerCommand = (command, value) => {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({
        event: 'command',
        func: command,
        args: command === 'setVolume' || command === 'setLoop' ? [value] : [],
      }),
      YOUTUBE_EMBED_ORIGIN
    );
  };

  const handlePlayerLoad = () => {
    sendPlayerCommand('setVolume', isMuted ? 0 : volume);
    sendPlayerCommand('setLoop', repeatStateRef.current);
    if (!playbackStateRef.current) sendPlayerCommand('pauseVideo');
  };

  const handleVolumeChange = (event) => {
    const nextVolume = Number(event.target.value);
    setVolume(nextVolume);
    setIsMuted(nextVolume === 0);
    if (nextVolume > 0) lastNonZeroVolumeRef.current = nextVolume;
    storeVolume(activeCampaign.id, nextVolume);
    sendPlayerCommand('setVolume', nextVolume);
  };

  const handleToggleMute = () => {
    const nextIsMuted = !isMuted;
    setIsMuted(nextIsMuted);
    if (nextIsMuted) {
      sendPlayerCommand('mute');
      return;
    }

    const nextVolume = volume || lastNonZeroVolumeRef.current;
    setVolume(nextVolume);
    storeVolume(activeCampaign.id, nextVolume);
    sendPlayerCommand('setVolume', nextVolume);
    sendPlayerCommand('unMute');
  };

  const handlePlay = async (event) => {
    event.preventDefault();
    const nextVideoId = getYouTubeVideoId(youtubeUrl);
    if (!nextVideoId) {
      showToast('Cole um link válido de vídeo do YouTube.', 'error');
      return;
    }

    const channel = channelRef.current;
    if (!channel || !channelReadyRef.current) {
      showToast('Aguarde a conexão com a campanha para iniciar a música.', 'error');
      return;
    }

    setVideoId(nextVideoId);
    storeVideoId(activeCampaign.id, nextVideoId);
    playbackStateRef.current = true;
    setIsPlaying(true);
    storePlaybackState(activeCampaign.id, true);
    try {
      const status = await channel.send({
        type: 'broadcast',
        event: 'play-youtube',
        payload: { videoId: nextVideoId, repeat: repeatStateRef.current },
      });
      if (status !== 'ok') {
        console.error('Falha ao enviar a música para a campanha:', status);
        showToast('A música começou aqui, mas não foi possível compartilhá-la com a campanha.', 'error');
        return;
      }

      setYoutubeUrl('');
    } catch (error) {
      console.error('Falha ao compartilhar a música com a campanha:', error);
      showToast('A música começou aqui, mas não foi possível compartilhá-la com a campanha.', 'error');
    }
  };

  const handleTogglePlayback = async () => {
    const channel = channelRef.current;
    if (!channel || !channelReadyRef.current) {
      showToast('Aguarde a conexão com a campanha para controlar a música.', 'error');
      return;
    }

    const nextIsPlaying = !playbackStateRef.current;
    playbackStateRef.current = nextIsPlaying;
    setIsPlaying(nextIsPlaying);
    storePlaybackState(activeCampaign.id, nextIsPlaying);
    sendPlayerCommand(nextIsPlaying ? 'playVideo' : 'pauseVideo');

    try {
      const status = await channel.send({
        type: 'broadcast',
        event: 'playback-state',
        payload: { isPlaying: nextIsPlaying },
      });
      if (status !== 'ok') {
        console.error('Falha ao sincronizar o estado da música:', status);
        showToast('O controle da música não foi sincronizado com os jogadores.', 'error');
      }
    } catch (error) {
      console.error('Falha ao sincronizar o estado da música:', error);
      showToast('O controle da música não foi sincronizado com os jogadores.', 'error');
    }
  };

  const handleToggleRepeat = async () => {
    const channel = channelRef.current;
    if (!channel || !channelReadyRef.current) {
      showToast('Aguarde a conexão com a campanha para alterar a repetição.', 'error');
      return;
    }

    const nextIsRepeating = !repeatStateRef.current;
    repeatStateRef.current = nextIsRepeating;
    setIsRepeating(nextIsRepeating);
    storeRepeatState(activeCampaign.id, nextIsRepeating);
    sendPlayerCommand('setLoop', nextIsRepeating);

    try {
      const status = await channel.send({
        type: 'broadcast',
        event: 'repeat-state',
        payload: { isRepeating: nextIsRepeating },
      });
      if (status !== 'ok') {
        console.error('Falha ao sincronizar a repetição da música:', status);
        showToast('A repetição não foi sincronizada com os jogadores.', 'error');
      }
    } catch (error) {
      console.error('Falha ao sincronizar a repetição da música:', error);
      showToast('A repetição não foi sincronizada com os jogadores.', 'error');
    }
  };

  const handleWidgetPointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    suppressClickRef.current = false;
    dragRef.current = {
      pointerId: event.pointerId,
      offsetX: event.clientX - positionRef.current.x,
      offsetY: event.clientY - positionRef.current.y,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      position: positionRef.current,
    };
  };

  const handleWidgetPointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 6) return;

    drag.moved = true;
    suppressClickRef.current = true;
    const nextPosition = clampWidgetPosition({
      x: event.clientX - drag.offsetX,
      y: event.clientY - drag.offsetY,
    });
    drag.position = nextPosition;
    positionRef.current = nextPosition;
    setPosition(nextPosition);
  };

  const handleWidgetPointerUp = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.moved) storeWidgetPosition(drag.position);
    dragRef.current = null;
  };

  if (!user || !activeCampaign?.id) return null;
  const panelWidth = Math.min(isOpen ? 320 : 224, window.innerWidth * 0.9);
  const panelHeight = isOpen ? 470 : 160;
  const panelAlignRight = position.x + panelWidth > window.innerWidth - 8;
  const panelAbove = position.y + MUSIC_WIDGET_SIZE + 12 + panelHeight > window.innerHeight - 8;

  return (
    <div className="fixed z-40" style={{ left: position.x, top: position.y }}>
      <button
        type="button"
        onPointerDown={handleWidgetPointerDown}
        onPointerMove={handleWidgetPointerMove}
        onPointerUp={handleWidgetPointerUp}
        onPointerCancel={handleWidgetPointerUp}
        onClick={() => {
          if (suppressClickRef.current) {
            suppressClickRef.current = false;
            return;
          }
          setIsOpen((open) => !open);
        }}
        title={isOpen ? 'Minimizar player de música' : 'Expandir player de música'}
        aria-label="Arrastar ou abrir o player de música"
        className="flex h-14 w-14 touch-none cursor-grab items-center justify-center rounded-full border border-red-500/50 bg-gradient-to-br from-red-700 to-zinc-900 text-red-100 shadow-lg shadow-red-950/60 transition hover:scale-105 hover:border-red-400 active:scale-95 active:cursor-grabbing"
      >
        <i className={`fa-solid ${videoId && isPlaying ? 'fa-music animate-pulse' : 'fa-music'} text-xl`}></i>
      </button>

      {(isOpen || videoId) && (
        <section
          className={`absolute max-w-[90vw] rounded-2xl border border-zinc-800 bg-zinc-950/95 shadow-2xl backdrop-blur ${
            panelAbove ? 'bottom-full mb-3' : 'top-full mt-3'
          } ${panelAlignRight ? 'right-0' : 'left-0'} ${
            isOpen ? 'w-80 p-4' : 'w-56 p-1.5'
          }`}
        >
          {isOpen && (
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-zinc-100">Música da campanha</h2>
                <p className="text-[11px] text-zinc-400">
                  {videoId ? 'Reprodução compartilhada' : 'O mestre pode iniciar uma música do YouTube'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                aria-label="Minimizar painel de música"
              >
                <i className="fa-solid fa-chevron-down text-xs"></i>
              </button>
            </div>
          )}

          {isOpen && isMaster && (
            <form onSubmit={handlePlay} className="mb-3 space-y-2">
              <label htmlFor="campaign-youtube-url" className="sr-only">Link do vídeo do YouTube</label>
              <input
                id="campaign-youtube-url"
                type="url"
                value={youtubeUrl}
                onChange={(event) => setYoutubeUrl(event.target.value)}
                placeholder="https://youtu.be/..."
                className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
              />
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-red-700 px-3 py-2 text-sm font-bold text-white transition hover:bg-red-600"
              >
                <i className="fa-solid fa-play text-xs"></i>
                Tocar para a campanha
              </button>
            </form>
          )}

          {videoId ? (
            <div key="campaign-music-player">
              <iframe
                ref={iframeRef}
                key={videoId}
                title="Música da campanha no YouTube"
                src={`${YOUTUBE_EMBED_ORIGIN}/embed/${videoId}?autoplay=1&playsinline=1&controls=0&disablekb=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}&rel=0&loop=${isRepeating ? 1 : 0}&playlist=${videoId}`}
                onLoad={handlePlayerLoad}
                className={`aspect-video w-full rounded-lg bg-black ${isMaster ? '' : 'pointer-events-none'}`}
                allow="autoplay; encrypted-media; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
              />
              {isOpen && (
                <>
                  <p className="mt-2 text-[10px] text-zinc-500">
                    {isMaster
                      ? 'O mestre controla a reprodução para todos.'
                      : 'O mestre controla a reprodução; use o botão abaixo se o autoplay for bloqueado.'}
                  </p>
                  {isMaster ? (
                    <>
                      <button
                        type="button"
                        onClick={handleTogglePlayback}
                        className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-bold text-zinc-100 transition hover:border-red-600 hover:text-red-300"
                      >
                        <i className={`fa-solid ${isPlaying ? 'fa-pause' : 'fa-play'}`}></i>
                        {isPlaying ? 'Pausar para todos' : 'Retomar para todos'}
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleRepeat}
                        aria-pressed={isRepeating}
                        className={`mt-2 flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition ${
                          isRepeating
                            ? 'border-red-600 bg-red-950/60 text-red-300'
                            : 'border-zinc-700 bg-zinc-900 text-zinc-100 hover:border-red-600 hover:text-red-300'
                        }`}
                      >
                        <i className="fa-solid fa-repeat"></i>
                        {isRepeating ? 'Repetição ativada' : 'Repetir música'}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (playbackStateRef.current) sendPlayerCommand('playVideo');
                      }}
                      disabled={!isPlaying}
                      className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-bold text-zinc-100 transition hover:border-red-600 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <i className="fa-solid fa-play"></i>
                      Ativar reprodução
                    </button>
                  )}
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleMute}
                      aria-label={isMuted ? 'Ativar volume' : 'Silenciar música'}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-red-600 hover:text-red-300"
                    >
                      <i className={`fa-solid ${isMuted || volume === 0 ? 'fa-volume-xmark' : volume < 50 ? 'fa-volume-low' : 'fa-volume-high'}`}></i>
                    </button>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={isMuted ? 0 : volume}
                      onChange={handleVolumeChange}
                      aria-label="Volume da música"
                      className="min-w-0 flex-1 accent-red-600"
                    />
                    <span className="w-8 text-right text-[10px] text-zinc-400">
                      {isMuted ? 0 : volume}%
                    </span>
                  </div>
                </>
              )}
            </div>
          ) : isOpen && !isMaster ? (
            <p className="text-center text-xs text-zinc-400">O mestre ainda não iniciou uma música.</p>
          ) : null}
        </section>
      )}
    </div>
  );
}
