import React from 'react';
import { useCharacters } from '../../context/CharacterContext.jsx';
import { useProfiles } from '../../context/ProfileContext.jsx';
import { ECOS_GODS, getArmorAdjustedStats } from '../../constants/rules.js';

export default function CharacterCard({
  character,
  restricted = false,
  isDraggable = false,
  isDropTarget = false,
  canDrop = false,
  onCardDragStart,
  onCardDragOver,
  onCardDrop,
  onCardDragEnd,
}) {
  const {
    openModal,
    openViewModal,
    duplicateCharacter,
    deleteCharacter,
    toggleCharacterSharing,
  } = useCharacters();
  const { profiles, isMaster } = useProfiles();

  let badgeStyle = 'bg-red-950 text-red-400 border-red-800';
  if (character.type === 'Jogador') badgeStyle = 'bg-blue-950 text-blue-400 border-blue-800';
  if (character.type === 'NPC') badgeStyle = 'bg-amber-950 text-amber-400 border-amber-800';

  const hpMax = character.hpMax ?? 0;
  const hpCurrent = character.hpCurrent ?? hpMax;
  const focusMax = character.resourceMax ?? 0;
  const focusCurrent = character.resourceCurrent ?? focusMax;
  const { defense } = getArmorAdjustedStats(character);
  const god = ECOS_GODS.find((item) => item.id === character.god);
  const ownerName = profiles.find((profile) => profile.id === character.ownerProfileId)?.name
    || (character.ownerProfileId ? 'Perfil removido' : 'Sem dono');

  return (
    <article
      draggable={isDraggable}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', character.id);
        onCardDragStart?.();
      }}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = canDrop ? 'move' : 'none';
        if (canDrop) onCardDragOver?.();
      }}
      onDrop={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (canDrop) {
          const bounds = event.currentTarget.getBoundingClientRect();
          const columns = event.currentTarget.parentElement
            ? window.getComputedStyle(event.currentTarget.parentElement).gridTemplateColumns.split(' ').length
            : 1;
          const insertAfter = columns > 1
            ? event.clientX >= bounds.left + bounds.width / 2
            : event.clientY >= bounds.top + bounds.height / 2;
          onCardDrop?.(insertAfter);
        }
      }}
      onDragEnd={onCardDragEnd}
      onClick={() => {
        if (!restricted) openViewModal(character);
      }}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          if (!restricted) openViewModal(character);
        }
      }}
      tabIndex={restricted ? -1 : 0}
      aria-label={restricted ? `Card de ${character.name}` : `Abrir ficha de ${character.name}`}
      aria-roledescription={isDraggable ? 'Card reordenável' : undefined}
      title={isDraggable ? 'Arraste para reordenar dentro do grupo' : undefined}
      className={`bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col justify-between hover:border-zinc-700 ${restricted ? '' : 'focus:outline-none focus:ring-2 focus:ring-red-600 cursor-pointer'} ${isDraggable ? 'cursor-grab active:cursor-grabbing' : ''} ${isDropTarget ? 'border-red-500 ring-2 ring-red-500/60' : ''} transition space-y-3 shadow-lg`}
    >
      <div className="space-y-3">
        {/* Header do Card */}
        <div className="flex justify-between items-start gap-2">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950 text-sm font-bold text-zinc-500">
                {!restricted && character.avatar ? (
                  <img src={character.avatar} alt={`Avatar de ${character.name}`} className="h-full w-full object-cover" loading="lazy" />
                ) : (
                  character.name?.charAt(0)?.toUpperCase() || '?'
                )}
              </div>
              <h3 className="font-extrabold text-base text-zinc-100">{character.name}</h3>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs">
              <span className={`inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${badgeStyle}`}>
                {restricted ? '?' : character.type}
              </span>
              {restricted ? (
                <span className="text-xs text-zinc-500 font-semibold">?</span>
              ) : character.type !== 'Monstro' && character.characterClass && (
                <span className="text-xs text-zinc-300 font-semibold">
                  {character.characterClass}
                </span>
              )}
              <span className="text-[11px] font-semibold text-amber-400">
                {character.race || 'Sem raça'}
              </span>
              {restricted ? (
                <span className="text-[11px] font-semibold text-zinc-500">?</span>
              ) : god && god.id !== 'nenhum' && (
                <span className="text-[11px] font-semibold text-purple-400">
                  {god.name}
                </span>
              )}
              <span className="text-[11px] font-semibold text-zinc-500">
                {restricted && !character.isPlayerCharacter
                  ? '?'
                  : <><i className="fa-solid fa-user-tag me-1"></i>Dono: {ownerName}</>}
              </span>
            </div>
          </div>

          <div className="flex space-x-1 shrink-0">
            {isDraggable && (
              <span
                aria-hidden="true"
                className="text-zinc-600 p-1.5 text-xs cursor-grab"
              >
                <i className="fa-solid fa-grip-vertical"></i>
              </span>
            )}
            {isMaster && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  toggleCharacterSharing(character.id);
                }}
                title={character.showToPlayers ? 'Ocultar card dos jogadores' : 'Mostrar card aos jogadores'}
                aria-label={character.showToPlayers ? 'Ocultar card dos jogadores' : 'Mostrar card aos jogadores'}
                className="text-zinc-400 hover:text-zinc-300 p-1.5 text-xs rounded bg-zinc-950 border border-zinc-800 hover:border-zinc-700 transition"
              >
                <i className={`fa-solid ${character.showToPlayers ? 'fa-eye' : 'fa-eye-slash'}`}></i>
              </button>
            )}
            {!restricted && (
              <>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    openModal(character);
                  }}
                  title="Editar Ficha"
                  className="text-zinc-400 hover:text-white p-1.5 text-xs rounded bg-zinc-950 border border-zinc-800 hover:border-zinc-700 transition"
                >
                  <i className="fa-solid fa-pen-to-square"></i>
                </button>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    duplicateCharacter(character.id);
                  }}
                  title="Duplicar"
                  className="text-zinc-400 hover:text-white p-1.5 text-xs rounded bg-zinc-950 border border-zinc-800 hover:border-zinc-700 transition"
                >
                  <i className="fa-solid fa-copy"></i>
                </button>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    deleteCharacter(character.id);
                  }}
                  title="Excluir"
                  className="text-zinc-400 hover:text-red-400 p-1.5 text-xs rounded bg-zinc-950 border border-zinc-800 hover:border-red-900 transition"
                >
                  <i className="fa-solid fa-trash"></i>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Estatísticas Vitais Ecos de Gaia */}
        <div
          className="grid grid-cols-3 gap-1.5 text-center text-xs cursor-default"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <div className="bg-zinc-950 p-1.5 rounded-lg border border-zinc-800">
            <span className="text-zinc-500 block text-[9px] font-bold uppercase">PV (Vida)</span>
            <span className="font-black text-emerald-400 text-sm">{restricted ? '?' : `${hpCurrent}/${hpMax}`}</span>
          </div>
          <div className="bg-zinc-950 p-1.5 rounded-lg border border-zinc-800">
            <span className="text-zinc-500 block text-[9px] font-bold uppercase">PF (Foco)</span>
            <span className="font-black text-purple-400 text-sm">{restricted ? '?' : `${focusCurrent}/${focusMax}`}</span>
          </div>
          <div className="bg-zinc-950 p-1.5 rounded-lg border border-zinc-800">
            <span className="text-zinc-500 block text-[9px] font-bold uppercase">Defesa</span>
            <span className="font-black text-blue-400 text-sm">{restricted ? '?' : defense ?? 10}</span>
          </div>
        </div>
      </div>
    </article>
  );
}
