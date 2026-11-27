/**
 * =========================================================================
 * MÓDULO DE PERSONAGENS (FAÇADE / ENTRY POINT)
 * =========================================================================
 * Re-exporta todas as funções de gerenciamento de fichas de seus submódulos:
 * - ./characters/character-cards.js : Listagem, busca, filtros e badges
 * - ./characters/character-form.js  : Modal, campos dinâmicos e salvamento
 * - ./characters/compendium.js      : Compêndio e presets de armas/magias/itens
 */

export {
  setCharCategoryFilter,
  updateCharBadges,
  renderCharacters,
  duplicateCharacter,
  deleteCharacter
} from './characters/character-cards.js';

export {
  addWeaponField,
  addSpellField,
  addConsumableField,
  openCharModal,
  closeCharModal,
  saveCharacter
} from './characters/character-form.js';

export {
  loadWeaponPresets,
  addSelectedCompendiumWeapon,
  addSpellPreset,
  addConsumablePreset
} from './characters/compendium.js';
