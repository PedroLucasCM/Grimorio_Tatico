import React, { useState } from 'react';
import { useFeed } from '../../context/FeedContext.jsx';
import { ECOS_SKILLS } from '../../constants/rules.js';
import { CONSUMABLE_PRESETS, SPELL_PRESETS } from '../../constants/presets.js';

function normalizeReferenceName(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function getEventReference(event) {
  const reference = event.reference;
  if (!reference?.name) return null;

  const normalizedName = normalizeReferenceName(reference.name);
  const spell = SPELL_PRESETS.find((item) => (
    normalizeReferenceName(item.name) === normalizedName
    || normalizeReferenceName(item.name.split(':').pop()) === normalizedName
  ));
  const consumable = CONSUMABLE_PRESETS.find((item) => normalizeReferenceName(item.name) === normalizedName);
  const skill = ECOS_SKILLS.find((item) => normalizeReferenceName(item.name) === normalizedName);
  const kind = reference.kind || (
    event.type === 'item'
      ? 'consumable'
      : event.type === 'spell' || event.type === 'heal'
        ? 'spell'
        : skill
          ? 'skill'
          : 'ability'
  );

  return {
    name: reference.name,
    kind,
    description: spell?.desc || consumable?.desc || skill?.desc || reference.description,
  };
}

export default function EventFeed() {
  const [expandedReferenceId, setExpandedReferenceId] = useState(null);
  const {
    events,
    filter,
    setFilter,
    clearFeed,
    isHeightExpanded,
    isWidthExpanded,
    isMinimized,
    isAboveModal,
    toggleHeight,
    toggleWidth,
    toggleMinimize,
    pulse
  } = useFeed();

  const filteredEvents = events.filter((ev) => {
    if (filter === 'ALL') return true;
    if (filter === 'combat') return ev.type === 'combat' || ev.type === 'turn' || ev.type === 'condition';
    if (filter === 'spell') return ev.type === 'spell';
    if (filter === 'item') return ev.type === 'item' || ev.type === 'heal';
    if (filter === 'dice') return ev.type === 'dice';
    return true;
  });

  // Calculate dynamic dimensions classes
  const widthClass = isWidthExpanded ? 'w-[520px] max-w-[95vw]' : 'w-[340px] max-w-[90vw]';
  const heightClass = isMinimized
    ? 'h-[46px]'
    : isHeightExpanded
    ? 'h-[620px] max-h-[85vh]'
    : 'h-[390px] max-h-[70vh]';
  const stackingClass = isAboveModal ? 'z-[60]' : 'z-40';

  // Helper to format detail text (supports **bold** and newlines)
  const formatDetail = (text) => {
    if (!text) return null;
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={index} className="text-zinc-100 font-bold">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <span key={index}>{part}</span>;
    });
  };

  const renderEventTitle = (event, reference) => {
    if (!reference?.description) return event.title;
    const title = String(event.title || '');
    const nameIndex = title.indexOf(reference.name);
    const isExpanded = expandedReferenceId === event.id;
    const nameColor = {
      ability: 'text-amber-400 hover:text-amber-300',
      consumable: 'text-emerald-400 hover:text-emerald-300',
      spell: 'text-purple-400 hover:text-purple-300',
      skill: 'text-blue-400 hover:text-blue-300',
      weapon: 'text-red-400 hover:text-red-300',
    }[reference.kind] || 'text-zinc-200 hover:text-sky-300';
    const nameButton = (
      <button
        type="button"
        aria-expanded={isExpanded}
        onClick={() => setExpandedReferenceId((current) => current === event.id ? null : event.id)}
        className={`${nameColor} underline decoration-dotted underline-offset-2 transition`}
      >
        {reference.name}
      </button>
    );

    if (nameIndex < 0) {
      return <>{title}{title ? ' — ' : ''}{nameButton}</>;
    }

    return (
      <>
        {title.slice(0, nameIndex)}
        {nameButton}
        {title.slice(nameIndex + reference.name.length)}
      </>
    );
  };

  return (
    <aside
      className={`fixed right-4 bottom-4 ${stackingClass} flex flex-col bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden font-sans transition-all duration-300 ${widthClass} ${heightClass}`}
    >
      {/* Feed Header Bar */}
      <div className="px-3.5 py-2.5 bg-zinc-900/95 border-b border-zinc-800 flex items-center justify-between gap-2 select-none shrink-0">
        <div
          className="flex items-center gap-2 cursor-pointer"
          onClick={toggleMinimize}
          title="Clique para minimizar / expandir"
        >
          <span
            className={`w-2.5 h-2.5 rounded-full transition-all duration-300 ${
              pulse ? 'bg-red-400 ring-4 ring-red-500/40 scale-125' : 'bg-red-500 animate-pulse'
            }`}
          ></span>
          <h3 className="font-extrabold text-xs uppercase tracking-wider text-zinc-100 flex items-center gap-1.5">
            <i className="fa-solid fa-scroll text-red-400"></i> Acontecimentos
          </h3>
          <span className="text-[10px] bg-red-950 text-red-400 font-black px-1.5 py-0.2 rounded-full border border-red-800/60">
            {filteredEvents.length}
          </span>
        </div>

        {/* Action & Resize Controls */}
        <div className="flex items-center space-x-1">
          {/* Expand / Shrink Height */}
          <button
            type="button"
            onClick={toggleHeight}
            className={`w-6 h-6 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 text-xs transition ${
              isHeightExpanded ? 'text-red-400 bg-red-950/40' : ''
            }`}
            title={isHeightExpanded ? 'Restaurar Altura Padrão' : 'Expandir para Cima (+ Altura)'}
          >
            <i className={`fa-solid ${isHeightExpanded ? 'fa-arrow-down-long' : 'fa-arrow-up-long'}`}></i>
          </button>

          {/* Expand / Shrink Width */}
          <button
            type="button"
            onClick={toggleWidth}
            className={`w-6 h-6 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 text-xs transition ${
              isWidthExpanded ? 'text-red-400 bg-red-950/40' : ''
            }`}
            title={isWidthExpanded ? 'Restaurar Largura Padrão' : 'Expandir para os Lados (+ Largura)'}
          >
            <i className={`fa-solid ${isWidthExpanded ? 'fa-compress' : 'fa-arrows-left-right'}`}></i>
          </button>

          {/* Clear Feed */}
          {events.length > 0 && (
            <button
              type="button"
              onClick={clearFeed}
              className="w-6 h-6 flex items-center justify-center rounded text-zinc-500 hover:text-red-400 hover:bg-zinc-800 text-xs transition"
              title="Limpar Feed"
            >
              <i className="fa-solid fa-trash"></i>
            </button>
          )}

          {/* Minimize / Maximize */}
          <button
            type="button"
            onClick={toggleMinimize}
            className="w-6 h-6 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 text-xs transition"
            title={isMinimized ? 'Expandir' : 'Minimizar'}
          >
            <i className={`fa-solid ${isMinimized ? 'fa-chevron-up' : 'fa-chevron-down'}`}></i>
          </button>
        </div>
      </div>

      {!isMinimized && (
        <>
          {/* Filter Bar */}
          <div className="px-3 py-2 bg-zinc-950/90 border-b border-zinc-800/80 flex items-center gap-1 overflow-x-auto shrink-0 select-none">
            {[
              { id: 'ALL', label: 'Todos' },
              { id: 'combat', label: '⚔️ Combate' },
              { id: 'spell', label: '🔮 Magias' },
              { id: 'item', label: '🧪 Itens' },
              { id: 'dice', label: '🎲 Dados' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`text-[10px] font-bold px-2 py-0.5 rounded transition whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-red-950 text-red-400 border border-red-800/80 shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Feed Content List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 scroll-smooth">
            {filteredEvents.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-zinc-600">
                <i className="fa-solid fa-feather text-2xl mb-2 opacity-40"></i>
                <p className="text-xs">Nenhum evento registrado ainda.</p>
                <p className="text-[10px] text-zinc-700 mt-1">Ataques, magias e rolagens aparecerão aqui.</p>
              </div>
            ) : (
              filteredEvents.map((ev) => {
                const reference = getEventReference(ev);
                return (
                  <div
                    key={ev.id}
                    className="bg-zinc-900/80 border border-zinc-800/70 hover:border-zinc-700/80 rounded-xl p-2.5 transition flex flex-col gap-1.5 shadow-sm"
                  >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded border shrink-0 ${ev.badgeColor}`}
                      >
                        {ev.badge}
                      </span>
                      {ev.isPrivate && (
                        <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border bg-zinc-800/90 text-zinc-300 border-zinc-700 shrink-0">
                          Oculto
                        </span>
                      )}
                      {ev.authorName && (
                        <span className="text-[10px] text-zinc-400 truncate">
                          {ev.authorName}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-zinc-500 font-mono shrink-0">{ev.time}</span>
                  </div>

                  <h4 className="text-xs font-bold text-zinc-200 tracking-tight leading-snug">
                    {renderEventTitle(ev, reference)}
                  </h4>

                  {reference?.description && expandedReferenceId === ev.id && (
                    <p className="text-[11px] text-zinc-300 leading-relaxed whitespace-pre-line border-t border-zinc-800/40 pt-1">
                      {reference.description}
                    </p>
                  )}

                  {ev.detail && (
                    <div className="text-[11px] text-zinc-400 leading-relaxed font-sans whitespace-pre-line border-t border-zinc-800/40 pt-1">
                      {formatDetail(ev.detail)}
                    </div>
                  )}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </aside>
  );
}
