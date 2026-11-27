import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { loadStoredData, saveStoredData, saveStoredDataDebounced } from '../utils/storage.js';
import { getInitialCharacters, generateId } from '../data/initialData.js';
import { WEAPON_PRESETS, SPELL_PRESETS, CONSUMABLE_PRESETS } from '../constants/presets.js';
import { useToast } from './ToastContext.jsx';

const CharacterContext = createContext(null);

export function CharacterProvider({ children }) {
  const { showToast } = useToast();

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
      if (charData.id) {
        const index = prev.findIndex(c => c.id === charData.id);
        if (index !== -1) {
          const updated = [...prev];
          updated[index] = charData;
          showToast(`Ficha de "${charData.name}" atualizada!`);
          return updated;
        }
      }
      const newChar = { ...charData, id: charData.id || generateId() };
      showToast(`Ficha de "${newChar.name}" criada com sucesso!`);
      return [...prev, newChar];
    });
    closeModal();
  }, [closeModal, showToast]);

  const duplicateCharacter = useCallback((id) => {
    const original = characters.find(c => c.id === id);
    if (!original) return;

    const copy = JSON.parse(JSON.stringify(original));
    copy.id = generateId();
    copy.name = `${original.name} (Cópia)`;

    setCharacters(prev => [...prev, copy]);
    showToast(`Cópia da ficha de "${original.name}" criada.`);
  }, [characters, showToast]);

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
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ecos_de_gaia_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup exportado com sucesso!');
  }, [characters, showToast]);

  const importData = useCallback((file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target.result);
        if (imported && Array.isArray(imported.characters)) {
          setCharacters(imported.characters);
          saveStoredData(imported);
          showToast('Dados importados com sucesso!');
        } else {
          showToast('Arquivo JSON inválido.', 'error');
        }
      } catch (err) {
        showToast('Erro ao ler o arquivo.', 'error');
      }
    };
    reader.readAsText(file);
  }, [showToast]);

  return (
    <CharacterContext.Provider
      value={{
        characters,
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
        importData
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
