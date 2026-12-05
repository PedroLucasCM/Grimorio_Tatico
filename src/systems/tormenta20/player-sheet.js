export const TORMENTA20_ATTRIBUTE_FIELDS = [
  { key: 'for', label: 'Força' },
  { key: 'des', label: 'Destreza' },
  { key: 'con', label: 'Constituição' },
  { key: 'int', label: 'Inteligência' },
  { key: 'sab', label: 'Sabedoria' },
  { key: 'car', label: 'Carisma' },
];

const ATTRIBUTE_KEYS = TORMENTA20_ATTRIBUTE_FIELDS.map(({ key }) => key);

export const TORMENTA20_ATTRIBUTE_POINT_BUDGET = 10;
export const TORMENTA20_ATTRIBUTE_POINT_COSTS = {
  '-1': -1,
  0: 0,
  1: 1,
  2: 2,
  3: 4,
  4: 7,
};
export const TORMENTA20_XP_THRESHOLDS = [
  0, 1000, 3000, 6000, 10000, 15000, 21000, 28000, 36000, 45000,
  55000, 66000, 78000, 91000, 105000, 120000, 136000, 153000, 171000, 190000,
];
export const TORMENTA20_STARTING_WEALTH = [
  '4d6', 300, 600, 1000, 2000, 3000, 5000, 7000, 10000, 13000,
  19000, 27000, 36000, 49000, 66000, 88000, 110000, 150000, 200000, 260000,
];
export const TORMENTA20_CUSTOM_OPTION_CATEGORIES = [
  { id: 'origin', label: 'Benefício de origem' },
  { id: 'race', label: 'Habilidade racial' },
  { id: 'class', label: 'Habilidade de classe' },
  { id: 'power', label: 'Poder' },
  { id: 'spell', label: 'Magia' },
  { id: 'equipment', label: 'Equipamento' },
  { id: 'other', label: 'Outro' },
];

export function getTormenta20AttributePointCost(attributes = {}) {
  return TORMENTA20_ATTRIBUTE_FIELDS.reduce((total, { key }) => {
    const value = Number.parseInt(attributes?.[key], 10);
    if (!Number.isInteger(value) || !Object.hasOwn(TORMENTA20_ATTRIBUTE_POINT_COSTS, value)) {
      return Number.POSITIVE_INFINITY;
    }
    return total + TORMENTA20_ATTRIBUTE_POINT_COSTS[value];
  }, 0);
}

function convertAttributeRollToModifier(value) {
  if (value <= 7) return -2;
  if (value <= 9) return -1;
  if (value <= 11) return 0;
  if (value <= 13) return 1;
  if (value <= 15) return 2;
  if (value <= 17) return 3;
  return 4;
}

export function convertTormenta20AttributeRoll(value) {
  const score = Number.parseInt(value, 10);
  return Number.isInteger(score) && score >= 3 && score <= 18
    ? convertAttributeRollToModifier(score)
    : 0;
}

export function getTormenta20AttributeMinimumEffects(attributes = {}) {
  const effects = {
    for: 'Paralisado',
    des: 'Paralisado',
    con: 'Morre',
    int: 'Inconsciente',
    sab: 'Inconsciente',
    car: 'Torna-se um NPC',
  };
  return TORMENTA20_ATTRIBUTE_FIELDS.flatMap(({ key, label }) => {
    const value = Number.parseInt(attributes?.[key], 10);
    return Number.isInteger(value) && value < -5
      ? [{ key, label, value, effect: effects[key] }]
      : [];
  });
}

export function getTormenta20AssignedAttributes(rolls = [], assignments = {}) {
  return Object.fromEntries(TORMENTA20_ATTRIBUTE_FIELDS.map(({ key }) => {
    const rollIndex = Number.parseInt(assignments?.[key], 10);
    const score = rolls[rollIndex];
    return [key, Number.isInteger(score) ? convertAttributeRollToModifier(score) : 0];
  }));
}

export function rollTormenta20AttributeScores(random = Math.random) {
  const rollFourDropLowest = () => {
    const dice = Array.from({ length: 4 }, () => (
      Math.min(5, Math.max(0, Math.floor(random() * 6))) + 1
    ));
    return dice.reduce((total, die) => total + die, 0) - Math.min(...dice);
  };
  const scores = Array.from({ length: 6 }, rollFourDropLowest);
  let attempts = 0;
  while (scores.reduce((total, score) => total + convertAttributeRollToModifier(score), 0) < 6) {
    if (attempts >= 1000) {
      throw new Error('Não foi possível gerar uma distribuição válida de atributos.');
    }
    const lowestScoreIndex = scores.indexOf(Math.min(...scores));
    scores[lowestScoreIndex] = rollFourDropLowest();
    attempts += 1;
  }
  return scores;
}

export function getTormenta20LevelFromExperience(experiencePoints) {
  const xp = Math.max(0, Number.parseInt(experiencePoints, 10) || 0);
  for (let index = TORMENTA20_XP_THRESHOLDS.length - 1; index >= 0; index -= 1) {
    if (xp >= TORMENTA20_XP_THRESHOLDS[index]) return index + 1;
  }
  return 1;
}

export function getTormenta20ExperienceForLevel(level) {
  return TORMENTA20_XP_THRESHOLDS[normalizeLevel(level) - 1];
}

export function getTormenta20StartingWealth(level) {
  return TORMENTA20_STARTING_WEALTH[normalizeLevel(level) - 1];
}

function getTormenta20PowerTier(level) {
  if (level <= 4) return 1;
  if (level <= 10) return 2;
  if (level <= 16) return 3;
  return 4;
}

export function getTormenta20AttributeIncreaseIssues(level, attributeIncreases = {}) {
  const characterLevel = normalizeLevel(level);
  const selectedIncreases = new Set();
  for (const [levelValue, attribute] of Object.entries(attributeIncreases)) {
    const powerLevel = Number.parseInt(levelValue, 10);
    if (!Number.isInteger(powerLevel) || powerLevel < 1 || powerLevel > characterLevel) {
      return ['Os aumentos de atributo só podem ser registrados até o nível atual.'];
    }
    if (!ATTRIBUTE_KEYS.includes(attribute)) {
      return ['Escolha o atributo concedido por cada poder registrado.'];
    }
    const tierAttribute = `${getTormenta20PowerTier(powerLevel)}:${attribute}`;
    if (selectedIncreases.has(tierAttribute)) {
      return ['O poder Aumento de Atributo só pode aumentar o mesmo atributo uma vez por patamar.'];
    }
    selectedIncreases.add(tierAttribute);
  }
  return [];
}

export function getTormenta20CharacterCreationIssues({
  method = 'points',
  attributes = {},
  rolls = [],
  assignments = {},
  level = 1,
  attributeIncreases = {},
  origin = '',
  originBenefits = '',
  deity = '',
  deityPower = '',
} = {}) {
  if (method === 'points') {
    const values = TORMENTA20_ATTRIBUTE_FIELDS.map(({ key }) => Number.parseInt(attributes?.[key], 10));
    if (values.some((value) => !Number.isInteger(value) || value < -1 || value > 4)) {
      return ['Na criação por pontos, cada atributo-base deve ficar entre -1 e +4.'];
    }
    if (getTormenta20AttributePointCost(attributes) > TORMENTA20_ATTRIBUTE_POINT_BUDGET) {
      return ['A distribuição ultrapassa os 10 pontos de atributo disponíveis.'];
    }
  } else if (method === 'rolls') {
    if (!Array.isArray(rolls) || rolls.length !== 6 || rolls.some((score) => !Number.isInteger(score) || score < 3 || score > 18)) {
      return ['Role os seis valores de atributo antes de continuar.'];
    }
    const assignedIndices = TORMENTA20_ATTRIBUTE_FIELDS.map(({ key }) => Number.parseInt(assignments?.[key], 10));
    if (assignedIndices.some((index) => !Number.isInteger(index) || index < 0 || index >= rolls.length)
      || new Set(assignedIndices).size !== TORMENTA20_ATTRIBUTE_FIELDS.length) {
      return ['Atribua cada resultado rolado a um atributo diferente.'];
    }
    const assignedTotal = Object.values(getTormenta20AssignedAttributes(rolls, assignments))
      .reduce((total, value) => total + value, 0);
    if (assignedTotal < 6) return ['Role novamente: a soma dos atributos deve ser pelo menos 6.'];
  } else if (method !== 'manual') {
    return ['Escolha um método válido para definir os atributos.'];
  }

  if (method !== 'manual') {
    if (!String(origin).trim()) return ['Informe a origem do personagem.'];
    const benefitCount = String(originBenefits)
      .split(/\r?\n/)
      .map((benefit) => benefit.trim())
      .filter(Boolean)
      .length;
    if (benefitCount !== 2) return ['Registre os dois benefícios escolhidos para a origem, um por linha.'];
    if (String(deity).trim() && !String(deityPower).trim()) {
      return ['Registre o poder concedido escolhido para a divindade.'];
    }
  }

  return getTormenta20AttributeIncreaseIssues(level, attributeIncreases);
}

export function rollTormenta20StartingWealth(random = Math.random) {
  return Array.from({ length: 4 }, () => (
    Math.min(5, Math.max(0, Math.floor(random() * 6))) + 1
  )).reduce((total, die) => total + die, 0);
}

export const TORMENTA20_SKILLS = [
  { id: 'acrobacia', name: 'Acrobacia', attribute: 'des', armorPenalty: true },
  { id: 'adestramento', name: 'Adestramento', attribute: 'car', trainedOnly: true },
  { id: 'atletismo', name: 'Atletismo', attribute: 'for' },
  { id: 'atuacao', name: 'Atuação', attribute: 'car', trainedOnly: true },
  { id: 'cavalgar', name: 'Cavalgar', attribute: 'des' },
  { id: 'conhecimento', name: 'Conhecimento', attribute: 'int', trainedOnly: true },
  { id: 'cura', name: 'Cura', attribute: 'sab' },
  { id: 'diplomacia', name: 'Diplomacia', attribute: 'car' },
  { id: 'enganacao', name: 'Enganação', attribute: 'car' },
  { id: 'fortitude', name: 'Fortitude', attribute: 'con' },
  { id: 'furtividade', name: 'Furtividade', attribute: 'des', armorPenalty: true },
  { id: 'guerra', name: 'Guerra', attribute: 'int', trainedOnly: true },
  { id: 'iniciativa', name: 'Iniciativa', attribute: 'des' },
  { id: 'intimidacao', name: 'Intimidação', attribute: 'car' },
  { id: 'intuicao', name: 'Intuição', attribute: 'sab' },
  { id: 'investigacao', name: 'Investigação', attribute: 'int' },
  { id: 'jogatina', name: 'Jogatina', attribute: 'car', trainedOnly: true },
  { id: 'ladinagem', name: 'Ladinagem', attribute: 'des', trainedOnly: true, armorPenalty: true },
  { id: 'luta', name: 'Luta', attribute: 'for' },
  { id: 'misticismo', name: 'Misticismo', attribute: 'int', trainedOnly: true },
  { id: 'nobreza', name: 'Nobreza', attribute: 'int', trainedOnly: true },
  { id: 'oficio', name: 'Ofício', attribute: 'int', trainedOnly: true },
  { id: 'percepcao', name: 'Percepção', attribute: 'sab' },
  { id: 'pilotagem', name: 'Pilotagem', attribute: 'des', trainedOnly: true },
  { id: 'pontaria', name: 'Pontaria', attribute: 'des' },
  { id: 'reflexos', name: 'Reflexos', attribute: 'des' },
  { id: 'religiao', name: 'Religião', attribute: 'sab', trainedOnly: true },
  { id: 'sobrevivencia', name: 'Sobrevivência', attribute: 'sab' },
  { id: 'vontade', name: 'Vontade', attribute: 'sab' },
];

export const TORMENTA20_RACES = [
  { name: 'Humano', flexibleBonus: 1 },
  { name: 'Anão', modifiers: { con: 2, sab: 1, des: -1 }, hpInitialBonus: 3, hpPerLevelBonus: 1, movement: 6 },
  { name: 'Dahllan', modifiers: { sab: 2, des: 1, int: -1 } },
  { name: 'Elfo', modifiers: { int: 2, des: 1, con: -1 }, pmPerLevelBonus: 1, movement: 12 },
  { name: 'Goblin', modifiers: { des: 2, int: 1, car: -1 } },
  { name: 'Lefou', modifiers: { car: -1 }, flexibleBonus: 1, flexibleBonusExcludes: ['car'] },
  { name: 'Minotauro', modifiers: { for: 2, con: 1, sab: -1 }, defenseBonus: 1 },
  { name: 'Qareen', modifiers: { car: 2, int: 1, sab: -1 } },
  { name: 'Golem', modifiers: { for: 2, con: 1, car: -1 }, defenseBonus: 2, movement: 6 },
  { name: 'Hynne', modifiers: { des: 2, car: 1, for: -1 }, movement: 6 },
  { name: 'Kliren', modifiers: { int: 2, car: 1, for: -1 } },
  { name: 'Medusa', modifiers: { des: 2, car: 1 } },
  { name: 'Osteon', modifiers: { con: -1 }, flexibleBonus: 1, flexibleBonusExcludes: ['con'] },
  { name: 'Sereia/Tritão', flexibleBonus: 1 },
  { name: 'Sílfide', modifiers: { car: 2, des: 1, for: -2 } },
  {
    name: 'Suraggel',
    variants: [
      { id: 'aggelus', name: 'Aggelus', modifiers: { sab: 2, car: 1 } },
      { id: 'sulfure', name: 'Sulfure', modifiers: { des: 2, int: 1 } },
    ],
  },
  { name: 'Trog', modifiers: { con: 2, for: 1, int: -1 }, defenseBonus: 1 },
];

export const TORMENTA20_CLASSES = [
  {
    name: 'Arcanista',
    hpInitial: 8,
    hpPerLevel: 2,
    pmPerLevel: 6,
    pmAttributesByPath: { bruxo: 'int', feiticeiro: 'car', mago: 'int' },
    skillTraining: {
      fixed: ['misticismo', 'vontade'],
      choices: 2,
      options: ['conhecimento', 'diplomacia', 'enganacao', 'guerra', 'iniciativa', 'intimidacao', 'intuicao', 'investigacao', 'nobreza', 'oficio', 'percepcao'],
    },
  },
  {
    name: 'Bárbaro',
    hpInitial: 24,
    hpPerLevel: 6,
    pmPerLevel: 3,
    skillTraining: {
      fixed: ['fortitude', 'luta'],
      choices: 4,
      options: ['adestramento', 'atletismo', 'cavalgar', 'iniciativa', 'intimidacao', 'oficio', 'percepcao', 'pontaria', 'sobrevivencia', 'vontade'],
    },
  },
  {
    name: 'Bardo',
    hpInitial: 12,
    hpPerLevel: 3,
    pmPerLevel: 4,
    pmAttribute: 'car',
    skillTraining: {
      fixed: ['atuacao', 'reflexos'],
      choices: 6,
      options: ['acrobacia', 'cavalgar', 'conhecimento', 'diplomacia', 'enganacao', 'furtividade', 'iniciativa', 'intuicao', 'investigacao', 'jogatina', 'ladinagem', 'luta', 'misticismo', 'nobreza', 'percepcao', 'pontaria', 'vontade'],
    },
  },
  {
    name: 'Bucaneiro',
    hpInitial: 16,
    hpPerLevel: 4,
    pmPerLevel: 3,
    skillTraining: {
      fixed: ['reflexos'],
      alternatives: [{ id: 'ataque', label: 'Luta ou Pontaria', options: ['luta', 'pontaria'] }],
      choices: 4,
      options: ['acrobacia', 'atletismo', 'atuacao', 'enganacao', 'fortitude', 'furtividade', 'iniciativa', 'intimidacao', 'jogatina', 'luta', 'oficio', 'percepcao', 'pilotagem', 'pontaria'],
    },
  },
  {
    name: 'Caçador',
    hpInitial: 16,
    hpPerLevel: 4,
    pmPerLevel: 4,
    skillTraining: {
      fixed: ['sobrevivencia'],
      alternatives: [{ id: 'ataque', label: 'Luta ou Pontaria', options: ['luta', 'pontaria'] }],
      choices: 6,
      options: ['adestramento', 'atletismo', 'cavalgar', 'cura', 'fortitude', 'furtividade', 'iniciativa', 'investigacao', 'luta', 'oficio', 'percepcao', 'pontaria', 'reflexos'],
    },
  },
  {
    name: 'Cavaleiro',
    hpInitial: 20,
    hpPerLevel: 5,
    pmPerLevel: 3,
    skillTraining: {
      fixed: ['fortitude', 'luta'],
      choices: 2,
      options: ['adestramento', 'atletismo', 'cavalgar', 'diplomacia', 'guerra', 'iniciativa', 'intimidacao', 'nobreza', 'percepcao', 'vontade'],
    },
  },
  {
    name: 'Clérigo',
    hpInitial: 16,
    hpPerLevel: 4,
    pmPerLevel: 5,
    pmAttribute: 'sab',
    skillTraining: {
      fixed: ['religiao', 'vontade'],
      choices: 2,
      options: ['conhecimento', 'cura', 'diplomacia', 'fortitude', 'iniciativa', 'intuicao', 'luta', 'misticismo', 'nobreza', 'oficio', 'percepcao'],
    },
  },
  {
    name: 'Druida',
    hpInitial: 16,
    hpPerLevel: 4,
    pmPerLevel: 4,
    pmAttribute: 'sab',
    skillTraining: {
      fixed: ['sobrevivencia', 'vontade'],
      choices: 4,
      options: ['adestramento', 'atletismo', 'cavalgar', 'conhecimento', 'cura', 'fortitude', 'iniciativa', 'intuicao', 'luta', 'misticismo', 'oficio', 'percepcao', 'religiao'],
    },
  },
  {
    name: 'Guerreiro',
    hpInitial: 20,
    hpPerLevel: 5,
    pmPerLevel: 3,
    skillTraining: {
      fixed: ['fortitude'],
      alternatives: [{ id: 'ataque', label: 'Luta ou Pontaria', options: ['luta', 'pontaria'] }],
      choices: 2,
      options: ['adestramento', 'atletismo', 'cavalgar', 'guerra', 'iniciativa', 'intimidacao', 'luta', 'oficio', 'percepcao', 'pontaria', 'reflexos'],
    },
  },
  {
    name: 'Inventor',
    hpInitial: 12,
    hpPerLevel: 3,
    pmPerLevel: 4,
    skillTraining: {
      fixed: ['oficio', 'vontade'],
      choices: 4,
      options: ['conhecimento', 'cura', 'diplomacia', 'fortitude', 'iniciativa', 'investigacao', 'luta', 'misticismo', 'oficio', 'pilotagem', 'percepcao', 'pontaria'],
    },
  },
  {
    name: 'Ladino',
    hpInitial: 12,
    hpPerLevel: 3,
    pmPerLevel: 4,
    skillTraining: {
      fixed: ['ladinagem', 'reflexos'],
      choices: 8,
      options: ['acrobacia', 'atletismo', 'atuacao', 'cavalgar', 'conhecimento', 'diplomacia', 'enganacao', 'furtividade', 'iniciativa', 'intimidacao', 'intuicao', 'investigacao', 'jogatina', 'luta', 'oficio', 'percepcao', 'pilotagem', 'pontaria'],
    },
  },
  {
    name: 'Lutador',
    hpInitial: 20,
    hpPerLevel: 5,
    pmPerLevel: 3,
    skillTraining: {
      fixed: ['fortitude', 'luta'],
      choices: 4,
      options: ['acrobacia', 'adestramento', 'atletismo', 'enganacao', 'furtividade', 'iniciativa', 'intimidacao', 'oficio', 'percepcao', 'pontaria', 'reflexos'],
    },
  },
  {
    name: 'Nobre',
    hpInitial: 16,
    hpPerLevel: 4,
    pmPerLevel: 4,
    skillTraining: {
      fixed: ['vontade'],
      alternatives: [{ id: 'social', label: 'Diplomacia ou Intimidação', options: ['diplomacia', 'intimidacao'] }],
      choices: 4,
      options: ['adestramento', 'atuacao', 'cavalgar', 'conhecimento', 'diplomacia', 'enganacao', 'fortitude', 'guerra', 'iniciativa', 'intimidacao', 'intuicao', 'investigacao', 'jogatina', 'luta', 'nobreza', 'oficio', 'percepcao', 'pontaria'],
    },
  },
  {
    name: 'Paladino',
    hpInitial: 20,
    hpPerLevel: 5,
    pmPerLevel: 3,
    skillTraining: {
      fixed: ['luta', 'vontade'],
      choices: 2,
      options: ['adestramento', 'atletismo', 'cavalgar', 'cura', 'diplomacia', 'fortitude', 'guerra', 'iniciativa', 'intuicao', 'nobreza', 'percepcao', 'religiao'],
    },
  },
];

export function createTormenta20SkillTraining() {
  return {
    alternativeChoices: {},
    classChoices: [],
    intelligenceChoices: [],
    extraChoices: [],
  };
}

export function getTormenta20SkillTrainingRules(characterClass) {
  const rules = findByName(TORMENTA20_CLASSES, characterClass)?.skillTraining;
  return {
    fixed: rules?.fixed || [],
    alternatives: rules?.alternatives || [],
    choices: rules?.choices || 0,
    options: rules?.options || [],
  };
}

export function getTormenta20TrainedSkillIds(characterClass, training = {}) {
  const rules = getTormenta20SkillTrainingRules(characterClass);
  const skills = new Set(rules.fixed);
  const alternativeChoices = training.alternativeChoices || {};
  Object.values(alternativeChoices).forEach((skillId) => {
    if (skillId) skills.add(skillId);
  });
  [
    ...(training.classChoices || []),
    ...(training.intelligenceChoices || []),
    ...(training.extraChoices || []),
  ].forEach((skillId) => {
    if (skillId) skills.add(skillId);
  });
  return [...skills];
}

export function getTormenta20SkillTrainingIssues({
  characterClass,
  intelligenceModifier = 0,
  training = {},
} = {}) {
  const rules = getTormenta20SkillTrainingRules(characterClass);
  const alternativeChoices = training.alternativeChoices || {};
  const selectedAlternatives = [];
  for (const group of rules.alternatives) {
    const choice = alternativeChoices[group.id];
    if (!group.options.includes(choice)) {
      return [`Escolha uma perícia para "${group.label}".`];
    }
    selectedAlternatives.push(choice);
  }

  const classBaseSkills = new Set([...rules.fixed, ...selectedAlternatives]);
  const classChoices = Array.isArray(training.classChoices) ? training.classChoices : [];
  const classChoiceOptions = rules.options.filter((skillId) => !classBaseSkills.has(skillId));
  if (new Set(classChoices).size !== classChoices.length
    || classChoices.some((skillId) => !classChoiceOptions.includes(skillId))) {
    return ['Revise as perícias escolhidas para a classe.'];
  }
  if (classChoices.length !== rules.choices) {
    return [`Escolha ${rules.choices} perícias da classe.`];
  }

  const trainedClassSkills = new Set([...classBaseSkills, ...classChoices]);
  const intelligenceChoices = Array.isArray(training.intelligenceChoices)
    ? training.intelligenceChoices
    : [];
  const skillIds = new Set(TORMENTA20_SKILLS.map(({ id }) => id));
  const requiredIntelligenceChoices = Math.max(0, Number.parseInt(intelligenceModifier, 10) || 0);
  if (new Set(intelligenceChoices).size !== intelligenceChoices.length
    || intelligenceChoices.some((skillId) => !skillIds.has(skillId) || trainedClassSkills.has(skillId))) {
    return ['Revise as perícias escolhidas por Inteligência.'];
  }
  if (intelligenceChoices.length !== requiredIntelligenceChoices) {
    return [`Escolha ${requiredIntelligenceChoices} perícias adicionais por Inteligência.`];
  }

  const trainedSkills = new Set([...trainedClassSkills, ...intelligenceChoices]);
  const extraChoices = Array.isArray(training.extraChoices) ? training.extraChoices : [];
  if (new Set(extraChoices).size !== extraChoices.length
    || extraChoices.some((skillId) => !skillIds.has(skillId) || trainedSkills.has(skillId))) {
    return ['Revise as perícias extras escolhidas por origem ou poderes.'];
  }
  return [];
}

export function calculateTormenta20SkillValue({ level = 1, attributeModifier = 0, trained = false } = {}) {
  const characterLevel = normalizeLevel(level);
  const parsedModifier = Number.parseInt(attributeModifier, 10);
  const trainingBonus = trained
    ? characterLevel >= 15
      ? 6
      : characterLevel >= 7
        ? 4
        : 2
    : 0;
  return Math.floor(characterLevel / 2)
    + (Number.isFinite(parsedModifier) ? parsedModifier : 0)
    + trainingBonus;
}

export function normalizeTormenta20Attributes(attributes = {}) {
  return Object.fromEntries(TORMENTA20_ATTRIBUTE_FIELDS.map(({ key }) => {
    const value = Number.parseInt(attributes?.[key], 10);
    return [key, Number.isFinite(value) ? value : 0];
  }));
}

export function convertLegacyTormenta20ScoresToModifiers(attributes = {}) {
  const normalized = normalizeTormenta20Attributes(attributes);
  return Object.fromEntries(TORMENTA20_ATTRIBUTE_FIELDS.map(({ key }) => {
    const value = normalized[key];
    if (value < 3 || value > 18) return [key, value];
    if (value <= 7) return [key, -2];
    if (value <= 9) return [key, -1];
    if (value <= 11) return [key, 0];
    if (value <= 13) return [key, 1];
    if (value <= 15) return [key, 2];
    if (value <= 17) return [key, 3];
    return [key, 4];
  }));
}

export function getTormenta20BaseAttributes(character = {}) {
  if (character.attributeScale === 'modifier') {
    return normalizeTormenta20Attributes(character.baseAttributes || character.attributes);
  }
  if (character.baseAttributes) {
    return convertLegacyTormenta20ScoresToModifiers(character.baseAttributes);
  }
  return normalizeTormenta20Attributes(character.attributes);
}

function findByName(items, name) {
  return items.find((item) => item.name === name);
}

function normalizeLevel(value) {
  const level = Number.parseInt(value, 10);
  return Number.isFinite(level) ? Math.min(20, Math.max(1, level)) : 1;
}

function resolveRaceModifiers(race, variant, raceBonusChoices = []) {
  const definition = findByName(TORMENTA20_RACES, race);
  if (!definition) return {};

  const variantDefinition = definition.variants?.find((item) => item.id === variant);
  const modifiers = { ...definition.modifiers, ...variantDefinition?.modifiers };
  if (!definition.flexibleBonus) return modifiers;

  const eligibleKeys = ATTRIBUTE_KEYS.filter((key) => (
    !definition.flexibleBonusExcludes?.includes(key)
  ));
  const selectedKeys = [];
  for (const key of raceBonusChoices) {
    if (eligibleKeys.includes(key) && !selectedKeys.includes(key)) {
      selectedKeys.push(key);
    }
    if (selectedKeys.length === 3) break;
  }
  for (const key of eligibleKeys) {
    if (selectedKeys.length === 3) break;
    if (!selectedKeys.includes(key)) selectedKeys.push(key);
  }

  selectedKeys.forEach((key) => {
    modifiers[key] = (modifiers[key] || 0) + definition.flexibleBonus;
  });
  return modifiers;
}

export function calculateTormenta20Stats({
  race = '',
  raceVariant = 'aggelus',
  raceBonusChoices = [],
  characterClass = '',
  classPath = '',
  level = 1,
  baseAttributes = {},
  attributeIncreases = {},
  tormentaAttributeIncreases,
  armorBonus = 0,
  shieldBonus = 0,
  heavyArmorEquipped = false,
} = {}) {
  const normalizedBaseAttributes = normalizeTormenta20Attributes(baseAttributes);
  const raceDefinition = findByName(TORMENTA20_RACES, race);
  const classDefinition = findByName(TORMENTA20_CLASSES, characterClass);
  const raceModifiers = resolveRaceModifiers(race, raceVariant, raceBonusChoices);
  const characterLevel = normalizeLevel(level);
  const selectedAttributeIncreases = tormentaAttributeIncreases || attributeIncreases;
  const attributeIncreaseModifiers = Object.fromEntries(ATTRIBUTE_KEYS.map((key) => [key, 0]));
  Object.entries(selectedAttributeIncreases || {}).forEach(([levelValue, key]) => {
    const selectedLevel = Number.parseInt(levelValue, 10);
    if (selectedLevel <= characterLevel && ATTRIBUTE_KEYS.includes(key)) {
      attributeIncreaseModifiers[key] += 1;
    }
  });
  const attributes = Object.fromEntries(ATTRIBUTE_KEYS.map((key) => (
    [
      key,
      normalizedBaseAttributes[key]
        + (raceModifiers[key] || 0)
        + attributeIncreaseModifiers[key],
    ]
  )));
  const attributeMinimumEffects = getTormenta20AttributeMinimumEffects(attributes);
  const constitutionModifier = attributes.con;
  const hpPerLevel = classDefinition
    ? Math.max(1, classDefinition.hpPerLevel + constitutionModifier) + (raceDefinition?.hpPerLevelBonus || 0)
    : 0;
  const hpMax = classDefinition
    ? Math.max(1, classDefinition.hpInitial + constitutionModifier)
      + (raceDefinition?.hpInitialBonus || 0)
      + (characterLevel - 1) * hpPerLevel
    : 0;
  const pmAttribute = classDefinition?.pmAttributesByPath?.[classPath] || classDefinition?.pmAttribute;
  const pmAttributeValue = pmAttribute
    ? attributes[pmAttribute]
    : 0;
  const resourceMax = classDefinition
    ? Math.max(
      0,
      classDefinition.pmPerLevel * characterLevel
        + pmAttributeValue
        + characterLevel * (raceDefinition?.pmPerLevelBonus || 0)
    )
    : 0;
  const dexterityDefenseBonus = heavyArmorEquipped ? 0 : attributes.des;
  const classDefenseBonus = heavyArmorEquipped
    ? 0
    : characterClass === 'Nobre'
      ? Math.max(attributes.car, attributes.des) - attributes.des
      : characterClass === 'Bucaneiro'
        ? Math.min(characterLevel, attributes.car)
        : 0;
  const racialDefenseBonus = raceDefinition?.defenseBonus || 0;
  const armorDefenseBonus = Math.max(0, Number.parseInt(armorBonus, 10) || 0);
  const shieldDefenseBonus = Math.max(0, Number.parseInt(shieldBonus, 10) || 0);
  const defenseBreakdown = {
    base: 10,
    dexterity: dexterityDefenseBonus,
    class: classDefenseBonus,
    racial: racialDefenseBonus,
    armor: armorDefenseBonus,
    shield: shieldDefenseBonus,
  };

  return {
    baseAttributes: normalizedBaseAttributes,
    attributes,
    attributeMinimumEffects,
    raceModifiers,
    attributeIncreaseModifiers,
    hpMax,
    resourceMax,
    defense: Object.values(defenseBreakdown).reduce((total, bonus) => total + bonus, 0),
    defenseBreakdown,
    movement: raceDefinition?.movement || 9,
    initBonus: attributes.des,
  };
}

export function createTormenta20PlayerDraft() {
  const baseAttributes = Object.fromEntries(ATTRIBUTE_KEYS.map((key) => [key, 0]));
  return {
    systemId: 'tormenta20',
    attributeScale: 'modifier',
    type: 'Jogador',
    name: '',
    race: '',
    raceVariant: 'aggelus',
    raceBonusChoices: ['for', 'des', 'con'],
    characterClass: '',
    classPath: '',
    tormentaCreationMethod: 'points',
    tormentaAttributeRolls: [],
    tormentaAttributeAssignments: {},
    tormentaAttributeIncreases: {},
    tormentaExperiencePoints: 0,
    tormentaStartingMoney: 0,
    tormentaSkillTraining: createTormenta20SkillTraining(),
    origin: '',
    deity: '',
    tormentaOriginBenefits: '',
    tormentaRaceAbilities: '',
    tormentaClassFeatures: '',
    tormentaDeityPower: '',
    tormentaProficiencies: '',
    tormentaCustomEntries: [],
    level: 1,
    baseAttributes,
    attributes: { ...baseAttributes },
    hpMax: 0,
    hpCurrent: 0,
    resourceMax: 0,
    resourceCurrent: 0,
    armorBonus: 0,
    shieldBonus: 0,
    heavyArmorEquipped: false,
    defense: 10,
    movement: 9,
    initBonus: 0,
    tormentaSkills: [],
    tormentaPowers: '',
    tormentaSpells: '',
    tormentaEquipment: '',
    notes: '',
    conditions: [],
    avatar: '',
  };
}
