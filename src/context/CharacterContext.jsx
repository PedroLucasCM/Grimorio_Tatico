import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { loadStoredData, saveStoredData, saveStoredDataDebounced } from '../utils/storage.js';
import { getInitialCharacters, generateId } from '../data/initialData.js';
import { WEAPON_PRESETS, SPELL_PRESETS, CONSUMABLE_PRESETS } from '../constants/presets.js';
import { useToast } from './ToastContext.jsx';
import { useProfiles } from './ProfileContext.jsx';

const CharacterContext = createContext(null);

const CHARACTER_ARRAY_FIELDS = [
  'weapons',
  'spells',
  'consumables',
  'trainedSkills',
  'passiveEffects',
  'activeEffects',
  'conditions',
];
const CHARACTER_OBJECT_FIELDS = ['attributes', 'baseAttributes', 'conditionDurations'];
const CHARACTER_STRING_FIELDS = ['type', 'race', 'characterClass', 'lineage', 'god'];

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isCharacterExport(value) {
  return isRecord(value)
    && typeof value.name === 'string'
    && value.name.trim().length > 0
    && CHARACTER_ARRAY_FIELDS.every((field) => value[field] === undefined || Array.isArray(value[field]))
    && CHARACTER_OBJECT_FIELDS.every((field) => value[field] === undefined || isRecord(value[field]))
    && CHARACTER_STRING_FIELDS.every((field) => value[field] === undefined || typeof value[field] === 'string');
}

function downloadJson(data, fileName) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function CharacterProvider({ children }) {
  const { showToast } = useToast();
  const { currentProfile, isMaster } = useProfiles();

  const [characters, setCharacters] = useState(() => {
    const saved = loadStoredData();
    if (saved && Array.isArray(saved.characters) && saved.characters.length > 0) {
      return saved.characters;
    }
    return getInitialCharacters();
  });

  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingCharacter, setEditingCharacter] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewingCharacter, setViewingCharacter] = useState(null);
  const visibleCharacters = useMemo(() => (
    isMaster
      ? characters
      : characters.filter((character) => character.ownerProfileId === currentProfile?.id)
  ), [characters, currentProfile?.id, isMaster]);

  // Catálogos do compêndio
  const compendiumWeapons = WEAPON_PRESETS;
  const compendiumSpells = SPELL_PRESETS;
  const compendiumConsumables = CONSUMABLE_PRESETS;

  // Persiste no localStorage
  useEffect(() => {
    const current = loadStoredData() || {};
    saveStoredDataDebounced({
      ...current,
      characters
    });
  }, [characters]);

  const openModal = useCallback((char = null) => {
    setViewingCharacter(null);
    setEditingCharacter(char);
    setIsModalOpen(true);
  }, []);

  const openViewModal = useCallback((char) => {
    setEditingCharacter(null);
    setIsModalOpen(false);
    setViewingCharacter(char);
  }, []);

  const closeModal = useCallback(() => {
    setEditingCharacter(null);
    setIsModalOpen(false);
  }, []);

  const closeViewModal = useCallback(() => {
    setViewingCharacter(null);
  }, []);

  const updateCharacterStats = useCallback((id, stats) => {
    setCharacters(prev => prev.map(character => (
      character.id === id ? { ...character, ...stats } : character
    )));
    setViewingCharacter(prev => (
      prev?.id === id ? { ...prev, ...stats } : prev
    ));
  }, []);

  const updateCombatantEffects = useCallback((combatants) => {
    if (!Array.isArray(combatants)) return;

    setCharacters(prev => prev.map(character => {
      const combatant = combatants.find(item => item.id === character.id);
      if (!combatant) return character;

      const conditions = Array.isArray(combatant.conditions) ? [...combatant.conditions] : [];
      const conditionDurations = { ...(combatant.conditionDurations || {}) };
      const activeEffects = Array.isArray(combatant.activeEffects) ? [...combatant.activeEffects] : [];
      const longRestAbilitiesUsed = Array.isArray(combatant.longRestAbilitiesUsed)
        ? [...combatant.longRestAbilitiesUsed]
        : [];
      const freeNextSpell = combatant.freeNextSpell === true;
      const consumables = Array.isArray(combatant.consumables)
        ? combatant.consumables.filter((item) => (item.quantity ?? 1) > 0)
        : (character.consumables || []);
      const conditionsChanged = JSON.stringify(character.conditions || []) !== JSON.stringify(conditions);
      const durationsChanged = JSON.stringify(character.conditionDurations || {}) !== JSON.stringify(conditionDurations);
      const effectsChanged = JSON.stringify(character.activeEffects || []) !== JSON.stringify(activeEffects);
      const longRestUsesChanged = JSON.stringify(character.longRestAbilitiesUsed || []) !== JSON.stringify(longRestAbilitiesUsed);
      const freeSpellChanged = (character.freeNextSpell === true) !== freeNextSpell;
      const consumablesChanged = JSON.stringify(character.consumables || []) !== JSON.stringify(consumables);
      if (!conditionsChanged && !durationsChanged && !effectsChanged && !longRestUsesChanged && !freeSpellChanged && !consumablesChanged) return character;

      return { ...character, conditions, conditionDurations, activeEffects, longRestAbilitiesUsed, freeNextSpell, consumables };
    }));

    setViewingCharacter(prev => {
      if (!prev) return prev;
      const combatant = combatants.find(item => item.id === prev.id);
      if (!combatant) return prev;

      const conditions = Array.isArray(combatant.conditions) ? [...combatant.conditions] : [];
      const conditionDurations = { ...(combatant.conditionDurations || {}) };
      const activeEffects = Array.isArray(combatant.activeEffects) ? [...combatant.activeEffects] : [];
      const longRestAbilitiesUsed = Array.isArray(combatant.longRestAbilitiesUsed)
        ? [...combatant.longRestAbilitiesUsed]
        : [];
      const freeNextSpell = combatant.freeNextSpell === true;
      const consumables = Array.isArray(combatant.consumables)
        ? combatant.consumables.filter((item) => (item.quantity ?? 1) > 0)
        : (prev.consumables || []);
      const conditionsChanged = JSON.stringify(prev.conditions || []) !== JSON.stringify(conditions);
      const durationsChanged = JSON.stringify(prev.conditionDurations || {}) !== JSON.stringify(conditionDurations);
      const effectsChanged = JSON.stringify(prev.activeEffects || []) !== JSON.stringify(activeEffects);
      const longRestUsesChanged = JSON.stringify(prev.longRestAbilitiesUsed || []) !== JSON.stringify(longRestAbilitiesUsed);
      const freeSpellChanged = (prev.freeNextSpell === true) !== freeNextSpell;
      const consumablesChanged = JSON.stringify(prev.consumables || []) !== JSON.stringify(consumables);
      if (!conditionsChanged && !durationsChanged && !effectsChanged && !longRestUsesChanged && !freeSpellChanged && !consumablesChanged) return prev;

      return { ...prev, conditions, conditionDurations, activeEffects, longRestAbilitiesUsed, freeNextSpell, consumables };
    });
  }, []);

  const saveCharacter = useCallback((charData) => {
    setCharacters(prev => {
      const index = charData.id ? prev.findIndex(c => c.id === charData.id) : -1;
      const ownerProfileId = isMaster
        ? (typeof charData.ownerProfileId === 'string' ? charData.ownerProfileId : '')
        : index !== -1
          ? (prev[index].ownerProfileId || '')
          : (currentProfile?.id || '');
      const characterToSave = { ...charData, ownerProfileId };

      if (index !== -1) {
        const updated = [...prev];
        updated[index] = characterToSave;
        showToast(`Ficha de "${characterToSave.name}" atualizada!`);
        return updated;
      }
      const newChar = { ...characterToSave, id: charData.id || generateId() };
      showToast(`Ficha de "${newChar.name}" criada com sucesso!`);
      return [...prev, newChar];
    });
    closeModal();
  }, [closeModal, currentProfile?.id, isMaster, showToast]);

  const duplicateCharacter = useCallback((id) => {
    const original = characters.find(c => c.id === id);
    if (!original) return;

    const copy = JSON.parse(JSON.stringify(original));
    copy.id = generateId();
    copy.name = `${original.name} (Cópia)`;
    if (!isMaster) copy.ownerProfileId = currentProfile?.id || '';

    setCharacters(prev => [...prev, copy]);
    showToast(`Cópia da ficha de "${original.name}" criada.`);
  }, [characters, currentProfile?.id, isMaster, showToast]);

  const deleteCharacter = useCallback((id) => {
    const char = characters.find(c => c.id === id);
    if (!char) return;

    if (window.confirm(`Tem certeza que deseja excluir a ficha de "${char.name}"?`)) {
      setCharacters(prev => prev.filter(c => c.id !== id));
      showToast('Ficha removida.');
    }
  }, [characters, showToast]);

  const exportData = useCallback(() => {
    const data = loadStoredData() || { characters };
    const charactersToExport = isMaster
      ? (Array.isArray(data.characters) ? data.characters : characters)
      : visibleCharacters;
    downloadJson(
      { ...data, characters: charactersToExport },
      `ecos_de_gaia_backup_${new Date().toISOString().slice(0, 10)}.json`
    );
    showToast('Backup exportado com sucesso!');
  }, [characters, isMaster, showToast, visibleCharacters]);

  const exportCharacter = useCallback((character) => {
    if (!character || typeof character.name !== 'string' || !character.name.trim()) {
      showToast('Não foi possível exportar esta ficha.', 'error');
      return;
    }

    const safeName = character.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim() || 'personagem';
    downloadJson(character, `ficha_${safeName}_${new Date().toISOString().slice(0, 10)}.json`);
    showToast(`Ficha de "${character.name}" exportada.`);
  }, [showToast]);

  const importData = useCallback((file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target.result);
        if (imported && Array.isArray(imported.characters)) {
          const nextCharacters = isMaster
            ? imported.characters
            : imported.characters.map((character) => {
              if (!isRecord(character)) return character;
              const existing = characters.find((savedCharacter) => savedCharacter.id === character.id);
              return {
                ...character,
                ownerProfileId: existing
                  ? (existing.ownerProfileId || '')
                  : (currentProfile?.id || ''),
              };
            });
          const nextData = { ...imported, characters: nextCharacters };
          setCharacters(nextCharacters);
          saveStoredData(nextData);
          showToast('Dados importados com sucesso!');
        } else {
          showToast('Arquivo JSON inválido.', 'error');
        }
      } catch (err) {
        showToast('Erro ao ler o arquivo.', 'error');
      }
    };
    reader.readAsText(file);
  }, [characters, currentProfile?.id, isMaster, showToast]);

  const importCharacter = useCallback((file) => {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      let imported;
      try {
        imported = JSON.parse(String(reader.result));
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        showToast(`Arquivo JSON inválido: ${detail}`, 'error');
        return;
      }

      if (!isCharacterExport(imported)) {
        showToast('O arquivo não contém uma ficha de personagem válida.', 'error');
        return;
      }

      const character = {
        ...imported,
        id: generateId(),
        name: imported.name.trim(),
        ownerProfileId: isMaster ? '' : (currentProfile?.id || ''),
      };
      setCharacters((previous) => [...previous, character]);
      showToast(`Ficha de "${character.name}" importada como uma nova ficha.`);
    };
    reader.onerror = () => {
      showToast('Não foi possível ler o arquivo selecionado.', 'error');
    };
    reader.readAsText(file);
  }, [currentProfile?.id, isMaster, showToast]);

  return (
    <CharacterContext.Provider
      value={{
        characters,
        visibleCharacters,
        categoryFilter,
        setCategoryFilter,
        searchQuery,
        setSearchQuery,
        editingCharacter,
        isModalOpen,
        viewingCharacter,
        openModal,
        openViewModal,
        closeModal,
        closeViewModal,
        updateCharacterStats,
        updateCombatantEffects,
        saveCharacter,
        duplicateCharacter,
        deleteCharacter,
        compendiumWeapons,
        compendiumSpells,
        compendiumConsumables,
        exportData,
        importData,
        exportCharacter,
        importCharacter
      }}
    >
      {children}
    </CharacterContext.Provider>
  );
}

export function useCharacters() {
  const ctx = useContext(CharacterContext);
  if (!ctx) throw new Error('useCharacters must be used within CharacterProvider');
  return ctx;
}
