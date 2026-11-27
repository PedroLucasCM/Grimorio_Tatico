/**
 * =========================================================================
 * MÓDULO DE COMBATE (FAÇADE / ENTRY POINT)
 * =========================================================================
 * Re-exporta todas as funções de combate de seus respectivos submódulos:
 * - ./combat/combat-state.js   : Iniciativa, ciclo de turnos, HP, mana e condições
 * - ./combat/combat-actions.js : Ataques, magias, consumíveis, targeting e danos
 * - ./combat/combat-ui.js      : Renderização do roster e arena de combate ativo
 */

export {
  renderCombatSetupRoster,
  renderActiveCombat
} from './combat/combat-ui.js';

export {
  getCondColor,
  alterHp,
  setHpDirect,
  alterResource,
  setResourceDirect,
  updateCombatantInit,
  addConditionFromSelect,
  toggleCondition,
  toggleSelectForCombat,
  selectAllForCombat,
  startCombat,
  endCombat,
  nextTurn,
  prevTurn
} from './combat/combat-state.js';

export {
  rollWeaponAction,
  rollSpellAction,
  useConsumableAction,
  rollCombatAction,
  openTargetModal,
  closeTargetModal,
  executePendingAction
} from './combat/combat-actions.js';
