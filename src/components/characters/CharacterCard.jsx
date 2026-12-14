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
    toggleCharacterFieldSharing,
  } = useCharacters();
  const { profiles, isMaster } = useProfiles();
  const sharedFields = character.sharedFields || {};
  const isSharedField = (field) => Object.prototype.hasOwnProperty.call(sharedFields, field);
  const fieldLabels = {
    type: 'tipo',
    characterClass: 'classe',
    god: 'divindade',
    hp: 'PV',
    resource: 'PF',
    defense: 'defesa',
  };
  const toggleField = (field, event) => {
    event.stopPropagation();
    toggleCharacterFieldSharing(character.id, field);
  };
  const renderShareableField = (field, value, className = '') => {
    if (restricted) {
      return (
        <span className={className}>
          {isSharedField(field) ? value : '?'}
        </span>
      );
    }

    if (!isMaster) return <span className={className}>{value}</span>;

    return (
      <button
        type="button"
        onClick={(event) => toggleField(field, event)}
        title={`${sharedFields[field] === true ? 'Ocultar' : 'Mostrar'} este campo para os jogadores`}
        aria-label={`${sharedFields[field] === true ? 'Ocultar' : 'Mostrar'} ${fieldLabels[field]} para os jogadores`}
        className={`${className} inline-flex items-center gap-1 rounded px-1 hover:bg-zinc-800`}
      >
        {value}
        <i className={`fa-solid ${sharedFields[field] === true ? 'fa-eye' : 'fa-eye-slash'} text-[9px] text-zinc-500`} aria-hidden="true"></i>
      </button>
    );
  };

  const displayType = restricted ? sharedFields.type : character.type;
  let badgeStyle = 'bg-red-950 text-red-400 border-red-800';
  if (displayType === 'Jogador') badgeStyle = 'bg-blue-950 text-blue-400 border-blue-800';
  if (displayType === 'NPC') badgeStyle = 'bg-amber-950 text-amber-400 border-amber-800';

  const hpMax = character.hpMax ?? 0;
  const hpCurrent = character.hpCurrent ?? hpMax;
  const focusMax = character.resourceMax ?? 0;
  const focusCurrent = character.resourceCurrent ?? focusMax;
  const { defense } = getArmorAdjustedStats(character);
  const god = ECOS_GODS.find((item) => item.id === character.god);
  const sharedGod = ECOS_GODS.find((item) => item.id === sharedFields.god);
  const sharedHp = sharedFields.hp;
  const sharedResource = sharedFields.resource;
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
                {character.avatar ? (
                  <img src={character.avatar} alt={`Avatar de ${character.name}`} className="h-full w-full object-cover" loading="lazy" />
                ) : (
                  character.name?.charAt(0)?.toUpperCase() || '?'
                )}
              </div>
              <h3 className="font-extrabold text-base text-zinc-100">{character.name}</h3>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs">
              {renderShareableField(
                'type',
                displayType || '?',
                `inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${badgeStyle}`,
              )}
              {(restricted || (character.type !== 'Monstro' && character.characterClass)) && renderShareableField(
                'characterClass',
                restricted ? sharedFields.characterClass : character.characterClass,
                'text-xs text-zinc-300 font-semibold',
              )}
              <span className="text-[11px] font-semibold text-amber-400">
                {character.race || 'Sem raça'}
              </span>
              {(restricted || (god && god.id !== 'nenhum')) && renderShareableField(
                'god',
                restricted ? (sharedGod?.name || sharedFields.god) : god?.name,
                'text-[11px] font-semibold text-purple-400',
              )}
              <span className="text-[11px] font-semibold text-zinc-500">
                <><i className="fa-solid fa-user-tag me-1"></i>Dono: {ownerName}</>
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
            {renderShareableField('hp', restricted ? `${sharedHp?.current ?? '?'}/${sharedHp?.max ?? '?'}` : `${hpCurrent}/${hpMax}`, 'font-black text-emerald-400 text-sm')}
          </div>
          <div className="bg-zinc-950 p-1.5 rounded-lg border border-zinc-800">
            <span className="text-zinc-500 block text-[9px] font-bold uppercase">PF (Foco)</span>
            {renderShareableField('resource', restricted ? `${sharedResource?.current ?? '?'}/${sharedResource?.max ?? '?'}` : `${focusCurrent}/${focusMax}`, 'font-black text-purple-400 text-sm')}
          </div>
          <div className="bg-zinc-950 p-1.5 rounded-lg border border-zinc-800">
            <span className="text-zinc-500 block text-[9px] font-bold uppercase">Defesa</span>
            {renderShareableField('defense', restricted ? sharedFields.defense ?? '?' : defense ?? 10, 'font-black text-blue-400 text-sm')}
          </div>
        </div>
      </div>
    </article>
  );
}
