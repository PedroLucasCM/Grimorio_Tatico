import { escapeHtml } from './ui.js';

const STORAGE_FEED_KEY = 'grimorio_tatico_feed_events';

export let feedEvents = [];
export let feedFilter = 'ALL';
export let feedState = {
  isHeightExpanded: false,
  isWidthExpanded: false,
  isMinimized: false
};

// Carrega eventos salvos no LocalStorage (até 60 eventos mais recentes)
export function loadFeedData() {
  try {
    const saved = localStorage.getItem(STORAGE_FEED_KEY);
    if (saved) {
      feedEvents = JSON.parse(saved);
    }
  } catch (e) {
    console.error("Erro ao carregar feed:", e);
  }
}

export function saveFeedData() {
  try {
    // Mantém no máximo 80 eventos para boa performance
    if (feedEvents.length > 80) {
      feedEvents = feedEvents.slice(0, 80);
    }
    localStorage.setItem(STORAGE_FEED_KEY, JSON.stringify(feedEvents));
  } catch (e) {
    console.error("Erro ao salvar feed:", e);
  }
}

// Adiciona um novo acontecimento ao feed
export function addFeedEvent({
  type = 'combat', // 'combat' | 'spell' | 'item' | 'heal' | 'dice' | 'turn' | 'condition'
  title = '',
  detail = '',
  badge = '',
  badgeColor = '',
  time = null
}) {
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

  const eventItem = {
    id: 'ev_' + Math.random().toString(36).substr(2, 9),
    type,
    title,
    detail,
    badge: badge || defaultBadge,
    badgeColor: badgeColor || defaultBadgeColor,
    time: eventTime
  };

  // Insere no início da lista (mais recentes primeiro)
  feedEvents.unshift(eventItem);
  saveFeedData();
  renderFeed();

  // Pisca o indicador do feed brevemente
  flashFeedIndicator();
}

// Pisca a bolinha do feed quando um novo evento chega
function flashFeedIndicator() {
  const dot = document.getElementById('feed-live-dot');
  if (dot) {
    dot.classList.add('scale-150', 'bg-red-400');
    setTimeout(() => {
      dot.classList.remove('scale-150', 'bg-red-400');
    }, 400);
  }
}

// Alterna altura do feed (expandir para cima)
export function toggleFeedHeight() {
  if (feedState.isMinimized) {
    feedState.isMinimized = false;
  }
  feedState.isHeightExpanded = !feedState.isHeightExpanded;
  applyFeedDimensions();
}

// Alterna largura do feed (expandir para os lados)
export function toggleFeedWidth() {
  if (feedState.isMinimized) {
    feedState.isMinimized = false;
  }
  feedState.isWidthExpanded = !feedState.isWidthExpanded;
  applyFeedDimensions();
}

// Minimiza ou restaura o feed
export function toggleFeedMinimize() {
  feedState.isMinimized = !feedState.isMinimized;
  applyFeedDimensions();
}

// Aplica as classes CSS de tamanho dinâmico ao container do feed
export function applyFeedDimensions() {
  const panel = document.getElementById('event-feed-panel');
  const heightBtn = document.getElementById('feed-height-btn');
  const widthBtn = document.getElementById('feed-width-btn');
  const minBtn = document.getElementById('feed-min-btn');
  const bodyContent = document.getElementById('feed-body-container');

  if (!panel) return;

  // Botões e destaques visuais
  const activeBtnClass = "p-1.5 text-red-400 bg-red-950/80 border border-red-800 rounded-lg text-xs transition shadow";
  const inactiveBtnClass = "p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 border border-transparent rounded-lg text-xs transition";

  if (feedState.isMinimized) {
    panel.style.height = '46px';
    panel.style.width = '270px';
    if (bodyContent) bodyContent.classList.add('hidden');
    if (minBtn) minBtn.innerHTML = '<i class="fa-solid fa-chevron-up"></i>';
    if (heightBtn) heightBtn.className = inactiveBtnClass;
    if (widthBtn) widthBtn.className = inactiveBtnClass;
    return;
  }

  if (bodyContent) bodyContent.classList.remove('hidden');
  if (minBtn) minBtn.innerHTML = '<i class="fa-solid fa-chevron-down"></i>';

  // Altura: Padrão (390px) ou Expandido para cima (82vh)
  if (feedState.isHeightExpanded) {
    panel.style.height = 'calc(85vh - 2rem)';
    if (heightBtn) {
      heightBtn.className = activeBtnClass;
      heightBtn.title = "Restaurar altura normal";
    }
  } else {
    panel.style.height = '390px';
    if (heightBtn) {
      heightBtn.className = inactiveBtnClass;
      heightBtn.title = "Expandir para cima (Altura)";
    }
  }

  // Largura: Padrão (340px) ou Expandido para os lados (520px)
  if (feedState.isWidthExpanded) {
    panel.style.width = 'min(530px, calc(100vw - 2rem))';
    if (widthBtn) {
      widthBtn.className = activeBtnClass;
      widthBtn.title = "Restaurar largura normal";
    }
  } else {
    panel.style.width = 'min(340px, calc(100vw - 2rem))';
    if (widthBtn) {
      widthBtn.className = inactiveBtnClass;
      widthBtn.title = "Expandir para os lados (Largura)";
    }
  }
}

// Filtra os eventos do feed
export function setFeedFilter(filter) {
  feedFilter = filter;

  const filters = ['ALL', 'combat', 'spell', 'item', 'dice'];
  filters.forEach(f => {
    const btn = document.getElementById(`feed-filter-${f.toLowerCase()}`);
    if (btn) {
      if (f === filter) {
        btn.className = "px-2 py-0.5 rounded font-bold bg-red-600 text-white whitespace-nowrap shadow";
      } else {
        btn.className = "px-2 py-0.5 rounded font-medium text-zinc-400 hover:text-white hover:bg-zinc-800 whitespace-nowrap transition";
      }
    }
  });

  renderFeed();
}

// Limpa todos os eventos do feed
export function clearFeed() {
  if (feedEvents.length === 0) return;
  if (confirm("Deseja limpar todos os acontecimentos do feed?")) {
    feedEvents = [];
    saveFeedData();
    renderFeed();
  }
}

// Renderiza a lista de eventos
export function renderFeed() {
  const container = document.getElementById('feed-events-list');
  const countBadge = document.getElementById('feed-count-badge');
  if (!container) return;

  if (countBadge) {
    countBadge.innerText = feedEvents.length;
  }

  const filtered = feedEvents.filter(ev => {
    if (feedFilter === 'ALL') return true;
    if (feedFilter === 'combat') return ev.type === 'combat' || ev.type === 'turn' || ev.type === 'condition';
    if (feedFilter === 'spell') return ev.type === 'spell' || ev.type === 'heal';
    if (feedFilter === 'item') return ev.type === 'item';
    if (feedFilter === 'dice') return ev.type === 'dice';
    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="text-center py-10 text-zinc-600 space-y-1">
        <i class="fa-solid fa-scroll text-2xl mb-1"></i>
        <p class="text-[11px] italic">Nenhum acontecimento registrado.</p>
        <p class="text-[10px] text-zinc-600">Ataques, magias e itens aparecerão aqui em tempo real.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(ev => {
    let icon = 'fa-bolt';
    if (ev.type === 'combat') icon = 'fa-hand-fist';
    else if (ev.type === 'spell') icon = 'fa-wand-magic-sparkles';
    else if (ev.type === 'item') icon = 'fa-flask';
    else if (ev.type === 'heal') icon = 'fa-heart';
    else if (ev.type === 'dice') icon = 'fa-dice-d20';
    else if (ev.type === 'turn') icon = 'fa-stopwatch';
    else if (ev.type === 'condition') icon = 'fa-shield-halved';

    // Converte detalhes que tenham markdown simples (**bold**, quebras de linha)
    const formattedDetail = escapeHtml(ev.detail)
      .replace(/\*\*(.*?)\*\*/g, '<strong class="text-zinc-100 font-bold">$1</strong>')
      .replace(/\*(.*?)\*/g, '<em class="text-zinc-300">$1</em>')
      .replace(/\n/g, '<br/>');

    return `
      <div class="p-2.5 bg-zinc-900/90 border border-zinc-800/80 hover:border-zinc-700/80 rounded-xl space-y-1 transition duration-150 animate-fade-in shadow-sm">
        <div class="flex justify-between items-center gap-1.5">
          <div class="flex items-center gap-1.5 truncate">
            <span class="text-[9px] font-bold px-1.5 py-0.2 rounded border ${ev.badgeColor} uppercase tracking-wider shrink-0 flex items-center gap-1">
              <i class="fa-solid ${icon} text-[8px]"></i> ${escapeHtml(ev.badge)}
            </span>
            <span class="font-bold text-[11px] text-zinc-200 truncate">${escapeHtml(ev.title)}</span>
          </div>
          <span class="text-[9px] font-mono text-zinc-500 shrink-0">${ev.time}</span>
        </div>
        ${ev.detail ? `
          <div class="text-[11px] text-zinc-400 leading-relaxed font-mono pt-0.5 border-t border-zinc-800/50">
            ${formattedDetail}
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}

