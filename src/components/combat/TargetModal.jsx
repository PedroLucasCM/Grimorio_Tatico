import React, { useEffect, useState } from 'react';
import { useCombat } from '../../context/CombatContext.jsx';
import { getCanonicalConditionName, getConditionColor, normalizeConditionName } from '../../constants/conditions.js';
import { isSkillTrained } from '../../constants/rules.js';

function isRangedWeapon(weapon) {
  const range = String(weapon.range || weapon.rangeType || '').toLowerCase();
  const name = String(weapon.name || '').toLowerCase();
  return ['ranged', 'distancia', 'distância', 'longa'].some((value) => range.includes(value))
    || /arco|besta|fund[aã]o|arma de fogo/.test(name);
}

function getCounterWeapons(combatant) {
  const meleeWeapons = (combatant.weapons || [])
    .map((weapon, index) => ({ weapon, index }))
    .filter(({ weapon }) => !isRangedWeapon(weapon));
  return meleeWeapons.length > 0
    ? meleeWeapons
    : [{
        weapon: {
          name: 'Punho Desarmado',
          attr: 'FOR',
          hitBonus: 0,
          dice: '1d2',
          baseDamage: 0,
          type: 'contundente',
        },
        index: -1,
      }];
}

function canCounterattack(combatant, attackerId) {
  const conditions = (combatant.conditions || []).map(normalizeConditionName);
  const cannotReact = ['caido', 'paralisia', 'petrificacao', 'inconsciente', 'enlouquecido', 'morto', 'atordoado'];
  const unprepared = ['desprevenido', 'surpreso', 'surpreendido', 'surpresa'];
  return combatant.hpCurrent > 0
    && isSkillTrained(combatant, 'luta')
    && combatant.instanceId !== attackerId
    && (combatant.reactionsRemaining ?? 1) > 0
    && !conditions.some((condition) => cannotReact.includes(condition) || unprepared.includes(condition));
}

export default function TargetModal() {
  const { combat, pendingAction, closeTargetModal, executePendingAction } = useCombat();
  const [extraEffort, setExtraEffort] = useState(false);
  const [forceMagic, setForceMagic] = useState(false);
  const [buffMode, setBuffMode] = useState('strengthen');
  const [smokeTargetIds, setSmokeTargetIds] = useState([]);
  const [skillDc, setSkillDc] = useState('');
  const [activeDefense, setActiveDefense] = useState('none');
  const [counterTargetId, setCounterTargetId] = useState(null);
  const [counterWeaponIndex, setCounterWeaponIndex] = useState(null);

  useEffect(() => {
    if (!pendingAction) return;
    setExtraEffort(false);
    setForceMagic(false);
    setBuffMode('strengthen');
    setSmokeTargetIds([]);
    setSkillDc('');
    setActiveDefense('none');
    setCounterTargetId(null);
    setCounterWeaponIndex(null);
  }, [pendingAction]);

  if (!pendingAction) return null;

  const { type, actor, weapon, spell, item } = pendingAction;
  const spellId = String(spell?.id || spell?.name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const isConditionCureSpell = type === 'spell'
    && (spell.id === 'toque-purificador' || spell.name === 'Toque Purificador');
  const isCombatAbility = type === 'spell' && spell.isCombatAbility === true;
  const isBuff = type === 'spell' && spell.spellType === 'buff';
  const isSelfOnlyBuff = ['furia', 'forma-selvagem', 'camuflagem-sombria'].includes(spellId);
  const isEquilibriumBuff = spellId === 'equilibrio-primordial';
  const isSmokeBuff = spellId === 'fumaca-encobridora';
  const isCamouflageBuff = spellId === 'camuflagem-sombria';
  let title = "Selecionar Alvo";
  let description = "";
  let isBeneficial = false;
  let isGroupAllowed = false;

  if (type === 'weapon') {
    let attrKey = 'FOR';
    const rawAttr = (weapon.attr || weapon.atributo || '').toUpperCase();
    if (rawAttr.includes('AGI') || rawAttr.includes('DES')) attrKey = 'AGI';
    else if (rawAttr.includes('INT')) attrKey = 'INT';
    else if (rawAttr.includes('PRE') || rawAttr.includes('SAB')) attrKey = 'PRE';
    else if (rawAttr.includes('VIG') || rawAttr.includes('CON')) attrKey = 'VIG';
    else {
      const wName = (weapon.name || '').toLowerCase();
      if (wName.includes('arco') || wName.includes('rapieira') || wName.includes('adaga') || wName.includes('katana') || wName.includes('faca')) {
        attrKey = 'AGI';
      }
    }
    const attrVal = actor.attributes?.[attrKey.toLowerCase()] ?? 1;
    const diceInfo = attrVal === 0 ? '2d20 (menor)' : `${attrVal}d20 (maior)`;

    title = `⚔️ Ataque com ${weapon.name}`;
    description = `${actor.name} atacará com ${weapon.name} usando ${attrKey} [${diceInfo}] (+${weapon.hitBonus || 0} bônus) contra a Defesa do alvo. Dano: ${weapon.dice}${weapon.baseDamage ? '+' + weapon.baseDamage : ''}.`;
  } else if (type === 'spell') {
    const isHeal = spell.spellType === 'heal';
    isBeneficial = isHeal || (isBuff && !isSmokeBuff && (!isEquilibriumBuff || buffMode === 'strengthen'));
    isGroupAllowed = (isHeal && !isConditionCureSpell) || isSmokeBuff;
    title = isCombatAbility
      ? `⚡ Usar Habilidade: ${spell.name}`
      : isConditionCureSpell
      ? `✨ Purificar condição: ${spell.name}`
      : (isHeal ? `✨ Canalizar Cura: ${spell.name}` : (isBuff ? `✨ Ativar Efeito: ${spell.name}` : `🔮 Conjurar Magia: ${spell.name}`));
    description = isCombatAbility
      ? `${spell.desc} (Custo: ${spell.cost ?? 1} PF).`
      : isConditionCureSpell
      ? `${actor.name} removerá uma condição negativa simples do alvo e restaurará 1 PF.`
      : isBuff
        ? `${actor.name} ativará ${spell.name}: ${spell.desc} (Custo: ${actor.freeNextSpell ? 0 : (spell.cost ?? 1)} PF).`
        : `${actor.name} conjurará ${spell.name} (${isHeal ? 'Cura' : 'Dano'}: ${spell.dice}${spell.baseDamage ? '+' + spell.baseDamage : ''} | Custo: ${actor.freeNextSpell ? 0 : (spell.cost ?? 1)} PF).`;
  } else if (type === 'item') {
    const isOffensive = item.effectType === 'damage' || item.effectType === 'drain_pf' || item.effectType === 'inflict_condition';
    isBeneficial = !isOffensive;
    isGroupAllowed = item.name.includes('Máxima') || item.name.includes('Máximo') || item.name.includes('Grande') || item.name === 'Tenda' || item.effectType === 'heal_area' || item.effectType === 'mana_area' || item.effectType === 'full_restore_area' || item.effectType === 'camp_rest';
    title = `🧪 Usar Consumível: ${item.name}`;
    description = `${actor.name} usará ${item.name} (Restam: ${item.quantity}).`;
  }

  const allCombatants = combat.combatants;
  const counterTarget = allCombatants.find((combatant) => combatant.instanceId === counterTargetId);
  const counterWeapons = counterTarget ? getCounterWeapons(counterTarget) : [];
  const actionOptions = {
    extraEffort,
    forceMagic,
    buffMode,
    smokeTargetIds,
    skillDc: skillDc === '' ? null : Number(skillDc),
    activeDefense,
    counterWeaponIndex,
  };
  const targetCombatants = type !== 'spell'
    ? allCombatants
      : isSelfOnlyBuff
        ? allCombatants.filter((combatant) => combatant.instanceId === actor.instanceId)
        : isCombatAbility && spell.spellType === 'damage'
          ? allCombatants.filter((combatant) => combatant.instanceId !== actor.instanceId)
    : isSmokeBuff
      ? allCombatants.filter((combatant) => actor.type === 'Jogador'
        ? combatant.type !== 'Jogador'
        : combatant.type === 'Jogador')
      : isBeneficial
        ? allCombatants.filter((combatant) => actor.type === 'Jogador'
          ? combatant.type === 'Jogador'
          : combatant.type !== 'Jogador')
        : allCombatants.filter((combatant) => actor.type === 'Jogador'
          ? combatant.type !== 'Jogador'
          : combatant.type === 'Jogador');

  return (
    <div className="fixed inset-0 bg-zinc-950/95 z-50 flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-800 w-full max-w-md rounded-2xl p-5 shadow-2xl space-y-4 animate-fade-in max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
          <h3 className="font-bold text-sm text-zinc-100 flex items-center gap-2">
            {title}
          </h3>
          <button onClick={closeTargetModal} className="text-zinc-500 hover:text-white p-1">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <p className="text-xs text-zinc-400 leading-relaxed">
          {description}
        </p>

        {/* MODIFICADORES TÁTICOS DO LIVRO */}
        {(type === 'weapon' || (type === 'spell' && !isConditionCureSpell && !isBuff)) && (
          <div className="p-2.5 rounded-xl bg-zinc-950/70 border border-zinc-800 space-y-2">
            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
              Opções de Ação (Regras Oficiais)
            </span>
            <div className="flex flex-wrap gap-3 text-xs">
              <label className="flex items-center gap-1.5 cursor-pointer text-zinc-300">
                <input
                  type="checkbox"
                  checked={extraEffort}
                  disabled={(actor.resourceCurrent ?? 0) < 1}
                  onChange={e => setExtraEffort(e.target.checked)}
                  className="rounded border-zinc-700 bg-zinc-900 text-purple-600 focus:ring-purple-600"
                />
                <span title="Livro p. 7: Gasta 1 PF para somar +1d20 no teste">
                  Esforço Extra <span className="text-purple-400 font-mono text-[10px]">(1 PF: +1d20)</span>
                </span>
              </label>

              {type === 'spell' && spell.spellType === 'damage' && !isCombatAbility && (
                <label className="flex items-center gap-1.5 cursor-pointer text-zinc-300">
                  <input
                    type="checkbox"
                    checked={forceMagic}
                    disabled={(actor.humanityCurrent ?? actor.humanityMax ?? 20) < 1}
                    onChange={e => setForceMagic(e.target.checked)}
                    className="rounded border-zinc-700 bg-zinc-900 text-pink-600 focus:ring-pink-600"
                  />
                  <span title="Livro p. 44: Sacrifica 1 ponto de Humanidade para adicionar +1 dado de efeito">
                    Forçar Magia <span className="text-pink-400 font-mono text-[10px]">(-1 Hum: +1 Dado)</span>
                  </span>
                </label>
              )}
            </div>

            {!isBeneficial && !isCombatAbility && (
              <div className="pt-1.5 border-t border-zinc-800/80 flex items-center justify-between text-xs">
                <span className="text-[11px] text-zinc-400">Reação de Defesa:</span>
                <select
                  value={activeDefense}
                  onChange={e => {
                    setActiveDefense(e.target.value);
                    setCounterTargetId(null);
                    setCounterWeaponIndex(null);
                  }}
                  className="bg-zinc-900 border border-zinc-800 text-zinc-300 rounded px-2 py-0.5 text-[11px] focus:outline-none"
                >
                  <option value="none">Passiva (Padrão)</option>
                  <option value="esquiva">Esquivar (gasta Reação; +Reflexos na Defesa)</option>
                  <option value="bloqueio">Bloquear (gasta Reação; requer proteção/escudo)</option>
                  <option
                    value="counterattack"
                    disabled={type !== 'weapon' || isRangedWeapon(weapon)}
                  >
                    Contra-atacar (gasta Reação; exige Luta)
                  </option>
                </select>
              </div>
            )}
          </div>
        )}

        {isEquilibriumBuff && (
          <label className="flex items-center justify-between gap-3 rounded-xl border border-amber-800/60 bg-amber-950/30 p-2.5 text-xs text-amber-100">
            Efeito
            <select
              value={buffMode}
              onChange={(event) => setBuffMode(event.target.value)}
              className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-200"
            >
              <option value="strengthen">Fortalecer aliado</option>
              <option value="weaken">Enfraquecer inimigo</option>
            </select>
          </label>
        )}

        {isCamouflageBuff && (
          <div className="space-y-2 rounded-xl border border-emerald-800/60 bg-emerald-950/30 p-3">
            <label className="flex items-center justify-between gap-3 text-xs text-emerald-100">
              DT de Furtividade definida pelo mestre
              <input
                type="number"
                min="0"
                value={skillDc}
                onChange={(event) => setSkillDc(event.target.value)}
                className="w-20 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-right text-zinc-200"
              />
            </label>
            <button
              disabled={skillDc === '' || !Number.isFinite(Number(skillDc))}
              onClick={() => executePendingAction(actor.instanceId, false, actionOptions)}
              className="w-full rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Rolar Furtividade e tentar se esconder
            </button>
          </div>
        )}

        {/* Em Si Mesmo */}
        {isBeneficial && !isCamouflageBuff && (
          <div className="p-2.5 rounded-xl bg-purple-950/30 border border-purple-800/50 flex justify-between items-center">
            <div>
              <span className="block text-xs font-bold text-purple-300">Em Si Mesmo ({actor.name})</span>
              <span className="text-[10px] text-zinc-400">HP: {actor.hpCurrent}/{actor.hpMax} | Magias: {actor.resourceCurrent}/{actor.resourceMax}</span>
            </div>
            <button
              onClick={() => executePendingAction(actor.instanceId, false, actionOptions)}
              className="px-3 py-1 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-lg transition shadow"
            >
              Aplicar em Si
            </button>
          </div>
        )}

        {/* Todos os Aliados */}
        {isGroupAllowed && (
          <button
            disabled={isSmokeBuff && smokeTargetIds.length === 0}
            onClick={() => executePendingAction(null, true, actionOptions)}
            className={`w-full p-2.5 rounded-xl bg-blue-950/40 border border-blue-800/60 hover:bg-blue-900/60 text-blue-300 hover:text-white transition flex justify-between items-center text-xs font-bold ${isSmokeBuff && smokeTargetIds.length === 0 ? 'opacity-40 cursor-not-allowed' : ''}`}
          >
            <span><i className="fa-solid fa-users me-1.5"></i>{isSmokeBuff ? `Aplicar fumaça aos ${smokeTargetIds.length} inimigos selecionados` : 'Aplicar em Todos os Aliados / Grupo'}</span>
            <span className="text-[10px] bg-blue-900 px-2 py-0.5 rounded">Em Área <i className="fa-solid fa-arrow-right ms-1"></i></span>
          </button>
        )}

        {/* Lista de Alvos */}
        {!isCamouflageBuff && <div className="space-y-2">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            {isSmokeBuff
              ? 'Marque os inimigos que estão dentro do raio de 3m da fumaça:'
              : (isBeneficial ? 'Ou escolha um Aliado / Combatente:' : 'Escolha o Inimigo / Alvo:')}
          </span>
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {targetCombatants.map(t => {
              const isSelf = t.instanceId === actor.instanceId;
              const isSmokeSelected = smokeTargetIds.includes(t.instanceId);
              const hpPct = Math.round((t.hpCurrent / t.hpMax) * 100);
              return (
                <button
                  key={t.instanceId}
                  aria-pressed={isSmokeBuff ? isSmokeSelected : undefined}
                  onClick={() => {
                    if (isSmokeBuff) {
                      setSmokeTargetIds((current) => current.includes(t.instanceId)
                        ? current.filter((id) => id !== t.instanceId)
                        : [...current, t.instanceId]);
                    } else if (activeDefense === 'counterattack') {
                      setCounterTargetId(t.instanceId);
                      setCounterWeaponIndex(getCounterWeapons(t)[0]?.index ?? null);
                    } else {
                      executePendingAction(t.instanceId, false, actionOptions);
                    }
                  }}
                  className={`w-full text-left p-2.5 rounded-xl bg-zinc-950 border transition flex justify-between items-center group ${
                    isSmokeSelected
                      ? 'border-amber-500 bg-amber-950/40'
                      : 'border-zinc-800 hover:border-red-600 hover:bg-zinc-800/80'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-xs text-zinc-200 group-hover:text-white">{t.name}</span>
                      <span className="text-[9px] px-1 py-0.2 rounded bg-zinc-800 text-zinc-400">{t.type}</span>
                      {isSelf && <span className="text-[9px] px-1 py-0.2 rounded bg-purple-900 text-purple-200 font-bold">Você</span>}
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-0.5 flex items-center gap-2">
                      <span className={hpPct < 30 ? 'text-red-400 font-bold' : (hpPct < 60 ? 'text-amber-400' : 'text-emerald-400')}>
                        HP: {t.hpCurrent}/{t.hpMax}
                      </span>
                      <span>Def: {(t.defense ?? 10)
                        + (t.activeEffects || []).reduce((total, effect) => total + (effect.defenseBonus || 0), 0)
                        - ((t.conditions || []).some((condition) => normalizeConditionName(condition) === 'atordoado') ? 5 : 0)}</span>
                      <span>Reações: {t.reactionsRemaining ?? 1}</span>
                    </div>
                    {t.conditions && t.conditions.length > 0 && (
                      <div className="flex gap-1 mt-1">
                        {t.conditions.map(c => (
                          <span key={c} className={`text-[8px] px-1 rounded ${getConditionColor(c)}`}>{getCanonicalConditionName(c)}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="text-xs font-bold text-red-400 bg-red-950/80 border border-red-800/60 px-2.5 py-1 rounded-lg group-hover:bg-red-600 group-hover:text-white transition">
                    {isSmokeBuff ? (isSmokeSelected ? 'Selecionado' : 'Marcar') : (activeDefense === 'counterattack' ? 'Escolher' : 'Selecionar')} <i className="fa-solid fa-crosshairs ms-1"></i>
                  </span>
                </button>
              );
            })}
          </div>
        </div>}

        {activeDefense === 'counterattack' && counterTarget && (
          <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-800/60 space-y-2">
            <p className="text-xs text-amber-200">
              {counterTarget.name}: se o ataque corpo a corpo errar, sua reação fará um ataque imediato; se acertar, a reação é gasta sem contra-ataque.
            </p>
            {canCounterattack(counterTarget, actor.instanceId) ? (
              <>
                <label className="flex items-center justify-between gap-3 text-xs text-zinc-300">
                  Arma corpo a corpo
                  <select
                    value={counterWeaponIndex ?? ''}
                    onChange={e => setCounterWeaponIndex(Number(e.target.value))}
                    className="bg-zinc-900 border border-zinc-700 text-zinc-200 rounded px-2 py-1"
                  >
                    {counterWeapons.map(({ weapon: counterWeapon, index }) => (
                      <option key={index} value={index}>{counterWeapon.name}</option>
                    ))}
                  </select>
                </label>
                <button
                  onClick={() => executePendingAction(counterTarget.instanceId, false, { ...actionOptions, counterWeaponIndex })}
                  className="w-full px-3 py-2 bg-amber-700 hover:bg-amber-600 text-white font-bold text-xs rounded-lg"
                >
                  Resolver ataque e contra-ataque
                </button>
              </>
            ) : (
              <p className="text-xs text-red-300">
                {counterTarget.instanceId === actor.instanceId
                  ? 'O contra-ataque só pode ser feito contra o atacante, não contra si mesmo.'
                  : 'Não pode contra-atacar: precisa estar apto a reagir, ter Reação disponível e ser treinado em Luta.'}
              </p>
            )}
          </div>
        )}

        <div className="pt-3 border-t border-zinc-800 flex justify-between items-center">
          <button
            onClick={() => executePendingAction(null, false, actionOptions)}
            className="text-xs text-zinc-500 hover:text-zinc-300 underline"
          >
            Executar sem Alvo Definido
          </button>
          <button
            onClick={closeTargetModal}
            className="px-3.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold rounded-lg transition"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}
