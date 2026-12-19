import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { loadStoredData, saveStoredDataDebounced } from '../utils/storage.js';
import { generateId } from '../data/initialData.js';
import { supabase, isSupabaseConfigured } from '../lib/supabase.js';
import { useCharacters } from './CharacterContext.jsx';
import { useProfiles } from './ProfileContext.jsx';
import { useToast } from './ToastContext.jsx';
import { useFeed } from './FeedContext.jsx';
import { useDice } from './DiceContext.jsx';
import { formatTime, rollEcosAttributeTest } from '../utils/diceRoller.js';
import {
  ECOS_SKILLS,
  getSkillTrainingBonus,
  isSkillTrained,
  buildPermanentPassiveEffects,
  getArmorRules,
  getArmorAdjustedStats,
} from '../constants/rules.js';
import { ALL_CONDITIONS, getCanonicalConditionName, normalizeConditionName, WEAPON_BUFFS } from '../constants/conditions.js';
import { CONSUMABLE_PRESETS, SPELL_PRESETS } from '../constants/presets.js';
import { ELEMENTAL_DAMAGE_TYPES } from '../constants/weaponEffects.js';
import { getWeaponAttributeKey } from '../utils/weaponAttributes.js';

const CombatContext = createContext(null);

function createCombatantId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return generateId();
}

function buildCombatantRow(combatant, campaignId, sessionId) {
  return {
    id: combatant.combatantId || combatant.instanceId,
    campaign_id: campaignId,
    combat_id: sessionId,
    character_id: combatant.id || null,
    owner_user_id: combatant.ownerProfileId || null,
    name: combatant.name || 'Combatente',
    character_type: combatant.type || 'Jogador',
    initiative: Number.isFinite(combatant.rolledInit) ? Math.trunc(combatant.rolledInit) : 0,
    initiative_base: getInitiativeBase(combatant),
    grid_x: Number.isFinite(combatant.gridX) ? Math.max(0, Math.trunc(combatant.gridX)) : 0,
    grid_y: Number.isFinite(combatant.gridY) ? Math.max(0, Math.trunc(combatant.gridY)) : 0,
    conditions: Array.isArray(combatant.conditions) ? combatant.conditions : [],
  };
}

function getInitiativeBase(combatant) {
  const initiativeBase = combatant.initiativeBase ?? combatant.initBonus;
  return Number.isFinite(initiativeBase) ? Math.trunc(initiativeBase) : 0;
}

function rollInitiativeDie() {
  return Math.floor(Math.random() * 20) + 1;
}

function compareCombatantsByInitiative(a, b) {
  const initiativeA = Number.isFinite(a.rolledInit) ? a.rolledInit : 0;
  const initiativeB = Number.isFinite(b.rolledInit) ? b.rolledInit : 0;
  if (initiativeA !== initiativeB) return initiativeB - initiativeA;

  const baseDifference = getInitiativeBase(b) - getInitiativeBase(a);
  if (baseDifference !== 0) return baseDifference;

  const nameA = String(a.name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const nameB = String(b.name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (nameA < nameB) return -1;
  if (nameA > nameB) return 1;

  const idA = String(a.instanceId || a.combatantId || a.id || '');
  const idB = String(b.instanceId || b.combatantId || b.id || '');
  return idA < idB ? -1 : idA > idB ? 1 : 0;
}

function rerollEqualInitiatives(combatants) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const groups = new Map();
    combatants.forEach((combatant) => {
      const key = `${combatant.rolledInit}:${getInitiativeBase(combatant)}`;
      const group = groups.get(key) || [];
      group.push(combatant);
      groups.set(key, group);
    });

    const tiedGroups = [...groups.values()].filter((group) => group.length > 1);
    if (tiedGroups.length === 0) return;

    tiedGroups.forEach((group) => {
      group.forEach((combatant) => {
        const diceResult = rollInitiativeDie();
        combatant.diceResult = diceResult;
        combatant.rolledInit = diceResult + getInitiativeBase(combatant);
      });
    });
  }
}

function buildPrivateStateRow(combatant, campaignId) {
  return {
    combatant_id: combatant.combatantId || combatant.instanceId,
    campaign_id: campaignId,
    state: combatant,
  };
}

function rollDamageDice(count, sides, useMaximum = false) {
  return Array.from({ length: count }, () => (
    useMaximum ? sides : Math.floor(Math.random() * sides) + 1
  ));
}

function normalizeCondition(name) {
  return normalizeConditionName(name);
}

function getSpellId(spell) {
  return String(spell?.id || spell?.name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function getCombatAbilityPreset(name) {
  const normalizedName = getSpellId({ name });
  return SPELL_PRESETS.find((preset) => (
    getSpellId(preset) === normalizedName
    || getSpellId({ name: preset.name.split(':').pop().trim() }) === normalizedName
  ));
}

function getConsumableDescription(item) {
  if (item.desc || item.description) return item.desc || item.description;
  const preset = CONSUMABLE_PRESETS.find((candidate) => getSpellId(candidate) === getSpellId(item));
  if (preset?.desc) return preset.desc;
  return `${item.name}: ${item.effectType || 'consumível'}${item.value ? ` (${item.value})` : ''}${item.conditionTarget ? ` — condição: ${item.conditionTarget}` : ''}.`;
}

function hasCondition(combatant, condition) {
  const key = normalizeCondition(condition);
  return (combatant.conditions || []).some((name) => normalizeCondition(name) === key);
}

function addCondition(combatant, name) {
  const condition = normalizeCondition(name);
  if (hasCondition(combatant, condition)) return combatant;
  const duration = conditionDuration(condition);
  const next = {
    ...combatant,
    conditions: [...(combatant.conditions || []), getCanonicalConditionName(name)],
    conditionDurations: { ...(combatant.conditionDurations || {}) },
  };
  if (duration !== null) next.conditionDurations[condition] = duration;
  return next;
}

function removeCondition(combatant, condition) {
  const key = normalizeCondition(condition);
  const next = {
    ...combatant,
    conditions: (combatant.conditions || []).filter((name) => normalizeCondition(name) !== key),
    conditionDurations: { ...(combatant.conditionDurations || {}) },
  };
  Object.keys(next.conditionDurations).forEach((durationKey) => {
    if (normalizeCondition(durationKey) === key) delete next.conditionDurations[durationKey];
  });
  if (key === 'caido') next.stabilized = false;
  return next;
}

function getActiveEffectValue(combatant, key) {
  return (combatant.activeEffects || []).reduce((total, effect) => total + (effect[key] || 0), 0);
}

function getPhysicalResistance(combatant) {
  return getActiveEffectValue(combatant, 'physicalResistance')
    + getArmorRules(combatant.armor, combatant.attributes).physicalResistance;
}

function isPhysicalAttribute(attributeKey) {
  return ['for', 'agi', 'vig'].includes(String(attributeKey || '').toLowerCase());
}

function applyActiveEffect(combatant, effect) {
  return {
    ...combatant,
    activeEffects: [
      ...(combatant.activeEffects || []).filter((activeEffect) => activeEffect.id !== effect.id),
      effect,
    ],
  };
}

function isIncapacitated(combatant) {
  return ['caido', 'paralisado', 'petrificado', 'inconsciente', 'enlouquecido', 'morto', 'atordoado']
    .some((condition) => hasCondition(combatant, condition));
}

function actionBlockReason(combatant, actionType) {
  if (isIncapacitated(combatant)) return 'não pode agir devido às condições atuais';
  if (actionType === 'spell' && hasCondition(combatant, 'silenciado')) {
    return 'está Silenciado e não pode conjurar magias';
  }
  return '';
}

function isRangedAttack(weapon) {
  const range = String(weapon.range || weapon.rangeType || '').toLowerCase();
  const name = String(weapon.name || '').toLowerCase();
  return ['ranged', 'distancia', 'distância', 'longa'].some((value) => range.includes(value))
    || /arco|besta|fund[aã]o|arma de fogo/.test(name);
}

function isUnprepared(combatant) {
  const conditions = (combatant.conditions || []).map(normalizeCondition);
  return combatant.isSurprised === true
    || combatant.surprised === true
    || conditions.some((condition) => ['desprevenido', 'surpreso', 'surpreendido', 'surpresa'].includes(condition));
}

function hasProtection(combatant) {
  const armor = normalizeCondition(combatant.armor);
  const hasArmor = armor !== '' && armor !== 'none' && armor !== 'sem armadura';
  const hasShield = (combatant.weapons || []).some((weapon) => /escudo|protecao|proteção/i.test(weapon.name || ''));
  return hasArmor || hasShield;
}

function conditionDuration(condition) {
  const durationDice = {
    cegueira: [1, 4],
    paralisia: [1, 3],
    veneno: [1, 6],
    silencio: [1, 4],
    tontura: [1, 4],
    queimando: [1, 4],
    inconsciente: [1, 4],
  }[condition];
  if (!durationDice) return null;
  const [count, sides] = durationDice;
  return rollDamageDice(count, sides).reduce((sum, roll) => sum + roll, 0);
}

function rollSkillCheck(combatant, skillId, dc = 0) {
  const skill = ECOS_SKILLS.find((item) => item.id === skillId);
  const attributeKey = {
    FOR: 'for',
    AGI: 'agi',
    INT: 'int',
    VIG: 'vig',
    PRE: 'pre',
  }[skill?.attr] || 'pre';
  const attributeValue = combatant.attributes?.[attributeKey] ?? 1;
  const isTrained = isSkillTrained(combatant, skillId);
  const isResistance = ['fortitude', 'reflexos', 'vontade'].includes(skillId);
  let modifier = getSkillTrainingBonus(combatant, skillId);
  const armor = getArmorRules(combatant.armor, combatant.attributes);
  modifier += armor.skillPenalties?.[skillId] || 0;
  if (armor.overloaded && isPhysicalAttribute(attributeKey)) modifier -= 2;
  if (skillId === 'furtividade') modifier += getActiveEffectValue(combatant, 'stealthBonus');
  if (hasCondition(combatant, 'perturbado')) modifier -= 2;
  if (isResistance && hasCondition(combatant, 'envenenado')) modifier -= 2;

  const isExhausted = hasCondition(combatant, 'exausto')
    || (combatant.resourceCurrent === 0 && (combatant.resourceMax ?? 0) > 0);
  const result = rollEcosAttributeTest(attributeValue, modifier, isExhausted);
  const automaticFailure = hasCondition(combatant, 'inconsciente')
    && ['fortitude', 'reflexos'].includes(skillId);
  return {
    ...result,
    modifier,
    isTrained,
    automaticFailure,
    isSuccess: !automaticFailure && (result.isCritSuccess || (!result.isCritFail && result.total >= dc)),
  };
}

export function CombatProvider({ children }) {
  const { characters, visibleCharacters, updateCombatantEffects } = useCharacters();
  const { activeCampaign, isMaster, user } = useProfiles();
  const { showToast } = useToast();
  const { addFeedEvent } = useFeed();
  const { addDiceLog } = useDice();
  const activeCampaignId = activeCampaign?.id || null;
  const useRemoteStorage = isSupabaseConfigured && Boolean(supabase);

  const [selectedForCombat, setSelectedForCombat] = useState(() => {
    if (useRemoteStorage) return [];
    const saved = loadStoredData();
    return saved?.selectedForCombat || [];
  });

  const [combat, setCombat] = useState(() => {
    if (useRemoteStorage) {
      return {
        active: false,
        sessionId: null,
        round: 1,
        turnIndex: 0,
        gridCols: 20,
        gridRows: 15,
        combatants: []
      };
    }
    const saved = loadStoredData();
    return saved?.combat || {
      active: false,
      round: 1,
      turnIndex: 0,
      gridCols: 20,
      gridRows: 15,
      combatants: []
    };
  });

  const [pendingAction, setPendingAction] = useState(null);
  const skipNextRemoteSyncRef = useRef(false);
  const syncTimerRef = useRef(null);
  const reloadTimerRef = useRef(null);

  const loadCombatFromSupabase = useCallback(async () => {
    if (!useRemoteStorage) return;
    if (!user || !activeCampaignId) {
      skipNextRemoteSyncRef.current = true;
      setCombat({ active: false, sessionId: null, round: 1, turnIndex: 0, gridCols: 20, gridRows: 15, combatants: [] });
      return;
    }

    const { data: session, error: sessionError } = await supabase
      .from('combat_sessions')
      .select('id, campaign_id, status, round, turn_index, grid_cols, grid_rows, revision')
      .eq('campaign_id', activeCampaignId)
      .eq('status', 'active')
      .maybeSingle();

    if (sessionError) {
      showToast(`Erro ao carregar combate: ${sessionError.message}`, 'error');
      return;
    }

    if (!session) {
      skipNextRemoteSyncRef.current = true;
      setCombat({ active: false, sessionId: null, round: 1, turnIndex: 0, gridCols: 20, gridRows: 15, combatants: [] });
      return;
    }

    const [combatantsRes, privateRes] = await Promise.all([
      supabase
        .from('combatants')
        .select('id, character_id, owner_user_id, name, character_type, initiative, initiative_base, grid_x, grid_y, conditions')
        .eq('combat_id', session.id)
        .eq('campaign_id', activeCampaignId)
        .order('initiative', { ascending: false })
        .order('initiative_base', { ascending: false })
        .order('name', { ascending: true }),
      supabase
        .from('combatant_private_state')
        .select('combatant_id, state')
        .eq('campaign_id', activeCampaignId),
    ]);

    if (combatantsRes.error) {
      showToast(`Erro ao carregar combatentes: ${combatantsRes.error.message}`, 'error');
      return;
    }
    if (privateRes.error) {
      showToast(`Erro ao carregar estado do combate: ${privateRes.error.message}`, 'error');
      return;
    }

    const privateMap = new Map((privateRes.data || []).map((row) => [row.combatant_id, row.state]));
    const loadedCombatants = (combatantsRes.data || []).map((row) => {
      const privateState = privateMap.get(row.id);
      if (privateState && typeof privateState === 'object') {
        return {
          ...privateState,
          id: row.character_id || privateState.id || row.id,
          combatantId: row.id,
          instanceId: row.id,
          ownerProfileId: row.owner_user_id || '',
          name: row.name,
          type: row.character_type,
          rolledInit: row.initiative,
          initiativeBase: row.initiative_base,
          gridX: Number.isFinite(row.grid_x) ? row.grid_x : 0,
          gridY: Number.isFinite(row.grid_y) ? row.grid_y : 0,
          conditions: Array.isArray(row.conditions) ? row.conditions : [],
          hasPrivateState: true,
        };
      }
      return {
        id: row.character_id || row.id,
        combatantId: row.id,
        instanceId: row.id,
        ownerProfileId: row.owner_user_id || '',
        name: row.name,
        type: row.character_type,
        rolledInit: row.initiative,
        initiativeBase: row.initiative_base,
        gridX: Number.isFinite(row.grid_x) ? row.grid_x : 0,
        gridY: Number.isFinite(row.grid_y) ? row.grid_y : 0,
        conditions: Array.isArray(row.conditions) ? row.conditions : [],
        hasPrivateState: false,
      };
    });

    loadedCombatants.sort(compareCombatantsByInitiative);

    skipNextRemoteSyncRef.current = true;
    setCombat({
      active: true,
      sessionId: session.id,
      round: session.round,
      turnIndex: Math.min(session.turn_index, Math.max(0, loadedCombatants.length - 1)),
      gridCols: Number.isFinite(session.grid_cols) ? session.grid_cols : 20,
      gridRows: Number.isFinite(session.grid_rows) ? session.grid_rows : 15,
      combatants: loadedCombatants,
    });
  }, [activeCampaignId, showToast, useRemoteStorage, user]);

  useEffect(() => {
    if (!useRemoteStorage) return undefined;
    loadCombatFromSupabase();

    if (!user || !activeCampaignId) return undefined;
    const scheduleReload = () => {
      if (isMaster && syncTimerRef.current) return;
      if (reloadTimerRef.current) window.clearTimeout(reloadTimerRef.current);
      reloadTimerRef.current = window.setTimeout(() => {
        if (isMaster && syncTimerRef.current) return;
        loadCombatFromSupabase();
      }, 150);
    };

    const channel = supabase
      .channel(`combat:${activeCampaignId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'combat_sessions', filter: `campaign_id=eq.${activeCampaignId}` }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'combatants', filter: `campaign_id=eq.${activeCampaignId}` }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'combatant_private_state', filter: `campaign_id=eq.${activeCampaignId}` }, scheduleReload)
      .subscribe();

    return () => {
      if (reloadTimerRef.current) window.clearTimeout(reloadTimerRef.current);
      supabase.removeChannel(channel);
    };
  }, [activeCampaignId, isMaster, loadCombatFromSupabase, useRemoteStorage, user]);

  // Persiste estado de combate (localStorage no modo offline ou Supabase para o Mestre)
  useEffect(() => {
    if (!useRemoteStorage) {
      const current = loadStoredData() || {};
      saveStoredDataDebounced({
        ...current,
        selectedForCombat,
        combat
      });
      return;
    }

    if (skipNextRemoteSyncRef.current) {
      skipNextRemoteSyncRef.current = false;
      return;
    }

    if (!isMaster || !activeCampaignId || !user?.id || !combat.active || !combat.sessionId) return;

    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    const snapshot = combat;
    syncTimerRef.current = window.setTimeout(async () => {
      const { error: sessionError } = await supabase
        .from('combat_sessions')
        .update({
          round: snapshot.round,
          turn_index: snapshot.turnIndex,
          grid_cols: snapshot.gridCols || 20,
          grid_rows: snapshot.gridRows || 15,
          updated_by: user.id,
        })
        .eq('id', snapshot.sessionId)
        .eq('campaign_id', activeCampaignId);

      if (sessionError) {
        showToast(`Erro ao sincronizar turno: ${sessionError.message}`, 'error');
        return;
      }

      if (snapshot.combatants.length > 0) {
        const combatantRows = snapshot.combatants.map((c) => buildCombatantRow(c, activeCampaignId, snapshot.sessionId));
        const privateRows = snapshot.combatants.map((c) => buildPrivateStateRow(c, activeCampaignId));

        const combRes = await supabase.from('combatants').upsert(combatantRows, { onConflict: 'id' });
        if (combRes.error) {
          showToast(`Erro ao sincronizar combatentes: ${combRes.error.message}`, 'error');
          return;
        }
        const privRes = await supabase.from('combatant_private_state').upsert(privateRows, { onConflict: 'combatant_id' });
        if (privRes.error) showToast(`Erro ao sincronizar estado: ${privRes.error.message}`, 'error');
      }
    }, 250);
  }, [activeCampaignId, combat, isMaster, selectedForCombat, showToast, useRemoteStorage, user?.id]);

  useEffect(() => () => {
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
  }, []);

  useEffect(() => {
    if (useRemoteStorage && !isMaster) return;
    updateCombatantEffects(combat.combatants);
  }, [combat.combatants, isMaster, updateCombatantEffects, useRemoteStorage]);

  const toggleSelectForCombat = useCallback((id) => {
    setSelectedForCombat(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  }, []);

  const selectAllForCombat = useCallback((select) => {
    if (select) {
      setSelectedForCombat(visibleCharacters.map(c => c.id));
    } else {
      setSelectedForCombat([]);
    }
  }, [visibleCharacters]);

  const startCombat = useCallback(async () => {
    if (useRemoteStorage && !isMaster) {
      showToast('Apenas o Mestre pode iniciar o combate.', 'error');
      return;
    }
    const visibleCharacterIds = new Set(visibleCharacters.map((character) => character.id));
    const selectedCharacterIds = selectedForCombat.filter((id) => visibleCharacterIds.has(id));
    if (selectedCharacterIds.length === 0) {
      showToast("Selecione pelo menos 1 personagem para o combate!", "error");
      return;
    }

    const combatants = [];

    selectedCharacterIds.forEach(id => {
      const template = characters.find(c => c.id === id);
      if (!template) return;

      const initiativeBase = Number.isFinite(template.initBonus) ? Math.trunc(template.initBonus) : 0;
      const d20 = rollInitiativeDie();
      const totalInit = d20 + initiativeBase;
      const humanityCurrent = template.humanityCurrent ?? template.humanityMax ?? 100;
      const initialConditions = Array.isArray(template.conditions) ? [...template.conditions] : [];
      const armorRules = getArmorRules(template.armor, template.attributes);
      const armorStats = getArmorAdjustedStats(template);
      if (armorRules.overloaded && !initialConditions.some((condition) => normalizeCondition(condition) === 'sobrecarregado')) {
        initialConditions.push('Sobrecarregado');
      }
      if (armorRules.vulnerable && !initialConditions.some((condition) => normalizeCondition(condition) === 'vulneravel')) {
        initialConditions.push('Vulnerável');
      }
      if (humanityCurrent === 0 && !hasCondition({ conditions: initialConditions }, 'enlouquecido')) {
        initialConditions.push('Enlouquecido');
      }
      const generatedPassiveEffects = buildPermanentPassiveEffects(
        template.race,
        template.type === 'Monstro' ? '' : template.characterClass,
        template.lineage,
        template.god
      );
      const passiveEffects = [
        ...generatedPassiveEffects,
        ...(Array.isArray(template.passiveEffects) ? template.passiveEffects : [])
          .filter((saved) => !generatedPassiveEffects.some((generated) => generated.name === saved.name)),
      ];
      const persistentCombatEffects = (template.activeEffects || [])
        .filter((effect) => effect.id === 'magia-inata');

      const combatantId = useRemoteStorage ? createCombatantId() : generateId();
      combatants.push({
        id: template.id,
        combatantId,
        instanceId: combatantId,
        ownerProfileId: template.ownerProfileId || '',
        hasPrivateState: true,
        name: template.name,
        type: template.type,
        race: template.race || (template.type === 'Monstro' ? '' : 'Humano'),
        characterClass: template.type === 'Monstro' ? '' : template.characterClass || 'Combatente',
        lineage: template.lineage || '',
        god: template.god || 'nenhum',
        hpMax: template.hpMax,
        hpCurrent: template.hpMax,
        defense: armorStats.defense,
        initBonus: template.initBonus,
        initiativeBase,
        resourceMax: template.resourceMax ?? 4,
        resourceCurrent: template.resourceMax ?? 4,
        humanityMax: template.humanityMax ?? 100,
        humanityCurrent,
        movement: armorStats.movement,
        armor: template.armor ?? 'none',
        armorRulesVersion: 2,
        armorCondition: armorRules.overloaded ? 'Sobrecarregado' : (armorRules.vulnerable ? 'Vulnerável' : null),
        attributes: template.attributes,
        skillTraining: template.skillTraining
          && typeof template.skillTraining === 'object'
          && !Array.isArray(template.skillTraining)
          ? { ...template.skillTraining }
          : undefined,
        trainedSkills: Array.isArray(template.trainedSkills) ? [...template.trainedSkills] : [],
        rolledInit: totalInit,
        diceResult: d20,
        conditions: initialConditions,
        conditionDurations: {},
        activeEffects: [...persistentCombatEffects],
        temporaryHp: 0,
        freeNextSpell: template.freeNextSpell === true,
        longRestAbilitiesUsed: Array.isArray(template.longRestAbilitiesUsed)
          ? [...template.longRestAbilitiesUsed]
          : [],
        fallsThisCombat: 0,
        stabilized: false,
        reactionsRemaining: 1,
        notes: template.notes,
        avatar: template.avatar || '',
        weapons: Array.isArray(template.weapons) ? JSON.parse(JSON.stringify(template.weapons)) : [],
        spells: Array.isArray(template.spells) ? JSON.parse(JSON.stringify(template.spells)) : [],
        consumables: Array.isArray(template.consumables) ? JSON.parse(JSON.stringify(template.consumables)) : [],
        passiveEffects,
        skills: template.skills || ''
      });
    });

    rerollEqualInitiatives(combatants);
    combatants.sort(compareCombatantsByInitiative);

    const initialGridCols = 20;
    const initialGridRows = 15;
    let playerIdx = 0;
    let enemyIdx = 0;
    combatants.forEach((combatant) => {
      if (combatant.type === 'Jogador') {
        combatant.gridX = 1 + Math.floor(playerIdx / 11);
        combatant.gridY = 2 + (playerIdx % 11);
        playerIdx += 1;
      } else {
        combatant.gridX = initialGridCols - 2 - Math.floor(enemyIdx / 11);
        combatant.gridY = 2 + (enemyIdx % 11);
        enemyIdx += 1;
      }
    });

    if (useRemoteStorage) {
      if (!activeCampaignId || !user?.id) {
        showToast('Selecione uma campanha antes de iniciar o combate.', 'error');
        return;
      }

      await supabase
        .from('combat_sessions')
        .update({ status: 'ended', updated_by: user.id })
        .eq('campaign_id', activeCampaignId)
        .eq('status', 'active');

      const { data: session, error: sessionError } = await supabase
        .from('combat_sessions')
        .insert({
          campaign_id: activeCampaignId,
          status: 'active',
          round: 1,
          turn_index: 0,
          grid_cols: initialGridCols,
          grid_rows: initialGridRows,
        })
        .select('id')
        .single();

      if (sessionError || !session) {
        showToast(`Erro ao iniciar combate: ${sessionError?.message || 'falha desconhecida'}`, 'error');
        return;
      }

      const combRes = await supabase
        .from('combatants')
        .insert(combatants.map((c) => buildCombatantRow(c, activeCampaignId, session.id)));

      if (combRes.error) {
        await supabase.from('combat_sessions').update({ status: 'ended', updated_by: user.id }).eq('id', session.id);
        showToast(`Erro ao registrar combatentes: ${combRes.error.message}`, 'error');
        return;
      }

      const privRes = await supabase
        .from('combatant_private_state')
        .insert(combatants.map((c) => buildPrivateStateRow(c, activeCampaignId)));

      if (privRes.error) {
        await supabase.from('combat_sessions').update({ status: 'ended', updated_by: user.id }).eq('id', session.id);
        showToast(`Erro ao registrar estado dos combatentes: ${privRes.error.message}`, 'error');
        return;
      }

      skipNextRemoteSyncRef.current = true;
      setCombat({
        active: true,
        sessionId: session.id,
        round: 1,
        turnIndex: 0,
        gridCols: initialGridCols,
        gridRows: initialGridRows,
        combatants
      });
    } else {
      setCombat({
        active: true,
        round: 1,
        turnIndex: 0,
        gridCols: initialGridCols,
        gridRows: initialGridRows,
        combatants
      });
    }

    showToast("Iniciativa rolada! Combate iniciado.");
    addFeedEvent({
      type: 'turn',
      title: 'Combate Iniciado',
      detail: `Iniciativa rolada para ${combatants.length} combatentes. 1ª Rodada iniciada! Primeiro a agir: **${combatants[0].name}** (Iniciativa: ${combatants[0].rolledInit}).`,
      badge: 'Início',
      badgeColor: 'bg-red-950 text-red-400 border-red-800'
    });
  }, [activeCampaignId, isMaster, selectedForCombat, visibleCharacters, characters, showToast, addFeedEvent, useRemoteStorage, user?.id]);

  const endCombat = useCallback(async () => {
    if (useRemoteStorage && !isMaster) {
      showToast('Apenas o Mestre pode encerrar o combate.', 'error');
      return;
    }
    if (window.confirm("Encerrar o combate atual? O estado do combate será apagado.")) {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      if (useRemoteStorage && activeCampaignId && user?.id) {
        const query = supabase
          .from('combat_sessions')
          .update({ status: 'ended', updated_by: user.id })
          .eq('campaign_id', activeCampaignId)
          .eq('status', 'active');
        const { error } = combat.sessionId ? await query.eq('id', combat.sessionId) : await query;
        if (error) {
          showToast(`Erro ao encerrar combate: ${error.message}`, 'error');
          return;
        }
      }

      updateCombatantEffects(combat.combatants.map((combatant) => ({
        ...combatant,
        activeEffects: (combatant.activeEffects || []).filter((effect) => effect.id === 'magia-inata'),
        temporaryHp: 0,
      })));
      skipNextRemoteSyncRef.current = true;
      setCombat({
        active: false,
        sessionId: null,
        round: 1,
        turnIndex: 0,
        combatants: []
      });
      showToast("Combate encerrado.");
      addFeedEvent({
        type: 'turn',
        title: 'Combate Finalizado',
        detail: 'O encontro de combate foi finalizado pelo mestre.',
        badge: 'Fim',
        badgeColor: 'bg-zinc-800 text-zinc-400 border-zinc-700'
      });
    }
  }, [activeCampaignId, combat.combatants, combat.sessionId, isMaster, updateCombatantEffects, showToast, addFeedEvent, useRemoteStorage, user?.id]);

  const nextTurn = useCallback(() => {
    if (!combat.active || combat.combatants.length === 0) return;

    let nextIndex = combat.turnIndex + 1;
    let nextRound = combat.round;
    const startsNewRound = nextIndex >= combat.combatants.length;

    if (startsNewRound) {
      nextIndex = 0;
      nextRound++;
      showToast(`Nova Rodada: Rodada ${nextRound}!`);
      addFeedEvent({
        type: 'turn',
        title: `Nova Rodada: Rodada ${nextRound}`,
        detail: `Iniciando a rodada ${nextRound} do combate.`,
        badge: `Rodada ${nextRound}`,
        badgeColor: 'bg-red-950 text-red-400 border-red-800'
      });
    }

    const combatants = combat.combatants.map((combatant) => {
      if (!startsNewRound || hasCondition(combatant, 'morto')) return combatant;

      const updated = {
        ...combatant,
        conditions: [...(combatant.conditions || [])],
        conditionDurations: { ...(combatant.conditionDurations || {}) },
        activeEffects: [...(combatant.activeEffects || [])],
        reactionsRemaining: 1,
      };

      const damageAtRoundStart = [];
      if (hasCondition(updated, 'sangramento')) damageAtRoundStart.push(['Sangramento', 6]);
      if (hasCondition(updated, 'veneno')) damageAtRoundStart.push(['Veneno', 4]);
      if (hasCondition(updated, 'queimando')) damageAtRoundStart.push(['Queimando', 6]);

      let totalDamage = 0;
      damageAtRoundStart.forEach(([condition, dieSides]) => {
        const damage = Math.floor(Math.random() * dieSides) + 1;
        totalDamage += damage;
        addDiceLog({
          time: formatTime(),
          sides: dieSides,
          count: 1,
          mod: 0,
          rolls: [damage],
          total: damage,
          customText: `🩸 **${updated.name}** sofre ${damage} de dano de ${condition} no início da rodada.`,
        });
        addFeedEvent({
          type: 'condition',
          title: `${condition}: ${updated.name}`,
          badge: `-${damage} PV`,
          badgeColor: 'bg-red-950 text-red-300 border-red-800',
          detail: `Dano contínuo de ${condition}: **1d${dieSides} = ${damage}** PV.`,
        });
      });

      if (totalDamage > 0) {
        updated.hpCurrent = Math.max(0, updated.hpCurrent - totalDamage);
        if (hasCondition(updated, 'inconsciente')) {
          Object.assign(updated, removeCondition(updated, 'inconsciente'));
        }
        if (hasCondition(updated, 'sangrando') && updated.hpCurrent === 0 && !hasCondition(updated, 'inconsciente')) {
          Object.assign(updated, addCondition(updated, 'Inconsciente'));
        }
      }

      if (updated.hpCurrent === 0 && !hasCondition(updated, 'caido')) {
        Object.assign(updated, addCondition(updated, 'Caído'));
        updated.fallsThisCombat = (updated.fallsThisCombat || 0) + 1;
        updated.stabilized = false;
        addFeedEvent({
          type: 'condition',
          title: `${updated.name} caiu a 0 PV`,
          badge: 'Caído',
          badgeColor: 'bg-red-950 text-red-300 border-red-800',
          detail: 'Teste de Vontade DT 15 no início de cada rodada até recuperar PV ou ser estabilizado.',
        });
      }

      if (updated.hpCurrent === 0 && hasCondition(updated, 'caido') && !updated.stabilized) {
        const deathCheck = rollSkillCheck(updated, 'vontade', 15);
        const detail = `Teste de Vontade DT 15: ${deathCheck.formulaText} — ${deathCheck.isSuccess ? 'sobrevive por mais uma rodada' : 'falhou e morreu'}.`;
        addDiceLog({
          time: formatTime(),
          sides: 20,
          count: deathCheck.diceCount,
          mod: deathCheck.modifier,
          rolls: deathCheck.rolls,
          total: deathCheck.total,
          customText: `💀 **${updated.name}** — ${detail}`,
        });
        if (deathCheck.isSuccess) {
          addFeedEvent({
            type: 'condition',
            title: `${updated.name} resistiu à morte`,
            badge: `Vontade ${deathCheck.total}`,
            badgeColor: 'bg-amber-950 text-amber-300 border-amber-700',
            detail,
          });
        } else {
          Object.assign(updated, addCondition(updated, 'Morto'));
          addFeedEvent({
            type: 'condition',
            title: `${updated.name} morreu`,
            badge: 'Morto',
            badgeColor: 'bg-black text-zinc-300 border-zinc-700',
            detail,
          });
        }
      }

      Object.entries(updated.conditionDurations).forEach(([condition, remaining]) => {
        const nextRemaining = remaining - 1;
        if (nextRemaining <= 0) {
          updated.conditions = updated.conditions.filter((name) => normalizeCondition(name) !== condition);
          delete updated.conditionDurations[condition];
          addFeedEvent({
            type: 'condition',
            title: `Condição encerrada: ${updated.name}`,
            badge: condition,
            detail: `A duração de **${condition}** terminou.`,
          });
        } else {
          updated.conditionDurations[condition] = nextRemaining;
        }
      });

      updated.activeEffects = updated.activeEffects.flatMap((effect) => {
        if (effect.remainingRounds === undefined || effect.remainingRounds === null) return [effect];
        const remainingRounds = effect.remainingRounds - 1;
        if (remainingRounds <= 0) {
          addFeedEvent({
            type: 'condition',
            title: `Efeito encerrado: ${updated.name}`,
            badge: effect.name,
            detail: `O efeito de **${effect.name}** terminou.`,
          });
          return [];
        }
        return [{ ...effect, remainingRounds }];
      });

      return updated;
    });

    const activeChar = combatants[nextIndex];
    if (activeChar) {
      addFeedEvent({
        type: 'turn',
        title: `Turno de ${activeChar.name}`,
        detail: `Iniciativa: ${activeChar.rolledInit} | HP: ${activeChar.hpCurrent}/${activeChar.hpMax}`,
        badge: 'Turno',
        badgeColor: 'bg-amber-950 text-amber-400 border-amber-800'
      });
    }

    setCombat({ ...combat, round: nextRound, turnIndex: nextIndex, combatants });
  }, [combat, showToast, addFeedEvent, addDiceLog]);

  const endMyTurn = useCallback(async () => {
    if (!combat.active || combat.combatants.length === 0) return;
    const activeCombatant = combat.combatants[combat.turnIndex];
    if (!activeCombatant || !user?.id || activeCombatant.ownerProfileId !== user.id) {
      showToast('Apenas no seu próprio turno você pode encerrar a ação.', 'error');
      return;
    }

    if (!useRemoteStorage) {
      nextTurn();
      return;
    }

    if (!activeCampaignId) return;
    let nextIndex = combat.turnIndex + 1;
    let nextRound = combat.round;
    if (nextIndex >= combat.combatants.length) {
      nextIndex = 0;
      nextRound += 1;
    }

    const { error } = await supabase.rpc('end_player_turn', {
      target_campaign_id: activeCampaignId,
      target_combatant_id: activeCombatant.combatantId || activeCombatant.instanceId,
      expected_turn_index: combat.turnIndex,
      next_round: nextRound,
      next_turn_index: nextIndex,
    });

    if (error) {
      showToast(`Erro ao encerrar turno: ${error.message}`, 'error');
      return;
    }

    skipNextRemoteSyncRef.current = true;
    setCombat((prev) => ({ ...prev, round: nextRound, turnIndex: nextIndex }));
    showToast(`Turno de ${activeCombatant.name} encerrado.`);
  }, [activeCampaignId, combat.active, combat.combatants, combat.round, combat.turnIndex, nextTurn, showToast, useRemoteStorage, user?.id]);

  const prevTurn = useCallback(() => {
    if (!combat.active || combat.combatants.length === 0) return;

    setCombat(prev => {
      let prevIndex = prev.turnIndex - 1;
      let prevRound = prev.round;

      if (prevIndex < 0) {
        if (prevRound > 1) {
          prevRound--;
          prevIndex = prev.combatants.length - 1;
        } else {
          prevIndex = 0;
        }
      }

      return {
        ...prev,
        round: prevRound,
        turnIndex: prevIndex
      };
    });
  }, [combat.active, combat.combatants.length]);

  const alterHp = useCallback((instanceId, delta, damageType = 'untyped', absorbTemporaryHp = true) => {
    const target = combat.combatants.find((item) => item.instanceId === instanceId);
    if (!target || hasCondition(target, 'morto')) return;

    const physicalResistance = damageType === 'physical'
      ? getPhysicalResistance(target)
      : 0;
    const damageAfterResistance = delta < 0 ? Math.max(0, -delta - physicalResistance) : 0;
    const temporaryHp = target.temporaryHp || 0;
    const absorbedByTemporaryHp = absorbTemporaryHp
      ? Math.min(temporaryHp, damageAfterResistance)
      : 0;
    const hpDamage = damageAfterResistance - absorbedByTemporaryHp;
    const effectiveDelta = delta < 0 ? -hpDamage : delta;
    const nextTemporaryHp = temporaryHp - absorbedByTemporaryHp;
    const formEnded = temporaryHp > 0 && nextTemporaryHp === 0;

    let updated = {
      ...target,
      hpCurrent: Math.max(0, Math.min(target.hpMax, target.hpCurrent + effectiveDelta)),
      temporaryHp: nextTemporaryHp,
      activeEffects: formEnded
        ? (target.activeEffects || []).filter((effect) => effect.id !== 'forma-selvagem')
        : [...(target.activeEffects || [])],
      conditions: [...(target.conditions || [])],
      conditionDurations: { ...(target.conditionDurations || {}) },
    };
    const tookDamage = effectiveDelta < 0;
    if (tookDamage && hasCondition(updated, 'inconsciente')) {
      updated = removeCondition(updated, 'inconsciente');
    }

    if (updated.hpCurrent === 0 && target.hpCurrent > 0) {
      updated = addCondition(updated, 'Caído');
      updated.fallsThisCombat = (target.fallsThisCombat || 0) + 1;
      updated.stabilized = false;

      const deathCheck = rollSkillCheck(updated, 'vontade', 15);
      const detail = `Teste de Vontade DT 15 ao cair: ${deathCheck.formulaText} — ${deathCheck.isSuccess ? 'sobrevive e repetirá o teste por rodada' : 'falhou e morreu'}.`;
      addDiceLog({
        time: formatTime(),
        sides: 20,
        count: deathCheck.diceCount,
        mod: deathCheck.modifier,
        rolls: deathCheck.rolls,
        total: deathCheck.total,
        customText: `💀 **${updated.name}** — ${detail}`,
      });
      if (deathCheck.isSuccess) {
        addFeedEvent({
          type: 'condition',
          title: `${updated.name} caiu a 0 PV e resistiu`,
          badge: `Vontade ${deathCheck.total}`,
          badgeColor: 'bg-amber-950 text-amber-300 border-amber-700',
          detail,
        });
      } else {
        updated = addCondition(updated, 'Morto');
        addFeedEvent({
          type: 'condition',
          title: `${updated.name} morreu`,
          badge: 'Morto',
          badgeColor: 'bg-black text-zinc-300 border-zinc-700',
          detail,
        });
      }
    } else if (updated.hpCurrent > 0) {
      updated = removeCondition(updated, 'caido');
      updated.stabilized = false;
    }
    if (tookDamage && -effectiveDelta > target.hpMax / 2) {
      updated = addCondition(updated, 'Inconsciente');
    }

    if (formEnded) {
      addFeedEvent({
        type: 'spell',
        title: `Forma Selvagem terminou: ${target.name}`,
        badge: 'PV temporários esgotados',
        badgeColor: 'bg-zinc-800 text-zinc-300 border-zinc-700',
        detail: 'Os PV temporários da Forma Selvagem chegaram a 0; os bônus da forma foram removidos.',
        reference: {
          name: 'Forma Selvagem',
          kind: 'ability',
          description: SPELL_PRESETS.find((spell) => spell.id === 'forma-selvagem')?.desc
            || 'Concede Defesa e PV temporários e altera os ataques corpo a corpo.',
        },
      });
    }

    setCombat((prev) => ({
      ...prev,
      combatants: prev.combatants.map((item) => item.instanceId === instanceId
        ? {
            ...item,
            hpCurrent: Math.max(0, Math.min(item.hpMax, item.hpCurrent + effectiveDelta)),
            temporaryHp: nextTemporaryHp,
            activeEffects: updated.activeEffects,
            conditions: updated.conditions,
            conditionDurations: updated.conditionDurations,
            fallsThisCombat: updated.fallsThisCombat,
            stabilized: updated.stabilized,
          }
        : item),
    }));
  }, [combat.combatants, addFeedEvent, addDiceLog]);

  const setHpDirect = useCallback((instanceId, value) => {
    const val = parseInt(value);
    const target = combat.combatants.find((item) => item.instanceId === instanceId);
    if (!target || isNaN(val)) return;
    const nextHp = Math.max(0, Math.min(target.hpMax, val));
    alterHp(instanceId, nextHp - target.hpCurrent, 'untyped', false);
  }, [combat.combatants, alterHp]);

  const alterResource = useCallback((instanceId, delta) => {
    const target = combat.combatants.find((item) => item.instanceId === instanceId);
    if (!target) return;
    const maxRes = target.resourceMax || 5;
    const newRes = Math.max(0, Math.min(maxRes, (target.resourceCurrent ?? maxRes) + delta));
    let updated = { ...target, resourceCurrent: newRes, conditions: [...(target.conditions || [])] };

    if (newRes === 0 && maxRes > 0 && !hasCondition(updated, 'exausto')) {
      updated = addCondition(updated, 'Exausto');
      addFeedEvent({
        type: 'condition',
        title: `😫 ${target.name} ficou Exausto!`,
        badge: 'Exausto',
        badgeColor: 'bg-amber-950 text-amber-300 border-amber-700',
        detail: `Pontos de Foco de **${target.name}** chegaram a 0. Condição **Exausto** ativada (-1 dado em todos os testes).`
      });
    } else if (newRes > 0 && hasCondition(updated, 'exausto')) {
      updated = removeCondition(updated, 'exausto');
    }

    setCombat((prev) => ({
      ...prev,
      combatants: prev.combatants.map((item) => item.instanceId === instanceId
        ? { ...item, resourceCurrent: newRes, conditions: updated.conditions }
        : item),
    }));
  }, [combat.combatants, addFeedEvent, showToast]);

  const setResourceDirect = useCallback((instanceId, value) => {
    const val = parseInt(value);
    setCombat(prev => {
      const updated = prev.combatants.map(c => {
        if (c.instanceId !== instanceId) return c;
        const maxRes = c.resourceMax || 5;
        const newRes = isNaN(val) ? 0 : Math.max(0, Math.min(maxRes, val));
        let next = { ...c, resourceCurrent: newRes, conditions: [...(c.conditions || [])] };
        if (newRes === 0 && maxRes > 0 && !hasCondition(next, 'exausto')) {
          next = addCondition(next, 'Exausto');
        } else if (newRes > 0 && hasCondition(next, 'exausto')) {
          next = removeCondition(next, 'exausto');
        }
        return next;
      });
      return { ...prev, combatants: updated };
    });
  }, []);

  const recordSkillCheck = useCallback((combatant, skillId, dc, title) => {
    const result = rollSkillCheck(combatant, skillId, dc);
    const skill = ECOS_SKILLS.find((item) => item.id === skillId);
    const skillName = skill?.name || skillId;
    const detail = `Teste de ${skillName} DT ${dc}: ${result.formulaText} — ${result.isSuccess ? 'sucesso' : 'falha'}.`;
    addDiceLog({
      time: formatTime(),
      sides: 20,
      count: result.diceCount,
      mod: result.modifier,
      rolls: result.rolls,
      total: result.total,
      customText: `🎲 **${combatant.name}** — ${detail}`,
    });
    addFeedEvent({
      type: 'combat',
      title,
      badge: result.isSuccess ? 'Sucesso' : 'Falha',
      badgeColor: result.isSuccess
        ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
        : 'bg-red-950 text-red-300 border-red-800',
      detail,
      reference: {
        name: skillName,
        kind: 'skill',
        description: skill?.desc || `Perícia utilizada para resolver testes de ${skillName}.`,
      },
    });
    return result;
  }, [addDiceLog, addFeedEvent]);

  const recordAttributeCheck = useCallback((combatant, attributeKey, dc, title) => {
    const armor = getArmorRules(combatant.armor, combatant.attributes);
    const modifier = (hasCondition(combatant, 'perturbado') ? -2 : 0)
      - (armor.overloaded && isPhysicalAttribute(attributeKey) ? 2 : 0);
    const isExhausted = hasCondition(combatant, 'exausto')
      || (combatant.resourceCurrent === 0 && (combatant.resourceMax ?? 0) > 0);
    const result = rollEcosAttributeTest(combatant.attributes?.[attributeKey] ?? 1, modifier, isExhausted);
    const isSuccess = result.isCritSuccess || (!result.isCritFail && result.total >= dc);
    const attributeName = { for: 'Força', agi: 'Agilidade', int: 'Intelecto', vig: 'Vigor', pre: 'Presença' }[attributeKey];
    const detail = `Teste de ${attributeName} DT ${dc}: ${result.formulaText} — ${isSuccess ? 'sucesso' : 'falha'}.`;
    addDiceLog({
      time: formatTime(),
      sides: 20,
      count: result.diceCount,
      mod: modifier,
      rolls: result.rolls,
      total: result.total,
      customText: `🎲 **${combatant.name}** — ${detail}`,
    });
    addFeedEvent({
      type: 'combat',
      title,
      badge: isSuccess ? 'Sucesso' : 'Falha',
      badgeColor: isSuccess
        ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
        : 'bg-red-950 text-red-300 border-red-800',
      detail,
    });
    return { ...result, isSuccess };
  }, [addDiceLog, addFeedEvent]);

  const stabilizeCombatant = useCallback((actorId, targetId) => {
    const actor = combat.combatants.find((item) => item.instanceId === actorId);
    const target = combat.combatants.find((item) => item.instanceId === targetId);
    if (!actor || !target || !hasCondition(target, 'caido') || hasCondition(target, 'morto')) return;
    if (isIncapacitated(actor)) {
      showToast(`${actor.name} não pode agir devido às condições atuais.`, 'error');
      return;
    }

    const dc = 20 + Math.max(0, (target.fallsThisCombat || 1) - 1) * 5;
    const result = recordSkillCheck(actor, 'medicina', dc, `${actor.name} tenta estabilizar ${target.name}`);
    if (!result.isSuccess) {
      showToast(`Falha ao estabilizar ${target.name} (DT ${dc}).`, 'error');
      return;
    }

    setCombat((prev) => ({
      ...prev,
      combatants: prev.combatants.map((item) => item.instanceId === targetId
        ? { ...item, stabilized: true }
        : item),
    }));
    showToast(`${target.name} foi estabilizado e não precisará repetir o teste de Vontade.`);
  }, [combat.combatants, recordSkillCheck, showToast]);

  const calmCombatant = useCallback((actorId, targetId) => {
    const actor = combat.combatants.find((item) => item.instanceId === actorId);
    const target = combat.combatants.find((item) => item.instanceId === targetId);
    if (!actor || !target || !hasCondition(target, 'perturbado') || isIncapacitated(actor)) return;
    const result = recordSkillCheck(actor, 'vontade', 15, `${actor.name} tenta acalmar ${target.name}`);
    if (result.isSuccess) {
      setCombat((prev) => ({
        ...prev,
        combatants: prev.combatants.map((item) => item.instanceId === targetId
          ? removeCondition(item, 'perturbado')
          : item),
      }));
      showToast(`${target.name} foi acalmado.`);
    } else {
      showToast(`${actor.name} não conseguiu acalmar ${target.name}.`, 'error');
    }
  }, [combat.combatants, recordSkillCheck, showToast]);

  const calmMadness = useCallback((actorId, targetId) => {
    const actor = combat.combatants.find((item) => item.instanceId === actorId);
    const target = combat.combatants.find((item) => item.instanceId === targetId);
    if (!actor || !target || !hasCondition(target, 'enlouquecido') || isIncapacitated(actor)) return;
    const result = recordSkillCheck(actor, 'diplomacia', 20, `${actor.name} tenta reorientar ${target.name}`);
    if (result.isSuccess) {
      setCombat((prev) => ({
        ...prev,
        combatants: prev.combatants.map((item) => item.instanceId === targetId
          ? removeCondition(item, 'enlouquecido')
          : item),
      }));
      showToast(`${target.name} foi reorientado por ${actor.name}.`);
    } else {
      showToast(`${actor.name} não conseguiu reorientar ${target.name}.`, 'error');
    }
  }, [combat.combatants, recordSkillCheck, showToast]);

  const stopBleeding = useCallback((actorId, targetId) => {
    const actor = combat.combatants.find((item) => item.instanceId === actorId);
    const target = combat.combatants.find((item) => item.instanceId === targetId);
    if (!actor || !target || !hasCondition(target, 'sangrando') || isIncapacitated(actor)) return;
    const result = recordSkillCheck(actor, 'medicina', 15, `${actor.name} tenta estancar o sangramento de ${target.name}`);
    if (result.isSuccess) {
      setCombat((prev) => ({
        ...prev,
        combatants: prev.combatants.map((item) => item.instanceId === targetId
          ? removeCondition(item, 'sangrando')
          : item),
      }));
      showToast(`O sangramento de ${target.name} foi estancado.`);
    } else {
      showToast(`Falha ao estancar o sangramento de ${target.name}.`, 'error');
    }
  }, [combat.combatants, recordSkillCheck, showToast]);

  const extinguishFire = useCallback((actorId, targetId) => {
    const actor = combat.combatants.find((item) => item.instanceId === actorId);
    const target = combat.combatants.find((item) => item.instanceId === targetId);
    if (!actor || !target || !hasCondition(target, 'queimando') || isIncapacitated(actor)) return;
    const result = recordAttributeCheck(actor, 'agi', 12, `${actor.name} tenta apagar as chamas de ${target.name}`);
    if (result.isSuccess) {
      setCombat((prev) => ({
        ...prev,
        combatants: prev.combatants.map((item) => item.instanceId === targetId
          ? removeCondition(item, 'queimando')
          : item),
      }));
      showToast(`As chamas de ${target.name} foram apagadas.`);
    } else {
      showToast(`Falha ao apagar as chamas de ${target.name}.`, 'error');
    }
  }, [combat.combatants, recordAttributeCheck, showToast]);

  const wakeCombatant = useCallback((actorId, targetId) => {
    const actor = combat.combatants.find((item) => item.instanceId === actorId);
    const target = combat.combatants.find((item) => item.instanceId === targetId);
    if (!actor || !target || !hasCondition(target, 'inconsciente') || isIncapacitated(actor)) return;
    setCombat((prev) => ({
      ...prev,
      combatants: prev.combatants.map((item) => item.instanceId === targetId
        ? removeCondition(item, 'inconsciente')
        : item),
    }));
    showToast(`${actor.name} acordou ${target.name}.`);
  }, [combat.combatants, showToast]);

  const updateCombatantInit = useCallback((instanceId, value) => {
    const val = parseInt(value) || 0;
    setCombat(prev => {
      const updated = prev.combatants.map(c => 
        c.instanceId === instanceId ? { ...c, rolledInit: val } : c
      );
      updated.sort(compareCombatantsByInitiative);
      return { ...prev, combatants: updated };
    });
  }, []);

  const toggleCondition = useCallback((instanceId, condName) => {
    const target = combat.combatants.find((item) => item.instanceId === instanceId);
    if (!target) return;
    if (target.armorCondition && normalizeCondition(target.armorCondition) === normalizeCondition(condName)) {
      showToast(`${target.armorCondition} é causada pela armadura e não pode ser removida enquanto ela estiver equipada.`, 'error');
      return;
    }
    const wasPresent = hasCondition(target, normalizeCondition(condName));
    const updated = wasPresent ? removeCondition(target, condName) : addCondition(target, condName);

    setCombat((prev) => ({
      ...prev,
      combatants: prev.combatants.map((item) => item.instanceId === instanceId
        ? {
            ...item,
            conditions: updated.conditions,
            conditionDurations: updated.conditionDurations,
            stabilized: updated.stabilized,
          }
        : item),
    }));
    addFeedEvent({
      type: 'condition',
      title: `Status: ${target.name}`,
      badge: condName,
      badgeColor: 'bg-zinc-800 text-zinc-300 border-zinc-700',
      detail: `${!wasPresent ? 'Recebeu' : 'Removeu'} a condição **${condName}**${!wasPresent && updated.conditionDurations?.[normalizeCondition(condName)] ? ` por ${updated.conditionDurations[normalizeCondition(condName)]} rodada(s)` : ''}.`
    });
  }, [combat.combatants, addFeedEvent, showToast]);

  const toggleActiveEffect = useCallback((instanceId, effect) => {
    const target = combat.combatants.find((item) => item.instanceId === instanceId);
    if (!target || !effect?.id) return;
    const current = Array.isArray(target.activeEffects) ? target.activeEffects : [];
    const exists = current.some((item) => item.id === effect.id);
    const nextEffects = exists
      ? current.filter((item) => item.id !== effect.id)
      : [...current, effect];

    setCombat((prev) => ({
      ...prev,
      combatants: prev.combatants.map((item) => item.instanceId === instanceId
        ? { ...item, activeEffects: nextEffects }
        : item),
    }));
    addFeedEvent({
      type: 'condition',
      title: `Efeito: ${target.name}`,
      badge: effect.name,
      badgeColor: effect.isNegative
        ? 'bg-red-950 text-red-300 border-red-800'
        : 'bg-emerald-950 text-emerald-300 border-emerald-800',
      detail: `${!exists ? 'Recebeu' : 'Removeu'} o efeito **${effect.name}**.`,
    });
  }, [combat.combatants, addFeedEvent]);

  const applyCondition = useCallback((instanceId, condName) => {
    const target = combat.combatants.find((item) => item.instanceId === instanceId);
    if (!target || hasCondition(target, normalizeCondition(condName))) return;
    const updated = addCondition(target, condName);
    setCombat((prev) => ({
      ...prev,
      combatants: prev.combatants.map((item) => item.instanceId === instanceId
        ? {
            ...item,
            conditions: updated.conditions,
            conditionDurations: updated.conditionDurations,
          }
        : item),
    }));
    addFeedEvent({
      type: 'condition',
      title: `Status aplicado: ${target.name}`,
      badge: condName,
      badgeColor: 'bg-zinc-800 text-zinc-300 border-zinc-700',
      detail: `Recebeu a condição **${condName}**${updated.conditionDurations?.[normalizeCondition(condName)] ? ` por ${updated.conditionDurations[normalizeCondition(condName)]} rodada(s)` : ''}.`,
    });
  }, [combat.combatants, addFeedEvent]);

  // Modais de Ação e Targeting
  const openTargetModal = useCallback((actionData) => {
    setPendingAction(actionData);
  }, []);

  const closeTargetModal = useCallback(() => {
    setPendingAction(null);
  }, []);

  const executePendingAction = useCallback((targetInstanceId, isGroup = false, options = {}) => {
    if (!pendingAction) return;

    const { type, actor: queuedActor, weapon, spell, item, itemIndex } = pendingAction;
    const actor = combat.combatants.find((item) => item.instanceId === queuedActor.instanceId) || queuedActor;
    const target = targetInstanceId ? combat.combatants.find(i => i.instanceId === targetInstanceId) : null;
    const currentTime = formatTime();
    const spellId = getSpellId(spell);
    const weaponCondition = type === 'weapon'
      ? ALL_CONDITIONS.find((condition) => normalizeConditionName(condition.name) === normalizeConditionName(weapon.condition))?.name
      : '';
    if (type === 'weapon' && weapon.elementalDamageType) {
      const elementalDiceMatch = String(weapon.elementalDamageDice || '').trim().match(/^(\d+)d(\d+)$/i);
      if (
        !elementalDiceMatch
        || Number(elementalDiceMatch[1]) < 1
        || Number(elementalDiceMatch[1]) > 100
        || Number(elementalDiceMatch[2]) < 1
        || Number(elementalDiceMatch[2]) > 1000
      ) {
        showToast(`Configure os dados de dano elemental de ${weapon.name || 'esta arma'} (ex.: 1d4).`, 'error');
        return;
      }
    }
    if (type === 'spell' && spell?.isCombatAbility && spell.spellType === 'damage' && !target) {
      showToast('Escolha um alvo para usar esta habilidade.', 'error');
      return;
    }
    const addCombatEffect = (instanceId, effect) => {
      setCombat((prev) => ({
        ...prev,
        combatants: prev.combatants.map((combatant) => combatant.instanceId === instanceId
          ? applyActiveEffect(combatant, effect)
          : combatant),
      }));
    };
    const restoreHp = (instanceId, amount) => {
      setCombat((prev) => ({
        ...prev,
        combatants: prev.combatants.map((combatant) => {
          if (combatant.instanceId !== instanceId) return combatant;
          const healed = {
            ...combatant,
            hpCurrent: Math.min(combatant.hpMax, (combatant.hpCurrent || 0) + amount),
          };
          return healed.hpCurrent > 0
            ? { ...removeCondition(healed, 'caido'), stabilized: false }
            : healed;
        }),
      }));
    };
    const applyWeaponBuff = (buffEffectId, recipientType, weaponName, attacker, target) => {
      const effect = WEAPON_BUFFS.find((candidate) => candidate.id === buffEffectId);
      const recipient = recipientType === 'target' ? target : attacker;
      if (!effect || !recipient) return;

      if (effect.healDice) {
        const healMatch = effect.healDice.match(/^(\d+)d(\d+)$/i);
        if (!healMatch) {
          showToast(`Os dados de cura de ${effect.name} são inválidos.`, 'error');
          return;
        }
        const rolls = rollDamageDice(parseInt(healMatch[1]), parseInt(healMatch[2]));
        const healedAmount = rolls.reduce((sum, roll) => sum + roll, 0);
        restoreHp(recipient.instanceId, healedAmount);
        addFeedEvent({
          type: 'condition',
          title: `Cura pela arma: ${recipient.name}`,
          badge: `+${healedAmount} PV`,
          badgeColor: 'bg-emerald-950 text-emerald-300 border-emerald-800',
          detail: `${attacker.name} acertou com ${weaponName}; ${recipient.name} recuperou ${healedAmount} PV (${effect.name}).`,
        });
        return;
      }

      addCombatEffect(recipient.instanceId, { ...effect });
      addFeedEvent({
        type: 'condition',
        title: `Efeito de arma: ${recipient.name}`,
        badge: effect.name,
        badgeColor: 'bg-emerald-950 text-emerald-300 border-emerald-800',
        detail: `${attacker.name} acertou com ${weaponName}; ${recipient.name} recebeu ${effect.name}.`,
      });
    };
    const isConditionCureSpell = type === 'spell'
      && spellId === 'toque-purificador';

    closeTargetModal();

    const actionBlock = actionBlockReason(actor, type);
    if (actionBlock) {
      showToast(`${actor.name} ${actionBlock}.`, 'error');
      return;
    }

    if (hasCondition(actor, 'tontura') && Math.random() < 0.5) {
      showToast(`😵 ${actor.name} está com Tontura e a ação falhou pelo desequilíbrio!`, 'error');
      addFeedEvent({
        type: 'combat',
        title: `😵 ${actor.name} falhou pelo desequilíbrio`,
        badge: 'Tontura (50%)',
        badgeColor: 'bg-amber-950 text-amber-400 border-amber-800',
        detail: 'A ação falhou pelo efeito de 50% de chance de falha da condição Tontura.',
      });
      return;
    }

    if (
      type === 'spell'
      && spellId === 'forma-selvagem'
      && (actor.longRestAbilitiesUsed || []).includes('forma-selvagem')
    ) {
      showToast(`${actor.name} já usou Forma Selvagem desde o último descanso longo.`, 'error');
      return;
    }

    if (type === 'spell' && spellId === 'camuflagem-sombria' && !Number.isFinite(options.skillDc)) {
      showToast('Defina a DT de Furtividade antes de usar Camuflagem Sombria.', 'error');
      return;
    }

    if (type === 'weapon' && target && hasCondition(target, 'petrificado')) {
      const weaponDescription = `${weapon.type || ''} ${weapon.name || ''}`.toLowerCase();
      if (!/contundente|cajado|martelo|clava|ma[cç]a/.test(weaponDescription)) {
        showToast(`Armas que não causam dano contundente não afetam ${target.name} enquanto está Petrificado.`, 'error');
        return;
      }
    }

    // Opções de Combate Oficiais:
    // 1) Esforço Extra (Livro p. 7): Gastar 1 PF para somar +1d20 no teste
    const useExtraEffort = !isConditionCureSpell && !!options.extraEffort && (actor.resourceCurrent ?? 0) >= 1;
    if (useExtraEffort) {
      alterResource(actor.instanceId, -1);
    }

    // 2) Forçar Magia (Livro p. 44): Sacrificar 1 ponto de Humanidade para +1 dado no efeito da magia
    const useForceMagic = !isConditionCureSpell && !!options.forceMagic && type === 'spell' && (actor.humanityCurrent ?? actor.humanityMax ?? 20) >= 1;
    if (useForceMagic) {
      setCombat(prev => ({
        ...prev,
        combatants: prev.combatants.map(c => c.instanceId === actor.instanceId ? {
          ...c,
          humanityCurrent: Math.max(0, (c.humanityCurrent ?? c.humanityMax ?? 20) - 1),
          conditions: Math.max(0, (c.humanityCurrent ?? c.humanityMax ?? 20) - 1) === 0
           ? (hasCondition(c, 'enlouquecido') ? (c.conditions || []) : [...(c.conditions || []), 'Enlouquecido'])
           : (c.conditions || []),
        } : c)
      }));
    }

    // 3) Defesa Ativa do Alvo (Livro p. 45): Reação de Esquiva (+Reflexos na DEF) ou Bloqueio (Reduz dano por Fortitude)
    let activeDefense = options.activeDefense || 'none';
    const meleeWeapons = (target?.weapons || [])
      .map((counterWeapon, index) => ({ counterWeapon, index }))
      .filter(({ counterWeapon }) => !isRangedAttack(counterWeapon));
    const defaultCounterWeapon = meleeWeapons[0] || {
      counterWeapon: {
        name: 'Punho Desarmado',
        attr: 'FOR',
        hitBonus: 0,
        dice: '1d2',
        baseDamage: 0,
        type: 'contundente',
      },
      index: -1,
    };
    const selectedCounterWeaponIndex = Number.isInteger(options.counterWeaponIndex)
      ? options.counterWeaponIndex
      : defaultCounterWeapon.index;
    const counterWeapon = selectedCounterWeaponIndex === -1
      ? defaultCounterWeapon.counterWeapon
      : target?.weapons?.[selectedCounterWeaponIndex];
    let consumesReaction = false;

    if (target && activeDefense !== 'none') {
      const hasReaction = (target.reactionsRemaining ?? 1) > 0;
      const targetArmorRules = getArmorRules(target.armor, target.attributes);
      const canCounterattack = type === 'weapon'
        && target.instanceId !== actor.instanceId
        && !isRangedAttack(weapon)
        && isSkillTrained(target, 'luta')
        && counterWeapon
        && !isRangedAttack(counterWeapon);
      if (isIncapacitated(target) || target.hpCurrent <= 0 || isUnprepared(target) || !hasReaction) {
        activeDefense = 'none';
        showToast(`${target.name} não pode usar uma reação defensiva agora.`, 'error');
      } else if (!targetArmorRules.canReact) {
        activeDefense = 'none';
        showToast(`${target.name} está Vulnerável pela armadura e não pode usar Reações Defensivas.`, 'error');
      } else if (activeDefense === 'esquiva' && !targetArmorRules.canDodge) {
        activeDefense = 'none';
        showToast(`${target.name} não pode Esquivar usando Armadura Pesada.`, 'error');
      } else if (activeDefense === 'counterattack' && !canCounterattack) {
        activeDefense = 'none';
        showToast(`${target.name} precisa estar treinado em Luta e ter uma arma corpo a corpo para contra-atacar.`, 'error');
      } else if (activeDefense === 'bloqueio' && !hasProtection(target)) {
        activeDefense = 'none';
        showToast(`${target.name} precisa usar uma proteção ou escudo para bloquear.`, 'error');
      } else {
        consumesReaction = true;
      }
    }
    if (consumesReaction && type !== 'weapon') {
      setCombat((prev) => ({
        ...prev,
        combatants: prev.combatants.map((combatant) => combatant.instanceId === target.instanceId
          ? { ...combatant, reactionsRemaining: Math.max(0, (combatant.reactionsRemaining ?? 1) - 1) }
          : combatant),
      }));
    }

    const resolveCounterattack = () => {
      if (!target || !counterWeapon) return;
      if (hasCondition(target, 'tontura') && Math.random() < 0.5) {
        showToast(`😵 ${target.name} está com Tontura e o contra-ataque falhou!`, 'error');
        addFeedEvent({
          type: 'combat',
          title: `😵 ${target.name} falhou pelo desequilíbrio`,
          badge: 'Tontura (50%)',
          badgeColor: 'bg-amber-950 text-amber-400 border-amber-800',
          detail: 'O contra-ataque falhou pelo efeito de 50% de chance de falha da condição Tontura.',
        });
        return;
      }
      let counterAttrKey = 'for';
      const rawCounterAttr = (counterWeapon.attr || counterWeapon.atributo || '').toUpperCase();
      if (rawCounterAttr.includes('AGI') || rawCounterAttr.includes('DES')) counterAttrKey = 'agi';
      else if (rawCounterAttr.includes('INT')) counterAttrKey = 'int';
      else if (rawCounterAttr.includes('PRE') || rawCounterAttr.includes('SAB')) counterAttrKey = 'pre';
      else if (rawCounterAttr.includes('VIG') || rawCounterAttr.includes('CON')) counterAttrKey = 'vig';

      let counterHitBonus = counterWeapon.hitBonus || 0;
      if (getArmorRules(target.armor, target.attributes).overloaded && isPhysicalAttribute(counterAttrKey)) {
        counterHitBonus -= 2;
      }
      if (hasCondition(target, 'perturbado')) counterHitBonus -= 2;
      if (hasCondition(target, 'cego')) counterHitBonus -= 4;
      counterHitBonus -= getActiveEffectValue(target, 'attackPenalty');
      const counterExhausted = hasCondition(target, 'exausto')
        || (target.resourceCurrent === 0 && (target.resourceMax ?? 0) > 0);
      const counterRoll = rollEcosAttributeTest(
        target.attributes?.[counterAttrKey] ?? 1,
        counterHitBonus,
        counterExhausted
      );
      const counterDefense = (actor.defense ?? 10)
        + getActiveEffectValue(actor, 'defenseBonus')
        - (hasCondition(actor, 'atordoado') ? 5 : 0);
      const counterHits = counterRoll.isCritSuccess
        || (!counterRoll.isCritFail && counterRoll.total >= counterDefense);
      const counterWildShape = (target.activeEffects || []).some((effect) => effect.id === 'forma-selvagem');
      const counterElementalDiceMatch = counterWeapon.elementalDamageType
        ? String(counterWeapon.elementalDamageDice || '').trim().match(/^(\d+)d(\d+)$/i)
        : null;
      if (counterWeapon.elementalDamageType && (
        !counterElementalDiceMatch
        || Number(counterElementalDiceMatch[1]) < 1
        || Number(counterElementalDiceMatch[1]) > 100
        || Number(counterElementalDiceMatch[2]) < 1
        || Number(counterElementalDiceMatch[2]) > 1000
      )) {
        showToast(`Configure os dados de dano elemental de ${counterWeapon.name || 'esta arma'} (ex.: 1d4).`, 'error');
        return;
      }
      const counterDiceMatch = (counterWildShape ? '2d12' : (counterWeapon.dice || '1d6')).match(/(\d+)d(\d+)/i);
      const counterDamageRolls = counterDiceMatch
        ? rollDamageDice(
            parseInt(counterDiceMatch[1]),
            parseInt(counterDiceMatch[2]),
            counterRoll.isCritSuccess
          )
        : [];
      const counterClassBonus = target.type !== 'Monstro' && target.characterClass === 'Combatente' ? 2 : 0;
      const counterDamage = Math.max(0, counterDamageRolls.reduce((sum, roll) => sum + roll, 0)
        + (counterWildShape ? 0 : (counterWeapon.baseDamage || 0) + counterClassBonus)
        + getActiveEffectValue(target, 'damageBonus')
        + getActiveEffectValue(target, 'meleeDamageBonus'));
      const counterElementalDamageRolls = counterElementalDiceMatch
        ? rollDamageDice(
            parseInt(counterElementalDiceMatch[1]),
            parseInt(counterElementalDiceMatch[2]),
            counterRoll.isCritSuccess
          )
        : [];
      const counterElementalDamage = counterElementalDamageRolls.reduce((sum, roll) => sum + roll, 0);
      const counterPhysicalResistance = getPhysicalResistance(actor);
      const counterPhysicalResistanceApplied = Math.min(counterDamage, counterPhysicalResistance);
      const counterDamageAfterResistance = Math.max(0, counterDamage - counterPhysicalResistanceApplied)
        + counterElementalDamage;
      const counterElementalDamageName = ELEMENTAL_DAMAGE_TYPES
        .find((damageType) => damageType.id === counterWeapon.elementalDamageType)?.name;
      const counterWeaponCondition = ALL_CONDITIONS
        .find((condition) => normalizeConditionName(condition.name) === normalizeConditionName(counterWeapon.condition))?.name;
      const counterResultText = counterHits
        ? `Acertou ${actor.name} (${counterRoll.total} vs Defesa ${counterDefense}) e causou ${counterDamageAfterResistance} de dano${counterPhysicalResistanceApplied ? ` após Resistência física (${counterPhysicalResistanceApplied})` : ''}${counterElementalDamage ? `, incluindo ${counterElementalDamage} de dano ${counterElementalDamageName || 'elemental'}` : ''}.`
        : `Errou ${actor.name} (${counterRoll.total} vs Defesa ${counterDefense}).`;

      addDiceLog({
        time: formatTime(),
        sides: 20,
        count: counterRoll.diceCount,
        mod: counterHitBonus,
        rolls: counterRoll.rolls,
        total: counterRoll.total,
        customText: `↩️ **Contra-ataque de ${target.name}** com *${counterWeapon.name}*:\n${counterRoll.formulaText}\n${counterResultText}`,
      });
      addFeedEvent({
        type: 'combat',
        title: `${target.name} contra-atacou ${actor.name}`,
        badge: counterRoll.isCritSuccess ? 'Contra-ataque crítico!' : (counterHits ? 'Acertou' : 'Errou'),
        badgeColor: counterHits
          ? 'bg-amber-950 text-amber-300 border-amber-700'
          : 'bg-zinc-800 text-zinc-300 border-zinc-700',
        detail: `Arma: **${counterWeapon.name}**\nTeste: ${counterRoll.formulaText}\n${counterResultText}`,
      });
      if (counterHits) {
        alterHp(actor.instanceId, -counterDamageAfterResistance, 'untyped');
        if (counterWeaponCondition) applyCondition(actor.instanceId, counterWeaponCondition);
        if (counterWeapon.buffEffectId) {
          applyWeaponBuff(counterWeapon.buffEffectId, counterWeapon.buffTarget, counterWeapon.name, target, actor);
        }
        showToast(`↩️ ${target.name} contra-atacou ${actor.name} e causou ${counterDamageAfterResistance} de dano!`);
      } else {
        showToast(`↩️ ${target.name} tentou contra-atacar, mas errou ${actor.name}.`, 'error');
      }
    };

    // 1. ATAQUE COM ARMA (MECÂNICA OFICIAL ECOS DE GAIA: Xd20 pegando o maior)
    if (type === 'weapon') {
      const attrKey = getWeaponAttributeKey(weapon);
      let attrVal = actor.attributes?.[attrKey] ?? 1;
      if (useExtraEffort) {
        attrVal += 1; // Esforço Extra (+1d20)
      }
      const isExhausted = hasCondition(actor, 'exausto') || (actor.resourceCurrent === 0 && (actor.resourceMax ?? 0) > 0);
      let hitBonus = (weapon.hitBonus || 0)
        - (hasCondition(actor, 'perturbado') ? 2 : 0)
        - getActiveEffectValue(actor, 'attackPenalty');
      if (getArmorRules(actor.armor, actor.attributes).overloaded && isPhysicalAttribute(attrKey)) {
        hitBonus -= 2;
      }

      // Penalidades e Efeitos de Condições
      if (hasCondition(actor, 'cego')) {
        hitBonus -= 4; // Livro p. 46: Cegueira aplica -4 no teste de ataque
      }

      const isRanged = isRangedAttack(weapon);
      const wildShape = !isRanged && (actor.activeEffects || []).some((effect) => effect.id === 'forma-selvagem');
      if (target && hasCondition(target, 'cego') && isRanged) {
        hitBonus += 2; // Livro p. 46: Ataques à distância contra o personagem recebem +2
      }
      if (target && hasCondition(target, 'inconsciente') && !isRanged) hitBonus += 4;

      if (consumesReaction) {
        setCombat((prev) => ({
          ...prev,
          combatants: prev.combatants.map((combatant) => combatant.instanceId === target.instanceId
            ? { ...combatant, reactionsRemaining: Math.max(0, (combatant.reactionsRemaining ?? 1) - 1) }
            : combatant),
        }));
      }

      // Executa a rolagem oficial: Xd20 maior (ou 2d20 menor para atributo 0)
      const rollResult = rollEcosAttributeTest(attrVal, hitBonus, isExhausted);
      const hitTotal = rollResult.total;

      // Cálculo do dano da arma
      const weaponDamageDice = wildShape
        ? '2d12'
        : (weapon.dice || '1d6');
      const diceMatch = weaponDamageDice.match(/(\d+)d(\d+)/i);
      let damageRolls = [];
      let diceSum = 0;
      if (diceMatch) {
        const count = parseInt(diceMatch[1]);
        const sides = parseInt(diceMatch[2]);
        damageRolls = rollDamageDice(count, sides, rollResult.isCritSuccess);
        diceSum = damageRolls.reduce((sum, roll) => sum + roll, 0);
      }

      const baseDmg = weapon.baseDamage || 0;
      const classDmgBonus = actor.type !== 'Monstro' && actor.characterClass === 'Combatente' ? 2 : 0; // Livro p. 9: Combatente recebe +2 no dano de ataques físicos
      const effectDamageBonus = getActiveEffectValue(actor, 'damageBonus')
        + (!isRanged ? getActiveEffectValue(actor, 'meleeDamageBonus') : 0);
      let physicalDamage = Math.max(0, diceSum + (wildShape ? 0 : baseDmg + classDmgBonus) + effectDamageBonus);
      const elementalDiceMatch = weapon.elementalDamageType
        ? String(weapon.elementalDamageDice || '').trim().match(/^(\d+)d(\d+)$/i)
        : null;
      const elementalDamageRolls = elementalDiceMatch
        ? rollDamageDice(parseInt(elementalDiceMatch[1]), parseInt(elementalDiceMatch[2]), rollResult.isCritSuccess)
        : [];
      let elementalDamage = elementalDamageRolls.reduce((sum, roll) => sum + roll, 0);
      let totalDamage = physicalDamage + elementalDamage;
      let blockReduction = 0;
      const weaponBuff = WEAPON_BUFFS.find((effect) => effect.id === weapon.buffEffectId);

      let hitResultText = "";
      let isHit = true;

      if (target) {
        let targetDef = hasCondition(target, 'petrificado')
          ? Number.NEGATIVE_INFINITY
          : (target.defense ?? 10) + getActiveEffectValue(target, 'defenseBonus');
        if (hasCondition(target, 'atordoado')) targetDef -= 5;
        if (activeDefense === 'esquiva') {
          const reflexBonus = Math.min(isSkillTrained(target, 'reflexos') ? 5 : 2, 5);
          targetDef += reflexBonus;
          hitResultText += ` [Defesa Ativa: Esquiva +${reflexBonus}]`;
        }

        if (rollResult.isCritSuccess) {
          isHit = true;
          hitResultText = ` 💥 **SUCESSO CRÍTICO!** (Tirou ${rollResult.chosenDie} no dado [19-20] - Dano Máximo!)` + hitResultText;
        } else if (rollResult.isCritFail) {
          isHit = false;
          hitResultText = ` 💀 **FALHA CRÍTICA!** (Tirou ${rollResult.chosenDie} no dado [1-2] - Erro Automático)` + hitResultText;
        } else {
          isHit = hitTotal >= targetDef;
          hitResultText = (isHit 
            ? ` 🟢 **ACERTOU!** (${hitTotal} vs Defesa ${targetDef})`
            : ` 🔴 **ERROU!** (${hitTotal} vs Defesa ${targetDef})`) + hitResultText;
        }
        if (activeDefense === 'counterattack') {
          hitResultText += isHit
            ? ' [O contra-ataque não ocorre porque o golpe acertou]'
            : ' [Ataque corpo a corpo errou; contra-ataque ativado]';
        }

        if (isHit && activeDefense === 'bloqueio') {
          blockReduction = isSkillTrained(target, 'fortitude') ? 5 : 3;
          const physicalBlockReduction = Math.min(physicalDamage, blockReduction);
          physicalDamage -= physicalBlockReduction;
          elementalDamage = Math.max(0, elementalDamage - (blockReduction - physicalBlockReduction));
          totalDamage = physicalDamage + elementalDamage;
          hitResultText += ` [Bloqueio reduziu dano em -${blockReduction}]`;
        }
      }

      let logText = `⚔️ **${actor.name}** atacou **${target ? target.name : 'sem alvo'}** com *${weapon.name}* (Atributo ${attrKey.toUpperCase()}: ${attrVal}${useExtraEffort ? ' [Esforço Extra: +1d20]' : ''}).\n`;
      logText += `🎯 **Rolagem de Ataque:** ${rollResult.formulaText}${hitResultText}\n`;
      
      const physicalResistance = target && isHit ? getPhysicalResistance(target) : 0;
      const physicalResistanceApplied = Math.min(physicalDamage, physicalResistance);
      const damageAfterResistance = target && !isHit
        ? 0
        : Math.max(0, physicalDamage - physicalResistanceApplied) + elementalDamage;
      const elementalDamageName = ELEMENTAL_DAMAGE_TYPES.find((damageType) => damageType.id === weapon.elementalDamageType)?.name;
      const dmgBonusStr = (wildShape ? ' (Forma Selvagem 2d12)' : '')
        + (baseDmg && !wildShape ? `+ ${baseDmg}` : '')
        + (classDmgBonus && !wildShape ? ` + ${classDmgBonus} (Combatente)` : '')
        + (effectDamageBonus ? ` ${effectDamageBonus > 0 ? '+' : ''}${effectDamageBonus} (efeitos)` : '');
      const damageNotes = [
        elementalDamageRolls.length ? `${elementalDamage} dano ${elementalDamageName || 'elemental'} após bloqueio` : null,
        blockReduction ? `Bloqueio -${blockReduction}` : null,
        physicalResistanceApplied ? `Resistência física -${physicalResistanceApplied} no dano físico` : null,
      ].filter(Boolean).join('; ');
      const damageRollDisplay = `[${damageRolls.join(', ')}]${rollResult.isCritSuccess ? ' (crítico: dano máximo)' : ''}${wildShape ? ' (Forma Selvagem: 2d12)' : ''}${elementalDamageRolls.length ? ` + [${elementalDamageRolls.join(', ')}] ${elementalDamageName || 'elemental'}` : ''}`;
      const damageCalculation = target && !isHit
        ? 'Ataque errou: 0 de dano.'
        : `Dano: ${damageRollDisplay}${baseDmg && !wildShape ? ` + ${baseDmg} (arma)` : ''}${classDmgBonus && !wildShape ? ` + ${classDmgBonus} (Combatente)` : ''}${effectDamageBonus ? ` ${effectDamageBonus > 0 ? '+' : '-'} ${Math.abs(effectDamageBonus)} (efeitos)` : ''}${blockReduction ? `; Bloqueio: -${blockReduction}` : ''}${physicalResistanceApplied ? `; Resistência física: -${physicalResistanceApplied} (aplicada somente ao dano físico)` : ''}; total final: ${damageAfterResistance}.`;
      if (!target || isHit) {
        const maximumDamageLabel = rollResult.isCritSuccess ? ' (Dano máximo)' : '';
        logText += `💥 **Dano:** [${damageRolls.join(', ')}]${maximumDamageLabel} ${dmgBonusStr}${damageNotes ? ` (${damageNotes})` : ''} = **${damageAfterResistance}** de Dano`;
      } else {
        logText += `🛡️ **Dano:** Nulo (Ataque bloqueado pela Defesa ${target.defense ?? 10})`;
      }

      addDiceLog({
        time: currentTime,
        sides: 20,
        count: rollResult.diceCount,
        mod: hitBonus,
        rolls: rollResult.rolls,
        total: hitTotal,
        customText: logText
      });

      addFeedEvent({
        type: 'combat',
        title: `${actor.name} atacou ${target ? target.name : 'sem alvo'} com ${weapon.name}`,
        badge: rollResult.isCritSuccess ? 'Crítico!' : (isHit ? 'Acertou' : 'Errou'),
        badgeColor: rollResult.isCritSuccess 
          ? 'bg-amber-950 text-amber-300 border-amber-600'
          : (isHit ? 'bg-emerald-950 text-emerald-400 border-emerald-800' : 'bg-red-950 text-red-400 border-red-800'),
        detail: `Teste (${attrKey.toUpperCase()}: ${attrVal}): ${rollResult.formulaText} ${isHit ? '(Superou Defesa ' + (target ? target.defense : 10) + ')' : '(Errou Defesa ' + (target ? target.defense : 10) + ')'}${target && isHit && weaponCondition ? `\nCondição aplicada: ${weaponCondition}.` : ''}${target && isHit && weaponBuff ? `\nBuff aplicado: ${weaponBuff.name}.` : ''}${target && isHit && elementalDamageRolls.length ? `\nDano elemental adicional: ${elementalDamage} (${elementalDamageName || 'elemental'}).` : ''}`,
        reference: {
          name: weapon.name,
          kind: 'weapon',
          description: damageCalculation,
        },
      });

      if (target && isHit) {
        alterHp(target.instanceId, -damageAfterResistance, 'untyped');
        if (weaponCondition) applyCondition(target.instanceId, weaponCondition);
        if (weapon.buffEffectId) {
          applyWeaponBuff(weapon.buffEffectId, weapon.buffTarget, weapon.name, actor, target);
        }
        showToast(rollResult.isCritSuccess 
          ? `💥 CRÍTICO! ${actor.name} acertou ${target.name} com ${damageAfterResistance} de dano!`
          : `💥 ${actor.name} acertou ${target.name} causando ${damageAfterResistance} de dano!`
        );
      } else if (target && !isHit) {
        showToast(rollResult.isCritFail
          ? `💀 Falha Crítica! ${actor.name} errou o ataque em ${target.name}!`
          : `🛡️ ${actor.name} errou o ataque em ${target.name}!`,
          "error"
        );
      } else {
        showToast(`${actor.name} atacou com ${weapon.name}! (Dano: ${totalDamage})`);
      }
      if (target && !isHit && activeDefense === 'counterattack') {
        resolveCounterattack();
      }
    }

    // 2. MAGIA
    else if (type === 'spell') {
      const freeNextSpell = !spell.isCombatAbility && actor.freeNextSpell === true;
      const cost = freeNextSpell ? 0 : (spell.cost ?? 1);
      alterResource(actor.instanceId, -cost);
      if (freeNextSpell) {
        setCombat((prev) => ({
          ...prev,
          combatants: prev.combatants.map((combatant) => combatant.instanceId === actor.instanceId
            ? {
                ...combatant,
                freeNextSpell: false,
                activeEffects: (combatant.activeEffects || []).filter((effect) => effect.id !== 'magia-inata'),
              }
            : combatant),
        }));
      }

      const diceMatch = (spell.dice || '2d8').match(/(\d+)d(\d+)/i);
      let effectDiceCount = diceMatch ? parseInt(diceMatch[1]) : 0;
      const effectDiceSides = diceMatch ? parseInt(diceMatch[2]) : 0;
      if (useForceMagic && effectDiceCount > 0) effectDiceCount += 1;
      const baseValue = spell.baseDamage || 0;
      let spellRolls = [];
      let totalEffect = baseValue;
      const rollSpellEffect = (useMaximum = false) => {
        spellRolls = effectDiceCount > 0 && effectDiceSides > 0
          ? rollDamageDice(effectDiceCount, effectDiceSides, useMaximum)
          : [];
        totalEffect = spellRolls.reduce((sum, roll) => sum + roll, 0) + baseValue
          + (spell.spellType === 'damage' ? getActiveEffectValue(actor, 'damageBonus') : 0);
        if (spell.spellType === 'damage') totalEffect = Math.max(0, totalEffect);
      };

      if (spell.isCombatAbility && spellId === 'investida-de-ruptura') {
        const damageRolls = rollDamageDice(1, 6);
        const damage = damageRolls[0];
        const strength = actor.attributes?.for ?? 1;
        const saveDc = 10 + strength;
        const targetStrength = target.attributes?.for ?? 1;
        const save = rollEcosAttributeTest(
          targetStrength,
          getArmorRules(target.armor, target.attributes).overloaded ? -2 : 0,
          hasCondition(target, 'exausto')
        );
        const saveSucceeded = !save.isCritFail && (save.isCritSuccess || save.total >= saveDc);

        alterHp(target.instanceId, -damage, 'physical');
        let effectDescription = `Causou ${damage} de dano contundente. Teste de Força do alvo: ${save.formulaText} vs DT ${saveDc}.`;
        if (!saveSucceeded) {
          addCombatEffect(target.instanceId, {
            id: 'investida-de-ruptura',
            name: 'Investida de Ruptura',
            description: 'Deslocamento reduzido pela metade e -2 na Defesa até o início do próximo turno.',
            durationLabel: 'Até o início do próximo turno',
            defenseBonus: -2,
            movementPenalty: 0.5,
            remainingRounds: 1,
          });
          effectDescription += ' Falha: Deslocamento pela metade e -2 na Defesa até o início do próximo turno.';
        } else {
          effectDescription += ' Sucesso: nenhum efeito adicional.';
        }

        addDiceLog({
          time: currentTime,
          sides: 6,
          count: 1,
          mod: 0,
          rolls: damageRolls,
          total: damage,
          customText: `⚡ **${actor.name}** usou Investida de Ruptura contra **${target.name}**:\nDano contundente: [${damageRolls.join(', ')}] = ${damage}.\nTeste de Força do alvo (DT ${saveDc}): ${save.formulaText} — ${saveSucceeded ? 'sucesso' : 'falha'}.`,
        });
        addDiceLog({
          time: currentTime,
          sides: 20,
          count: save.diceCount,
          mod: save.mod,
          rolls: save.rolls,
          total: save.total,
          customText: `🛡️ **${target.name}** testa Força contra Investida de Ruptura:\n${save.formulaText} vs DT ${saveDc} — ${saveSucceeded ? 'sucesso' : 'falha'}.`,
        });
        addFeedEvent({
          type: 'combat',
          title: `${actor.name} usou Investida de Ruptura em ${target.name}`,
          badge: `${damage} dano`,
          badgeColor: 'bg-amber-950 text-amber-400 border-amber-800',
          detail: effectDescription,
          reference: { name: spell.name, kind: 'ability', description: spell.desc || effectDescription },
        });
        showToast(`⚡ ${actor.name} atingiu ${target.name} com Investida de Ruptura (${damage} de dano).`);
      } else if (spell.spellType === 'buff') {
        const selectedTarget = target || actor;
        let effectName = spell.name;
        let effectDescription = spell.desc || '';
        let effectSucceeded = true;

        if (spellId === 'fumaca-encobridora') {
          const enemies = isGroup
            ? (options.smokeTargetIds || [])
                .map((instanceId) => combat.combatants.find((combatant) => combatant.instanceId === instanceId))
                .filter(Boolean)
            : (target ? [target] : []);
          addCombatEffect(actor.instanceId, {
            id: 'fumaca-encobridora-assassino',
            name: 'Fumaça Encobridora',
            description: '+2 em Furtividade e pode mover-se pela fumaça sem provocar Ataques de Oportunidade.',
            stealthBonus: 2,
            noOpportunityAttacks: true,
            remainingRounds: 2,
          });
          enemies.forEach((enemy) => addCombatEffect(enemy.instanceId, {
            id: 'fumaca-encobridora-inimigo',
            name: 'Fumaça Encobridora',
            description: '-2 nos testes de ataque enquanto estiver na fumaça.',
            attackPenalty: 2,
            isNegative: true,
            remainingRounds: 2,
          }));
          effectDescription = `A fumaça foi aplicada ao Assassino e a ${enemies.length} inimigo(s) selecionado(s) por 2 rodadas.`;
        } else if (spellId === 'forca-do-alem') {
          addCombatEffect(selectedTarget.instanceId, {
            id: spellId,
            name: effectName,
            description: '+5 na Defesa por 2 rodadas.',
            defenseBonus: 5,
            remainingRounds: 2,
          });
          effectDescription = `+5 na Defesa de ${selectedTarget.name} por 2 rodadas.`;
        } else if (spellId === 'equilibrio-primordial') {
          const weakening = options.buffMode === 'weaken';
          const modifier = weakening ? -5 : 5;
          addCombatEffect(selectedTarget.instanceId, {
            id: spellId,
            name: effectName,
            description: `${modifier > 0 ? '+' : ''}${modifier} na Defesa e nas rolagens de dano por 2 rodadas.`,
            defenseBonus: modifier,
            damageBonus: modifier,
            isNegative: weakening,
            remainingRounds: 2,
          });
          effectDescription = `${weakening ? 'Enfraqueceu' : 'Fortaleceu'} ${selectedTarget.name}: ${modifier > 0 ? '+' : ''}${modifier} na Defesa e no dano por 2 rodadas.`;
        } else if (spellId === 'furia') {
          addCombatEffect(actor.instanceId, {
            id: spellId,
            name: effectName,
            description: '+3 de dano corpo a corpo e Resistência 2 contra dano físico por 3 rodadas.',
            meleeDamageBonus: 3,
            physicalResistance: 2,
            remainingRounds: 3,
          });
          effectDescription = '+3 de dano corpo a corpo e Resistência 2 contra dano físico por 3 rodadas.';
        } else if (spellId === 'forma-selvagem') {
          setCombat((prev) => ({
            ...prev,
            combatants: prev.combatants.map((combatant) => combatant.instanceId === actor.instanceId
              ? applyActiveEffect({
                  ...combatant,
                  temporaryHp: Math.max(combatant.temporaryHp || 0, 10),
                  longRestAbilitiesUsed: [
                    ...new Set([...(combatant.longRestAbilitiesUsed || []), 'forma-selvagem']),
                  ],
                }, {
                  id: spellId,
                  name: effectName,
                  description: '+3 na Defesa, 10 PV temporários e ataques corpo a corpo causam 2d12. A forma termina se os PV temporários acabarem ou ao encerrar o combate.',
                  durationLabel: 'Até os PV temporários zerarem ou o combate acabar',
                  defenseBonus: 3,
                  meleeDamageDice: '2d12',
                  remainingRounds: null,
                })
              : combatant),
          }));
          effectDescription = '+3 na Defesa, 10 PV temporários e 2d12 de dano físico em ataques corpo a corpo.';
        } else if (spellId === 'camuflagem-sombria') {
          const stealthCheck = rollSkillCheck(actor, 'furtividade', options.skillDc);
          effectSucceeded = stealthCheck.isSuccess;
          effectDescription = `Teste de Furtividade: ${stealthCheck.formulaText} vs DT ${options.skillDc} — ${effectSucceeded ? 'sucesso; conseguiu se esconder em penumbra ou escuridão mesmo sob observação direta.' : 'falha; não conseguiu se esconder.'}`;
          addDiceLog({
            time: currentTime,
            sides: 20,
            count: stealthCheck.diceCount,
            mod: stealthCheck.modifier,
            rolls: stealthCheck.rolls,
            total: stealthCheck.total,
            customText: `🌑 **${actor.name}** usou Camuflagem Sombria:\n${effectDescription}`,
          });
          if (effectSucceeded) {
            addCombatEffect(actor.instanceId, {
              id: spellId,
              name: effectName,
              description: 'Escondido em penumbra ou escuridão, mesmo sob observação direta.',
              durationLabel: 'Até ser revelado ou o combate acabar',
              remainingRounds: null,
            });
          }
        } else {
          showToast(`O efeito de ${spell.name} ainda não está configurado.`, 'error');
          return;
        }

        showToast(effectSucceeded ? `✨ ${actor.name} ativou ${spell.name}.` : `🌑 ${actor.name} falhou em ${spell.name}.`, effectSucceeded ? 'success' : 'error');
        addFeedEvent({
          type: 'spell',
          title: `${actor.name} ${effectSucceeded ? 'ativou' : 'falhou em'} ${spell.name}`,
          badge: effectSucceeded ? `${cost} PF` : 'Falha',
          badgeColor: effectSucceeded
            ? 'bg-amber-950 text-amber-300 border-amber-800'
            : 'bg-red-950 text-red-300 border-red-800',
          detail: effectDescription,
          reference: {
            name: spell.name,
            kind: spell.isCombatAbility ? 'ability' : 'spell',
            description: spell.desc || effectDescription,
          },
        });
      } else if (isGroup && !isConditionCureSpell) {
        rollSpellEffect();
        const isHeal = spell.spellType === 'heal';
        let targetsList = isHeal 
          ? combat.combatants.filter(c => c.type === actor.type || c.type === 'Jogador')
          : combat.combatants.filter(c => c.instanceId !== actor.instanceId);

        if (targetsList.length === 0) targetsList = combat.combatants;
        const areaDamageResults = [];

        targetsList.forEach(t => {
          if (isHeal) {
            alterHp(t.instanceId, totalEffect);
          } else {
            const targetResistance = spell.damageType === 'physical' ? getPhysicalResistance(t) : 0;
            areaDamageResults.push(`${t.name}: ${Math.max(0, totalEffect - targetResistance)}${targetResistance ? ` (RD ${targetResistance})` : ''}`);
            alterHp(t.instanceId, -totalEffect, spell.damageType === 'physical' ? 'physical' : 'untyped');
            if (spell.condition) applyCondition(t.instanceId, spell.condition);
          }
        });

        const targetDamageDetail = areaDamageResults.length ? `\nDano após resistências: ${areaDamageResults.join('; ')}.` : '';
        const logText = `🔮 **${actor.name}** conjurou a magia em área *${spell.name}*${useForceMagic ? ' [Forçar Magia: +1 Dado]' : ''}!\n✨ **Efeito:** [${spellRolls.join(', ')}] ${baseValue ? '+ ' + baseValue : ''} = **${totalEffect}** ${isHeal ? 'PV restaurados a todos os aliados' : 'de dano em área'}!${targetDamageDetail}\n🔮 **Custo:** -${cost} Magia`;
        addDiceLog({ time: currentTime, sides: 20, count: 1, mod: 0, rolls: [totalEffect], total: totalEffect, customText: logText });
        showToast(`✨ ${actor.name} conjurou ${spell.name} em área!`);
        addFeedEvent({
          type: 'spell',
          title: `${actor.name} conjurou ${spell.name} em área`,
          badge: isHeal ? `+${totalEffect} PV` : `${totalEffect} Dano`,
          badgeColor: isHeal ? 'bg-emerald-950 text-emerald-400 border-emerald-800' : 'bg-purple-950 text-purple-400 border-purple-800',
          detail: `Alvos: **${targetsList.length} combatentes**\nEfeito: **${totalEffect}** ${isHeal ? 'PV restaurados' : 'de dano'}${targetDamageDetail}\nCusto: -${cost} Magia`,
          reference: {
            name: spell.name,
            kind: spell.isCombatAbility ? 'ability' : 'spell',
            description: spell.desc || `${spell.name}: ${spell.dice || 'efeito em área'}.`,
          },
        });
      } else if (isConditionCureSpell) {
        const cureTarget = target || actor;
        const simpleConditions = [
          'cego',
          'paralisado',
          'sangrando',
          'envenenado',
          'silenciado',
          'queimando',
          'inconsciente',
          'atordoado',
          'exausto',
          'perturbado',
        ].map(normalizeCondition);
        const conditionToRemove = cureTarget.conditions?.find((condition) =>
          simpleConditions.includes(normalizeCondition(condition))
        );
        if (conditionToRemove) {
          setCombat((prev) => ({
            ...prev,
            combatants: prev.combatants.map((combatant) => combatant.instanceId === cureTarget.instanceId
              ? removeCondition(combatant, conditionToRemove)
              : combatant),
          }));
        }
        alterResource(cureTarget.instanceId, 1);
        const effectDetail = conditionToRemove
          ? `Removeu **${conditionToRemove}** e restaurou **1 PF**.`
          : 'Não havia uma condição negativa simples para remover; restaurou **1 PF**.';
        showToast(`✨ Toque Purificador em ${cureTarget.name}.`);
        addFeedEvent({
          type: 'spell',
          title: `${actor.name} usou Toque Purificador`,
          badge: conditionToRemove || '+1 PF',
          badgeColor: 'bg-emerald-950 text-emerald-300 border-emerald-800',
          detail: `Alvo: **${cureTarget.name}**\n${effectDetail}`,
          reference: {
            name: spell.name,
            kind: spell.isCombatAbility ? 'ability' : 'spell',
            description: spell.desc || 'Remove uma condição negativa simples e restaura 1 PF.',
          },
        });
      } else if (spell.spellType === 'heal') {
        rollSpellEffect();
        const healTarget = target || actor;
        alterHp(healTarget.instanceId, totalEffect);

        const logText = `✨ **${actor.name}** canalizou *${spell.name}* em **${healTarget.name}**${useForceMagic ? ' [Forçar Magia: +1 Dado]' : ''}.\n💚 **Cura:** [${spellRolls.join(', ')}] ${baseValue ? '+ ' + baseValue : ''} = **+${totalEffect} PV**!\n🔮 **Custo:** -${cost} Magia`;
        addDiceLog({ time: currentTime, sides: 20, count: 1, mod: 0, rolls: spellRolls, total: totalEffect, customText: logText });
        showToast(`💚 ${actor.name} curou ${healTarget.name} em +${totalEffect} PV!`);
        addFeedEvent({
          type: 'heal',
          title: `✨ ${actor.name} curou ${healTarget.name}`,
          badge: `+${totalEffect} PV`,
          badgeColor: 'bg-emerald-950 text-emerald-400 border-emerald-800',
          detail: `Magia: **${spell.name}**\nDados: [${spellRolls.join(', ')}] = **+${totalEffect} PV**\nCusto: -${cost} Magia`,
          reference: {
            name: spell.name,
            kind: spell.isCombatAbility ? 'ability' : 'spell',
            description: spell.desc || `${spell.name}: restaura ${spell.dice || 'PV'} PV.`,
          },
        });
      } else {
        const spellAttribute = String(spell.attr || 'INT').toUpperCase();
        const spellAttributeKey = {
          FOR: 'for',
          AGI: 'agi',
          INT: 'int',
          VIG: 'vig',
          PRE: 'pre',
        }[spellAttribute] || 'int';
        let spellAttributeValue = actor.attributes?.[spellAttributeKey] ?? 1;
        if (useExtraEffort) spellAttributeValue += 1;
        const isExhausted = hasCondition(actor, 'exausto') || (actor.resourceCurrent === 0 && (actor.resourceMax ?? 0) > 0);
        let hitBonus = (spell.hitBonus || 0)
          - (hasCondition(actor, 'perturbado') ? 2 : 0)
          - getActiveEffectValue(actor, 'attackPenalty');
        if (hasCondition(actor, 'cego')) hitBonus -= 4;
        if (target && hasCondition(target, 'cego')) hitBonus += 2;
        const rollResult = rollEcosAttributeTest(spellAttributeValue, hitBonus, isExhausted);
        const hitTotal = rollResult.total;
        rollSpellEffect(rollResult.isCritSuccess);

        let isHit = true;
        let hitResultText = "";
        if (target) {
          let targetDef = hasCondition(target, 'petrificado')
            ? Number.NEGATIVE_INFINITY
            : (target.defense ?? 10) + getActiveEffectValue(target, 'defenseBonus');
          if (hasCondition(target, 'atordoado')) targetDef -= 5;
          if (activeDefense === 'esquiva') {
            const reflexBonus = Math.min(isSkillTrained(target, 'reflexos') ? 5 : 2, 5);
            targetDef += reflexBonus;
            hitResultText += ` [Esquiva +${reflexBonus}]`;
          }
          if (rollResult.isCritSuccess) {
            isHit = true;
            hitResultText = ` 💥 **SUCESSO CRÍTICO!** (Tirou ${rollResult.chosenDie} no dado [19-20] - Dano Máximo!)` + hitResultText;
          } else if (rollResult.isCritFail) {
            isHit = false;
            hitResultText = ` 💀 **FALHA CRÍTICA!** (Tirou ${rollResult.chosenDie} no dado [1-2] - Erro Automático)` + hitResultText;
          } else {
            isHit = hitTotal >= targetDef;
            hitResultText = (isHit ? ` 🟢 **ACERTOU!** (${hitTotal} vs Defesa ${targetDef})` : ` 🔴 **ERROU!** (${hitTotal} vs Defesa ${targetDef})`) + hitResultText;
          }
        }
        if (isHit && activeDefense === 'bloqueio') {
          const blockReduction = isSkillTrained(target, 'fortitude') ? 5 : 3;
          totalEffect = Math.max(0, totalEffect - blockReduction);
          hitResultText += ` [Bloqueio reduziu dano em -${blockReduction}]`;
        }

        const physicalResistance = target && isHit && spell.damageType === 'physical'
          ? getPhysicalResistance(target)
          : 0;
        const damageAfterResistance = Math.max(0, totalEffect - physicalResistance);
        const criticalDamageLabel = rollResult.isCritSuccess ? ' (Dano máximo crítico)' : '';
        const resistanceDetail = physicalResistance ? ` - ${physicalResistance} RD física` : '';
        const logText = `🔮 **${actor.name}** conjurou *${spell.name}* contra **${target ? target.name : 'sem alvo'}** (${spellAttribute}: ${spellAttributeValue}${useExtraEffort ? ' + Esforço Extra' : ''}${useForceMagic ? ' + Forçar Magia' : ''}).\n🎯 **Acerto Mágico:** ${rollResult.formulaText}${hitResultText}\n${isHit ? '💥 **Efeito:** ' + damageAfterResistance + resistanceDetail + criticalDamageLabel : '🛡️ Magia evadida pela Defesa'}\n🔮 **Custo:** -${cost} PF`;
        addDiceLog({ time: currentTime, sides: 20, count: rollResult.diceCount, mod: hitBonus, rolls: rollResult.rolls, total: hitTotal, customText: logText });
        addFeedEvent({
          type: 'spell',
          title: `🔮 ${actor.name} conjurou ${spell.name}`,
          badge: isHit ? (rollResult.isCritSuccess ? 'Crítico! Dano Máximo' : `${damageAfterResistance} Dano`) : 'Errou',
          badgeColor: rollResult.isCritSuccess
            ? 'bg-amber-950 text-amber-300 border-amber-600'
            : (isHit ? 'bg-purple-950 text-purple-400 border-purple-800' : 'bg-red-950 text-red-400 border-red-800'),
          detail: `Acerto (${spellAttribute}: ${spellAttributeValue}): ${rollResult.formulaText}\n${isHit ? 'Dano: **' + damageAfterResistance + '**' + resistanceDetail + criticalDamageLabel : 'Ataque bloqueado pela Defesa'}\nCusto: -${cost} PF`,
          reference: {
            name: spell.name,
            kind: spell.isCombatAbility ? 'ability' : 'spell',
            description: spell.desc || `${spell.name}: causa ${spell.dice || 'dano'} de dano.`,
          },
        });

        if (target && isHit) {
          alterHp(target.instanceId, -totalEffect, spell.damageType === 'physical' ? 'physical' : 'untyped');
          if (spell.condition) applyCondition(target.instanceId, spell.condition);
          showToast(rollResult.isCritSuccess
            ? `💥 CRÍTICO! ${actor.name} causou ${damageAfterResistance} de dano com ${spell.name}!`
            : `🔮 ${actor.name} atingiu ${target.name} com ${spell.name} causando ${damageAfterResistance} de dano!`
          );
        } else if (target && !isHit) {
          showToast(`🛡️ ${actor.name} errou ${spell.name} em ${target.name}!`, "error");
        }
      }
    }

    // 3. CONSUMÍVEL
    else if (type === 'item') {
      const itemEffectType = item.effectType || 'heal';
      const supportedEffectTypes = [
        'heal',
        'heal_area',
        'mana',
        'mana_area',
        'humanity',
        'full_restore',
        'full_restore_area',
        'cure_condition',
        'camp_rest',
        'drain_pf',
        'inflict_condition',
        'reaction',
        'buff',
        'damage',
      ];
      if (!supportedEffectTypes.includes(itemEffectType)) {
        showToast(`O efeito de ${item.name} não é reconhecido; o item não foi consumido.`, 'error');
        return;
      }

      // Reduz estoque na instância do combate
      setCombat(prev => {
        const updatedCombatants = prev.combatants.map(c => {
          if (c.instanceId !== actor.instanceId) return c;
          const consumables = (c.consumables || []).flatMap((itm, idx) => {
            if (idx !== itemIndex) return (itm.quantity ?? 1) > 0 ? [itm] : [];
            const quantity = Math.max(0, (itm.quantity ?? 1) - 1);
            return quantity > 0 ? [{ ...itm, quantity }] : [];
          });
          return { ...c, consumables };
        });
        return { ...prev, combatants: updatedCombatants };
      });

      if (isGroup) {
        const allies = combat.combatants.filter(c => c.type === actor.type || c.type === 'Jogador');
        const targetGroup = allies.length > 0 ? allies : combat.combatants;

        targetGroup.forEach(c => {
          if (item.name.includes('Poção Máxima')) {
            alterHp(c.instanceId, 40);
          } else if (item.name.includes('Éter Máximo')) {
            alterResource(c.instanceId, 5);
          } else if (item.name.includes('Elixir Grande') || item.effectType === 'full_restore_area') {
            alterHp(c.instanceId, c.hpMax);
            setResourceDirect(c.instanceId, c.resourceMax);
          } else if (item.name === 'Tenda' || item.effectType === 'camp_rest') {
            alterHp(c.instanceId, Math.floor(c.hpMax * 0.5));
            setResourceDirect(c.instanceId, c.resourceMax);
            setCombat(prev => ({
              ...prev,
              combatants: prev.combatants.map(comb => comb.instanceId === c.instanceId
                ? {
                    ...comb,
                    conditions: (comb.conditions || []).filter((condition) =>
                      normalizeCondition(condition) === 'morto'
                      || (normalizeCondition(condition) === 'enlouquecido' && (comb.humanityCurrent ?? 0) === 0)
                      || (normalizeCondition(condition) === 'caido' && comb.hpCurrent === 0)
                    ),
                    conditionDurations: {},
                    activeEffects: (comb.activeEffects || []).filter((effect) => effect.id === 'magia-inata'),
                    temporaryHp: 0,
                    longRestAbilitiesUsed: [],
                  }
                : comb)
            }));
          }
        });

        showToast(`🌟 ${actor.name} usou ${item.name} em todo o grupo!`);
        addFeedEvent({
          type: 'item',
          title: `🧪 ${actor.name} usou ${item.name}`,
          badge: 'Grupo',
          badgeColor: 'bg-emerald-950 text-emerald-400 border-emerald-800',
          detail: `Efeito do item aplicado a todos os ${targetGroup.length} combatentes aliados!`,
          reference: {
            name: item.name,
            kind: 'consumable',
            description: getConsumableDescription(item),
          },
        });
      } else {
        const itemTarget = target || actor;
        let effectDetail = "";

        if (itemEffectType === 'heal') {
          let healAmount = 0;
          const diceMatch = (item.value || '').match(/(\d+)d(\d+)/i);
          if (diceMatch) {
            const count = parseInt(diceMatch[1]);
            const sides = parseInt(diceMatch[2]);
            for (let i = 0; i < count; i++) healAmount += Math.floor(Math.random() * sides) + 1;
          } else {
            healAmount = parseInt(item.value) || 10;
          }

          alterHp(itemTarget.instanceId, healAmount);
          effectDetail = `Restaurou **+${healAmount} PV**`;

          // Se for Primeiros Socorros, também estanca Sangramento
          if (item.name.includes('Primeiros Socorros') && hasCondition(itemTarget, 'sangrando')) {
            toggleCondition(itemTarget.instanceId, 'Sangramento');
            effectDetail += ` e estancou a condição **Sangramento**`;
          }
        } else if (itemEffectType === 'mana') {
          const gain = parseInt(item.value) || 2;
          alterResource(itemTarget.instanceId, gain);
          effectDetail = `Restaurou **+${gain} Pontos de Foco (PF)**`;
        } else if (itemEffectType === 'humanity') {
          const gain = parseInt(item.value) || 1;
          setCombat((prev) => ({
            ...prev,
            combatants: prev.combatants.map((combatant) => {
              if (combatant.instanceId !== itemTarget.instanceId) return combatant;
              const humanityCurrent = Math.min(
                combatant.humanityMax ?? 100,
                (combatant.humanityCurrent ?? combatant.humanityMax ?? 100) + gain
              );
              return {
                ...combatant,
                humanityCurrent,
                conditions: humanityCurrent > 0
                  ? (combatant.conditions || []).filter((condition) => normalizeCondition(condition) !== 'enlouquecido')
                  : combatant.conditions,
              };
            }),
          }));
          effectDetail = `Restaurou **+${gain} Humanidade**`;
        } else if (itemEffectType === 'full_restore') {
          alterHp(itemTarget.instanceId, itemTarget.hpMax);
          setResourceDirect(itemTarget.instanceId, itemTarget.resourceMax);
          effectDetail = `Restaurou **100% de PV** e regenerou todos os **Pontos de Foco (PF)**`;
        } else if (itemEffectType === 'cure_condition') {
          if (item.conditionTarget === 'ALL') {
            setCombat(prev => ({
              ...prev,
              combatants: prev.combatants.map(c => c.instanceId === itemTarget.instanceId
                  ? {
                      ...c,
                      conditions: (c.conditions || []).filter((condition) =>
                        normalizeCondition(condition) === 'morto'
                        || (normalizeCondition(condition) === 'enlouquecido' && (c.humanityCurrent ?? 0) === 0)
                        || (normalizeCondition(condition) === 'caido' && c.hpCurrent === 0)
                      ),
                      conditionDurations: {},
                      stabilized: c.hpCurrent === 0 && hasCondition(c, 'caido') ? c.stabilized : false,
                    }
                : c)
            }));
            effectDetail = `Removeu todos os status negativos`;
          } else {
            // Busca variação da condição (ex: Veneno / Envenenado)
            const targetCond = itemTarget.conditions.find((condition) =>
              normalizeCondition(condition) === normalizeCondition(item.conditionTarget || '')
            );
            if (targetCond) {
              toggleCondition(itemTarget.instanceId, targetCond);
              effectDetail = `Removeu o status negativo **${targetCond}**`;
            } else {
              effectDetail = `Nenhum efeito: alvo não possuía ${item.conditionTarget}`;
            }
          }
        } else if (itemEffectType === 'drain_pf') {
          const drain = parseInt(item.value) || 2;
          alterResource(itemTarget.instanceId, -drain);
          effectDetail = `Drenou **-${drain} PF** do alvo!`;
        } else if (itemEffectType === 'inflict_condition') {
          const condToApply = item.conditionTarget || 'Tontura';
          if (!hasCondition(itemTarget, normalizeCondition(condToApply))) {
            applyCondition(itemTarget.instanceId, condToApply);
          }
          effectDetail = `Infligiu a condição **${condToApply}**${itemTarget.conditionDurations?.[normalizeCondition(condToApply)] ? ` por ${itemTarget.conditionDurations[normalizeCondition(condToApply)]} rodada(s)` : ''}`;
        } else if (itemEffectType === 'reaction') {
          setCombat((prev) => ({
            ...prev,
            combatants: prev.combatants.map((combatant) => combatant.instanceId === itemTarget.instanceId
              ? { ...combatant, reactionsRemaining: (combatant.reactionsRemaining ?? 1) + 1 }
              : combatant),
          }));
          effectDetail = `Concedeu **+1 Reação adicional** na rodada atual`;
        } else if (itemEffectType === 'buff') {
          effectDetail = `Concedeu bônus de **${item.value}** até o final da cena`;
        } else if (itemEffectType === 'damage') {
          const dmg = parseInt(item.value) || 5;
          alterHp(itemTarget.instanceId, -dmg);
          effectDetail = `Causou ${dmg} de dano`;
        }

        showToast(`🧪 ${actor.name} usou ${item.name} em ${itemTarget.name}!`);
        addFeedEvent({
          type: 'item',
          title: `🧪 ${actor.name} usou ${item.name}`,
          badge: 'Item',
          badgeColor: 'bg-emerald-950 text-emerald-400 border-emerald-800',
          detail: `Alvo: **${itemTarget.name}**\n${effectDetail}`,
          reference: {
            name: item.name,
            kind: 'consumable',
            description: getConsumableDescription(item),
          },
        });
      }
    }
  }, [pendingAction, combat, alterHp, alterResource, setResourceDirect, toggleCondition, applyCondition, addDiceLog, addFeedEvent, showToast, closeTargetModal]);

  const rollCombatAction = useCallback((instanceId, actionText) => {
    const c = combat.combatants.find(i => i.instanceId === instanceId);
    if (!c) return;
    const blocked = actionBlockReason(c, 'ability');
    const silenceBlocked = hasCondition(c, 'silenciado')
      && /vocal|concentra|pf|pontos de foco/i.test(actionText);
    if (blocked || silenceBlocked) {
      showToast(`${c.name} ${blocked || 'está Silenciado e não pode usar essa habilidade'}.`, 'error');
      return;
    }

    if (hasCondition(c, 'tontura') && Math.random() < 0.5) {
      showToast(`😵 ${c.name} está com Tontura e a ação falhou pelo desequilíbrio!`, 'error');
      addFeedEvent({
        type: 'combat',
        title: `😵 ${c.name} falhou pelo desequilíbrio`,
        badge: 'Tontura (50%)',
        badgeColor: 'bg-amber-950 text-amber-400 border-amber-800',
        detail: 'A ação falhou pelo efeito de 50% de chance de falha da condição Tontura.',
      });
      return;
    }

    const actionName = actionText.split('(')[0].trim();
    const presetAbility = getCombatAbilityPreset(actionName);
    if (presetAbility) {
      if ((c.resourceCurrent ?? 0) < (presetAbility.cost ?? 1) && (c.resourceMax ?? 0) > 0) {
        if (!window.confirm(`Atenção: ${c.name} só possui ${c.resourceCurrent ?? 0} PF e esta habilidade custa ${presetAbility.cost ?? 1}. Deseja forçar o uso?`)) {
          return;
        }
      }
      openTargetModal({
        type: 'spell',
        actor: c,
        spell: { ...presetAbility, isCombatAbility: true },
      });
      return;
    }

    if (/magia inata/i.test(actionText)) {
      setCombat((prev) => ({
        ...prev,
        combatants: prev.combatants.map((combatant) => combatant.instanceId === instanceId
          ? {
              ...applyActiveEffect(combatant, {
                id: 'magia-inata',
                name: 'Magia Inata',
                description: 'A próxima magia conjurada não consumirá Pontos de Foco.',
                durationLabel: 'Até conjurar uma magia',
                remainingRounds: null,
              }),
              freeNextSpell: true,
            }
          : combatant),
      }));
      showToast(`${c.name} preparou Magia Inata: a próxima magia não custará PF.`);
      addFeedEvent({
        type: 'spell',
        title: `${c.name} ativou Magia Inata`,
        badge: 'Próxima magia: 0 PF',
        badgeColor: 'bg-emerald-950 text-emerald-300 border-emerald-800',
        detail: 'A próxima magia conjurada por este personagem não consumirá Pontos de Foco.',
        reference: {
          name: 'Magia Inata',
          kind: 'ability',
          description: 'A próxima magia conjurada não consumirá Pontos de Foco.',
        },
      });
      return;
    }

    const hitMatch = actionText.match(/([+-]\d+)\s*acerto/i) || actionText.match(/([+-]\d+)/);
    const hitBonus = hitMatch ? parseInt(hitMatch[1]) : 0;
    const diceMatch = actionText.match(/(\d+)d(\d+)(?:\s*([+-]\s*\d+))?/i);

    let attrKey = 'for';
    const textUp = actionText.toUpperCase();
    if (textUp.includes('AGI') || textUp.includes('DES')) attrKey = 'agi';
    else if (textUp.includes('INT')) attrKey = 'int';
    else if (textUp.includes('PRE') || textUp.includes('SAB')) attrKey = 'pre';
    else if (textUp.includes('VIG') || textUp.includes('CON')) attrKey = 'vig';
    else {
      const forVal = c.attributes?.for ?? 1;
      const agiVal = c.attributes?.agi ?? c.attributes?.des ?? 1;
      attrKey = agiVal > forVal ? 'agi' : 'for';
    }

    const attrVal = c.attributes?.[attrKey] ?? 1;
    const isExhausted = hasCondition(c, 'exausto') || (c.resourceCurrent === 0 && (c.resourceMax ?? 0) > 0);

    const armorPenalty = getArmorRules(c.armor, c.attributes).overloaded && isPhysicalAttribute(attrKey) ? -2 : 0;
    const conditionBonus = (hasCondition(c, 'perturbado') ? -2 : 0)
      + armorPenalty
      - (/ataque|atacar|golpe|disparo/i.test(actionText) ? getActiveEffectValue(c, 'attackPenalty') : 0);
    const rollResult = rollEcosAttributeTest(attrVal, hitBonus + conditionBonus, isExhausted);
    const hitTotal = rollResult.total;

    let rollDetail = `Teste (${attrKey.toUpperCase()}: ${attrVal}): ${rollResult.formulaText}`;

    if (diceMatch) {
      const numDice = parseInt(diceMatch[1]);
      const diceSides = parseInt(diceMatch[2]);
      const damageMod = diceMatch[3] ? parseInt(diceMatch[3].replace(/\s+/g, '')) : 0;

      const damageRolls = rollDamageDice(numDice, diceSides, rollResult.isCritSuccess);
      const damageSum = damageRolls.reduce((sum, roll) => sum + roll, 0);
      const total = damageSum + damageMod;
      const maximumDamageLabel = rollResult.isCritSuccess ? ' (Dano máximo crítico)' : '';
      rollDetail += ` | Dano/Efeito: [${damageRolls.join(', ')}]${maximumDamageLabel} = ${total}`;
    }

    addDiceLog({
      time: formatTime(),
      sides: 20,
      count: rollResult.diceCount,
      mod: hitBonus + conditionBonus,
      rolls: rollResult.rolls,
      total: hitTotal,
      customText: `⚡ **${c.name}** usou "${actionText}":\n${rollDetail}`
    });

    showToast(`${c.name} usou "${actionText.split('(')[0].trim()}"!`);
    const actionDescription = presetAbility?.desc
      || actionText.split(':').slice(1).join(':').trim()
      || actionText;
    addFeedEvent({
      type: 'combat',
      title: `⚡ ${c.name} usou ${actionName}`,
      badge: rollResult.isCritSuccess ? 'Crítico!' : 'Habilidade',
      badgeColor: rollResult.isCritSuccess ? 'bg-amber-950 text-amber-300 border-amber-600' : 'bg-amber-950 text-amber-400 border-amber-800',
      detail: `Habilidade: **${actionText.split('(')[0].trim()}**\n${rollDetail}`,
      reference: {
        name: actionName,
        kind: 'ability',
        description: actionDescription,
      },
    });
  }, [combat.combatants, addDiceLog, addFeedEvent, showToast, openTargetModal]);

  const moveCombatantToken = useCallback(async (instanceId, rawX, rawY) => {
    const cols = Number.isFinite(combat.gridCols) ? combat.gridCols : 20;
    const rows = Number.isFinite(combat.gridRows) ? combat.gridRows : 15;
    const nextX = Math.max(0, Math.min(Math.trunc(rawX), cols - 1));
    const nextY = Math.max(0, Math.min(Math.trunc(rawY), rows - 1));

    const target = combat.combatants.find((c) => (c.instanceId || c.combatantId || c.id) === instanceId);
    if (!target) return;
    if (useRemoteStorage && !isMaster && target.ownerProfileId !== user?.id) {
      showToast('Você só pode mover o token do seu próprio personagem.', 'error');
      return;
    }

    if (useRemoteStorage) {
      skipNextRemoteSyncRef.current = true;
    }

    setCombat((prev) => ({
      ...prev,
      combatants: prev.combatants.map((c) => (
        (c.instanceId || c.combatantId || c.id) === instanceId
          ? { ...c, gridX: nextX, gridY: nextY }
          : c
      )),
    }));

    if (useRemoteStorage && combat.sessionId) {
      const combatantId = target.combatantId || target.instanceId;
      const { error } = await supabase.rpc('move_combatant_token', {
        p_combat_id: combat.sessionId,
        p_combatant_id: combatantId,
        p_grid_x: nextX,
        p_grid_y: nextY,
      });
      if (error) {
        showToast(`Erro ao mover token: ${error.message}`, 'error');
        loadCombatFromSupabase();
      }
    }
  }, [combat.combatants, combat.gridCols, combat.gridRows, combat.sessionId, isMaster, loadCombatFromSupabase, showToast, useRemoteStorage, user?.id]);

  const updateGridSize = useCallback((rawCols, rawRows) => {
    if (useRemoteStorage && !isMaster) return;
    const nextCols = Math.max(5, Math.min(60, Math.trunc(Number(rawCols) || 20)));
    const nextRows = Math.max(5, Math.min(60, Math.trunc(Number(rawRows) || 15)));
    setCombat((prev) => ({
      ...prev,
      gridCols: nextCols,
      gridRows: nextRows,
      combatants: prev.combatants.map((c) => ({
        ...c,
        gridX: Math.max(0, Math.min(c.gridX ?? 0, nextCols - 1)),
        gridY: Math.max(0, Math.min(c.gridY ?? 0, nextRows - 1)),
      })),
    }));
  }, [isMaster, useRemoteStorage]);

  return (
    <CombatContext.Provider
      value={{
        selectedForCombat,
        toggleSelectForCombat,
        selectAllForCombat,
        combat,
        startCombat,
        endCombat,
        nextTurn,
        prevTurn,
        endMyTurn,
        moveCombatantToken,
        updateGridSize,
        alterHp,
        setHpDirect,
        alterResource,
        setResourceDirect,
        updateCombatantInit,
        toggleCondition,
        toggleActiveEffect,
        stabilizeCombatant,
        calmCombatant,
        calmMadness,
        stopBleeding,
        extinguishFire,
        wakeCombatant,
        pendingAction,
        openTargetModal,
        closeTargetModal,
        executePendingAction,
        rollCombatAction
      }}
    >
      {children}
    </CombatContext.Provider>
  );
}

export function useCombat() {
  const ctx = useContext(CombatContext);
  if (!ctx) throw new Error('useCombat must be used within CombatProvider');
  return ctx;
}
