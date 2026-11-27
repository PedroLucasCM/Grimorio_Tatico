import { state, loadData, seedInitialData } from './state.js';
import { switchTab, exportData, importData } from './ui.js';
import {
  renderCharacters,
  updateCharBadges,
  setCharCategoryFilter,
  openCharModal,
  closeCharModal,
  saveCharacter,
  duplicateCharacter,
  deleteCharacter,
  addWeaponField,
  addSelectedCompendiumWeapon,
  loadWeaponPresets,
  addSpellField,
  addSpellPreset,
  addConsumableField,
  addConsumablePreset
} from './characters.js';
import {
  renderCombatSetupRoster,
  renderActiveCombat,
  toggleSelectForCombat,
  selectAllForCombat,
  startCombat,
  endCombat,
  nextTurn,
  prevTurn,
  alterHp,
  setHpDirect,
  alterResource,
  setResourceDirect,
  updateCombatantInit,
  addConditionFromSelect,
  toggleCondition,
  rollWeaponAction,
  rollSpellAction,
  useConsumableAction,
  rollCombatAction,
  closeTargetModal,
  executePendingAction
} from './combat.js';
import { rollDice, clearDiceLog } from './dice.js';
import {
  loadFeedData,
  renderFeed,
  toggleFeedHeight,
  toggleFeedWidth,
  toggleFeedMinimize,
  setFeedFilter,
  clearFeed
} from './feed.js';

// Função de renderização completa da interface
export function renderAll() {
  updateCharBadges();
  renderCharacters();
  renderCombatSetupRoster();
  renderActiveCombat();
  renderFeed();
}

// Atribui ao window no escopo raiz do módulo para chamadas inline no HTML
window.switchTab = switchTab;
window.exportData = exportData;
window.importData = importData;
window.setCharCategoryFilter = setCharCategoryFilter;
window.renderCharacters = renderCharacters;
window.openCharModal = openCharModal;
window.closeCharModal = closeCharModal;
window.saveCharacter = saveCharacter;
window.duplicateCharacter = duplicateCharacter;
window.deleteCharacter = deleteCharacter;

// Armas
window.addWeaponField = addWeaponField;
window.addSelectedCompendiumWeapon = addSelectedCompendiumWeapon;
window.loadWeaponPresets = loadWeaponPresets;

// Magias
window.addSpellField = addSpellField;
window.addSpellPreset = addSpellPreset;

// Consumíveis
window.addConsumableField = addConsumableField;
window.addConsumablePreset = addConsumablePreset;

// Combate
window.toggleSelectForCombat = toggleSelectForCombat;
window.selectAllForCombat = selectAllForCombat;
window.startCombat = startCombat;
window.endCombat = endCombat;
window.nextTurn = nextTurn;
window.prevTurn = prevTurn;
window.alterHp = alterHp;
window.setHpDirect = setHpDirect;
window.alterResource = alterResource;
window.setResourceDirect = setResourceDirect;
window.updateCombatantInit = updateCombatantInit;
window.addConditionFromSelect = addConditionFromSelect;
window.toggleCondition = toggleCondition;

// Ações no Combate
window.rollWeaponAction = rollWeaponAction;
window.rollSpellAction = rollSpellAction;
window.useConsumableAction = useConsumableAction;
window.rollCombatAction = rollCombatAction;
window.closeTargetModal = closeTargetModal;
window.executePendingAction = executePendingAction;

// Dados
window.rollDice = rollDice;
window.clearDiceLog = clearDiceLog;

// Feed de Acontecimentos
window.toggleFeedHeight = toggleFeedHeight;
window.toggleFeedWidth = toggleFeedWidth;
window.toggleFeedMinimize = toggleFeedMinimize;
window.setFeedFilter = setFeedFilter;
window.clearFeed = clearFeed;

// Inicializa dados e interface
loadData();
loadFeedData();
loadWeaponPresets();

if (!state.characters || state.characters.length === 0) {
  seedInitialData();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', renderAll);
} else {
  renderAll();
}
