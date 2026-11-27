import { ALL_CONDITIONS } from '../../src/constants/conditions.js';
import { CONSUMABLE_PRESETS, SPELL_PRESETS, WEAPON_PRESETS } from '../../src/constants/presets.js';

const STORAGE_KEY = 'grimorio_tatico_ecos_de_gaia_data';

export { ALL_CONDITIONS, CONSUMABLE_PRESETS, SPELL_PRESETS, WEAPON_PRESETS };

export let state = {
  characters: [],
  selectedForCombat: [],
  charCategoryFilter: 'ALL',
  combat: {
    active: false,
    round: 1,
    turnIndex: 0,
    combatants: []
  }
};

export function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error("Erro ao salvar dados no LocalStorage", e);
  }
}

export function loadData() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (data) {
      state = JSON.parse(data);
    }
  } catch (e) {
    console.error("Erro ao carregar do LocalStorage", e);
  }
}

export function generateId() {
  return 'id_' + Math.random().toString(36).substr(2, 9);
}

import { getInitialCharacters } from './seed-data.js';

export function seedInitialData() {
  state.characters = getInitialCharacters();
  saveData();
}