import React, { useEffect, useRef, useState } from 'react';
import { useCharacters } from '../../context/CharacterContext.jsx';
import { useProfiles } from '../../context/ProfileContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import optimizeAvatar from '../../utils/optimizeAvatar.js';
import {
  getTormenta20AssignedAttributes,
  getTormenta20AttributePointCost,
  getTormenta20CharacterCreationIssues,
  getTormenta20ExperienceForLevel,
  getTormenta20LevelFromExperience,
  getTormenta20StartingWealth,
  convertTormenta20AttributeRoll,
  calculateTormenta20SkillValue,
  calculateTormenta20Stats,
  createTormenta20SkillTraining,
  createTormenta20PlayerDraft,
  getTormenta20SkillTrainingIssues,
  getTormenta20SkillTrainingRules,
  getTormenta20TrainedSkillIds,
  getTormenta20BaseAttributes,
  normalizeTormenta20Attributes,
  rollTormenta20AttributeScores,
  rollTormenta20StartingWealth,
  TORMENTA20_ATTRIBUTE_FIELDS,
  TORMENTA20_ATTRIBUTE_POINT_BUDGET,
  TORMENTA20_CLASSES,
  TORMENTA20_CUSTOM_OPTION_CATEGORIES,
  TORMENTA20_RACES,
  TORMENTA20_SKILLS,
} from '../../systems/tormenta20/player-sheet.js';

const inputClassName = 'w-full rounded-lg border border-zinc-700 bg-zinc-950/80 px-3 py-2 text-sm text-zinc-100 transition focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500/30';
const textareaClassName = `${inputClassName} min-h-28 resize-y leading-relaxed placeholder:text-zinc-600`;
const NUMBER_ACCENTS = {
  amber: { icon: 'border-amber-800/60 bg-amber-950/50 text-amber-300', input: 'text-amber-200', hover: 'hover:border-amber-800/70' },
  emerald: { icon: 'border-emerald-800/60 bg-emerald-950/50 text-emerald-300', input: 'text-emerald-200', hover: 'hover:border-emerald-800/70' },
  purple: { icon: 'border-purple-800/60 bg-purple-950/50 text-purple-300', input: 'text-purple-200', hover: 'hover:border-purple-800/70' },
  sky: { icon: 'border-sky-800/60 bg-sky-950/50 text-sky-300', input: 'text-sky-200', hover: 'hover:border-sky-800/70' },
  red: { icon: 'border-red-800/60 bg-red-950/50 text-red-300', input: 'text-red-200', hover: 'hover:border-red-800/70' },
};

function SectionHeading({ number, title, subtitle, icon }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-800/50 bg-amber-950/40 text-amber-300">
        <i className={`fa-solid ${icon}`}></i>
      </span>
      <div>
        <h3 className="text-sm font-extrabold uppercase tracking-wide text-zinc-100">
          <span className="mr-2 text-amber-500">{number}</span>{title}
        </h3>
        {subtitle && <p className="mt-1 text-xs text-zinc-500">{subtitle}</p>}
      </div>
    </div>
  );
}

function parseInteger(value, fallback = 0) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function splitLines(value) {
  return value.split('\n').map((line) => line.trim()).filter(Boolean);
}

function createCustomOptionId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function restoreLegacyTormenta20SkillTraining(characterClass, skillNames, intelligenceModifier) {
  const rules = getTormenta20SkillTrainingRules(characterClass);
  const remainingSkills = [...new Set(skillNames
    .map((name) => TORMENTA20_SKILLS.find((skill) => skill.name.toLocaleLowerCase() === name.trim().toLocaleLowerCase())?.id)
    .filter(Boolean))];
  const takeSkills = (eligible, count) => {
    const selected = remainingSkills.filter((skillId) => eligible.includes(skillId)).slice(0, count);
    selected.forEach((skillId) => remainingSkills.splice(remainingSkills.indexOf(skillId), 1));
    return selected;
  };
  rules.fixed.forEach((skillId) => {
    const index = remainingSkills.indexOf(skillId);
    if (index >= 0) remainingSkills.splice(index, 1);
  });
  const alternativeChoices = {};
  rules.alternatives.forEach((group) => {
    const [choice] = takeSkills(group.options, 1);
    if (choice) alternativeChoices[group.id] = choice;
  });
  const classBaseSkills = new Set([...rules.fixed, ...Object.values(alternativeChoices)]);
  const classChoices = takeSkills(
    rules.options.filter((skillId) => !classBaseSkills.has(skillId)),
    rules.choices
  );
  const intelligenceChoices = takeSkills(
    TORMENTA20_SKILLS.map(({ id }) => id),
    Math.max(0, intelligenceModifier)
  );
  return {
    alternativeChoices,
    classChoices,
    intelligenceChoices,
    extraChoices: remainingSkills,
  };
}

export default function TormentaCharacterModal() {
  const { isModalOpen, editingCharacter, closeModal, saveCharacter } = useCharacters();
  const { profiles, currentProfile, isMaster } = useProfiles();
  const { showToast } = useToast();
  const avatarInputRef = useRef(null);
  const formScrollRef = useRef(null);
  const tabButtonRefs = useRef({});
  const [formData, setFormData] = useState(createTormenta20PlayerDraft);
  const [skillsText, setSkillsText] = useState('');
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('construction');

  useEffect(() => {
    setActiveTab('construction');
    if (editingCharacter) {
      const savedSkills = Array.isArray(editingCharacter.tormentaSkills)
        ? editingCharacter.tormentaSkills.filter((skill) => typeof skill === 'string')
        : [];
      const savedSkillTraining = editingCharacter.tormentaSkillTraining;
      const restoredBase = {
        ...createTormenta20PlayerDraft(),
        ...editingCharacter,
        tormentaCreationMethod: editingCharacter.tormentaCreationMethod || 'manual',
        tormentaAttributeRolls: Array.isArray(editingCharacter.tormentaAttributeRolls)
          ? editingCharacter.tormentaAttributeRolls
          : [],
        tormentaAttributeAssignments: editingCharacter.tormentaAttributeAssignments || {},
        tormentaAttributeIncreases: editingCharacter.tormentaAttributeIncreases || {},
        tormentaCustomEntries: Array.isArray(editingCharacter.tormentaCustomEntries)
          ? editingCharacter.tormentaCustomEntries
          : [],
        tormentaExperiencePoints: Number.isFinite(Number(editingCharacter.tormentaExperiencePoints))
          ? Number(editingCharacter.tormentaExperiencePoints)
          : getTormenta20ExperienceForLevel(editingCharacter.level),
        baseAttributes: getTormenta20BaseAttributes(editingCharacter),
        raceBonusChoices: Array.isArray(editingCharacter.raceBonusChoices)
          ? editingCharacter.raceBonusChoices
          : ['for', 'des', 'con'],
        tormentaSkills: savedSkills,
      };
      const restoredStats = calculateTormenta20Stats(restoredBase);
      const skillTraining = savedSkillTraining && typeof savedSkillTraining === 'object'
        ? {
          ...createTormenta20SkillTraining(),
          ...savedSkillTraining,
          alternativeChoices: savedSkillTraining.alternativeChoices || {},
          classChoices: Array.isArray(savedSkillTraining.classChoices) ? savedSkillTraining.classChoices : [],
          intelligenceChoices: Array.isArray(savedSkillTraining.intelligenceChoices) ? savedSkillTraining.intelligenceChoices : [],
          extraChoices: Array.isArray(savedSkillTraining.extraChoices) ? savedSkillTraining.extraChoices : [],
        }
        : restoreLegacyTormenta20SkillTraining(
          editingCharacter.characterClass,
          savedSkills,
          restoredStats.attributes.int
        );
      const skillNotes = Array.isArray(editingCharacter.tormentaSkillNotes)
        ? editingCharacter.tormentaSkillNotes
        : savedSkills.filter((name) => !TORMENTA20_SKILLS.some(
          (skill) => skill.name.toLocaleLowerCase() === name.trim().toLocaleLowerCase()
        ));
      const restored = {
        ...restoredBase,
        tormentaSkillTraining: skillTraining,
      };
      const calculated = calculateTormenta20Stats(restored);
      setFormData({
        ...restored,
        ...calculated,
        attributeScale: 'modifier',
        hpCurrent: Number(editingCharacter.hpCurrent) === Number(editingCharacter.hpMax)
          ? calculated.hpMax
          : Math.min(Math.max(0, Number(editingCharacter.hpCurrent) || 0), calculated.hpMax),
        resourceCurrent: Number(editingCharacter.resourceCurrent) === Number(editingCharacter.resourceMax)
          ? calculated.resourceMax
          : Math.min(Math.max(0, Number(editingCharacter.resourceCurrent) || 0), calculated.resourceMax),
      });
      setSkillsText(skillNotes.join('\n'));
    } else {
      setFormData({
        ...createTormenta20PlayerDraft(),
        ownerProfileId: isMaster ? '' : currentProfile?.id || '',
      });
      setSkillsText('');
    }
  }, [currentProfile?.id, editingCharacter, isMaster, isModalOpen]);

  useEffect(() => {
    if (!isModalOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [closeModal, isModalOpen]);

  useEffect(() => {
    if (isModalOpen) formScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab, isModalOpen]);

  if (!isModalOpen) return null;

  const updateFormData = (updates) => {
    setFormData((previous) => {
      const next = { ...previous, ...updates };
      if (Object.hasOwn(updates, 'hpCurrent') || Object.hasOwn(updates, 'resourceCurrent')) return next;
      const previousStats = calculateTormenta20Stats(previous);
      const nextStats = calculateTormenta20Stats(next);
      const hpWasFull = Number(previous.hpCurrent) >= previousStats.hpMax;
      const resourceWasFull = Number(previous.resourceCurrent) >= previousStats.resourceMax;
      return {
        ...next,
        hpCurrent: hpWasFull
          ? nextStats.hpMax
          : Math.min(Math.max(0, Number(previous.hpCurrent) || 0), nextStats.hpMax),
        resourceCurrent: resourceWasFull
          ? nextStats.resourceMax
          : Math.min(Math.max(0, Number(previous.resourceCurrent) || 0), nextStats.resourceMax),
      };
    });
  };

  const setField = (field, value) => updateFormData({ [field]: value });
  const updateCustomEntry = (index, updates) => {
    setField('tormentaCustomEntries', formData.tormentaCustomEntries.map((entry, entryIndex) => (
      entryIndex === index ? { ...entry, ...updates } : entry
    )));
  };
  const addCustomEntry = () => {
    setField('tormentaCustomEntries', [
      ...formData.tormentaCustomEntries,
      { id: createCustomOptionId(), category: 'power', name: '', notes: '' },
    ]);
  };
  const addAttributeIncrease = () => {
    const usedLevels = new Set(Object.keys(formData.tormentaAttributeIncreases));
    const availableLevel = Array.from({ length: Number(formData.level) || 1 }, (_, index) => index + 1)
      .find((level) => !usedLevels.has(String(level)));
    if (!availableLevel) return;
    setField('tormentaAttributeIncreases', {
      ...formData.tormentaAttributeIncreases,
      [availableLevel]: '',
    });
  };

  const setLevel = (value) => {
    const level = Math.min(20, Math.max(1, parseInteger(value, 1)));
    updateFormData({
      level,
      tormentaExperiencePoints: getTormenta20ExperienceForLevel(level),
    });
  };

  const setExperiencePoints = (value) => {
    const experiencePoints = Math.max(0, parseInteger(value));
    updateFormData({
      level: getTormenta20LevelFromExperience(experiencePoints),
      tormentaExperiencePoints: experiencePoints,
    });
  };

  const setAttributeRollAssignment = (key, value) => {
    const assignments = {
      ...formData.tormentaAttributeAssignments,
      [key]: value === '' ? '' : Number(value),
    };
    updateFormData({
      tormentaAttributeAssignments: assignments,
      baseAttributes: getTormenta20AssignedAttributes(formData.tormentaAttributeRolls, assignments),
    });
  };

  const adjustBaseAttribute = (key, amount) => {
    const value = parseInteger(formData.baseAttributes[key]) + amount;
    const adjustedValue = formData.tormentaCreationMethod === 'points'
      ? Math.min(4, Math.max(-1, value))
      : value;
    updateFormData({
      baseAttributes: {
        ...formData.baseAttributes,
        [key]: adjustedValue,
      },
    });
  };

  const rollAttributes = () => {
    const rolls = rollTormenta20AttributeScores();
    updateFormData({
      tormentaCreationMethod: 'rolls',
      tormentaAttributeRolls: rolls,
      tormentaAttributeAssignments: {},
      baseAttributes: normalizeTormenta20Attributes(),
    });
  };

  const applyRecommendedWealth = () => {
    const recommended = getTormenta20StartingWealth(formData.level);
    setField(
      'tormentaStartingMoney',
      recommended === '4d6' ? rollTormenta20StartingWealth() : recommended
    );
  };

  const setClass = (characterClass) => {
    updateFormData({
      characterClass,
      classPath: characterClass === 'Arcanista' ? formData.classPath : '',
      tormentaSkillTraining: createTormenta20SkillTraining(),
    });
  };

  const setRace = (race) => {
    const definition = TORMENTA20_RACES.find((item) => item.name === race);
    const eligibleKeys = TORMENTA20_ATTRIBUTE_FIELDS
      .filter(({ key }) => !definition?.flexibleBonusExcludes?.includes(key))
      .map(({ key }) => key);
    const choices = [];
    for (const key of formData.raceBonusChoices) {
      if (eligibleKeys.includes(key) && !choices.includes(key)) choices.push(key);
      if (choices.length === 3) break;
    }
    for (const key of eligibleKeys) {
      if (choices.length === 3) break;
      if (!choices.includes(key)) choices.push(key);
    }
    updateFormData({ race, raceBonusChoices: choices });
  };

  const handleAvatarChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setField('avatar', await optimizeAvatar(file));
      showToast('Imagem adicionada à ficha.');
    } catch (error) {
      showToast(error.message || 'Não foi possível processar esta imagem.', 'error');
    } finally {
      event.target.value = '';
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const name = formData.name.trim();
    if (!name) {
      setActiveTab('construction');
      showToast('Informe o nome do personagem.', 'error');
      return;
    }
    if (!formData.race || !formData.characterClass
      || (formData.characterClass === 'Arcanista' && !formData.classPath)) {
      setActiveTab('construction');
      showToast('Selecione a raça e a classe; para Arcanista, escolha também um caminho.', 'error');
      return;
    }

    const calculated = calculateTormenta20Stats(formData);
    const creationIssues = getTormenta20CharacterCreationIssues({
      method: formData.tormentaCreationMethod,
      attributes: formData.baseAttributes,
      rolls: formData.tormentaAttributeRolls,
      assignments: formData.tormentaAttributeAssignments,
      level: formData.level,
      attributeIncreases: formData.tormentaAttributeIncreases,
      origin: formData.origin,
      originBenefits: formData.tormentaOriginBenefits,
      deity: formData.deity,
      deityPower: formData.tormentaDeityPower,
    });
    if (creationIssues.length) {
      setActiveTab('construction');
      showToast(creationIssues[0], 'error');
      return;
    }

    const skillTraining = formData.tormentaSkillTraining || createTormenta20SkillTraining();
    const skillTrainingIssues = getTormenta20SkillTrainingIssues({
      characterClass: formData.characterClass,
      intelligenceModifier: calculated.attributes.int,
      training: skillTraining,
    });
    if (skillTrainingIssues.length) {
      setActiveTab('skills-powers');
      showToast(skillTrainingIssues[0], 'error');
      return;
    }

    const hpMax = calculated.hpMax;
    const resourceMax = calculated.resourceMax;
    const trainedSkills = getTormenta20TrainedSkillIds(formData.characterClass, skillTraining)
      .map((skillId) => TORMENTA20_SKILLS.find((skill) => skill.id === skillId)?.name)
      .filter(Boolean);
    const skillNotes = splitLines(skillsText);
    const { skillsText: _skillsText, ...characterData } = formData;
    setSaving(true);
    try {
      await saveCharacter({
        ...editingCharacter,
        ...characterData,
        systemId: 'tormenta20',
        attributeScale: 'modifier',
        type: 'Jogador',
        name,
        level: Math.min(20, Math.max(1, parseInteger(formData.level, 1))),
        tormentaExperiencePoints: Math.max(0, parseInteger(formData.tormentaExperiencePoints)),
        tormentaStartingMoney: Math.max(0, parseInteger(formData.tormentaStartingMoney)),
        attributes: calculated.attributes,
        baseAttributes: normalizeTormenta20Attributes(formData.baseAttributes),
        hpMax,
        hpCurrent: Math.min(hpMax, Math.max(0, parseInteger(formData.hpCurrent))),
        resourceMax,
        resourceCurrent: Math.min(resourceMax, Math.max(0, parseInteger(formData.resourceCurrent))),
        defense: calculated.defense,
        movement: calculated.movement,
        initBonus: calculated.initBonus,
        tormentaSkills: [...new Set([...trainedSkills, ...skillNotes])],
        tormentaSkillTraining: skillTraining,
        tormentaSkillNotes: skillNotes,
        tormentaCustomEntries: formData.tormentaCustomEntries
          .filter((entry) => entry.name.trim())
          .map((entry) => ({
            ...entry,
            name: entry.name.trim(),
            notes: entry.notes.trim(),
          })),
      });
    } catch (error) {
      console.error('Erro ao salvar ficha de Tormenta20:', error);
      showToast('Não foi possível salvar a ficha.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const renderTextField = (label, field, options = {}) => (
    <label className="group block space-y-1.5">
      <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-400 transition group-focus-within:text-amber-300">
        {options.icon && <i className={`fa-solid ${options.icon} text-amber-500`}></i>}
        {label}
      </span>
      <input
        className={inputClassName}
        value={formData[field] || ''}
        onChange={(event) => setField(field, event.target.value)}
        maxLength={options.maxLength || 100}
        required={options.required}
        placeholder={options.placeholder || ''}
      />
    </label>
  );

  const renderNumberField = (label, field, options = {}) => (
    <label
      title={options.title}
      className={`group block rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-950 to-zinc-900 p-3 transition ${options.accent ? (NUMBER_ACCENTS[options.accent] || NUMBER_ACCENTS.amber).hover : 'hover:border-amber-800/70'}`}
    >
      <span className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-zinc-500">
        <span className={`flex h-7 w-7 items-center justify-center rounded-lg border ${(NUMBER_ACCENTS[options.accent || 'amber'] || NUMBER_ACCENTS.amber).icon}`}>
          <i className={`fa-solid ${options.icon || 'fa-chart-simple'}`}></i>
        </span>
        {label}
        {options.title && <i className="fa-solid fa-circle-info text-sky-400" aria-hidden="true"></i>}
      </span>
      <span className="flex items-center gap-2">
        <input
          type="number"
          step="1"
          min={options.min}
          max={options.max}
          readOnly={options.readOnly}
          className={`w-full bg-transparent text-2xl font-black tracking-tight focus:outline-none ${(NUMBER_ACCENTS[options.accent || 'amber'] || NUMBER_ACCENTS.amber).input} ${options.readOnly ? 'cursor-default' : ''}`}
          value={options.value ?? formData[field] ?? ''}
          onChange={(event) => setField(field, event.target.value === '' ? '' : parseInteger(event.target.value))}
        />
        {options.suffix && <span className="text-xs font-semibold text-zinc-500">{options.suffix}</span>}
      </span>
    </label>
  );

  const calculated = calculateTormenta20Stats(formData);
  const attributeIncreaseEntries = Object.entries(formData.tormentaAttributeIncreases || {})
    .sort(([levelA], [levelB]) => Number(levelA) - Number(levelB));
  const attributePointCost = getTormenta20AttributePointCost(formData.baseAttributes);
  const skillTraining = formData.tormentaSkillTraining || createTormenta20SkillTraining();
  const skillRules = getTormenta20SkillTrainingRules(formData.characterClass);
  const skillTrainingIds = getTormenta20TrainedSkillIds(formData.characterClass, skillTraining);
  const trainedSkillSet = new Set(skillTrainingIds);
  const alternativeChoices = skillTraining.alternativeChoices || {};
  const selectedAlternatives = skillRules.alternatives
    .map(({ id, options }) => options.includes(alternativeChoices[id]) ? alternativeChoices[id] : '')
    .filter(Boolean);
  const classBaseSkillIds = new Set([...skillRules.fixed, ...selectedAlternatives]);
  const classChoices = skillTraining.classChoices || [];
  const intelligenceChoices = skillTraining.intelligenceChoices || [];
  const extraChoices = skillTraining.extraChoices || [];
  const intelligenceSkillCount = Math.max(0, calculated.attributes.int);
  const classChoiceOptions = skillRules.options.filter((skillId) => (
    !classBaseSkillIds.has(skillId)
    && (!intelligenceChoices.includes(skillId) || classChoices.includes(skillId))
    && (!extraChoices.includes(skillId) || classChoices.includes(skillId))
  ));
  const intelligenceSkillOptions = TORMENTA20_SKILLS.filter(({ id }) => (
    !classBaseSkillIds.has(id)
    && (!classChoices.includes(id) || intelligenceChoices.includes(id))
    && (!extraChoices.includes(id) || intelligenceChoices.includes(id))
  ));
  const extraSkillOptions = TORMENTA20_SKILLS.filter(({ id }) => (
    !classBaseSkillIds.has(id)
    && (!classChoices.includes(id) || extraChoices.includes(id))
    && (!intelligenceChoices.includes(id) || extraChoices.includes(id))
  ));
  const updateSkillChoices = (field, skillId, checked, limit) => {
    const currentChoices = skillTraining[field] || [];
    if (checked && currentChoices.length >= limit) return;
    const nextChoices = checked
      ? [...currentChoices, skillId]
      : currentChoices.filter((selectedId) => selectedId !== skillId);
    const nextTraining = { ...skillTraining, [field]: nextChoices };
    if (checked) {
      ['classChoices', 'intelligenceChoices', 'extraChoices']
        .filter((otherField) => otherField !== field)
        .forEach((otherField) => {
          nextTraining[otherField] = (nextTraining[otherField] || [])
            .filter((selectedId) => selectedId !== skillId);
        });
    }
    setField('tormentaSkillTraining', nextTraining);
  };
  const renderSkillChoices = (skills, field, limit) => {
    const selected = skillTraining[field] || [];
    return (
      <div className="grid max-h-56 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
        {skills.map((skill) => {
          const isSelected = selected.includes(skill.id);
          const trained = trainedSkillSet.has(skill.id);
          const attribute = TORMENTA20_ATTRIBUTE_FIELDS.find(({ key }) => key === skill.attribute);
          const skillValue = calculateTormenta20SkillValue({
            level: formData.level,
            attributeModifier: calculated.attributes[skill.attribute],
            trained,
          });
          const canCalculateUntrained = !skill.trainedOnly || trained;
          return (
            <label
              key={skill.id}
              className={`flex min-w-0 items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition ${
                isSelected
                  ? 'border-amber-700/70 bg-amber-950/40 text-amber-100'
                  : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700'
              }`}
            >
              <input
                type="checkbox"
                checked={isSelected}
                disabled={!isSelected && selected.length >= limit}
                onChange={(event) => updateSkillChoices(field, skill.id, event.target.checked, limit)}
                className="accent-amber-500"
              />
              <span className="min-w-0 flex-1 truncate">{skill.name}</span>
              <span className="text-[9px] uppercase text-zinc-600">{attribute?.label.slice(0, 3)}</span>
              {(skill.trainedOnly || skill.armorPenalty) && (
                <span className="flex gap-1 text-[8px] font-bold uppercase text-amber-500">
                  {skill.trainedOnly && <span>Treinada</span>}
                  {skill.armorPenalty && <span>PA</span>}
                </span>
              )}
              <strong className="w-7 text-right font-mono text-zinc-200">
                {canCalculateUntrained ? (skillValue >= 0 ? `+${skillValue}` : skillValue) : '—'}
              </strong>
            </label>
          );
        })}
      </div>
    );
  };
  const setAlternativeSkill = (groupId, skillId) => {
    const nextTraining = {
      ...skillTraining,
      alternativeChoices: { ...alternativeChoices, [groupId]: skillId },
    };
    if (skillId) {
      ['classChoices', 'intelligenceChoices', 'extraChoices'].forEach((field) => {
        nextTraining[field] = (nextTraining[field] || []).filter((selectedId) => selectedId !== skillId);
      });
    }
    setField('tormentaSkillTraining', nextTraining);
  };
  const defenseParts = calculated.defenseBreakdown;
  const classDefenseLabel = formData.characterClass === 'Nobre'
    ? 'ajuste do Nobre (Carisma no lugar de Destreza)'
    : formData.characterClass === 'Bucaneiro'
      ? 'Bucaneiro (Carisma limitado pelo nível)'
      : 'classe';
  const formatDefenseBonus = (value) => (value > 0 ? `+${value}` : `${value}`);
  const defenseCalculation = [
    `Base ${defenseParts.base}`,
    `Destreza (${formatDefenseBonus(defenseParts.dexterity)})`,
    `${classDefenseLabel} (${formatDefenseBonus(defenseParts.class)})`,
    `raça (${formatDefenseBonus(defenseParts.racial)})`,
    `armadura (${formatDefenseBonus(defenseParts.armor)})`,
    `escudo (${formatDefenseBonus(defenseParts.shield)})`,
  ].join(' + ');
  const defenseTooltip = `Defesa = ${defenseCalculation} = ${calculated.defense}`;
  const selectedRace = TORMENTA20_RACES.find(({ name }) => name === formData.race);
  const raceVariants = selectedRace?.variants || [];
  const validFlexibleAttributes = TORMENTA20_ATTRIBUTE_FIELDS.filter(({ key }) => (
    !selectedRace?.flexibleBonusExcludes?.includes(key)
  ));
  const setRaceBonusChoice = (index, key) => {
    const choices = [...formData.raceBonusChoices];
    choices[index] = key;
    setField('raceBonusChoices', choices);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-zinc-950/95 p-3 sm:p-5">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="tormenta-character-title"
        className="my-auto flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-amber-900/40 bg-zinc-900 shadow-[0_24px_100px_-24px_rgba(0,0,0,0.9)] animate-fade-in"
      >
        <header className="relative flex shrink-0 items-center justify-between gap-4 overflow-hidden border-b border-zinc-800 bg-gradient-to-r from-zinc-950 via-red-950/25 to-zinc-950 px-5 py-4 sm:px-7">
          <div className="pointer-events-none absolute -right-8 -top-14 h-40 w-40 rounded-full bg-red-700/10 blur-3xl"></div>
          <div className="relative flex min-w-0 items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-700/50 bg-zinc-950/80 text-xl text-amber-400 shadow-lg shadow-black/30">
              <i className="fa-solid fa-dragon"></i>
            </span>
            <div className="min-w-0">
              <p className="text-[9px] font-black uppercase tracking-[0.24em] text-amber-500">Ficha de personagem · sistema selecionado</p>
              <h2 id="tormenta-character-title" className="truncate text-lg font-extrabold text-zinc-100 sm:text-xl">
                {formData.id ? `Editar: ${formData.name}` : 'Forje um novo herói'}
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500">Tormenta20 · Jogo do Ano 1.3</p>
            </div>
          </div>
          <div className="relative flex items-center gap-2">
            <span className="hidden rounded-full border border-blue-800/60 bg-blue-950/60 px-3 py-1 text-[10px] font-black uppercase tracking-wide text-blue-300 sm:inline-flex">
              <i className="fa-solid fa-user me-1.5"></i>Jogador
            </span>
            <button type="button" onClick={closeModal} aria-label="Fechar" className="rounded-lg border border-zinc-800 p-2 text-zinc-400 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-white">
            <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        </header>

        <form ref={formScrollRef} onSubmit={handleSubmit} className="flex-1 space-y-6 overflow-y-auto bg-[radial-gradient(ellipse_at_top,rgba(127,29,29,0.08),transparent_55%)] p-4 sm:p-7">
          <nav
            role="tablist"
            aria-label="Etapas da ficha Tormenta20"
            className="grid grid-cols-2 gap-2"
            onKeyDown={(event) => {
              const tabIds = ['construction', 'skills-powers'];
              const currentIndex = tabIds.indexOf(activeTab);
              const nextIndex = event.key === 'ArrowRight'
                ? (currentIndex + 1) % tabIds.length
                : event.key === 'ArrowLeft'
                  ? (currentIndex - 1 + tabIds.length) % tabIds.length
                  : -1;
              if (nextIndex < 0) return;
              event.preventDefault();
              const nextTab = tabIds[nextIndex];
              setActiveTab(nextTab);
              tabButtonRefs.current[nextTab]?.focus();
            }}
          >
            {[
              { id: 'construction', label: 'Construção do Personagem', icon: 'fa-hammer' },
              { id: 'skills-powers', label: 'Perícias & Poderes', icon: 'fa-graduation-cap' },
            ].map(({ id, label, icon }) => (
              <button
                key={id}
                id={`tormenta-tab-${id}`}
                type="button"
                role="tab"
                ref={(element) => { tabButtonRefs.current[id] = element; }}
                tabIndex={activeTab === id ? 0 : -1}
                aria-selected={activeTab === id}
                aria-controls={`tormenta-panel-${id}`}
                onClick={() => setActiveTab(id)}
                className={`rounded-xl border px-3 py-3 text-left text-xs font-bold transition sm:px-4 ${
                  activeTab === id
                    ? 'border-amber-700/70 bg-amber-950/40 text-amber-100'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300'
                }`}
              >
                <i className={`fa-solid ${icon} mr-2`}></i>{label}
              </button>
            ))}
          </nav>

          {activeTab === 'construction' ? (
            <div
              id="tormenta-panel-construction"
              role="tabpanel"
              aria-labelledby="tormenta-tab-construction"
              className="space-y-6"
            >
          <section className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4 shadow-inner shadow-black/20 sm:p-5">
            <SectionHeading number="01" title="Identidade & jornada" subtitle="Os detalhes que definem quem parte para a aventura." icon="fa-id-card" />
            <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-amber-900/50 bg-zinc-950 text-xl font-black text-amber-300">
                {formData.avatar ? (
                  <img src={formData.avatar} alt={`Avatar de ${formData.name || 'personagem'}`} className="h-full w-full object-cover" />
                ) : (
                  formData.name?.charAt(0)?.toUpperCase() || <i className="fa-solid fa-user"></i>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="mr-2">
                  <span className="block text-xs font-bold text-zinc-200">Retrato do personagem</span>
                  <span className="text-[10px] text-zinc-500">A imagem será otimizada para a ficha.</span>
                </div>
                <input ref={avatarInputRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" aria-label="Enviar imagem do personagem" />
                <button type="button" onClick={() => avatarInputRef.current?.click()} className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-amber-700 hover:text-amber-200">
                  <i className="fa-solid fa-upload mr-1.5"></i>{formData.avatar ? 'Trocar retrato' : 'Enviar retrato'}
                </button>
                {formData.avatar && (
                  <button type="button" onClick={() => setField('avatar', '')} className="rounded-lg border border-red-900/70 bg-red-950/40 px-3 py-1.5 text-xs font-semibold text-red-300 transition hover:bg-red-900/60">
                    Remover
                  </button>
                )}
              </div>
            </div>
            <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
              {renderTextField('Nome do personagem', 'name', { required: true, maxLength: 120, icon: 'fa-signature', placeholder: 'Nome do herói' })}
              <label className="group block space-y-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-400 transition group-focus-within:text-amber-300">
                  <i className="fa-solid fa-star text-amber-500"></i>Nível
                </span>
                <input
                  type="number"
                  min="1"
                  max="20"
                  step="1"
                  className={inputClassName}
                  value={formData.level}
                  onChange={(event) => setLevel(event.target.value)}
                  required
                />
              </label>
              <label className="group block space-y-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-400 transition group-focus-within:text-amber-300">
                  <i className="fa-solid fa-users text-amber-500"></i>Raça
                </span>
                <select className={inputClassName} value={formData.race} onChange={(event) => setRace(event.target.value)} required>
                  <option value="">Selecione uma raça</option>
                  {TORMENTA20_RACES.map(({ name }) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
              <label className="group block space-y-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-400 transition group-focus-within:text-amber-300">
                  <i className="fa-solid fa-khanda text-amber-500"></i>Classe
                </span>
                <select className={inputClassName} value={formData.characterClass} onChange={(event) => setClass(event.target.value)} required>
                  <option value="">Selecione uma classe</option>
                  {TORMENTA20_CLASSES.map(({ name }) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
              {renderTextField('Origem', 'origin', { required: true, icon: 'fa-compass', placeholder: 'Origem' })}
              {renderTextField('Divindade', 'deity', { icon: 'fa-sun', placeholder: 'Divindade (opcional)' })}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-400">
                  <i className="fa-solid fa-star text-amber-500"></i>Experiência (XP)
                </span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  className={inputClassName}
                  value={formData.tormentaExperiencePoints}
                  onChange={(event) => setExperiencePoints(event.target.value)}
                />
                <span className="block text-[10px] text-zinc-600">O nível acompanha automaticamente a experiência acumulada.</span>
              </label>
              <label className="block space-y-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-400">
                  <i className="fa-solid fa-coins text-amber-500"></i>Dinheiro inicial (T$)
                </span>
                <span className="flex gap-2">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    className={inputClassName}
                    value={formData.tormentaStartingMoney}
                    onChange={(event) => setField('tormentaStartingMoney', event.target.value === '' ? '' : parseInteger(event.target.value))}
                  />
                  <button
                    type="button"
                    onClick={applyRecommendedWealth}
                    className="shrink-0 rounded-lg border border-amber-800/60 bg-amber-950/30 px-3 text-xs font-semibold text-amber-200 transition hover:bg-amber-900/40"
                  >
                    {formData.level === 1 ? 'Rolar 4d6' : 'Usar sugestão'}
                  </button>
                </span>
                <span className="block text-[10px] text-zinc-600">
                  Sugestão para o nível {formData.level}: {getTormenta20StartingWealth(formData.level)} T$.
                </span>
              </label>
            </div>

            {raceVariants.length > 0 && (
              <label className="mt-4 block max-w-lg space-y-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-400">
                  <i className="fa-solid fa-dna text-amber-500"></i>Herança suraggel
                </span>
                <select className={inputClassName} value={formData.raceVariant} onChange={(event) => setField('raceVariant', event.target.value)}>
                  {raceVariants.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
            )}

            {formData.characterClass === 'Arcanista' && (
              <label className="mt-4 block max-w-lg space-y-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-400">
                  <i className="fa-solid fa-hat-wizard text-amber-500"></i>Caminho do Arcanista
                </span>
                <select className={inputClassName} value={formData.classPath} onChange={(event) => setField('classPath', event.target.value)} required>
                  <option value="">Selecione um caminho</option>
                  <option value="bruxo">Bruxo</option>
                  <option value="feiticeiro">Feiticeiro</option>
                  <option value="mago">Mago</option>
                </select>
              </label>
            )}

            {selectedRace?.flexibleBonus && (
              <div className="mt-4 rounded-xl border border-amber-900/40 bg-amber-950/15 p-3">
                <p className="mb-3 text-[10px] font-bold uppercase tracking-wide text-amber-200">
                  Escolha três atributos diferentes para o bônus racial de +1
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[0, 1, 2].map((index) => (
                    <label key={index} className="block space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Atributo {index + 1}</span>
                      <select className={inputClassName} value={formData.raceBonusChoices[index]} onChange={(event) => setRaceBonusChoice(index, event.target.value)}>
                        {validFlexibleAttributes.map(({ key, label }) => (
                          <option key={key} value={key} disabled={formData.raceBonusChoices.some((selected, selectedIndex) => selected === key && selectedIndex !== index)}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {isMaster && (
              <label className="mt-4 block max-w-lg space-y-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-400">
                  <i className="fa-solid fa-user-tag text-amber-500"></i>Atribuir ao jogador
                </span>
                <select
                  className={inputClassName}
                  value={formData.ownerProfileId || ''}
                  onChange={(event) => setField('ownerProfileId', event.target.value)}
                >
                  <option value="">Sem jogador atribuído</option>
                  {profiles.map((profile) => (
                    <option key={profile.id} value={profile.id}>{profile.name}</option>
                  ))}
                </select>
              </label>
            )}
          </section>

          <section className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4 shadow-inner shadow-black/20 sm:p-5">
            <SectionHeading number="02" title="Atributos" subtitle="Defina os seis atributos pelo método de pontos ou por rolagem; raça e aumentos de nível são calculados à parte." icon="fa-chart-simple" />
            <div className="mb-4 flex flex-wrap items-end gap-3">
              <label className="block min-w-64 flex-1 space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Método de definição</span>
                <select
                  className={inputClassName}
                  value={formData.tormentaCreationMethod}
                  onChange={(event) => setField('tormentaCreationMethod', event.target.value)}
                >
                  <option value="points">Distribuição por pontos</option>
                  <option value="rolls">Rolagem 4d6, descartando o menor</option>
                  <option value="manual">Manual / ficha antiga / regra da mesa</option>
                </select>
              </label>
              {formData.tormentaCreationMethod === 'points' && (
                <span className={`rounded-lg border px-3 py-2 text-xs font-bold ${attributePointCost <= TORMENTA20_ATTRIBUTE_POINT_BUDGET ? 'border-amber-900/50 bg-amber-950/30 text-amber-200' : 'border-red-900/60 bg-red-950/30 text-red-300'}`}>
                  Custo: {Number.isFinite(attributePointCost) ? attributePointCost : '—'} / {TORMENTA20_ATTRIBUTE_POINT_BUDGET}
                </span>
              )}
              {formData.tormentaCreationMethod === 'rolls' && (
                <button
                  type="button"
                  onClick={rollAttributes}
                  className="rounded-lg border border-amber-800/60 bg-amber-950/30 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-900/40"
                >
                  <i className="fa-solid fa-dice mr-1.5"></i>Rolar atributos
                </button>
              )}
            </div>
            {formData.tormentaCreationMethod === 'rolls' && formData.tormentaAttributeRolls.length > 0 && (
              <div className="mb-4 flex flex-wrap gap-2">
                {formData.tormentaAttributeRolls.map((score, index) => {
                  const modifier = convertTormenta20AttributeRoll(score);
                  return (
                    <span key={`${score}-${index}`} className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-400">
                      Rolagem {index + 1}: <strong className="text-zinc-200">{score}</strong> ({modifier >= 0 ? `+${modifier}` : modifier})
                    </span>
                  );
                })}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {TORMENTA20_ATTRIBUTE_FIELDS.map(({ key, label }) => (
                <div key={key} className="group rounded-xl border border-zinc-800 bg-gradient-to-b from-zinc-900 to-zinc-950 p-3 text-center transition hover:border-amber-800/70">
                  <span className="block text-[10px] font-black uppercase tracking-widest text-zinc-500 transition group-focus-within:text-amber-300">{label}</span>
                  {formData.tormentaCreationMethod === 'rolls' ? (
                    <select
                      aria-label={`Rolagem atribuída a ${label}`}
                      className="mt-2 w-full rounded-md border border-zinc-800 bg-zinc-950 px-1 py-2 text-center text-sm font-bold text-amber-300"
                      value={formData.tormentaAttributeAssignments[key] ?? ''}
                      onChange={(event) => setAttributeRollAssignment(key, event.target.value)}
                    >
                      <option value="">Atribuir...</option>
                      {formData.tormentaAttributeRolls.map((score, index) => (
                        <option
                          key={`${score}-${index}`}
                          value={index}
                          disabled={Object.entries(formData.tormentaAttributeAssignments).some(
                            ([assignedKey, assignedIndex]) => assignedKey !== key && Number(assignedIndex) === index
                          )}
                        >
                          {score} ({convertTormenta20AttributeRoll(score) >= 0 ? '+' : ''}{convertTormenta20AttributeRoll(score)})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="mt-1 flex items-center justify-center gap-1">
                      <button
                        type="button"
                        aria-label={`Diminuir ${label}`}
                        disabled={formData.tormentaCreationMethod === 'points' && Number(formData.baseAttributes[key]) <= -1}
                        onClick={() => adjustBaseAttribute(key, -1)}
                        className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md border border-zinc-700 bg-zinc-900 text-lg font-bold text-zinc-300 transition hover:border-amber-700 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        step="1"
                        min={formData.tormentaCreationMethod === 'points' ? -1 : undefined}
                        max={formData.tormentaCreationMethod === 'points' ? 4 : undefined}
                        aria-label={`${label} base`}
                        className="min-w-0 w-0 flex-1 bg-transparent text-center text-2xl font-black text-amber-300 focus:outline-none"
                        value={formData.baseAttributes[key]}
                        onChange={(event) => setField('baseAttributes', {
                          ...formData.baseAttributes,
                          [key]: event.target.value === '' ? '' : parseInteger(event.target.value),
                        })}
                      />
                      <button
                        type="button"
                        aria-label={`Aumentar ${label}`}
                        disabled={formData.tormentaCreationMethod === 'points' && Number(formData.baseAttributes[key]) >= 4}
                        onClick={() => adjustBaseAttribute(key, 1)}
                        className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md border border-zinc-700 bg-zinc-900 text-lg font-bold text-zinc-300 transition hover:border-amber-700 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>
                  )}
                  <span className="mt-1 block text-[10px] text-zinc-500">
                    Final: <strong className="text-zinc-300">{calculated.attributes[key]}</strong>
                    <span className="ml-1 text-amber-400">(raça {calculated.raceModifiers[key] >= 0 ? '+' : ''}{calculated.raceModifiers[key] || 0})</span>
                    {calculated.attributeIncreaseModifiers[key] > 0 && (
                      <span className="ml-1 text-emerald-400">(+{calculated.attributeIncreaseModifiers[key]} nível)</span>
                    )}
                  </span>
                </div>
              ))}
            </div>
            {calculated.attributeMinimumEffects.length > 0 && (
              <div role="alert" className="mt-3 rounded-lg border border-red-800/70 bg-red-950/30 p-3 text-xs text-red-200">
                <p className="font-bold">Atributo abaixo do mínimo</p>
                <ul className="mt-1 space-y-1">
                  {calculated.attributeMinimumEffects.map(({ key, label, value, effect }) => (
                    <li key={key}>{label} {value}: {effect} (ignora imunidades).</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4 shadow-inner shadow-black/20 sm:p-5">
            <SectionHeading number="03" title="Combate & recursos" subtitle="PV, PM e estatísticas derivadas da raça, classe, nível e atributos." icon="fa-shield-heart" />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {renderNumberField('PV máximos', 'hpMax', { min: 0, icon: 'fa-heart', accent: 'emerald', suffix: 'PV', value: calculated.hpMax, readOnly: true })}
              {renderNumberField('PM máximos', 'resourceMax', { min: 0, icon: 'fa-wand-sparkles', accent: 'purple', suffix: 'PM', value: calculated.resourceMax, readOnly: true })}
              {renderNumberField('Defesa total', 'defense', { min: 0, icon: 'fa-shield-halved', accent: 'sky', value: calculated.defense, readOnly: true, title: defenseTooltip })}
              {renderNumberField('Deslocamento', 'movement', { min: 0, icon: 'fa-person-running', accent: 'amber', value: calculated.movement, readOnly: true, suffix: 'm' })}
              {renderNumberField('Iniciativa', 'initBonus', { icon: 'fa-dice-d20', accent: 'red', value: calculated.initBonus, readOnly: true })}
            </div>

            <details className="mt-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
              <summary className="cursor-pointer text-xs font-semibold text-zinc-400 transition hover:text-zinc-200">
                Ajustes de armadura e escudo
              </summary>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {renderNumberField('Bônus de armadura', 'armorBonus', { min: 0, icon: 'fa-vest', accent: 'sky' })}
                {renderNumberField('Bônus de escudo', 'shieldBonus', { min: 0, icon: 'fa-shield-halved', accent: 'sky' })}
                <label className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/70 px-3 py-2 text-xs text-zinc-400 sm:col-span-2">
                  <input type="checkbox" checked={formData.heavyArmorEquipped} onChange={(event) => setField('heavyArmorEquipped', event.target.checked)} className="accent-amber-500" />
                  Usando armadura pesada
                </label>
              </div>
            </details>
          </section>

            </div>
          ) : (
            <div
              id="tormenta-panel-skills-powers"
              role="tabpanel"
              aria-labelledby="tormenta-tab-skills-powers"
              className="space-y-6"
            >
          <section className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4 shadow-inner shadow-black/20 sm:p-5">
            <SectionHeading number="01" title="Perícias" subtitle="Valor = metade do nível (arredondada para baixo) + atributo-chave; perícias treinadas recebem +2/+4/+6 (níveis 1–6/7–14/15+)." icon="fa-graduation-cap" />
            <p className="mb-4 rounded-lg border border-zinc-800 bg-zinc-900/50 p-3 text-xs leading-relaxed text-zinc-400">
              Você recebe perícias treinadas da classe e uma quantidade adicional igual à Inteligência. As escolhas por Inteligência podem ser de qualquer lista; aumentos temporários de Inteligência não concedem novos treinamentos. Penalidades de armadura e bônus raciais específicos ainda não alteram o valor exibido.
            </p>
            <div className="mb-4 flex flex-wrap items-center gap-2 text-[10px] font-semibold">
              <span className="rounded-full border border-amber-900/50 bg-amber-950/30 px-2.5 py-1 text-amber-200">
                Treinadas: {trainedSkillSet.size}
              </span>
              <span className="rounded-full border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-zinc-400">
                Classe: {skillRules.fixed.length + skillRules.alternatives.length + skillRules.choices}
              </span>
              <span className="rounded-full border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-zinc-400">
                Inteligência: +{intelligenceSkillCount}
              </span>
            </div>

            {formData.characterClass ? (
              <>
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-zinc-500">Treinamentos fixos da classe</p>
                  <div className="flex flex-wrap gap-2">
                    {skillRules.fixed.map((skillId) => {
                      const skill = TORMENTA20_SKILLS.find(({ id }) => id === skillId);
                      const attributeModifier = calculated.attributes[skill.attribute];
                      const skillValue = calculateTormenta20SkillValue({
                        level: formData.level,
                        attributeModifier,
                        trained: true,
                      });
                      return (
                        <span key={skillId} className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-300">
                          {skill.name} <strong className="ml-1 font-mono text-amber-300">{skillValue >= 0 ? `+${skillValue}` : skillValue}</strong>
                        </span>
                      );
                    })}
                    {!skillRules.fixed.length && <span className="text-xs text-zinc-500">Nenhuma perícia fixa.</span>}
                  </div>
                  {skillRules.alternatives.map((group) => (
                    <label key={group.id} className="mt-3 block max-w-lg space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">{group.label}</span>
                      <select
                        className={inputClassName}
                        value={alternativeChoices[group.id] || ''}
                        onChange={(event) => setAlternativeSkill(group.id, event.target.value)}
                      >
                        <option value="">Escolha uma perícia</option>
                        {group.options.map((skillId) => (
                          <option key={skillId} value={skillId}>{TORMENTA20_SKILLS.find(({ id }) => id === skillId)?.name}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>

                {skillRules.choices > 0 && (
                  <div className="mt-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-400">Escolhas da classe</p>
                      <span className="text-[10px] font-mono text-amber-300">{classChoices.length} / {skillRules.choices}</span>
                    </div>
                    {renderSkillChoices(
                      classChoiceOptions.map((skillId) => TORMENTA20_SKILLS.find(({ id }) => id === skillId)).filter(Boolean),
                      'classChoices',
                      skillRules.choices
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className="rounded-xl border border-dashed border-zinc-800 px-3 py-4 text-center text-xs text-zinc-500">
                Selecione uma classe para carregar suas perícias treinadas.
              </p>
            )}

            {intelligenceSkillCount > 0 && (
              <div className="mt-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-400">Perícias adicionais por Inteligência</p>
                  <span className="text-[10px] font-mono text-amber-300">{intelligenceChoices.length} / {intelligenceSkillCount}</span>
                </div>
                {renderSkillChoices(intelligenceSkillOptions, 'intelligenceChoices', intelligenceSkillCount)}
              </div>
            )}

            <details className="mt-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
              <summary className="cursor-pointer text-xs font-semibold text-zinc-400 transition hover:text-zinc-200">
                Treinamentos extras por raça, origem ou poderes ({extraChoices.length})
              </summary>
              <p className="my-2 text-[10px] text-zinc-500">Use para treinamentos adicionais concedidos por raça, origem ou poderes.</p>
              {renderSkillChoices(extraSkillOptions, 'extraChoices', TORMENTA20_SKILLS.length)}
            </details>

            {skillsText && (
              <details className="mt-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
                <summary className="cursor-pointer text-xs font-semibold text-zinc-400 transition hover:text-zinc-200">
                  Observações antigas de perícias
                </summary>
                <textarea
                  className={`${textareaClassName} mt-3`}
                  value={skillsText}
                  onChange={(event) => setSkillsText(event.target.value)}
                  placeholder="Observações adicionais"
                />
              </details>
            )}
          </section>

          <section className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4 shadow-inner shadow-black/20 sm:p-5">
            <SectionHeading number="02" title="Poderes, escolhas & equipamento" subtitle="Registre escolhas e conteúdo próprio/autorizado. O app não inclui descrições copiadas do livro." icon="fa-book-open" />
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-400"><i className="fa-solid fa-compass text-amber-500"></i>Benefícios da origem (2)</span>
                <textarea className={textareaClassName} value={formData.tormentaOriginBenefits} onChange={(event) => setField('tormentaOriginBenefits', event.target.value)} placeholder="Registre um benefício por linha" />
              </label>
              <label className="block space-y-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-400"><i className="fa-solid fa-dna text-amber-500"></i>Habilidades raciais</span>
                <textarea className={textareaClassName} value={formData.tormentaRaceAbilities} onChange={(event) => setField('tormentaRaceAbilities', event.target.value)} placeholder="Registre os traços raciais relevantes" />
              </label>
              <label className="block space-y-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-400"><i className="fa-solid fa-khanda text-amber-500"></i>Habilidades de classe</span>
                <textarea className={textareaClassName} value={formData.tormentaClassFeatures} onChange={(event) => setField('tormentaClassFeatures', event.target.value)} placeholder="Habilidades e escolhas da classe" />
              </label>
              <label className="block space-y-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-400"><i className="fa-solid fa-sun text-amber-500"></i>Poder concedido e devoção</span>
                <textarea className={textareaClassName} value={formData.tormentaDeityPower} onChange={(event) => setField('tormentaDeityPower', event.target.value)} placeholder="Poder escolhido e observações sobre a devoção" />
              </label>
              <label className="block space-y-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-400"><i className="fa-solid fa-shield text-amber-500"></i>Proficiências</span>
                <textarea className={textareaClassName} value={formData.tormentaProficiencies} onChange={(event) => setField('tormentaProficiencies', event.target.value)} placeholder="Armas, armaduras e escudos" />
              </label>
              <label className="block space-y-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-400"><i className="fa-solid fa-burst text-amber-500"></i>Poderes e habilidades</span>
                <textarea className={textareaClassName} value={formData.tormentaPowers} onChange={(event) => setField('tormentaPowers', event.target.value)} placeholder="Anote os poderes do personagem" />
              </label>
              <label className="block space-y-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-400"><i className="fa-solid fa-wand-sparkles text-amber-500"></i>Magias</span>
                <textarea className={textareaClassName} value={formData.tormentaSpells} onChange={(event) => setField('tormentaSpells', event.target.value)} placeholder="Uma magia por linha ou observações" />
              </label>
              <label className="block space-y-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-400"><i className="fa-solid fa-sack-xmark text-amber-500"></i>Equipamento e armas</span>
                <textarea className={textareaClassName} value={formData.tormentaEquipment} onChange={(event) => setField('tormentaEquipment', event.target.value)} placeholder="Armas, armadura e outros itens" />
              </label>
            </div>
            <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-400">Poder: Aumento de Atributo</p>
                  <p className="mt-1 text-[10px] text-zinc-600">Registre aqui quando escolher esse poder; não é um aumento automático por nível.</p>
                </div>
                <button
                  type="button"
                  onClick={addAttributeIncrease}
                  disabled={attributeIncreaseEntries.length >= (Number(formData.level) || 1)}
                  className="rounded-lg border border-amber-800/60 bg-amber-950/30 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-900/40 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <i className="fa-solid fa-plus mr-1.5"></i>Escolher poder
                </button>
              </div>
              {attributeIncreaseEntries.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {attributeIncreaseEntries.map(([levelValue, attribute]) => (
                    <div key={levelValue} className="flex items-end gap-2">
                      <label className="block min-w-0 flex-1 space-y-1.5">
                        <span className="text-[10px] font-semibold text-zinc-500">Nível da escolha</span>
                        <select
                          className={inputClassName}
                          value={levelValue}
                          onChange={(event) => {
                            const nextLevel = event.target.value;
                            const nextIncreases = { ...formData.tormentaAttributeIncreases };
                            delete nextIncreases[levelValue];
                            nextIncreases[nextLevel] = attribute;
                            setField('tormentaAttributeIncreases', nextIncreases);
                          }}
                        >
                          {Array.from({ length: Number(formData.level) || 1 }, (_, index) => String(index + 1)).map((optionLevel) => (
                            <option
                              key={optionLevel}
                              value={optionLevel}
                              disabled={optionLevel !== levelValue
                                && Object.hasOwn(formData.tormentaAttributeIncreases, optionLevel)}
                            >
                              Nível {optionLevel}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block min-w-0 flex-1 space-y-1.5">
                        <span className="text-[10px] font-semibold text-zinc-500">Atributo +1</span>
                        <select
                          className={inputClassName}
                          value={attribute}
                          onChange={(event) => setField('tormentaAttributeIncreases', {
                            ...formData.tormentaAttributeIncreases,
                            [levelValue]: event.target.value,
                          })}
                        >
                          <option value="">Escolha</option>
                          {TORMENTA20_ATTRIBUTE_FIELDS.map(({ key: attributeKey, label: attributeLabel }) => (
                            <option key={attributeKey} value={attributeKey}>{attributeLabel}</option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="button"
                        aria-label="Remover Aumento de Atributo"
                        onClick={() => {
                          const nextIncreases = { ...formData.tormentaAttributeIncreases };
                          delete nextIncreases[levelValue];
                          setField('tormentaAttributeIncreases', nextIncreases);
                        }}
                        className="rounded-lg border border-red-900/60 px-3 py-2 text-red-300 transition hover:bg-red-950/40"
                      >
                        <i className="fa-solid fa-trash"></i>
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-zinc-800 px-3 py-4 text-center text-xs text-zinc-600">Nenhum Aumento de Atributo escolhido.</p>
              )}
            </div>
            <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-300">Registro personalizado</p>
                  <p className="mt-1 text-[10px] text-zinc-600">Adicione nomes e notas próprios/autorizados para esta ficha.</p>
                </div>
                <button
                  type="button"
                  onClick={addCustomEntry}
                  className="rounded-lg border border-amber-800/60 bg-amber-950/30 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-900/40"
                >
                  <i className="fa-solid fa-plus mr-1.5"></i>Adicionar registro
                </button>
              </div>
              <div className="space-y-3">
                {formData.tormentaCustomEntries.map((entry, index) => (
                  <div key={entry.id} className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                    <div className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                      <select
                        aria-label="Categoria do registro"
                        className={inputClassName}
                        value={entry.category}
                        onChange={(event) => updateCustomEntry(index, { category: event.target.value })}
                      >
                        {TORMENTA20_CUSTOM_OPTION_CATEGORIES.map(({ id, label }) => (
                          <option key={id} value={id}>{label}</option>
                        ))}
                      </select>
                      <input
                        aria-label="Nome da opção personalizada"
                        className={inputClassName}
                        value={entry.name}
                        maxLength={100}
                        onChange={(event) => updateCustomEntry(index, { name: event.target.value })}
                        placeholder="Nome da escolha"
                      />
                      <button
                        type="button"
                        onClick={() => setField('tormentaCustomEntries', formData.tormentaCustomEntries.filter((_, entryIndex) => entryIndex !== index))}
                        aria-label="Remover registro personalizado"
                        className="rounded-lg border border-red-900/60 px-3 py-2 text-red-300 transition hover:bg-red-950/40"
                      >
                        <i className="fa-solid fa-trash"></i>
                      </button>
                    </div>
                    <textarea
                      aria-label="Notas próprias do registro"
                      className={`${textareaClassName} mt-2 min-h-20`}
                      value={entry.notes}
                      maxLength={500}
                      onChange={(event) => updateCustomEntry(index, { notes: event.target.value })}
                      placeholder="Notas próprias, requisitos ou lembretes (até 500 caracteres)"
                    />
                  </div>
                ))}
                {!formData.tormentaCustomEntries.length && (
                  <p className="rounded-lg border border-dashed border-zinc-800 px-3 py-4 text-center text-xs text-zinc-600">Nenhum registro personalizado.</p>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4 sm:p-5">
            <SectionHeading number="03" title="Anotações" subtitle="Espaço pessoal para histórico e lembretes." icon="fa-feather-pointed" />
            <textarea className={textareaClassName} value={formData.notes} onChange={(event) => setField('notes', event.target.value)} placeholder="Anotações da jornada..." />
          </section>
            </div>
          )}

          <footer className="sticky bottom-0 -mx-4 -mb-4 flex justify-between gap-3 border-t border-zinc-800 bg-zinc-950/95 px-4 py-3 backdrop-blur sm:-mx-7 sm:-mb-7 sm:px-7">
            <span className="hidden items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-zinc-600 sm:flex">
              <i className="fa-solid fa-shield-halved text-amber-700"></i>Ficha de jogador · Tormenta20
            </span>
            <div className="ml-auto flex gap-2">
              <button type="button" onClick={closeModal} className="rounded-lg border border-zinc-700 px-4 py-2 text-sm font-semibold text-zinc-300 transition hover:border-zinc-600 hover:bg-zinc-800">
                Cancelar
              </button>
              <button type="submit" disabled={saving} className="rounded-lg border border-amber-500/50 bg-gradient-to-b from-amber-500 to-amber-700 px-5 py-2 text-sm font-extrabold text-zinc-950 shadow-lg shadow-amber-950/30 transition hover:brightness-110 disabled:opacity-60">
                {saving ? 'Salvando...' : 'Salvar ficha'}
              </button>
            </div>
          </footer>
        </form>
      </section>
    </div>
  );
}
