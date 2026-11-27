import { state, saveData, generateId } from '../state.js';
import { showToast } from '../ui.js';
import { addFeedEvent } from '../feed.js';
import { renderCombatSetupRoster, renderActiveCombat } from './combat-ui.js';

/**
 * =========================================================================
 * ESTADO DO COMBATE & MUTAÇÕES DE COMBATENTES
 * =========================================================================
 * Gerencia ciclo de vida do combate (iniciar, encerrar, avançar turnos),
 * seleção de combatentes no roster, e alterações diretas de HP, mana/recursos,
 * iniciativa e condições/status.
 */

/**
 * Retorna classes CSS de cores para badges de condições de acordo com o status.
 */
export function getCondColor(name) {
  const map = {
    'Sangrando': 'bg-red-950 text-red-400 border-red-800',
    'Envenenado': 'bg-emerald-950 text-emerald-400 border-emerald-800',
    'Cego': 'bg-zinc-800 text-zinc-300 border-zinc-600',
    'Tonto': 'bg-yellow-950 text-yellow-400 border-yellow-800',
    'Paralisado': 'bg-blue-950 text-blue-400 border-blue-800',
    'Silenciado': 'bg-indigo-950 text-indigo-400 border-indigo-800',
    'Petrificado': 'bg-stone-800 text-stone-300 border-stone-600',
    'Queimando': 'bg-orange-950 text-orange-400 border-orange-800',
    'Inconsciente': 'bg-zinc-800 text-zinc-400 border-zinc-700',
    'Caído': 'bg-amber-950 text-amber-400 border-amber-800',
    'Atordoado': 'bg-purple-950 text-purple-400 border-purple-800',
    'Amedrontado': 'bg-rose-950 text-rose-400 border-rose-800'
  };
  return map[name] || 'bg-zinc-800 text-zinc-300 border-zinc-700';
}

/**
 * Altera os Pontos de Vida (HP) de um combatente com verificação de nocaute.
 */
export function alterHp(instanceId, delta) {
  const c = state.combat.combatants.find(i => i.instanceId === instanceId);
  if (!c) return;

  c.hpCurrent = Math.max(0, Math.min(c.hpMax, c.hpCurrent + delta));
  
  if (c.hpCurrent === 0 && !c.conditions.includes('Inconsciente')) {
    c.conditions.push('Inconsciente');
    addFeedEvent({
      type: 'condition',
      title: `💀 ${c.name} caiu inconsciente!`,
      badge: 'Inconsciente',
      badgeColor: 'bg-zinc-800 text-zinc-300 border-zinc-700',
      detail: `Os Pontos de Vida de **${c.name}** chegaram a 0.`
    });
  } else if (c.hpCurrent > 0 && c.conditions.includes('Inconsciente')) {
    c.conditions = c.conditions.filter(item => item !== 'Inconsciente');
  }

  saveData();
  renderActiveCombat();
}

/**
 * Define diretamente o valor numérico do HP de um combatente.
 */
export function setHpDirect(instanceId, value) {
  const c = state.combat.combatants.find(i => i.instanceId === instanceId);
  if (!c) return;
  const val = parseInt(value);
  c.hpCurrent = isNaN(val) ? 0 : Math.max(0, Math.min(c.hpMax, val));
  saveData();
  renderActiveCombat();
}

/**
 * Altera os usos de magia ou recurso especial de um combatente.
 */
export function alterResource(instanceId, delta) {
  const c = state.combat.combatants.find(i => i.instanceId === instanceId);
  if (!c) return;

  const maxRes = c.resourceMax || 5;
  c.resourceCurrent = Math.max(0, Math.min(maxRes, (c.resourceCurrent ?? maxRes) + delta));
  saveData();
  renderActiveCombat();
}

/**
 * Define diretamente o valor de magia/recurso de um combatente.
 */
export function setResourceDirect(instanceId, value) {
  const c = state.combat.combatants.find(i => i.instanceId === instanceId);
  if (!c) return;
  const maxRes = c.resourceMax || 5;
  const val = parseInt(value);
  c.resourceCurrent = isNaN(val) ? 0 : Math.max(0, Math.min(maxRes, val));
  saveData();
  renderActiveCombat();
}

/**
 * Atualiza o valor de iniciativa rolado manualmente e reordena a lista.
 */
export function updateCombatantInit(instanceId, value) {
  const c = state.combat.combatants.find(i => i.instanceId === instanceId);
  if (!c) return;
  c.rolledInit = parseInt(value) || 0;
  
  state.combat.combatants.sort((a, b) => b.rolledInit - a.rolledInit);
  saveData();
  renderActiveCombat();
}

/**
 * Adiciona uma condição a partir de um elemento <select>.
 */
export function addConditionFromSelect(instanceId, selectElem) {
  const condName = selectElem.value;
  if (!condName) return;

  toggleCondition(instanceId, condName);
  selectElem.value = '';
}

/**
 * Alterna (adiciona ou remove) uma condição/status de um combatente.
 */
export function toggleCondition(instanceId, condName) {
  const c = state.combat.combatants.find(i => i.instanceId === instanceId);
  if (!c) return;

  const wasPresent = c.conditions.includes(condName);
  if (wasPresent) {
    c.conditions = c.conditions.filter(item => item !== condName);
  } else {
    c.conditions.push(condName);
  }
  addFeedEvent({
    type: 'condition',
    title: `Status: ${c.name}`,
    badge: condName,
    badgeColor: getCondColor(condName),
    detail: `${!wasPresent ? 'Recebeu' : 'Removeu'} a condição **${condName}**.`
  });

  saveData();
  renderActiveCombat();
}

/**
 * Alterna a seleção de um personagem para entrar no combate.
 */
export function toggleSelectForCombat(id) {
  if (state.selectedForCombat.includes(id)) {
    state.selectedForCombat = state.selectedForCombat.filter(i => i !== id);
  } else {
    state.selectedForCombat.push(id);
  }
  saveData();
  renderCombatSetupRoster();
}

/**
 * Seleciona ou desmarca todos os personagens para o combate.
 */
export function selectAllForCombat(select) {
  if (select) {
    state.selectedForCombat = state.characters.map(c => c.id);
  } else {
    state.selectedForCombat = [];
  }
  saveData();
  renderCombatSetupRoster();
}

/**
 * Inicia o combate, rola iniciativas com base em d20 + bônus e ordena os combatentes.
 */
export function startCombat() {
  if (state.selectedForCombat.length === 0) {
    showToast("Selecione pelo menos 1 personagem para o combate!", "error");
    return;
  }

  const combatants = [];

  state.selectedForCombat.forEach(id => {
    const template = state.characters.find(c => c.id === id);
    if (!template) return;

    const d20 = Math.floor(Math.random() * 20) + 1;
    const totalInit = d20 + (template.initBonus || 0);

    combatants.push({
      id: template.id,
      instanceId: generateId(),
      name: template.name,
      type: template.type,
      hpMax: template.hpMax,
      hpCurrent: template.hpMax,
      defense: template.defense ?? 10,
      initBonus: template.initBonus,
      resourceMax: template.resourceMax ?? 5,
      resourceCurrent: template.resourceMax ?? 5,
      attributes: template.attributes,
      rolledInit: totalInit,
      diceResult: d20,
      conditions: [],
      notes: template.notes,
      weapons: Array.isArray(template.weapons) ? JSON.parse(JSON.stringify(template.weapons)) : [],
      spells: Array.isArray(template.spells) 
        ? JSON.parse(JSON.stringify(template.spells)) 
        : (typeof template.spells === 'string' && template.spells.trim() !== '' ? [{ name: template.spells.trim(), spellType: 'damage', hitBonus: 0, dice: '2d8', baseDamage: 0, cost: 1, condition: '' }] : []),
      consumables: Array.isArray(template.consumables) ? JSON.parse(JSON.stringify(template.consumables)) : [],
      skills: template.skills || ''
    });
  });

  combatants.sort((a, b) => {
    if (b.rolledInit !== a.rolledInit) {
      return b.rolledInit - a.rolledInit;
    }
    const desA = a.attributes?.des ?? a.attributes?.agi ?? 10;
    const desB = b.attributes?.des ?? b.attributes?.agi ?? 10;
    return desB - desA;
  });

  state.combat = {
    active: true,
    round: 1,
    turnIndex: 0,
    combatants: combatants
  };

  saveData();
  renderActiveCombat();
  showToast("Iniciativa rolada! Combate iniciado.");
  addFeedEvent({
    type: 'turn',
    title: 'Combate Iniciado',
    detail: `Iniciativa rolada para ${combatants.length} combatentes. 1ª Rodada iniciada! Primeiro a agir: **${combatants[0].name}** (Iniciativa: ${combatants[0].rolledInit}).`,
    badge: 'Início',
    badgeColor: 'bg-red-950 text-red-400 border-red-800'
  });
}

/**
 * Encerra o combate ativo e limpa os combatentes após confirmação.
 */
export function endCombat() {
  if (confirm("Encerrar o combate atual? O estado do combate será apagado.")) {
    state.combat = {
      active: false,
      round: 1,
      turnIndex: 0,
      combatants: []
    };
    saveData();
    renderActiveCombat();
    showToast("Combate encerrado.");
    addFeedEvent({
      type: 'turn',
      title: 'Combate Finalizado',
      detail: 'O encontro de combate foi finalizado pelo mestre.',
      badge: 'Fim',
      badgeColor: 'bg-zinc-800 text-zinc-400 border-zinc-700'
    });
  }
}

/**
 * Avança para o próximo turno do combatente na rodada ou inicia uma nova rodada.
 */
export function nextTurn() {
  if (!state.combat.active || state.combat.combatants.length === 0) return;

  state.combat.turnIndex++;
  if (state.combat.turnIndex >= state.combat.combatants.length) {
    state.combat.turnIndex = 0;
    state.combat.round++;
    showToast(`Nova Rodada: Rodada ${state.combat.round}!`);
    addFeedEvent({
      type: 'turn',
      title: `Nova Rodada: Rodada ${state.combat.round}`,
      detail: `Iniciando a rodada ${state.combat.round} do combate.`,
      badge: `Rodada ${state.combat.round}`,
      badgeColor: 'bg-red-950 text-red-400 border-red-800'
    });

    // Alerta de sangramento e envenenamento aos afetados na nova rodada
    state.combat.combatants.forEach(c => {
      if (c.conditions.includes('Sangrando')) {
        showToast(`🩸 ${c.name} está sangrando! Sofre 1d6 de dano contínuo.`);
      }
      if (c.conditions.includes('Envenenado')) {
        showToast(`🤢 ${c.name} está envenenado! Sofre 1d4 de dano contínuo.`);
      }
    });
  }

  const activeCombatant = state.combat.combatants[state.combat.turnIndex];
  if (activeCombatant) {
    addFeedEvent({
      type: 'turn',
      title: `Turno de ${activeCombatant.name}`,
      detail: `Iniciativa: ${activeCombatant.rolledInit} | HP: ${activeCombatant.hpCurrent}/${activeCombatant.hpMax}`,
      badge: 'Turno',
      badgeColor: 'bg-amber-950 text-amber-400 border-amber-800'
    });
  }

  saveData();
  renderActiveCombat();
}

/**
 * Retorna para o turno do combatente anterior.
 */
export function prevTurn() {
  if (!state.combat.active || state.combat.combatants.length === 0) return;

  state.combat.turnIndex--;
  if (state.combat.turnIndex < 0) {
    if (state.combat.round > 1) {
      state.combat.round--;
      state.combat.turnIndex = state.combat.combatants.length - 1;
    } else {
      state.combat.turnIndex = 0;
    }
  }

  saveData();
  renderActiveCombat();
}
