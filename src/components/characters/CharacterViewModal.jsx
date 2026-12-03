import React, { useEffect, useState } from 'react';
import { useCharacters } from '../../context/CharacterContext.jsx';
import {
  calculateEcosHumanity,
  calculateEcosInitBonus,
  calculateEcosMaxPf,
  calculateEcosMaxPv,
  ECOS_ARMORS,
  ECOS_CLASSES,
  ECOS_GODS,
  ECOS_RACES,
  ECOS_SKILLS,
  SKILL_TRAINING_TIERS,
  getSkillTrainingKey,
  getSkillTrainingBonus,
  isSkillTrained,
  buildPermanentPassiveEffects,
  getArmorRules,
  getArmorAdjustedStats,
} from '../../constants/rules.js';
import { formatTime, rollEcosAttributeTest } from '../../utils/diceRoller.js';
import { useDice } from '../../context/DiceContext.jsx';
import { useFeed } from '../../context/FeedContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useProfiles } from '../../context/ProfileContext.jsx';
import { getCanonicalConditionName, getConditionColor, WEAPON_BUFFS } from '../../constants/conditions.js';
import { ELEMENTAL_DAMAGE_TYPES } from '../../constants/weaponEffects.js';
import { CHARACTER_LORE_FIELDS } from '../../constants/characterLore.js';
import { getWeaponPrimaryAttribute } from '../../utils/weaponAttributes.js';

const ATTRIBUTE_LABELS = [
  ['for', 'FOR', 'Força'],
  ['agi', 'AGI', 'Agilidade'],
  ['int', 'INT', 'Intelecto'],
  ['vig', 'VIG', 'Vigor'],
  ['pre', 'PRE', 'Presença'],
];
const ATTRIBUTE_KEYS_BY_ABBREVIATION = {
  FOR: 'for',
  AGI: 'agi',
  INT: 'int',
  VIG: 'vig',
  PRE: 'pre',
};

const SPELL_TYPE_LABELS = {
  damage: 'Dano',
  heal: 'Cura',
  buff: 'Suporte',
};

const CONSUMABLE_TYPE_LABELS = {
  heal: 'Cura PV',
  mana: 'Restaura PF',
  cure_condition: 'Cura status',
  buff: 'Bônus',
};
const SKILL_TRAINING_LEVELS = Object.entries(SKILL_TRAINING_TIERS);

function InfoField({ label, value, valueClassName = 'text-zinc-100' }) {
  return (
    <div className="min-w-0 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2">
      <span className="block text-[10px] font-bold uppercase tracking-wide text-zinc-500">{label}</span>
      <span className={`mt-0.5 block truncate text-sm font-semibold ${valueClassName}`}>{value || '—'}</span>
    </div>
  );
}

function StatInput({ pool, label, value, min = 0, onCommit, focusClassName, readOnly = false }) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = () => {
    if (!draft.trim()) {
      setDraft(String(value));
      return;
    }
    const parsedValue = Number.parseInt(draft, 10);
    if (!Number.isFinite(parsedValue)) {
      setDraft(String(value));
      return;
    }
    const nextValue = Math.max(min, parsedValue);
    setDraft(String(nextValue));
    if (nextValue !== value) onCommit(nextValue);
  };

  return (
    <label className="min-w-0 text-center">
      <span className="mb-1 block text-[9px] font-semibold text-zinc-500">{label}</span>
      {readOnly ? (
        <span aria-label={`${pool} ${label.toLowerCase()}`} className="block rounded-md border border-zinc-800 bg-zinc-950/70 px-1 py-1 text-sm font-bold text-zinc-100">
          {value}
        </span>
      ) : (
        <input
          type="number"
          min={min}
          step="1"
          aria-label={`${pool} ${label.toLowerCase()}`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
          className={`w-full rounded-md border border-zinc-700 bg-zinc-950 px-1 py-1 text-center text-sm font-bold text-zinc-100 focus:outline-none ${focusClassName}`}
        />
      )}
    </label>
  );
}

function Section({ title, icon, children, className = '' }) {
  return (
    <section className={`min-w-0 rounded-xl border border-zinc-800 bg-zinc-950/50 p-3 transition-colors duration-200 hover:border-red-800/70 hover:bg-zinc-900/70 sm:p-4 ${className}`}>
      <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-300">
        <i className={`fa-solid ${icon} text-red-400`}></i>
        {title}
      </h3>
      {children}
    </section>
  );
}

function EmptyState({ children = 'Nenhum item cadastrado.' }) {
  return <p className="text-xs italic text-zinc-500">{children}</p>;
}

function normalizeEffectName(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function isPositiveEffect(name) {
  const normalized = normalizeEffectName(name);
  return /amparado|ben[cç][aã]o|buff|bonus|b[oô]nus|energiz|focado|fortific|inspirad|invisivel|oculto|proteg|regener|vigor|agiliz/.test(normalized);
}

export default function CharacterViewModal({ readOnly = false }) {
  const { viewingCharacter, closeViewModal, updateCharacterStats, exportCharacter } = useCharacters();
  const { addDiceLog } = useDice();
  const { addFeedEvent, revealDiceFeed, lowerFeed } = useFeed();
  const { showToast } = useToast();
  const { profiles } = useProfiles();
  const [activeTab, setActiveTab] = useState('ficha');
  const [expandedPassiveKeys, setExpandedPassiveKeys] = useState([]);
  const [activeSkillInfo, setActiveSkillInfo] = useState(null);

  useEffect(() => {
    if (!viewingCharacter) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (activeSkillInfo) setActiveSkillInfo(null);
        else closeViewModal();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeSkillInfo, viewingCharacter, closeViewModal]);

  useEffect(() => {
    setActiveTab('ficha');
    setExpandedPassiveKeys([]);
    setActiveSkillInfo(null);
  }, [viewingCharacter?.id]);

  useEffect(() => {
    if (!viewingCharacter) lowerFeed();
  }, [viewingCharacter, lowerFeed]);

  if (!viewingCharacter) return null;

  const character = viewingCharacter;
  const isMonster = character.type === 'Monstro';
  const ownerName = profiles.find((profile) => profile.id === character.ownerProfileId)?.name
    || (character.ownerProfileId ? 'Perfil removido' : 'Sem dono');
  const effectiveCharacterClass = isMonster ? '' : character.characterClass;
  const characterClass = ECOS_CLASSES[effectiveCharacterClass];
  const race = ECOS_RACES.find((item) => item.id === character.race);
  const lineage = characterClass?.lineages?.[character.lineage];
  const god = ECOS_GODS.find((item) => item.id === character.god);
  const armor = ECOS_ARMORS.find((item) => item.id === character.armor);
  const attributes = character.attributes || {};
  const armorRules = getArmorRules(character.armor, attributes);
  const agility = attributes.agi ?? attributes.des ?? 0;
  const armorStats = getArmorAdjustedStats(character);
  const hpMax = character.hpMax ?? calculateEcosMaxPv(effectiveCharacterClass, attributes.vig ?? attributes.con ?? 0);
  const hpCurrent = character.hpCurrent ?? hpMax;
  const resourceMax = character.resourceMax ?? calculateEcosMaxPf(effectiveCharacterClass, attributes.pre ?? attributes.sab ?? 0);
  const resourceCurrent = character.resourceCurrent ?? resourceMax;
  const defense = armorStats.defense;
  const humanityMax = character.humanityMax ?? calculateEcosHumanity(effectiveCharacterClass);
  const humanityCurrent = character.humanityCurrent ?? humanityMax;
  const initiative = character.initBonus ?? calculateEcosInitBonus(agility, character.race, character.god);
  const movement = armorStats.movement;
  const weapons = Array.isArray(character.weapons) ? character.weapons.filter((item) => item.name) : [];
  const consumables = Array.isArray(character.consumables) ? character.consumables.filter((item) => item.name) : [];
  const spells = Array.isArray(character.spells) ? character.spells.filter((item) => item.name) : [];
  const generatedPassiveEffects = buildPermanentPassiveEffects(
    character.race,
    effectiveCharacterClass,
    character.lineage,
    character.god
  );
  const passiveEffects = Array.isArray(character.passiveEffects)
    ? [
        ...generatedPassiveEffects,
        ...character.passiveEffects.filter((saved) =>
          !generatedPassiveEffects.some((generated) => generated.name === saved.name)
        ),
      ]
    : generatedPassiveEffects;
  const conditionDurations = character.conditionDurations || {};
  const conditions = Array.isArray(character.conditions) ? character.conditions : [];
  const temporaryConditions = conditions.filter((condition) => {
    const key = normalizeEffectName(condition);
    return conditionDurations[key] !== undefined;
  });
  const permanentConditions = conditions.filter((condition) => {
    const key = normalizeEffectName(condition);
    return conditionDurations[key] === undefined;
  });
  const positiveTemporary = temporaryConditions.filter(isPositiveEffect);
  const negativeTemporary = temporaryConditions.filter((condition) => !isPositiveEffect(condition));
  const activeEffects = Array.isArray(character.activeEffects) ? character.activeEffects : [];
  const positiveCombatEffects = activeEffects.filter((effect) => !effect.isNegative);
  const negativeCombatEffects = activeEffects.filter((effect) => effect.isNegative);
  const positivePermanent = permanentConditions.filter(isPositiveEffect);
  const negativePermanent = permanentConditions.filter((condition) => !isPositiveEffect(condition));
  const updatePoolValue = (currentKey, maxKey, current, max, field, value, min) => {
    const nextMax = field === maxKey ? Math.max(min, value) : max;
    const nextCurrent = field === currentKey ? Math.min(value, nextMax) : Math.min(current, nextMax);
    updateCharacterStats(character.id, {
      [currentKey]: nextCurrent,
      [maxKey]: nextMax,
    });
  };
  const rollTest = (name, attribute, skill = null) => {
    const attributeKey = ATTRIBUTE_KEYS_BY_ABBREVIATION[attribute] || attribute;
    const attributeValue = attributes[attributeKey]
      ?? (attributeKey === 'agi' ? attributes.des : undefined)
      ?? (attributeKey === 'vig' ? attributes.con : undefined)
      ?? (attributeKey === 'pre' ? attributes.sab : undefined)
      ?? 1;
    const isTrained = skill ? isSkillTrained(character, skill.id) : false;

    if (skill?.trainedOnly && !isTrained) {
      showToast(`${skill.name} só pode ser testada com treinamento.`, 'error');
      return;
    }

    const trainingBonus = skill ? getSkillTrainingBonus(character, skill.id) : 0;
    const armorPenalty = (armorRules.skillPenalties?.[skill?.id] || 0)
      - (armorRules.overloaded && ['for', 'agi', 'vig'].includes(attributeKey) ? 2 : 0);
    const modifier = trainingBonus + armorPenalty;
    const isExhausted = (character.conditions || []).includes('Exausto')
      || (resourceCurrent === 0 && resourceMax > 0);
    const result = rollEcosAttributeTest(attributeValue, modifier, isExhausted);
    const time = formatTime();
    const testName = skill ? `perícia ${name} (${skill.attr})` : `atributo ${name} (${attribute.toUpperCase()})`;
    const outcome = result.isCritSuccess
      ? 'SUCESSO CRÍTICO!'
      : result.isCritFail
        ? 'FALHA CRÍTICA!'
        : `Resultado final: **${result.total}**`;
    const detail = `🎲 **${character.name || 'Personagem'}** — teste de ${testName}\n${result.formulaText}${isExhausted ? ' (Exausto: -1 dado)' : ''}\n${outcome}`;
    const badge = result.isCritSuccess
      ? 'Sucesso crítico!'
      : result.isCritFail
        ? 'Falha crítica!'
        : `Total: ${result.total}`;
    const badgeColor = result.isCritSuccess
      ? 'bg-amber-950 text-amber-300 border-amber-700'
      : result.isCritFail
        ? 'bg-red-950 text-red-300 border-red-800'
        : 'bg-blue-950 text-blue-400 border-blue-800';

    addDiceLog({
      id: `dice_${Math.random().toString(36).substr(2, 9)}`,
      time,
      sides: 20,
      count: result.diceCount,
      mod: modifier,
      rolls: result.rolls,
      total: result.total,
      customText: detail,
    });
    revealDiceFeed();
    addFeedEvent({
      type: 'dice',
      title: `Teste: ${name}`,
      badge,
      badgeColor,
      detail,
      reference: skill ? {
        name: skill.name,
        kind: 'skill',
        description: skill.desc,
      } : null,
      time,
    });
  };
  const badgeStyle = character.type === 'Jogador'
    ? 'border-blue-800 bg-blue-950 text-blue-300'
    : character.type === 'NPC'
      ? 'border-amber-800 bg-amber-950 text-amber-300'
      : 'border-red-800 bg-red-950 text-red-300';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-zinc-950/95 p-3 sm:p-5"
      onClick={closeViewModal}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="character-view-title"
        className="relative my-auto flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-zinc-800 bg-zinc-950/80 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-600">
              {character.avatar ? (
                <img src={character.avatar} alt={`Avatar de ${character.name}`} className="h-full w-full object-cover" />
              ) : (
                <i className="fa-solid fa-user text-xl"></i>
              )}
            </div>
            <div className="min-w-0">
              <span className={`mb-2 inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${badgeStyle}`}>
                {character.type || 'Ficha'}
              </span>
              <h2 id="character-view-title" className="truncate text-xl font-extrabold text-zinc-100 sm:text-2xl">
                {character.name || 'Personagem sem nome'}
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                <i className="fa-solid fa-user-tag me-1"></i>Dono: {ownerName}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => exportCharacter(character)}
              aria-label="Exportar esta ficha"
              title="Exportar ficha JSON"
              className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-300 transition hover:border-zinc-600 hover:bg-zinc-800 hover:text-white"
            >
              <i className="fa-solid fa-download sm:mr-1.5"></i>
              <span className="hidden sm:inline">Exportar</span>
            </button>
            <button
              type="button"
              onClick={closeViewModal}
              aria-label="Fechar visualização da ficha"
              className="rounded-lg p-2 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        </header>

        <nav aria-label="Abas da ficha" className="flex shrink-0 gap-1 border-b border-zinc-800 bg-zinc-950/50 px-3 pt-2 sm:px-5">
          {[
            ['ficha', 'Ficha', 'fa-address-card'],
            ['lore', 'Lore', 'fa-book-open'],
            ['pericias', 'Perícias', 'fa-graduation-cap'],
            ['efeitos', 'Efeitos', 'fa-wand-sparkles'],
          ].map(([tab, label, icon]) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              aria-pressed={activeTab === tab}
              className={`rounded-t-lg border-x border-t px-3 py-2 text-xs font-bold transition ${
                activeTab === tab
                  ? 'border-zinc-700 bg-zinc-900 text-red-300'
                  : 'border-transparent text-zinc-500 hover:bg-zinc-900/60 hover:text-zinc-200'
              }`}
            >
              <i className={`fa-solid ${icon} mr-1.5`}></i>{label}
            </button>
          ))}
        </nav>

        <div className="overflow-y-auto p-3 sm:p-5">
          {activeTab === 'ficha' ? (
            <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <InfoField label="Raça" value={race?.name || character.race || (isMonster ? 'Sem raça' : '—')} valueClassName="text-amber-300" />
            {!isMonster && (
              <InfoField label="Classe" value={characterClass?.name || character.characterClass} valueClassName="text-red-300" />
            )}
            <InfoField label="Linhagem" value={lineage?.name || character.lineage || "Nenhuma"} />
            <InfoField label="Atributos principais" value={lineage?.mainAttrs?.join(' / ') || '—'} />
            <InfoField label="Divindade" value={god?.name || character.god} valueClassName="text-purple-300" />
            <InfoField label="Armadura" value={armor?.name || character.armor} valueClassName="text-blue-300" />
          </div>
          {armor?.description && (
            <p className="mt-2 text-[10px] leading-relaxed text-zinc-500">{armor.description}</p>
          )}
          {armor && armor.id !== 'none' && (
            <p className={`mt-1 text-[10px] font-semibold ${armorRules.meetsRequirements ? 'text-emerald-400' : 'text-amber-300'}`}>
              {armorRules.meetsRequirements ? 'Requisitos atendidos.' : 'Requisitos não atendidos: penalidades aplicadas.'}
            </p>
          )}

          <Section title="Estatísticas derivadas & combate" icon="fa-heart-pulse" className="mt-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <div className="flex min-h-[122px] flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/80 px-2 py-2 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-700/70 hover:bg-emerald-950/30">
                <span className="text-[11px] font-bold text-emerald-400">PV</span>
                <div className="grid grid-cols-2 gap-1">
                  <StatInput pool="PV" label="Atual" value={hpCurrent} onCommit={(value) => updatePoolValue('hpCurrent', 'hpMax', hpCurrent, hpMax, 'hpCurrent', value, 1)} focusClassName="focus:border-emerald-500" readOnly={readOnly} />
                  <StatInput pool="PV" label="Máx" value={hpMax} min={1} onCommit={(value) => updatePoolValue('hpCurrent', 'hpMax', hpCurrent, hpMax, 'hpMax', value, 1)} focusClassName="focus:border-emerald-500" readOnly={readOnly} />
                </div>
                <span className="text-[9px] text-zinc-500">{isMonster ? 'PV total' : `${character.characterClass || 'Classe'} + VIG`}</span>
              </div>
              <div className="flex min-h-[122px] flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/80 px-2 py-2 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-purple-700/70 hover:bg-purple-950/30">
                <span className="text-[11px] font-bold text-purple-400">PF</span>
                <div className="grid grid-cols-2 gap-1">
                  <StatInput pool="PF" label="Atual" value={resourceCurrent} onCommit={(value) => updatePoolValue('resourceCurrent', 'resourceMax', resourceCurrent, resourceMax, 'resourceCurrent', value, 0)} focusClassName="focus:border-purple-500" readOnly={readOnly} />
                  <StatInput pool="PF" label="Máx" value={resourceMax} onCommit={(value) => updatePoolValue('resourceCurrent', 'resourceMax', resourceCurrent, resourceMax, 'resourceMax', value, 0)} focusClassName="focus:border-purple-500" readOnly={readOnly} />
                </div>
                <span className="text-[9px] text-zinc-500">{isMonster ? 'PF total' : `${character.characterClass || 'Classe'} + PRE`}</span>
              </div>
              <div className="flex min-h-[88px] flex-col items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/80 px-2 py-2 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-700/70 hover:bg-blue-950/30">
                <span className="text-[11px] font-bold text-blue-400">Defesa (CA)</span>
                <span className="text-xl font-black text-blue-300">{defense}</span>
                <span className="text-[9px] leading-tight text-zinc-500">
                  {isMonster ? 'Armadura + AGI' : 'Armadura + AGI + classe'}
                </span>
              </div>
              <div className="flex min-h-[122px] flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/80 px-2 py-2 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-pink-700/70 hover:bg-pink-950/30">
                <span className="text-[11px] font-bold text-pink-400">Humanidade</span>
                <div className="grid grid-cols-2 gap-1">
                  <StatInput pool="Humanidade" label="Atual" value={humanityCurrent} onCommit={(value) => updatePoolValue('humanityCurrent', 'humanityMax', humanityCurrent, humanityMax, 'humanityCurrent', value, 0)} focusClassName="focus:border-pink-500" readOnly={readOnly} />
                  <StatInput pool="Humanidade" label="Máx" value={humanityMax} onCommit={(value) => updatePoolValue('humanityCurrent', 'humanityMax', humanityCurrent, humanityMax, 'humanityMax', value, 0)} focusClassName="focus:border-pink-500" readOnly={readOnly} />
                </div>
                <span className="text-[9px] text-zinc-500">Atual / máximo</span>
              </div>
              <div className="flex min-h-[88px] flex-col items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/80 px-2 py-2 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-700/70 hover:bg-amber-950/30">
                <span className="text-[11px] font-bold text-amber-400">Iniciativa</span>
                <span className="text-xl font-black text-amber-300">{initiative}</span>
                <span className="text-[9px] text-zinc-500">AGI + bônus</span>
              </div>
              <div className="flex min-h-[88px] flex-col items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/80 px-2 py-2 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-700/70 hover:bg-cyan-950/30">
                <span className="text-[11px] font-bold text-cyan-400">Deslocamento</span>
                <span className="text-xl font-black text-cyan-300">{movement}</span>
                <span className="text-[9px] text-zinc-500">6m + AGI</span>
              </div>
            </div>
          </Section>

          <Section title="Atributos" icon="fa-chart-simple" className="mt-3">
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {ATTRIBUTE_LABELS.map(([key, abbreviation, label]) => (
                <button
                  key={key}
                  type="button"
                  title={`Rolar teste de ${label}`}
                  onClick={() => rollTest(label, key)}
                  className="rounded-lg border border-zinc-800 bg-zinc-900/80 px-1.5 py-2 text-center transition-colors duration-200 hover:border-red-700/70 hover:bg-zinc-800/80 focus:outline-none focus:ring-1 focus:ring-red-600"
                >
                  <span className="block text-[9px] font-bold text-zinc-500 sm:text-[10px]" title={label}>{abbreviation}</span>
                  <span className="mt-0.5 block text-base font-black text-zinc-100 sm:text-lg">{attributes[key] ?? '—'}</span>
                </button>
              ))}
            </div>
          </Section>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            <Section title="Equipamentos" icon="fa-hand-fist">
              {weapons.length > 0 ? (
                <ul className="space-y-2">
                  {weapons.map((weapon, index) => (
                    <li key={`${weapon.name}-${index}`} className="rounded-lg border border-zinc-800 bg-zinc-900/80 px-3 py-2 transition-colors duration-200 hover:border-amber-700/70 hover:bg-zinc-800/80">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <span className="text-sm font-bold text-zinc-100">{weapon.name}</span>
                        <span className="font-mono text-xs text-amber-300">{weapon.dice || '—'}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-500">
                        {[weapon.type, getWeaponPrimaryAttribute(weapon), weapon.skill, weapon.hitBonus ? `+${weapon.hitBonus} acerto` : null]
                          .filter(Boolean)
                          .join(' · ') || 'Arma'}
                      </p>
                      {(weapon.condition || weapon.elementalDamageType || weapon.buffEffectId) && (
                        <p className="mt-1 text-[10px] text-amber-300">
                          {[
                            weapon.condition ? `Ao acertar: ${weapon.condition}` : null,
                            weapon.elementalDamageType
                              ? `+${weapon.elementalDamageDice || "1d4"} ${ELEMENTAL_DAMAGE_TYPES.find((type) => type.id === weapon.elementalDamageType)?.name || weapon.elementalDamageType}`
                              : null,
                            weapon.buffEffectId
                              ? `${WEAPON_BUFFS.find((effect) => effect.id === weapon.buffEffectId)?.name || "Buff"} em ${weapon.buffTarget === "target" ? "alvo" : "atacante"}`
                              : null,
                          ].filter(Boolean).join(" · ")}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              ) : <EmptyState>Nenhum equipamento cadastrado.</EmptyState>}
              {character.notes && (
                <div className="mt-3 border-t border-zinc-800 pt-3">
                  <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-zinc-500">Outros equipamentos e notas</span>
                  <p className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-300">{character.notes}</p>
                </div>
              )}
            </Section>

            <Section title="Consumíveis" icon="fa-flask">
              {consumables.length > 0 ? (
                <ul className="space-y-2">
                  {consumables.map((item, index) => (
                    <li key={`${item.name}-${index}`} className="rounded-lg border border-zinc-800 bg-zinc-900/80 px-3 py-2 transition-colors duration-200 hover:border-emerald-700/70 hover:bg-zinc-800/80">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <span className="text-sm font-bold text-zinc-100">{item.name}</span>
                        <span className="text-xs font-bold text-emerald-300">x{item.quantity ?? 1}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-400">
                        {[CONSUMABLE_TYPE_LABELS[item.effectType] || item.effectType, item.value, item.conditionTarget]
                          .filter(Boolean)
                          .join(' · ') || 'Consumível'}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState>Nenhum consumível cadastrado.</EmptyState>}
            </Section>
          </div>

          <Section title="Habilidades e magias" icon="fa-wand-magic-sparkles" className="mt-3">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <h4 className="mb-2 text-[10px] font-bold uppercase tracking-wide text-emerald-400">Habilidades</h4>
                {character.skills && (
                  <p className="whitespace-pre-wrap rounded-lg border border-zinc-800 bg-zinc-900/70 p-2 text-xs leading-relaxed text-zinc-300 transition-colors duration-200 hover:border-emerald-700/70 hover:bg-zinc-800/80">
                    {character.skills}
                  </p>
                )}
                {passiveEffects.length > 0 && (
                  <ul className={`${character.skills ? 'mt-3 border-t border-zinc-800 pt-3' : ''} flex flex-wrap gap-2`}>
                    {passiveEffects.map((effect, index) => (
                      <li key={`${effect.name}-${index}`} className="rounded-full border border-emerald-900/70 bg-emerald-950/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                        {effect.name}
                      </li>
                    ))}
                  </ul>
                )}
                {!character.skills && passiveEffects.length === 0 && <EmptyState />}
              </div>

              <div>
                <h4 className="mb-2 text-[10px] font-bold uppercase tracking-wide text-purple-400">Magias</h4>
                {spells.length > 0 ? (
                  <ul className="space-y-2">
                    {spells.map((spell, index) => (
                      <li key={`${spell.name}-${index}`} className="rounded-lg border border-zinc-800 bg-zinc-900/80 px-3 py-2 transition-colors duration-200 hover:border-purple-700/70 hover:bg-zinc-800/80">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                          <span className="text-sm font-bold text-zinc-100">{spell.name}</span>
                          <span className="text-[11px] text-purple-300">
                            {spell.cost ?? 0} PF{spell.dice ? ` · ${spell.dice}` : ''}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-zinc-500">
                          {[
                            SPELL_TYPE_LABELS[spell.spellType] || spell.spellType,
                            `Atributo ${spell.attr || 'INT'}`,
                            spell.condition,
                          ].filter(Boolean).join(' · ')}
                        </p>
                        {spell.desc && <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">{spell.desc}</p>}
                      </li>
                    ))}
                  </ul>
                ) : <EmptyState>Nenhuma magia cadastrada.</EmptyState>}
              </div>
            </div>
          </Section>
            </>
          ) : activeTab === 'lore' ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {CHARACTER_LORE_FIELDS.map((field) => {
                const value = typeof character[field.key] === 'string' ? character[field.key] : '';
                return (
                  <Section key={field.key} title={field.title} icon="fa-book-open">
                    <p className="mb-2 text-[11px] leading-relaxed text-zinc-500">{field.prompt}</p>
                    {value.trim()
                      ? <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-200">{value}</p>
                      : <p className="text-xs italic text-zinc-500">Ainda não preenchido.</p>}
                  </Section>
                );
              })}
            </div>
          ) : activeTab === 'pericias' ? (
            <Section title="Perícias" icon="fa-graduation-cap">
              <p className="mb-3 text-[11px] text-zinc-500">
                Atributo-chave e nível de treinamento de cada perícia. * indica perícia que exige treinamento e ainda não está treinada.
              </p>
              <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {ECOS_SKILLS.map((skill) => {
                  const activeTrainingKey = getSkillTrainingKey(character, skill.id);
                  const isTrained = activeTrainingKey !== 'nao_treinado';
                  const activeTraining = SKILL_TRAINING_TIERS[activeTrainingKey];

                  return (
                    <li
                      key={skill.id}
                      className="relative rounded-lg"
                    >
                      <button
                        type="button"
                        aria-label={`Rolar teste de ${skill.name}${skill.trainedOnly ? ', exige treinamento' : ''}${isTrained ? ', treinada' : ''} usando ${skill.attr}`}
                        onClick={() => rollTest(skill.name, skill.attr, skill)}
                        className="w-full rounded-lg border border-zinc-800 bg-zinc-900/70 p-3 text-left transition-colors duration-200 hover:border-red-700/70 hover:bg-zinc-800/80 focus:outline-none focus:ring-1 focus:ring-red-600"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="min-w-0 text-sm font-semibold text-zinc-100">
                            {skill.name}
                            {skill.trainedOnly && !isTrained && <span className="ml-1 text-red-400" title="Exige treinamento" aria-label="exige treinamento">*</span>}
                          </span>
                          <span className="shrink-0 rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                            {skill.attr}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-col items-center gap-2">
                          <div className="flex items-center justify-center gap-3" aria-label={`Nível de treinamento: ${activeTraining.label}`}>
                            {SKILL_TRAINING_LEVELS.map(([levelKey, level]) => {
                              const isActive = levelKey === activeTrainingKey;
                              return (
                                <span
                                  key={levelKey}
                                  role="img"
                                  aria-label={`${level.label}${isActive ? ', ativo' : ''}`}
                                  title={`${level.label} (+${level.bonus})`}
                                  className="inline-flex h-4 w-4 rotate-45 items-center justify-center border border-red-500 bg-black"
                                >
                                  {isActive && <span className="h-2 w-2 bg-red-500" />}
                                </span>
                              );
                            })}
                          </div>
                          <span className={`text-[10px] font-semibold ${isTrained ? 'text-red-300' : 'text-zinc-500'}`}>
                            {activeTraining.label} (+{activeTraining.bonus})
                          </span>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveSkillInfo(skill)}
                        aria-label={`Ver descrição de ${skill.name}`}
                        title={`Ver descrição de ${skill.name}`}
                        className="absolute right-12 top-3 z-10 inline-flex h-6 w-6 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-800 hover:text-cyan-400"
                      >
                        <i className="fa-solid fa-circle-info text-xs"></i>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Section>
          ) : (
            <div className="space-y-3">
              <Section title="Efeitos temporários" icon="fa-hourglass-half">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <h4 className="mb-2 text-[10px] font-bold uppercase tracking-wide text-emerald-400">Status positivos</h4>
                    {positiveTemporary.length > 0 || positiveCombatEffects.length > 0 ? (
                      <ul className="space-y-2">
                        {positiveTemporary.map((condition) => {
                          const key = normalizeEffectName(condition);
                          const remaining = conditionDurations[key];
                          return (
                            <li key={condition} className="flex items-start justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/80 p-2.5">
                              <span className={`rounded border px-2 py-1 text-xs font-bold ${getConditionColor(condition)}`}>{getCanonicalConditionName(condition)}</span>
                              <span className="text-xs font-bold text-cyan-300">{remaining} rodada{remaining === 1 ? '' : 's'}</span>
                            </li>
                          );
                        })}
                        {positiveCombatEffects.map((effect) => (
                          <li key={effect.id} className="rounded-lg border border-zinc-800 bg-zinc-900/80 p-2.5">
                            <div className="flex items-start justify-between gap-3">
                              <span className="rounded border border-emerald-800 bg-emerald-950 px-2 py-1 text-xs font-bold text-emerald-300">{effect.name}</span>
                              <span className="whitespace-nowrap text-xs font-bold text-cyan-300">
                                {typeof effect.remainingRounds === 'number'
                                  ? `${effect.remainingRounds} rodada${effect.remainingRounds === 1 ? '' : 's'}`
                                  : (effect.durationLabel || 'Até o fim da cena')}
                              </span>
                            </div>
                            {effect.description && <p className="mt-2 text-xs text-zinc-400">{effect.description}</p>}
                          </li>
                        ))}
                      </ul>
                    ) : <EmptyState>Nenhum status positivo temporário.</EmptyState>}
                  </div>
                  <div>
                    <h4 className="mb-2 text-[10px] font-bold uppercase tracking-wide text-red-400">Status negativos</h4>
                    {negativeTemporary.length > 0 || negativeCombatEffects.length > 0 ? (
                      <ul className="space-y-2">
                        {negativeTemporary.map((condition) => {
                          const key = normalizeEffectName(condition);
                          const remaining = conditionDurations[key];
                          return (
                            <li key={condition} className="flex items-start justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/80 p-2.5">
                              <span className={`rounded border px-2 py-1 text-xs font-bold ${getConditionColor(condition)}`}>{getCanonicalConditionName(condition)}</span>
                              <span className="text-xs font-bold text-cyan-300">{remaining} rodada{remaining === 1 ? '' : 's'}</span>
                            </li>
                          );
                        })}
                        {negativeCombatEffects.map((effect) => (
                          <li key={effect.id} className="rounded-lg border border-zinc-800 bg-zinc-900/80 p-2.5">
                            <div className="flex items-start justify-between gap-3">
                              <span className="rounded border border-red-800 bg-red-950 px-2 py-1 text-xs font-bold text-red-300">{effect.name}</span>
                              <span className="whitespace-nowrap text-xs font-bold text-cyan-300">
                                {typeof effect.remainingRounds === 'number'
                                  ? `${effect.remainingRounds} rodada${effect.remainingRounds === 1 ? '' : 's'}`
                                  : (effect.durationLabel || 'Até o fim da cena')}
                              </span>
                            </div>
                            {effect.description && <p className="mt-2 text-xs text-zinc-400">{effect.description}</p>}
                          </li>
                        ))}
                      </ul>
                    ) : <EmptyState>Nenhum status negativo temporário.</EmptyState>}
                  </div>
                </div>
              </Section>

              <Section title="Efeitos permanentes" icon="fa-infinity">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <h4 className="mb-2 text-[10px] font-bold uppercase tracking-wide text-emerald-400">Passivas</h4>
                    {passiveEffects.length > 0 ? (
                      <ul className="space-y-2">
                        {passiveEffects.map((effect, index) => (
                          (() => {
                            const passiveKey = `${effect.source || 'Efeito'}-${effect.sourceName || ''}-${effect.name}-${index}`;
                            const isExpanded = expandedPassiveKeys.includes(passiveKey);
                            return (
                              <li key={passiveKey} className="group overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900/80 transition-colors duration-200 hover:border-emerald-700/70">
                                <button
                                  type="button"
                                  aria-expanded={isExpanded}
                                  onClick={() => setExpandedPassiveKeys((current) =>
                                    current.includes(passiveKey)
                                      ? current.filter((key) => key !== passiveKey)
                                      : [...current, passiveKey]
                                  )}
                                  className="flex w-full items-center justify-between gap-3 px-2.5 py-2 text-left transition-colors duration-200 group-hover:bg-zinc-800/80 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-emerald-700"
                                >
                                  <span className="min-w-0">
                                    <span className="block text-xs font-bold text-zinc-100">{effect.name}</span>
                                    {effect.source && <span className="mt-0.5 block text-[9px] uppercase text-emerald-400">{effect.source}</span>}
                                  </span>
                                  <i className={`fa-solid fa-chevron-${isExpanded ? 'up' : 'down'} shrink-0 text-[10px] text-zinc-500`}></i>
                                </button>
                                <div
                                  className={`grid transition-[grid-template-rows,opacity,transform] duration-300 ease-out ${
                                    isExpanded
                                      ? 'grid-rows-[1fr] opacity-100 translate-y-0'
                                      : 'grid-rows-[0fr] opacity-0 -translate-y-1'
                                  }`}
                                >
                                  <div className="overflow-hidden">
                                    {effect.effect && (
                                      <p className="px-2.5 pb-2.5 pt-0 text-[11px] leading-relaxed text-zinc-400">
                                        {effect.effect}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </li>
                            );
                          })()
                        ))}
                      </ul>
                    ) : <EmptyState>Nenhuma habilidade passiva.</EmptyState>}
                  </div>
                  <div>
                    <h4 className="mb-2 text-[10px] font-bold uppercase tracking-wide text-cyan-400">Status positivos</h4>
                    {positivePermanent.length > 0 ? (
                      <ul className="space-y-2">
                        {positivePermanent.map((condition) => (
                          <li key={condition} className="rounded-lg border border-zinc-800 bg-zinc-900/80 p-2.5">
                            <span className={`rounded border px-2 py-1 text-xs font-bold ${getConditionColor(condition)}`}>{getCanonicalConditionName(condition)}</span>
                          </li>
                        ))}
                      </ul>
                    ) : <EmptyState>Nenhum status positivo permanente.</EmptyState>}
                  </div>
                  <div>
                    <h4 className="mb-2 text-[10px] font-bold uppercase tracking-wide text-red-400">Status negativos</h4>
                    {negativePermanent.length > 0 ? (
                      <ul className="space-y-2">
                        {negativePermanent.map((condition) => (
                          <li key={condition} className="rounded-lg border border-zinc-800 bg-zinc-900/80 p-2.5">
                            <span className={`rounded border px-2 py-1 text-xs font-bold ${getConditionColor(condition)}`}>{getCanonicalConditionName(condition)}</span>
                          </li>
                        ))}
                      </ul>
                    ) : <EmptyState>Nenhum status negativo permanente.</EmptyState>}
                  </div>
                </div>
              </Section>
            </div>
          )}
        </div>
        {activeSkillInfo && (
          <div
            className="absolute inset-0 z-30 flex items-center justify-center bg-zinc-950/80 p-4"
            onClick={() => setActiveSkillInfo(null)}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="skill-info-title"
              className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-700 bg-zinc-900 p-5 shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
              <header className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3">
                <div>
                  <h3 id="skill-info-title" className="flex items-center gap-2 text-base font-extrabold text-zinc-100">
                    {activeSkillInfo.name}
                    <span className="rounded-full border border-zinc-700 bg-zinc-800 px-2 py-0.5 font-mono text-[10px] font-bold text-zinc-300">
                      {activeSkillInfo.attr}
                    </span>
                  </h3>
                  <span className="mt-1 flex items-center gap-1 text-[11px] text-zinc-400">
                    <i className="fa-solid fa-circle-info text-[10px] text-cyan-400"></i>
                    {activeSkillInfo.trainedOnly
                      ? "Somente Treinada"
                      : "Perícia Geral (qualquer um pode testar)"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSkillInfo(null)}
                  aria-label="Fechar descrição da perícia"
                  className="rounded-lg p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              </header>
              <div>
                <span className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-red-400">
                  <i className="fa-solid fa-book-open"></i> Descrição
                </span>
                <p className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-3.5 text-xs leading-relaxed text-zinc-200">
                  {activeSkillInfo.desc}
                </p>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
