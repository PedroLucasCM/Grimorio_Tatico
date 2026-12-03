import React from 'react';
import { useCombat } from '../../context/CombatContext.jsx';
import { useCharacters } from '../../context/CharacterContext.jsx';
import {
  ALL_CONDITIONS,
  getCanonicalConditionName,
  getConditionColor,
  normalizeConditionName,
} from '../../constants/conditions.js';
import { buildPermanentPassiveEffects, getArmorRules } from '../../constants/rules.js';

function normalizeEffectName(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s*\(passivo\)/gi, '')
    .trim();
}

function isPassiveAbility(ability, passiveEffects = []) {
  const label = [
    ability.name,
    ability.type,
    ability.actionType,
    ability.spellType,
  ].filter(Boolean).join(' ');
  const actionName = String(ability.name || '').split(':')[0];
  const normalizedActionName = normalizeEffectName(actionName);
  const matchesKnownPassive = passiveEffects.some((effect) => {
    const passiveName = normalizeEffectName(effect.name);
    return passiveName && (
      normalizedActionName === passiveName
      || normalizedActionName.startsWith(`${passiveName} `)
    );
  });
  if (!/passiv/i.test(label) && !matchesKnownPassive) return false;

  const details = [ability.name, ability.effect, ability.desc, ability.description]
    .filter(Boolean)
    .join(' ');
  return !/\b(ativ[aá]vel|ativar|ativ[ae]|ativad[oa]s?|pode usar|pode ser ativad[oa]|use sua rea[cç][aã]o|como rea[cç][aã]o|uma vez|1x)\b/i.test(details);
}

export default function CombatantCard({ combatant, isActive }) {
  const { visibleCharacters, openViewModal } = useCharacters();
  const {
    combat,
    alterHp,
    setHpDirect,
    alterResource,
    setResourceDirect,
    updateCombatantInit,
    toggleCondition,
    openTargetModal,
    rollCombatAction,
    stabilizeCombatant,
    calmCombatant,
    calmMadness,
    stopBleeding,
    extinguishFire,
    wakeCombatant
  } = useCombat();

  const hpPercent = Math.max(0, Math.min(100, Math.round((combatant.hpCurrent / combatant.hpMax) * 100)));

  let hpBarColor = 'bg-emerald-500';
  if (hpPercent < 25) hpBarColor = 'bg-red-600';
  else if (hpPercent < 50) hpBarColor = 'bg-amber-500';

  const maxRes = combatant.resourceMax ?? 0;
  const curRes = combatant.resourceCurrent ?? 0;
  const resPercent = maxRes > 0 ? Math.max(0, Math.min(100, Math.round((curRes / maxRes) * 100))) : 0;
  const activeDefenseBonus = (combatant.activeEffects || []).reduce((total, effect) => total + (effect.defenseBonus || 0), 0);
  const effectiveDefense = (combatant.defense ?? 10) + activeDefenseBonus
    - ((combatant.conditions || []).includes('Atordoado') ? 5 : 0);
  const armorRules = getArmorRules(combatant.armor, combatant.attributes);
  const incapacitatingConditions = ['Caído', 'Paralisado', 'Petrificado', 'Inconsciente', 'Enlouquecido', 'Morto', 'Atordoado'];
  const cannotAct = (combatant.conditions || []).some(condition => incapacitatingConditions.includes(condition));
  const isSilenced = (combatant.conditions || []).some(condition => ['Silenciado', 'Silêncio'].includes(condition));
  const activeCombatant = combat.combatants[combat.turnIndex];
  const canActiveCombatantAssist = activeCombatant
    && !(activeCombatant.conditions || []).some(condition => incapacitatingConditions.includes(condition));
  const canOpenCharacterSheet = visibleCharacters.some((character) => character.id === combatant.id);
  const passiveEffects = Array.isArray(combatant.passiveEffects)
    ? combatant.passiveEffects
    : buildPermanentPassiveEffects(
        combatant.race,
        combatant.type === 'Monstro' ? '' : combatant.characterClass,
        combatant.lineage,
        combatant.god
      );
  const openCombatantSheet = () => {
    const character = visibleCharacters.find((item) => item.id === combatant.id);
    if (character) openViewModal({ ...character, ...combatant });
  };

  const handleWeaponClick = (wIdx) => {
    if (cannotAct) return;
    openTargetModal({
      type: 'weapon',
      actor: combatant,
      weapon: combatant.weapons[wIdx]
    });
  };

  const handleSpellClick = (sIdx) => {
    if (cannotAct || isSilenced) return;
    const s = combatant.spells[sIdx];
    const cost = combatant.freeNextSpell ? 0 : (s.cost ?? 1);
    if (curRes < cost && maxRes > 0) {
      if (!window.confirm(`Atenção: ${combatant.name} só possui ${curRes} magia(s) e esta magia custa ${cost}. Deseja forçar o lançamento?`)) {
        return;
      }
    }
    openTargetModal({
      type: 'spell',
      actor: combatant,
      spell: s,
      spellIndex: sIdx
    });
  };

  const handleConsumableClick = (cIdx) => {
    if (cannotAct) return;
    const itm = combatant.consumables[cIdx];
    if ((itm.quantity ?? 0) <= 0) return;
    openTargetModal({
      type: 'item',
      actor: combatant,
      item: itm,
      itemIndex: cIdx
    });
  };

  // Linhas de habilidades de texto
  const skillLines = combatant.skills 
    ? combatant.skills.split('\n').filter(line => line.trim() !== '' && !isPassiveAbility({ name: line }, passiveEffects))
    : [];
  if (
    combatant.characterClass === 'Místico'
    && combatant.lineage === 'Feiticeiro'
    && !skillLines.some((line) => /magia inata/i.test(line))
  ) {
    skillLines.push('Magia Inata (0 PF - 1x por descanso longo)');
  }
  const spells = (combatant.spells || [])
    .map((spell, index) => ({ spell, index }))
    .filter(({ spell }) => !isPassiveAbility(spell, passiveEffects));

  const hasPrivateState = combatant.hasPrivateState !== false;

  if (!hasPrivateState) {
    return (
      <div className={`bg-zinc-900 border rounded-2xl p-4 transition-all ${
        isActive ? 'border-red-600 bg-zinc-900/90 glow-active ring-1 ring-red-500' : 'border-zinc-800 opacity-90'
      }`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="flex flex-col items-center justify-center min-w-[50px] py-2 px-2 bg-zinc-950 border border-zinc-800 rounded-xl">
              <span className="text-[9px] font-bold text-zinc-500 uppercase">Inic</span>
              <span className="font-black text-lg text-red-400">{combatant.rolledInit}</span>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950 text-sm font-bold text-zinc-500">
              {combatant.name?.charAt(0)?.toUpperCase() || '?'}
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h4 className="font-extrabold text-base text-zinc-100">{combatant.name}</h4>
                {isActive && (
                  <span className="text-[10px] bg-red-600 text-white font-black px-2 py-0.5 rounded-full uppercase animate-pulse">
                    TURNO ATUAL
                  </span>
                )}
              </div>
              <div className="text-xs text-zinc-400 flex flex-wrap items-center gap-1.5 mt-1">
                <span
                  data-character-type={combatant.type}
                  className="combatant-type-badge text-[10px] px-1.5 py-0.2 rounded font-semibold"
                >
                  {combatant.type}
                </span>
                {(combatant.conditions || []).map((condition) => (
                  <span
                    key={condition}
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${getConditionColor(condition)}`}
                  >
                    {condition}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <span className="text-[11px] text-zinc-500 italic">
            <i className="fa-solid fa-lock me-1"></i>Atributos ocultos
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-zinc-900 border rounded-2xl p-4 transition-all ${
      isActive ? 'border-red-600 bg-zinc-900/90 glow-active ring-1 ring-red-500' : 'border-zinc-800 opacity-90 hover:opacity-100'
    }`}>
      <div className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          
          {/* Lado Esquerdo: Iniciativa e Nome */}
          <div className="flex items-center space-x-3">
            <div className="flex flex-col items-center justify-center min-w-[50px] py-2 px-1 bg-zinc-950 border border-zinc-800 rounded-xl">
              <span className="text-[9px] font-bold text-zinc-500 uppercase">Inic</span>
              <input
                type="number"
                value={combatant.rolledInit}
                onChange={e => updateCombatantInit(combatant.instanceId, e.target.value)}
                className="w-10 bg-transparent text-center font-black text-lg text-red-400 focus:outline-none"
              />
              <span className="text-[9px] text-zinc-600">d20: {combatant.diceResult}</span>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950 text-sm font-bold text-zinc-500">
              {combatant.avatar ? (
                <img src={combatant.avatar} alt={`Avatar de ${combatant.name}`} className="h-full w-full object-cover" />
              ) : (
                combatant.name?.charAt(0)?.toUpperCase() || '?'
              )}
            </div>

            <div>
              <div className="flex items-center space-x-2">
              <h4 className="font-extrabold text-base">
                <button
                  type="button"
                  onClick={openCombatantSheet}
                  disabled={!canOpenCharacterSheet}
                  data-character-type={combatant.type}
                  className="combatant-name-link text-zinc-100 focus:outline-none focus-visible:underline disabled:cursor-default"
                  title={canOpenCharacterSheet ? `Abrir ficha de ${combatant.name}` : 'Esta ficha não pertence ao seu perfil'}
                >
                  {combatant.name}
                </button>
              </h4>
                {isActive && (
                  <span className="text-[10px] bg-red-600 text-white font-black px-2 py-0.5 rounded-full uppercase animate-pulse">
                    TURNO ATUAL
                  </span>
                )}
              </div>
              <div className="text-xs text-zinc-400 flex items-center gap-2 mt-0.5">
                <span
                  data-character-type={combatant.type}
                  className="combatant-type-badge text-[10px] px-1.5 py-0.2 rounded font-semibold"
                >
                  {combatant.type}
                </span>
                <span className="text-[10px] px-1.5 py-0.2 bg-blue-950 text-blue-300 rounded border border-blue-900 font-bold">
                  Def: {effectiveDefense}
                </span>
                <span className="text-[10px] px-1.5 py-0.2 bg-amber-950 text-amber-300 rounded border border-amber-900 font-bold">
                  Reações: {combatant.reactionsRemaining ?? 1}
                </span>
                <span className="text-[10px] px-1.5 py-0.2 bg-zinc-950 text-zinc-300 rounded border border-zinc-800 font-bold">
                  Deslocamento: {combatant.movement} m
                </span>
                {armorRules.physicalResistance > 0 && (
                  <span className="text-[10px] px-1.5 py-0.2 bg-sky-950 text-sky-300 rounded border border-sky-900 font-bold">
                    RD física: {armorRules.physicalResistance}
                  </span>
                )}
                {armorRules.vulnerable && (
                  <span className="text-[10px] px-1.5 py-0.2 bg-rose-950 text-rose-300 rounded border border-rose-900 font-bold">
                    Corrida vedada
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Centro: Barra de Vida (HP) e Magias / Recursos */}
          <div className="flex-1 max-w-md space-y-2">
            {/* Vida (HP) */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs">
                <span className="font-bold text-emerald-400 flex items-center gap-1">
                  <i className="fa-solid fa-heart text-[10px]"></i> Vida (HP)
                </span>
                <div className="flex items-center space-x-1 font-mono">
                  <input
                    type="number"
                    value={combatant.hpCurrent}
                    onChange={e => setHpDirect(combatant.instanceId, e.target.value)}
                    className="w-12 bg-zinc-950 border border-zinc-800 rounded text-center text-zinc-100 font-bold focus:outline-none focus:border-red-600 text-xs"
                  />
                  <span className="text-zinc-600 text-xs">/ {combatant.hpMax}</span>
                </div>
              </div>
                {(combatant.temporaryHp || 0) > 0 && (
                  <div className="text-[10px] font-bold text-cyan-300">PV temporários: {combatant.temporaryHp}</div>
                )}

              <div className="w-full bg-zinc-950 h-2.5 rounded-full overflow-hidden border border-zinc-800/80">
                <div className={`${hpBarColor} h-full transition-all duration-300`} style={{ width: `${hpPercent}%` }}></div>
              </div>

              <div className="flex items-center space-x-1 pt-0.5">
                <button onClick={() => alterHp(combatant.instanceId, -10)} className="px-1.5 py-0.5 bg-red-950 hover:bg-red-900 border border-red-800 text-red-300 text-[10px] font-bold rounded">-10</button>
                <button onClick={() => alterHp(combatant.instanceId, -5)} className="px-1.5 py-0.5 bg-red-950 hover:bg-red-900 border border-red-800 text-red-300 text-[10px] font-bold rounded">-5</button>
                <button onClick={() => alterHp(combatant.instanceId, -1)} className="px-1.5 py-0.5 bg-red-950 hover:bg-red-900 border border-red-800 text-red-300 text-[10px] font-bold rounded">-1</button>
                <span className="text-zinc-700 text-xs px-1">|</span>
                <button onClick={() => alterHp(combatant.instanceId, 1)} className="px-1.5 py-0.5 bg-emerald-950 hover:bg-emerald-900 border border-emerald-800 text-emerald-300 text-[10px] font-bold rounded">+1</button>
                <button onClick={() => alterHp(combatant.instanceId, 5)} className="px-1.5 py-0.5 bg-emerald-950 hover:bg-emerald-900 border border-emerald-800 text-emerald-300 text-[10px] font-bold rounded">+5</button>
                <button onClick={() => alterHp(combatant.instanceId, 10)} className="px-1.5 py-0.5 bg-emerald-950 hover:bg-emerald-900 border border-emerald-800 text-emerald-300 text-[10px] font-bold rounded">+10</button>
              </div>
            </div>

              {/* Pontos de Foco (PF) */}
              {maxRes > 0 && (
                <div className="space-y-1 pt-1 border-t border-zinc-800/50">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-purple-400 flex items-center gap-1">
                      <i className="fa-solid fa-bolt text-[10px]"></i> Pontos de Foco (PF)
                    </span>
                  <div className="flex items-center space-x-1 font-mono">
                    <input
                      type="number"
                      min="0"
                      max={maxRes}
                      value={curRes}
                      onChange={e => setResourceDirect(combatant.instanceId, e.target.value)}
                      className="w-10 bg-zinc-950 border border-zinc-800 rounded text-center text-purple-300 font-bold text-xs focus:outline-none focus:border-purple-600"
                    />
                    <span className="text-zinc-600 text-xs">/ {maxRes}</span>
                    <button onClick={() => alterResource(combatant.instanceId, -1)} className="px-1.5 py-0.2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[10px] rounded border border-zinc-700">-1</button>
                    <button onClick={() => alterResource(combatant.instanceId, 1)} className="px-1.5 py-0.2 bg-purple-950 hover:bg-purple-900 text-purple-300 text-[10px] rounded border border-purple-800">+1</button>
                  </div>
                </div>

                <div className="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden border border-zinc-800/80">
                  <div className="bg-purple-600 h-full transition-all duration-300" style={{ width: `${resPercent}%` }}></div>
                </div>
              </div>
            )}
          </div>

          {/* Lado Direito: Status / Condições */}
          <div className="flex flex-col items-start lg:items-end justify-center space-y-2">
            <div className="flex flex-wrap gap-1 max-w-[240px]">
              {combatant.conditions.map((cond) => {
                const legacyKey = String(cond)
                  .normalize('NFD')
                  .replace(/[\u0300-\u036f]/g, '')
                  .toLowerCase();
                const duration = combatant.conditionDurations?.[normalizeConditionName(cond)]
                  ?? combatant.conditionDurations?.[legacyKey];
                return (
                  <span
                    key={cond}
                    title={duration ? `Duração restante: ${duration} rodada(s)` : undefined}
                    className={`text-[10px] font-semibold border px-2 py-0.5 rounded-full flex items-center gap-1 ${getConditionColor(cond)}`}
                  >
                    {getCanonicalConditionName(cond)}
                    {duration && <span className="opacity-70">{duration}r</span>}
                    <button onClick={() => toggleCondition(combatant.instanceId, cond)} className="hover:text-white">
                      <i className="fa-solid fa-xmark"></i>
                    </button>
                  </span>
                );
              })}
            </div>
            {(combatant.activeEffects || []).length > 0 && (
              <div className="flex flex-wrap gap-1 max-w-[280px] justify-end">
                {combatant.activeEffects.map((effect) => (
                  <span
                    key={effect.id}
                    title={effect.description}
                    className={`text-[10px] font-semibold border px-2 py-0.5 rounded-full ${
                      effect.isNegative
                        ? 'bg-red-950 text-red-300 border-red-800'
                        : 'bg-emerald-950 text-emerald-300 border-emerald-800'
                    }`}
                  >
                    {effect.name}{typeof effect.remainingRounds === 'number' ? ` ${effect.remainingRounds}r` : ''}
                  </span>
                ))}
              </div>
            )}

            {canActiveCombatantAssist && (
              <div className="flex flex-wrap gap-1.5">
                {(combatant.conditions || []).includes('Caído') && !combatant.stabilized && !(combatant.conditions || []).includes('Morto') && (
                  <button
                    onClick={() => stabilizeCombatant(activeCombatant.instanceId, combatant.instanceId)}
                    className="text-[10px] font-bold px-2 py-1 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 hover:bg-emerald-900"
                  >
                    Medicina DT {20 + Math.max(0, (combatant.fallsThisCombat || 1) - 1) * 5}
                  </button>
                )}
                {(combatant.conditions || []).includes('Caído') && combatant.stabilized && (
                  <span className="text-[10px] font-bold px-2 py-1 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                    Estabilizado
                  </span>
                )}
                {(combatant.conditions || []).includes('Perturbado') && (
                  <button
                    onClick={() => calmCombatant(activeCombatant.instanceId, combatant.instanceId)}
                    className="text-[10px] font-bold px-2 py-1 rounded bg-purple-950 text-purple-300 border border-purple-800 hover:bg-purple-900"
                  >
                    Acalmar (Vontade DT 15)
                  </button>
                )}
                {(combatant.conditions || []).includes('Enlouquecido') && (
                  <button
                    onClick={() => calmMadness(activeCombatant.instanceId, combatant.instanceId)}
                    className="text-[10px] font-bold px-2 py-1 rounded bg-rose-950 text-rose-300 border border-rose-800 hover:bg-rose-900"
                  >
                    Diplomacia DT 20
                  </button>
                )}
                {(combatant.conditions || []).includes('Sangrando') && (
                  <button
                    onClick={() => stopBleeding(activeCombatant.instanceId, combatant.instanceId)}
                    className="text-[10px] font-bold px-2 py-1 rounded bg-red-950 text-red-300 border border-red-800 hover:bg-red-900"
                  >
                    Medicina DT 15
                  </button>
                )}
                {(combatant.conditions || []).includes('Queimando') && (
                  <button
                    onClick={() => extinguishFire(activeCombatant.instanceId, combatant.instanceId)}
                    className="text-[10px] font-bold px-2 py-1 rounded bg-orange-950 text-orange-300 border border-orange-800 hover:bg-orange-900"
                  >
                    Apagar fogo (AGI DT 12)
                  </button>
                )}
                {(combatant.conditions || []).includes('Inconsciente') && !(combatant.conditions || []).includes('Morto') && (
                  <button
                    onClick={() => wakeCombatant(activeCombatant.instanceId, combatant.instanceId)}
                    className="text-[10px] font-bold px-2 py-1 rounded bg-zinc-800 text-zinc-200 border border-zinc-600 hover:bg-zinc-700"
                  >
                    Acordar
                  </button>
                )}
              </div>
            )}

            <select
              value=""
              onChange={e => {
                if (e.target.value) toggleCondition(combatant.instanceId, e.target.value);
              }}
              className="bg-zinc-950 border border-zinc-800 text-zinc-400 text-[11px] rounded-lg px-2 py-1 focus:outline-none focus:border-red-600"
            >
              <option value="">+ Condição / Status</option>
              {ALL_CONDITIONS.map(cond => (
                <option key={cond.name} value={cond.name}>{cond.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Ações Rápidas Divididas em Categorias */}
        {isActive && (
        <div className="pt-3 border-t border-zinc-800/80 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* 1. Armas */}
          {combatant.weapons && combatant.weapons.length > 0 && (
            <div className="space-y-1.5 bg-zinc-950/40 p-2.5 rounded-xl border border-red-950/30">
              <span className="text-[10px] font-bold uppercase text-red-400 flex items-center gap-1.5">
                <i className="fa-solid fa-hand-fist"></i> Armas ({combatant.weapons.length})
              </span>
              <div className="space-y-1">
                {combatant.weapons.map((w, wIdx) => (
                  <button
                    key={wIdx}
                    disabled={cannotAct}
                    onClick={() => handleWeaponClick(wIdx)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 transition text-xs font-mono flex items-center justify-between group ${cannotAct ? 'opacity-40 cursor-not-allowed' : 'hover:border-red-600 hover:bg-zinc-800'}`}
                  >
                    <span className="min-w-0 flex-1 pr-2 text-zinc-300 group-hover:text-white">
                      <span className="block truncate">
                        <i className="fa-solid fa-hand-fist text-red-400 me-1.5"></i> {w.name} (+{w.hitBonus} | {w.dice}{w.baseDamage ? `+${w.baseDamage}` : ''})
                      </span>
                      {(w.condition || w.elementalDamageType || w.buffEffectId) && (
                        <span className="block truncate text-[9px] font-sans text-amber-400">
                          <i className="fa-solid fa-sparkles me-1"></i>Efeito ao acertar
                        </span>
                      )}
                    </span>
                    <span className="text-[10px] font-bold uppercase text-red-400 bg-red-950/80 px-2 py-0.5 rounded border border-red-800/50 group-hover:bg-red-600 group-hover:text-white transition shrink-0">
                      Atacar <i className="fa-solid fa-dice-d20 ms-1"></i>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 2. Magias */}
          {spells.length > 0 && (
            <div className="space-y-1.5 bg-zinc-950/40 p-2.5 rounded-xl border border-purple-950/30">
              <span className="text-[10px] font-bold uppercase text-purple-400 flex items-center gap-1.5">
                <i className="fa-solid fa-wand-magic-sparkles"></i> Magias ({combatant.spells.length})
              </span>
              <div className="space-y-1">
                {spells.map(({ spell: s, index: sIdx }) => {
                  const spellId = s.id || normalizeEffectName(s.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
                  const isHeal = s.spellType === 'heal';
                  const isBuff = s.spellType === 'buff';
                  const typeLabel = isHeal ? 'Cura' : (isBuff ? 'Efeito' : (s.spellType === 'effect' ? 'Efeito' : 'Ataque'));
                  const badgeColor = isHeal
                    ? 'text-emerald-400 bg-emerald-950/80 border-emerald-800/50'
                    : (isBuff ? 'text-amber-400 bg-amber-950/80 border-amber-800/50' : 'text-purple-400 bg-purple-950/80 border-purple-800/50');
                  const spellCost = combatant.freeNextSpell ? 0 : (s.cost ?? 1);
                  const longRestAbilityUsed = spellId === 'forma-selvagem'
                    && (combatant.longRestAbilitiesUsed || []).includes('forma-selvagem');
                  const spellDisabled = cannotAct || isSilenced || longRestAbilityUsed;

                  return (
                    <button
                      key={sIdx}
                      disabled={spellDisabled}
                      onClick={() => handleSpellClick(sIdx)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 transition text-xs font-mono flex items-center justify-between group ${spellDisabled ? 'opacity-40 cursor-not-allowed' : 'hover:border-purple-600 hover:bg-zinc-800'}`}
                    >
                      <span className="truncate pr-2 text-zinc-300 group-hover:text-white">
                        <i className="fa-solid fa-wand-magic-sparkles text-purple-400 me-1.5"></i> {s.name}
                        <span className="text-[10px] text-zinc-500 ms-1">({typeLabel} | {isBuff ? s.desc : s.dice} | {spellCost} PF)</span>
                      </span>
                      <span className={`text-[10px] font-bold uppercase ${badgeColor} px-2 py-0.5 rounded border group-hover:bg-purple-600 group-hover:text-white transition shrink-0`}>
                        {longRestAbilityUsed ? 'Descanso longo' : (isBuff ? 'Ativar' : 'Conjurar')} <i className="fa-solid fa-sparkles ms-1"></i>
                      </span>
                    </button>
                  );
                })}
              </div>
              {combatant.freeNextSpell && (
                <p className="rounded border border-emerald-800 bg-emerald-950/70 px-2 py-1 text-[10px] font-bold text-emerald-300">
                  Magia Inata ativa: a próxima magia não custa PF.
                </p>
              )}
            </div>
          )}

          {/* 3. Consumíveis */}
          {combatant.consumables && combatant.consumables.length > 0 && (
            <div className="space-y-1.5 bg-zinc-950/40 p-2.5 rounded-xl border border-emerald-950/30">
              <span className="text-[10px] font-bold uppercase text-emerald-400 flex items-center gap-1.5">
                <i className="fa-solid fa-flask"></i> Consumíveis ({combatant.consumables.length})
              </span>
              <div className="space-y-1">
                {combatant.consumables.map((item, iIdx) => {
                  const isDepleted = (item.quantity ?? 1) <= 0;
                  const effectTag = item.effectType === 'cure_condition' 
                    ? (item.conditionTarget || 'Status') 
                    : (item.effectType === 'mana' ? `+${item.value}M` : `+${item.value}PV`);

                  return (
                    <button
                      key={iIdx}
                      disabled={isDepleted || cannotAct}
                      onClick={() => handleConsumableClick(iIdx)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 transition text-xs font-mono flex items-center justify-between group ${
                        isDepleted || cannotAct ? 'opacity-40 cursor-not-allowed' : 'hover:border-emerald-600 hover:bg-zinc-800'
                      }`}
                    >
                      <span className="truncate pr-2 text-zinc-300 group-hover:text-white flex items-center gap-1.5">
                        <i className="fa-solid fa-flask text-emerald-400"></i>
                        <span className="text-amber-400 font-bold text-[10px] bg-amber-950/80 px-1 rounded">x{item.quantity ?? 1}</span>
                        <span>{item.name}</span>
                        <span className="text-[10px] text-zinc-500">({effectTag})</span>
                      </span>
                      <span className={`text-[10px] font-bold uppercase text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800/50 ${isDepleted ? '' : 'group-hover:bg-emerald-600 group-hover:text-white'} transition shrink-0`}>
                        {isDepleted ? 'Esgotado' : 'Usar'} <i className="fa-solid fa-check ms-1"></i>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. Habilidades */}
          {skillLines.length > 0 && (
            <div className="space-y-1.5 bg-zinc-950/40 p-2.5 rounded-xl border border-amber-950/30">
              <span className="text-[10px] font-bold uppercase text-amber-400 flex items-center gap-1.5">
                <i className="fa-solid fa-bolt"></i> Habilidades
              </span>
              <div className="space-y-1">
                {skillLines.map((line, lIdx) => (
                  <button
                    key={lIdx}
                    disabled={cannotAct}
                    onClick={() => rollCombatAction(combatant.instanceId, line)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 transition text-xs font-mono flex items-center justify-between group ${cannotAct ? 'opacity-40 cursor-not-allowed' : 'hover:border-amber-600 hover:bg-zinc-800'}`}
                  >
                    <span className="truncate pr-2 text-zinc-300 group-hover:text-white">
                      <i className="fa-solid fa-bolt text-amber-400 me-1.5"></i> {line}
                    </span>
                    <span className="text-[10px] font-bold uppercase text-amber-400 bg-amber-950/80 px-2 py-0.5 rounded border border-amber-800/50 group-hover:bg-amber-600 group-hover:text-white transition shrink-0">
                      Usar <i className="fa-solid fa-bolt ms-1"></i>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        )}
      </div>
    </div>
  );
}
