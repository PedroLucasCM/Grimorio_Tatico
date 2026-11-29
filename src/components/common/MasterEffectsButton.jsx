import React, { useEffect, useMemo, useState } from 'react';
import {
  ALL_CONDITIONS,
  POSITIVE_EFFECTS,
  getConditionColor,
  normalizeConditionName,
} from '../../constants/conditions.js';
import { useCharacters } from '../../context/CharacterContext.jsx';
import { useCombat } from '../../context/CombatContext.jsx';
import { useProfiles } from '../../context/ProfileContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

function NegativeEffectsEmblem({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2.5C7.86 2.5 4.5 5.64 4.5 9.5c0 2.38 1.24 4.49 3.13 5.76V18a1.5 1.5 0 0 0 1.5 1.5h5.74a1.5 1.5 0 0 0 1.5-1.5v-2.74c1.89-1.27 3.13-3.38 3.13-5.76C19.5 5.64 16.14 2.5 12 2.5Z"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <circle cx="9.25" cy="10.25" r="1.45" fill="currentColor" />
      <circle cx="14.75" cy="10.25" r="1.45" fill="currentColor" />
      <path d="M10 15.5v3M14 15.5v3M12 15.5v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M3 4.5l2 1.5M21 4.5l-2 1.5M12 1v1.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export default function MasterEffectsButton() {
  const { isMaster } = useProfiles();
  const { characters, toggleCharacterCondition, toggleCharacterEffect } = useCharacters();
  const { combat, toggleCondition, toggleActiveEffect } = useCombat();
  const { showToast } = useToast();

  const [isOpen, setIsOpen] = useState(false);
  const [category, setCategory] = useState(null); // null | 'positive' | 'negative'
  const [selectedTargetId, setSelectedTargetId] = useState('');

  const targets = useMemo(() => {
    if (combat.active && combat.combatants.length > 0) {
      return combat.combatants.map((combatant) => ({
        id: combatant.instanceId,
        characterId: combatant.id,
        name: combatant.name,
        type: combatant.type,
        conditions: combatant.conditions || [],
        activeEffects: combatant.activeEffects || [],
        inCombat: true,
      }));
    }
    return characters.map((character) => ({
      id: character.id,
      characterId: character.id,
      name: character.name,
      type: character.type,
      conditions: character.conditions || [],
      activeEffects: character.activeEffects || [],
      inCombat: false,
    }));
  }, [characters, combat.active, combat.combatants]);

  useEffect(() => {
    if (targets.length === 0) {
      setSelectedTargetId('');
      return;
    }
    if (!targets.some((target) => target.id === selectedTargetId)) {
      setSelectedTargetId(targets[0].id);
    }
  }, [selectedTargetId, targets]);

  if (!isMaster) return null;

  const selectedTarget = targets.find((target) => target.id === selectedTargetId) || null;

  const handleToggleNegative = (conditionName) => {
    if (!selectedTarget) return;
    if (selectedTarget.inCombat) {
      toggleCondition(selectedTarget.id, conditionName);
    } else {
      toggleCharacterCondition(selectedTarget.characterId, conditionName);
      showToast(`Condição "${conditionName}" atualizada em ${selectedTarget.name}.`);
    }
  };

  const handleTogglePositive = (effect) => {
    if (!selectedTarget) return;
    if (selectedTarget.inCombat) {
      toggleActiveEffect(selectedTarget.id, effect);
    } else {
      toggleCharacterEffect(selectedTarget.characterId, effect);
      showToast(`Efeito "${effect.name}" atualizado em ${selectedTarget.name}.`);
    }
  };

  return (
    <div className="fixed bottom-4 left-4 z-40">
      {isOpen && (
        <div className="mb-3 w-80 max-w-[90vw] rounded-2xl border border-zinc-800 bg-zinc-950/95 p-4 shadow-2xl backdrop-blur space-y-3">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-950/80 text-red-400 border border-red-800/60">
                <NegativeEffectsEmblem className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-zinc-100">
                  Efeitos do Mestre
                </h3>
                <p className="text-[10px] text-zinc-400">
                  {combat.active ? 'Aplicando em combate' : 'Aplicando nas fichas'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                setCategory(null);
              }}
              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              aria-label="Fechar painel de efeitos"
            >
              <i className="fa-solid fa-xmark text-xs"></i>
            </button>
          </div>

          {targets.length === 0 ? (
            <p className="text-xs text-zinc-500 py-2 text-center">
              Nenhum personagem disponível na campanha.
            </p>
          ) : (
            <>
              <div>
                <label htmlFor="master-effect-target" className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Personagem alvo
                </label>
                <select
                  id="master-effect-target"
                  value={selectedTargetId}
                  onChange={(event) => setSelectedTargetId(event.target.value)}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-100 focus:border-red-600 focus:outline-none"
                >
                  {targets.map((target) => (
                    <option key={target.id} value={target.id}>
                      {target.name} ({target.type})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCategory('positive')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    category === 'positive'
                      ? 'border-emerald-500 bg-emerald-950/80 text-emerald-300 shadow'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-emerald-700 hover:text-emerald-300'
                  }`}
                >
                  <i className="fa-solid fa-shield-halved"></i>
                  Positivos
                </button>
                <button
                  type="button"
                  onClick={() => setCategory('negative')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    category === 'negative'
                      ? 'border-red-500 bg-red-950/80 text-red-300 shadow'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-red-700 hover:text-red-300'
                  }`}
                >
                  <i className="fa-solid fa-skull"></i>
                  Negativos
                </button>
              </div>

              {category === 'negative' && selectedTarget && (
                <div className="max-h-56 overflow-y-auto pr-1 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-red-400">
                    Condições Negativas
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_CONDITIONS.map((condition) => {
                      const isApplied = selectedTarget.conditions.some(
                        (item) => normalizeConditionName(item) === normalizeConditionName(condition.name)
                      );
                      return (
                        <button
                          key={condition.name}
                          type="button"
                          onClick={() => handleToggleNegative(condition.name)}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                            isApplied
                              ? `${getConditionColor(condition.name)} ring-1 ring-white/40`
                              : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-red-700 hover:text-zinc-200'
                          }`}
                        >
                          {isApplied ? '✓ ' : '+ '}{condition.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {category === 'positive' && selectedTarget && (
                <div className="max-h-56 overflow-y-auto pr-1 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    Efeitos Positivos
                  </p>
                  <div className="space-y-1.5">
                    {POSITIVE_EFFECTS.map((effect) => {
                      const isApplied = selectedTarget.activeEffects.some((item) => item.id === effect.id);
                      return (
                        <button
                          key={effect.id}
                          type="button"
                          onClick={() => handleTogglePositive(effect)}
                          className={`w-full rounded-xl border px-3 py-2 text-left transition ${
                            isApplied
                              ? 'border-emerald-600 bg-emerald-950/50 text-emerald-200'
                              : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-emerald-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-bold">
                            <span>{effect.name}</span>
                            <span className="text-[10px]">{isApplied ? 'Ativo' : 'Aplicar'}</span>
                          </div>
                          <p className="mt-0.5 text-[10px] text-zinc-400">{effect.description}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        title="Aplicar efeitos positivos e negativos (Mestre)"
        aria-label="Abrir menu de efeitos positivos e negativos"
        className="flex h-14 w-14 items-center justify-center rounded-full border border-red-500/50 bg-gradient-to-br from-red-700 to-zinc-900 text-red-100 shadow-lg shadow-red-950/60 transition hover:scale-105 hover:border-red-400 active:scale-95"
      >
        <NegativeEffectsEmblem className="h-6 w-6" />
      </button>
    </div>
  );
}
