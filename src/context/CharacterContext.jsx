import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { loadStoredData, saveStoredData, saveStoredDataDebounced } from '../utils/storage.js';
import { getInitialCharacters, generateId } from '../data/initialData.js';
import { WEAPON_PRESETS, SPELL_PRESETS, CONSUMABLE_PRESETS } from '../constants/presets.js';
import { supabase, isSupabaseConfigured } from '../lib/supabase.js';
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
const CHARACTER_OBJECT_FIELDS = ['attributes', 'baseAttributes', 'conditionDurations', 'skillTraining'];
const CHARACTER_STRING_FIELDS = ['type', 'race', 'characterClass', 'lineage', 'god'];

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function createCharacterId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return generateId();
}

function rowToCharacter(row) {
  const sheetData = isRecord(row.sheet_data) ? row.sheet_data : {};
  return {
    ...sheetData,
    id: row.id,
    name: row.name,
    type: row.character_type || sheetData.type || 'Jogador',
    ownerProfileId: row.owner_user_id || '',
  };
}

function characterToRow(character, campaignId, includeId = false) {
  const {
    id,
    name,
    type,
    ownerProfileId,
    ...sheetData
  } = character;
  const payload = {
    owner_user_id: ownerProfileId || null,
    name: (typeof name === 'string' ? name.trim() : '') || 'Sem Nome',
    character_type: type || 'Jogador',
    sheet_data: sheetData,
  };
  if (includeId) {
    payload.id = id;
    payload.campaign_id = campaignId;
  }
  return payload;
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
  const { activeCampaign, currentProfile, isMaster, user } = useProfiles();
  const activeCampaignId = activeCampaign?.id || null;
  const useRemoteStorage = isSupabaseConfigured && Boolean(supabase);

  const [characters, setCharacters] = useState(() => {
    if (useRemoteStorage) return [];
    const saved = loadStoredData();
    if (saved && Array.isArray(saved.characters) && saved.characters.length > 0) {
      return saved.characters;
    }
    return getInitialCharacters();
  });
  const [sharedCharacterCards, setSharedCharacterCards] = useState([]);

  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingCharacter, setEditingCharacter] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewingCharacter, setViewingCharacter] = useState(null);
  const syncTimersRef = useRef(new Map());
  const sharedCharacterLoadFailedRef = useRef(false);
  const sharedCardsChannelRef = useRef(null);
  const sharedCardsChannelReadyRef = useRef(false);
  const charactersRef = useRef(characters);
  charactersRef.current = characters;

  const visibleCharacters = useMemo(() => (
    isMaster
      ? characters
      : characters.filter((character) => character.ownerProfileId === currentProfile?.id)
  ), [characters, currentProfile?.id, isMaster]);
  const sharedCharacters = useMemo(() => (
    isMaster
      ? []
      : sharedCharacterCards
        .filter((character) => !visibleCharacters.some((visible) => visible.id === character.id))
  ), [isMaster, sharedCharacterCards, visibleCharacters]);

  // Catálogos do compêndio
  const compendiumWeapons = WEAPON_PRESETS;
  const compendiumSpells = SPELL_PRESETS;
  const compendiumConsumables = CONSUMABLE_PRESETS;

  const reloadCharacters = useCallback(async () => {
    if (!useRemoteStorage) return;
    if (!user || !activeCampaignId) {
      setCharacters([]);
      return;
    }

    const { data, error } = await supabase
      .from('characters')
      .select('id, campaign_id, owner_user_id, name, character_type, sheet_data, created_at')
      .eq('campaign_id', activeCampaignId)
      .order('created_at', { ascending: true });

    if (error) {
      showToast(`Erro ao carregar fichas: ${error.message}`, 'error');
      return;
    }

    setCharacters((data || []).map(rowToCharacter));
  }, [activeCampaignId, showToast, useRemoteStorage, user]);

  const reloadSharedCharacterCards = useCallback(async () => {
    if (!useRemoteStorage || !user || !activeCampaignId || isMaster) {
      setSharedCharacterCards([]);
      sharedCharacterLoadFailedRef.current = false;
      return;
    }

    const { data, error } = await supabase
      .from('shared_character_cards')
      .select('character_id, name, race, owner_profile_id, avatar, shared_fields')
      .eq('campaign_id', activeCampaignId);

    if (error) {
      if (!sharedCharacterLoadFailedRef.current) {
        showToast(`Erro ao carregar cards compartilhados: ${error.message}`, 'error');
      }
      sharedCharacterLoadFailedRef.current = true;
      return;
    }

    sharedCharacterLoadFailedRef.current = false;
    setSharedCharacterCards((data || []).map(({
      character_id,
      name,
      race,
      owner_profile_id,
      avatar,
      shared_fields,
    }) => ({
      id: character_id,
      name,
      race,
      ownerProfileId: owner_profile_id || '',
      avatar: avatar || '',
      sharedFields: shared_fields || {},
    })));
  }, [activeCampaignId, isMaster, showToast, useRemoteStorage, user]);

  const notifySharedCardsChanged = useCallback(async () => {
    const channel = sharedCardsChannelRef.current;
    if (!channel || !sharedCardsChannelReadyRef.current) {
      console.error('Não foi possível notificar os jogadores: canal de cards compartilhados indisponível.');
      return;
    }

    try {
      const status = await channel.send({
        type: 'broadcast',
        event: 'shared-cards-changed',
        payload: {},
      });
      if (status !== 'ok') {
        console.error('Falha ao notificar os jogadores sobre cards compartilhados:', status);
      }
    } catch (error) {
      console.error('Falha ao notificar os jogadores sobre cards compartilhados:', error);
    }
  }, []);

  useEffect(() => {
    if (!useRemoteStorage) return undefined;
    reloadCharacters();
    reloadSharedCharacterCards();

    if (!user || !activeCampaignId) return undefined;
    const refreshVisibleSharedCards = () => {
      if (document.visibilityState === 'visible') reloadSharedCharacterCards();
    };
    const sharedCardsRefreshTimer = window.setInterval(refreshVisibleSharedCards, 10000);
    document.addEventListener('visibilitychange', refreshVisibleSharedCards);
    const channel = supabase
      .channel(`characters:${activeCampaignId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'characters',
          filter: `campaign_id=eq.${activeCampaignId}`,
        },
        () => {
          reloadCharacters();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'shared_character_cards',
          filter: `campaign_id=eq.${activeCampaignId}`,
        },
        () => {
          reloadSharedCharacterCards();
        }
      )
      .on('broadcast', { event: 'shared-cards-changed' }, () => {
        reloadSharedCharacterCards();
      });
    sharedCardsChannelRef.current = channel;
    channel.subscribe((status, error) => {
      sharedCardsChannelReadyRef.current = status === 'SUBSCRIBED';
      if (status === 'SUBSCRIBED') reloadSharedCharacterCards();
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.error('Erro na sincronização em tempo real dos cards compartilhados:', error);
      }
    });

    return () => {
      window.clearInterval(sharedCardsRefreshTimer);
      document.removeEventListener('visibilitychange', refreshVisibleSharedCards);
      if (sharedCardsChannelRef.current === channel) {
        sharedCardsChannelRef.current = null;
        sharedCardsChannelReadyRef.current = false;
      }
      supabase.removeChannel(channel);
    };
  }, [activeCampaignId, reloadCharacters, reloadSharedCharacterCards, useRemoteStorage, user]);

  useEffect(() => {
    const timers = syncTimersRef.current;
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, [activeCampaignId]);

  // Persiste no localStorage apenas no modo local
  useEffect(() => {
    if (useRemoteStorage) return;
    const current = loadStoredData() || {};
    saveStoredDataDebounced({
      ...current,
      characters
    });
  }, [characters, useRemoteStorage]);

  const scheduleCharacterUpdate = useCallback((character, notifyPlayers = false) => {
    if (!useRemoteStorage || !activeCampaignId || !character?.id) return;
    const existingTimer = syncTimersRef.current.get(character.id);
    if (existingTimer) window.clearTimeout(existingTimer);

    const timerId = window.setTimeout(async () => {
      syncTimersRef.current.delete(character.id);
      const { error } = await supabase
        .from('characters')
        .update(characterToRow(character, activeCampaignId, false))
        .eq('id', character.id)
        .eq('campaign_id', activeCampaignId);

      if (error) {
        showToast(`Erro ao sincronizar ficha: ${error.message}`, 'error');
      } else if (notifyPlayers) {
        await notifySharedCardsChanged();
      }
    }, 350);

    syncTimersRef.current.set(character.id, timerId);
  }, [activeCampaignId, notifySharedCardsChanged, showToast, useRemoteStorage]);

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
    let updatedCharacter = null;
    setCharacters(prev => prev.map(character => {
      if (character.id !== id) return character;
      updatedCharacter = { ...character, ...stats };
      return updatedCharacter;
    }));
    setViewingCharacter(prev => (
      prev?.id === id ? { ...prev, ...stats } : prev
    ));
    if (updatedCharacter) {
      scheduleCharacterUpdate(updatedCharacter);
    }
  }, [scheduleCharacterUpdate]);

  const toggleCharacterSharing = useCallback((id) => {
    if (!isMaster) return;

    const character = charactersRef.current.find((item) => item.id === id);
    if (!character) return;

    const updatedCharacter = { ...character, showToPlayers: character.showToPlayers !== true };
    const updatedCharacters = charactersRef.current.map((item) => (
      item.id === id ? updatedCharacter : item
    ));
    charactersRef.current = updatedCharacters;
    setCharacters(updatedCharacters);
    scheduleCharacterUpdate(updatedCharacter, true);
  }, [isMaster, scheduleCharacterUpdate]);

  const toggleCharacterFieldSharing = useCallback((id, field) => {
    if (!isMaster) return;

    const character = charactersRef.current.find((item) => item.id === id);
    if (!character) return;

    const sharedFields = {
      ...(character.sharedFields || {}),
      [field]: character.sharedFields?.[field] !== true,
    };
    const updatedCharacter = { ...character, sharedFields };
    const updatedCharacters = charactersRef.current.map((item) => (
      item.id === id ? updatedCharacter : item
    ));
    charactersRef.current = updatedCharacters;
    setCharacters(updatedCharacters);
    setViewingCharacter((current) => (
      current?.id === id ? { ...current, sharedFields } : current
    ));
    scheduleCharacterUpdate(updatedCharacter, true);
  }, [isMaster, scheduleCharacterUpdate]);

  const toggleCharacterCondition = useCallback((id, condName) => {
    let updatedCharacter = null;
    setCharacters(prev => prev.map(character => {
      if (character.id !== id) return character;
      const current = Array.isArray(character.conditions) ? character.conditions : [];
      const exists = current.some((c) => c.toLowerCase() === condName.toLowerCase());
      const nextConditions = exists
        ? current.filter((c) => c.toLowerCase() !== condName.toLowerCase())
        : [...current, condName];
      updatedCharacter = { ...character, conditions: nextConditions };
      return updatedCharacter;
    }));
    if (updatedCharacter) {
      scheduleCharacterUpdate(updatedCharacter);
    }
  }, [scheduleCharacterUpdate]);

  const toggleCharacterEffect = useCallback((id, effect) => {
    let updatedCharacter = null;
    setCharacters(prev => prev.map(character => {
      if (character.id !== id) return character;
      const current = Array.isArray(character.activeEffects) ? character.activeEffects : [];
      const exists = current.some((e) => e.id === effect.id);
      const nextEffects = exists
        ? current.filter((e) => e.id !== effect.id)
        : [...current, effect];
      updatedCharacter = { ...character, activeEffects: nextEffects };
      return updatedCharacter;
    }));
    if (updatedCharacter) {
      scheduleCharacterUpdate(updatedCharacter);
    }
  }, [scheduleCharacterUpdate]);

  const updateCombatantEffects = useCallback((combatants) => {
    if (!Array.isArray(combatants)) return;

    const changedCharacters = [];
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

      const nextCharacter = { ...character, conditions, conditionDurations, activeEffects, longRestAbilitiesUsed, freeNextSpell, consumables };
      changedCharacters.push(nextCharacter);
      return nextCharacter;
    }));

    changedCharacters.forEach((character) => scheduleCharacterUpdate(character));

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
  }, [scheduleCharacterUpdate]);

  const saveCharacter = useCallback(async (charData) => {
    const prev = charactersRef.current;
    const index = charData.id ? prev.findIndex(c => c.id === charData.id) : -1;
    const ownerProfileId = isMaster
      ? (typeof charData.ownerProfileId === 'string' ? charData.ownerProfileId : '')
      : index !== -1
        ? (prev[index].ownerProfileId || '')
        : (currentProfile?.id || '');
    const characterToSave = {
      ...charData,
      ownerProfileId,
      sharedFields: charData.sharedFields || (index !== -1 ? prev[index].sharedFields || {} : {}),
      type: !isMaster && index === -1 ? 'Jogador' : (charData.type || 'Jogador'),
    };

    if (useRemoteStorage) {
      if (!activeCampaignId) {
        showToast('Selecione uma campanha antes de salvar fichas.', 'error');
        return;
      }

      if (index !== -1) {
        const { error } = await supabase
          .from('characters')
          .update(characterToRow(characterToSave, activeCampaignId, false))
          .eq('id', characterToSave.id)
          .eq('campaign_id', activeCampaignId);

        if (error) {
          showToast(`Erro ao atualizar ficha: ${error.message}`, 'error');
          return;
        }

        setCharacters(current => current.map(c => (c.id === characterToSave.id ? characterToSave : c)));
        showToast(`Ficha de "${characterToSave.name}" atualizada!`);
      } else {
        const newChar = { ...characterToSave, id: charData.id || createCharacterId() };
        const { error } = await supabase
          .from('characters')
          .insert(characterToRow(newChar, activeCampaignId, true));

        if (error) {
          showToast(`Erro ao criar ficha: ${error.message}`, 'error');
          return;
        }

        setCharacters(current => [...current, newChar]);
        showToast(`Ficha de "${newChar.name}" criada com sucesso!`);
      }

      closeModal();
      return;
    }

    setCharacters(current => {
      const currentIndex = charData.id ? current.findIndex(c => c.id === charData.id) : -1;
      if (currentIndex !== -1) {
        const updated = [...current];
        updated[currentIndex] = characterToSave;
        showToast(`Ficha de "${characterToSave.name}" atualizada!`);
        return updated;
      }
      const newChar = { ...characterToSave, id: charData.id || generateId() };
      showToast(`Ficha de "${newChar.name}" criada com sucesso!`);
      return [...current, newChar];
    });
    closeModal();
  }, [activeCampaignId, closeModal, currentProfile?.id, isMaster, showToast, useRemoteStorage]);

  const duplicateCharacter = useCallback(async (id) => {
    const original = characters.find(c => c.id === id);
    if (!original) return;

    const copy = JSON.parse(JSON.stringify(original));
    copy.id = useRemoteStorage ? createCharacterId() : generateId();
    copy.name = `${original.name} (Cópia)`;
    if (!isMaster) {
      copy.ownerProfileId = currentProfile?.id || '';
      copy.type = 'Jogador';
    }

    if (useRemoteStorage) {
      if (!activeCampaignId) return;
      const { error } = await supabase
        .from('characters')
        .insert(characterToRow(copy, activeCampaignId, true));
      if (error) {
        showToast(`Erro ao duplicar ficha: ${error.message}`, 'error');
        return;
      }
    }

    setCharacters(prev => [...prev, copy]);
    showToast(`Cópia da ficha de "${original.name}" criada.`);
  }, [activeCampaignId, characters, currentProfile?.id, isMaster, showToast, useRemoteStorage]);

  const deleteCharacter = useCallback(async (id) => {
    const char = characters.find(c => c.id === id);
    if (!char) return;

    if (!window.confirm(`Tem certeza que deseja excluir a ficha de "${char.name}"?`)) return;

    if (useRemoteStorage) {
      if (!activeCampaignId) return;
      const { error } = await supabase
        .from('characters')
        .delete()
        .eq('id', id)
        .eq('campaign_id', activeCampaignId);
      if (error) {
        showToast(`Erro ao excluir ficha: ${error.message}`, 'error');
        return;
      }
    }

    setCharacters(prev => prev.filter(c => c.id !== id));
    showToast('Ficha removida.');
  }, [activeCampaignId, characters, showToast, useRemoteStorage]);

  const exportData = useCallback(() => {
    const data = useRemoteStorage ? { characters } : (loadStoredData() || { characters });
    const charactersToExport = isMaster
      ? (Array.isArray(data.characters) ? data.characters : characters)
      : visibleCharacters;
    downloadJson(
      { ...data, characters: charactersToExport },
      `ecos_de_gaia_backup_${new Date().toISOString().slice(0, 10)}.json`
    );
    showToast('Backup exportado com sucesso!');
  }, [characters, isMaster, showToast, useRemoteStorage, visibleCharacters]);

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
    reader.onload = async (e) => {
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
                type: existing ? (character.type || existing.type || 'Jogador') : 'Jogador',
                ownerProfileId: existing
                  ? (existing.ownerProfileId || '')
                  : (currentProfile?.id || ''),
              };
            });

          if (useRemoteStorage) {
            if (!activeCampaignId) {
              showToast('Selecione uma campanha antes de importar dados.', 'error');
              return;
            }
            const normalized = nextCharacters
              .filter((character) => isRecord(character) && typeof character.name === 'string' && character.name.trim())
              .map((character) => ({
                ...character,
                id: character.id || createCharacterId(),
                ownerProfileId: isMaster ? (character.ownerProfileId || '') : (currentProfile?.id || ''),
              }));

            const { error } = await supabase
              .from('characters')
              .upsert(normalized.map((character) => characterToRow(character, activeCampaignId, true)), {
                onConflict: 'id',
              });

            if (error) {
              showToast(`Erro ao importar fichas: ${error.message}`, 'error');
              return;
            }

            await reloadCharacters();
            showToast('Dados importados com sucesso!');
            return;
          }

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
  }, [activeCampaignId, characters, currentProfile?.id, isMaster, reloadCharacters, showToast, useRemoteStorage]);

  const importCharacter = useCallback((file) => {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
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
        id: useRemoteStorage ? createCharacterId() : generateId(),
        name: imported.name.trim(),
        ownerProfileId: isMaster ? '' : (currentProfile?.id || ''),
      };

      if (useRemoteStorage) {
        if (!activeCampaignId) {
          showToast('Selecione uma campanha antes de importar fichas.', 'error');
          return;
        }
        const { error } = await supabase
          .from('characters')
          .insert(characterToRow(character, activeCampaignId, true));
        if (error) {
          showToast(`Erro ao importar ficha: ${error.message}`, 'error');
          return;
        }
      }

      setCharacters((previous) => [...previous, character]);
      showToast(`Ficha de "${character.name}" importada como uma nova ficha.`);
    };
    reader.onerror = () => {
      showToast('Não foi possível ler o arquivo selecionado.', 'error');
    };
    reader.readAsText(file);
  }, [activeCampaignId, currentProfile?.id, isMaster, showToast, useRemoteStorage]);

  return (
    <CharacterContext.Provider
      value={{
        characters,
        visibleCharacters,
        sharedCharacters,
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
        toggleCharacterSharing,
        toggleCharacterFieldSharing,
        toggleCharacterCondition,
        toggleCharacterEffect,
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
