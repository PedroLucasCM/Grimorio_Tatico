import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase.js';
import { useProfiles } from '../../context/ProfileContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

const MUSIC_STORAGE_KEY_PREFIX = 'grimorio_campaign_music_';
const MUSIC_PLAYBACK_KEY_PREFIX = 'grimorio_campaign_music_playback_';
const YOUTUBE_EMBED_ORIGIN = 'https://www.youtube-nocookie.com';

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

export default function CampaignMusicPlayer() {
  const { activeCampaign, isMaster, user } = useProfiles();
  const { showToast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [videoId, setVideoId] = useState('');
  const [isPlaying, setIsPlaying] = useState(true);
  const channelRef = useRef(null);
  const channelReadyRef = useRef(false);
  const iframeRef = useRef(null);
  const playbackStateRef = useRef(true);

  useEffect(() => {
    const campaignId = activeCampaign?.id;
    if (!campaignId) {
      setVideoId('');
      playbackStateRef.current = true;
      setIsPlaying(true);
      return undefined;
    }

    setVideoId(loadStoredVideoId(campaignId));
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

  const sendPlayerCommand = (command) => {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func: command, args: [] }),
      YOUTUBE_EMBED_ORIGIN
    );
  };

  const handlePlayerLoad = () => {
    if (!playbackStateRef.current) sendPlayerCommand('pauseVideo');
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
        payload: { videoId: nextVideoId },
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

  if (!user || !activeCampaign?.id) return null;

  return (
    <div className="fixed bottom-4 left-24 z-40">
      {(isOpen || videoId) && (
        <section className="mb-3 w-80 max-w-[90vw] rounded-2xl border border-zinc-800 bg-zinc-950/95 p-4 shadow-2xl backdrop-blur">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-zinc-100">Música da campanha</h2>
              <p className="text-[11px] text-zinc-400">
                {videoId ? 'Reprodução compartilhada' : 'O mestre pode iniciar uma música do YouTube'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen((open) => !open)}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              aria-label={isOpen ? 'Minimizar painel de música' : 'Abrir painel de música'}
            >
              <i className={`fa-solid ${isOpen ? 'fa-chevron-down' : 'fa-chevron-up'} text-xs`}></i>
            </button>
          </div>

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
            <>
              <iframe
                ref={iframeRef}
                key={videoId}
                title="Música da campanha no YouTube"
                src={`${YOUTUBE_EMBED_ORIGIN}/embed/${videoId}?autoplay=1&playsinline=1&controls=0&disablekb=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}&rel=0`}
                onLoad={handlePlayerLoad}
                className={`aspect-video w-full rounded-lg bg-black ${isMaster ? '' : 'pointer-events-none'}`}
                allow="autoplay; encrypted-media; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
              />
              <p className="mt-2 text-[10px] text-zinc-500">
                {isMaster
                  ? 'O mestre controla a reprodução para todos.'
                  : 'O mestre controla a reprodução; use o botão abaixo se o autoplay for bloqueado.'}
              </p>
              {isMaster ? (
                <button
                  type="button"
                  onClick={handleTogglePlayback}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-bold text-zinc-100 transition hover:border-red-600 hover:text-red-300"
                >
                  <i className={`fa-solid ${isPlaying ? 'fa-pause' : 'fa-play'}`}></i>
                  {isPlaying ? 'Pausar para todos' : 'Retomar para todos'}
                </button>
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
            </>
          ) : isOpen && !isMaster ? (
            <p className="text-center text-xs text-zinc-400">O mestre ainda não iniciou uma música.</p>
          ) : null}
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        title="Música da campanha"
        aria-label={isOpen ? 'Fechar painel de música' : 'Abrir painel de música'}
        className="flex h-14 w-14 items-center justify-center rounded-full border border-red-500/50 bg-gradient-to-br from-red-700 to-zinc-900 text-red-100 shadow-lg shadow-red-950/60 transition hover:scale-105 hover:border-red-400 active:scale-95"
      >
        <i className={`fa-solid ${videoId && isPlaying ? 'fa-music animate-pulse' : 'fa-music'} text-xl`}></i>
      </button>
    </div>
  );
}
