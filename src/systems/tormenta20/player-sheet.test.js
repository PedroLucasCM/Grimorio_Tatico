import assert from 'node:assert/strict';
import test from 'node:test';
import {
  convertTormenta20AttributeRoll,
  getTormenta20AssignedAttributes,
  getTormenta20AttributePointCost,
  getTormenta20AttributeMinimumEffects,
  getTormenta20CharacterCreationIssues,
  getTormenta20ExperienceForLevel,
  getTormenta20LevelFromExperience,
  getTormenta20StartingWealth,
  getTormenta20AttributeIncreaseIssues,
  rollTormenta20AttributeScores,
  rollTormenta20StartingWealth,
  calculateTormenta20SkillValue,
  calculateTormenta20Stats,
  getTormenta20SkillTrainingRules,
  getTormenta20SkillTrainingIssues,
  getTormenta20TrainedSkillIds,
  getTormenta20BaseAttributes,
  TORMENTA20_CLASSES,
} from './player-sheet.js';

const averageAttributes = {
  for: 0,
  des: 0,
  con: 0,
  int: 0,
  sab: 0,
  car: 0,
};

test('applies Jogo do Ano racial bonuses to base attributes without accumulating them', () => {
  const character = {
    race: 'Anão',
    characterClass: 'Guerreiro',
    level: 1,
    baseAttributes: averageAttributes,
  };
  const firstCalculation = calculateTormenta20Stats(character);
  const secondCalculation = calculateTormenta20Stats({
    ...character,
    baseAttributes: firstCalculation.baseAttributes,
  });

  assert.deepEqual(firstCalculation.attributes, {
    for: 0,
    des: -1,
    con: 2,
    int: 0,
    sab: 1,
    car: 0,
  });
  assert.deepEqual(secondCalculation.attributes, firstCalculation.attributes);
});

test('calculates class PV/PM progressions with Constitution and racial resources', () => {
  const character = calculateTormenta20Stats({
    race: 'Elfo',
    characterClass: 'Bardo',
    level: 5,
    baseAttributes: { ...averageAttributes, con: 1, car: 2 },
  });

  assert.equal(character.hpMax, 12 + (5 - 1) * 3);
  assert.equal(character.resourceMax, (4 * 5) + 2 + 5);
});

test('adds the Dwarf PV bonus at first level and each later level', () => {
  const character = calculateTormenta20Stats({
    race: 'Anão',
    characterClass: 'Bárbaro',
    level: 3,
    baseAttributes: averageAttributes,
  });

  assert.equal(character.hpMax, (24 + 2 + 3) + (3 - 1) * (6 + 2 + 1));
  assert.equal(character.movement, 6);
});

test('limits Constitution penalties to at least one PV per level', () => {
  const character = calculateTormenta20Stats({
    race: 'Sílfide',
    characterClass: 'Arcanista',
    level: 3,
    baseAttributes: { ...averageAttributes, con: -5 },
  });

  assert.equal(character.hpMax, Math.max(1, 8 - 5) + (3 - 1) * Math.max(1, 2 - 5));
});

test('calculates Defense from class, racial, armor and shield bonuses', () => {
  const nobre = calculateTormenta20Stats({
    race: 'Minotauro',
    characterClass: 'Nobre',
    level: 1,
    baseAttributes: { ...averageAttributes, des: 2, car: 3 },
    armorBonus: 4,
    shieldBonus: 2,
  });
  const heavyArmorNobre = calculateTormenta20Stats({
    race: 'Minotauro',
    characterClass: 'Nobre',
    level: 1,
    baseAttributes: { ...averageAttributes, des: 2, car: 3 },
    armorBonus: 4,
    shieldBonus: 2,
    heavyArmorEquipped: true,
  });
  const dexterityFocusedNobre = calculateTormenta20Stats({
    race: 'Minotauro',
    characterClass: 'Nobre',
    level: 1,
    baseAttributes: { ...averageAttributes, des: 3, car: 1 },
  });
  const bucaneiroWithLimitedBonus = calculateTormenta20Stats({
    characterClass: 'Bucaneiro',
    level: 1,
    baseAttributes: { ...averageAttributes, car: 3 },
  });
  const bucaneiroWithPenalty = calculateTormenta20Stats({
    characterClass: 'Bucaneiro',
    level: 1,
    baseAttributes: { ...averageAttributes, car: -1 },
  });

  assert.equal(nobre.defense, 10 + 3 + 1 + 4 + 2);
  assert.deepEqual(nobre.defenseBreakdown, {
    base: 10,
    dexterity: 2,
    class: 1,
    racial: 1,
    armor: 4,
    shield: 2,
  });
  assert.equal(heavyArmorNobre.defense, 10 + 1 + 4 + 2);
  assert.equal(dexterityFocusedNobre.defense, 10 + 4);
  assert.equal(bucaneiroWithLimitedBonus.defense, 11);
  assert.equal(bucaneiroWithPenalty.defense, 9);
});

test('supports the Suraggel variants and distinct flexible race bonuses', () => {
  const aggelus = calculateTormenta20Stats({
    race: 'Suraggel',
    raceVariant: 'aggelus',
    baseAttributes: averageAttributes,
  });
  const sulfure = calculateTormenta20Stats({
    race: 'Suraggel',
    raceVariant: 'sulfure',
    baseAttributes: averageAttributes,
  });
  const human = calculateTormenta20Stats({
    race: 'Humano',
    raceBonusChoices: ['for', 'des', 'con'],
    baseAttributes: averageAttributes,
  });

  assert.equal(aggelus.attributes.sab, 2);
  assert.equal(sulfure.attributes.des, 2);
  assert.deepEqual(
    [human.attributes.for, human.attributes.des, human.attributes.con],
    [1, 1, 1]
  );
});

test('adds the key attribute to caster PM, including the selected Arcanist path', () => {
  const arcanist = calculateTormenta20Stats({
    characterClass: 'Arcanista',
    classPath: 'feiticeiro',
    level: 2,
    baseAttributes: { ...averageAttributes, car: 3 },
  });
  const cleric = calculateTormenta20Stats({
    characterClass: 'Clérigo',
    level: 1,
    baseAttributes: { ...averageAttributes, sab: 2 },
  });
  const druid = calculateTormenta20Stats({
    characterClass: 'Druida',
    level: 1,
    baseAttributes: { ...averageAttributes, sab: -1 },
  });
  const bardWithPenalty = calculateTormenta20Stats({
    characterClass: 'Bardo',
    level: 1,
    baseAttributes: { ...averageAttributes, car: -1 },
  });

  assert.equal(arcanist.resourceMax, (6 * 2) + 3);
  assert.equal(cleric.resourceMax, 5 + 2);
  assert.equal(druid.resourceMax, 4 - 1);
  assert.equal(bardWithPenalty.resourceMax, 4 - 1);
});

test('converts saved score-scale draft data once when opening an old sheet', () => {
  const legacyAttributes = getTormenta20BaseAttributes({
    baseAttributes: { for: 7, des: 14, con: 8, int: 12, sab: 16, car: 18 },
  });
  const currentAttributes = getTormenta20BaseAttributes({
    attributeScale: 'modifier',
    baseAttributes: { for: 0, des: 2, con: -1, int: 1, sab: 3, car: 4 },
  });

  assert.deepEqual(legacyAttributes, { for: -2, des: 2, con: -1, int: 1, sab: 3, car: 4 });
  assert.deepEqual(currentAttributes, { for: 0, des: 2, con: -1, int: 1, sab: 3, car: 4 });
});

test('calculates skill values from level, key attribute and trained bonus', () => {
  assert.equal(calculateTormenta20SkillValue({ level: 3, attributeModifier: 4 }), 5);
  assert.equal(calculateTormenta20SkillValue({ level: 3, attributeModifier: 4, trained: true }), 7);
  assert.equal(calculateTormenta20SkillValue({ level: 6, attributeModifier: 0, trained: true }), 5);
  assert.equal(calculateTormenta20SkillValue({ level: 7, attributeModifier: 0, trained: true }), 7);
  assert.equal(calculateTormenta20SkillValue({ level: 14, attributeModifier: 0, trained: true }), 11);
  assert.equal(calculateTormenta20SkillValue({ level: 15, attributeModifier: 0, trained: true }), 13);
  assert.equal(calculateTormenta20SkillValue({ level: 1, attributeModifier: 2, trained: true }), 4);
  assert.equal(calculateTormenta20SkillValue({ level: 7, attributeModifier: 2, trained: true }), 9);
  assert.equal(calculateTormenta20SkillValue({ level: 15, attributeModifier: -1, trained: true }), 12);
  assert.equal(calculateTormenta20SkillValue({ level: 20, attributeModifier: -2 }), 8);
});

test('supports the Jogo do Ano point-buy and rolled attribute methods', () => {
  const pointBuyAttributes = { for: 3, des: 2, con: 2, int: 1, sab: 1, car: 0 };
  const startingChoices = { origin: 'Artesão', originBenefits: 'Ofício\nPercepção' };
  assert.equal(getTormenta20AttributePointCost(pointBuyAttributes), 10);
  assert.deepEqual(getTormenta20CharacterCreationIssues({
    method: 'points',
    attributes: pointBuyAttributes,
    ...startingChoices,
  }), []);
  assert.match(getTormenta20CharacterCreationIssues({
    method: 'points',
    attributes: { ...pointBuyAttributes, for: 4 },
    ...startingChoices,
  })[0], /10 pontos/);
  assert.match(getTormenta20CharacterCreationIssues({
    method: 'points',
    attributes: { ...pointBuyAttributes, for: -2 },
    ...startingChoices,
  })[0], /entre -1 e \+4/);

  const rolls = [13, 8, 15, 18, 10, 9];
  const assignments = { for: 0, des: 1, con: 2, int: 3, sab: 4, car: 5 };
  assert.equal(convertTormenta20AttributeRoll(7), -2);
  assert.equal(convertTormenta20AttributeRoll(8), -1);
  assert.equal(convertTormenta20AttributeRoll(18), 4);
  assert.deepEqual(getTormenta20AssignedAttributes(rolls, assignments), {
    for: 1,
    des: -1,
    con: 2,
    int: 4,
    sab: 0,
    car: -1,
  });
  assert.match(getTormenta20CharacterCreationIssues({
    method: 'rolls',
    rolls,
    assignments,
    ...startingChoices,
  })[0], /soma dos atributos/);

  const validRolls = rollTormenta20AttributeScores(() => 5 / 6);
  assert.equal(validRolls.length, 6);
  assert.ok(validRolls.every((score) => score === 18));

  let dieIndex = 0;
  const adjustedRolls = rollTormenta20AttributeScores(() => {
    dieIndex += 1;
    return dieIndex <= 24 ? 0 : 5 / 6;
  });
  assert.deepEqual(adjustedRolls.sort((left, right) => left - right), [3, 3, 3, 18, 18, 18]);
});

test('applies the minimum-attribute effects only below -5', () => {
  const attributes = { for: -5, des: -6, con: -6, int: -5, sab: -6, car: -6 };
  assert.deepEqual(getTormenta20AttributeMinimumEffects(attributes), [
    { key: 'des', label: 'Destreza', value: -6, effect: 'Paralisado' },
    { key: 'con', label: 'Constituição', value: -6, effect: 'Morre' },
    { key: 'sab', label: 'Sabedoria', value: -6, effect: 'Inconsciente' },
    { key: 'car', label: 'Carisma', value: -6, effect: 'Torna-se um NPC' },
  ]);
  assert.deepEqual(
    calculateTormenta20Stats({ baseAttributes: attributes }).attributeMinimumEffects,
    getTormenta20AttributeMinimumEffects(attributes)
  );
});

test('tracks level XP, starting wealth and attribute advancements', () => {
  assert.equal(getTormenta20LevelFromExperience(5999), 3);
  assert.equal(getTormenta20LevelFromExperience(6000), 4);
  assert.equal(getTormenta20ExperienceForLevel(20), 190000);
  assert.equal(getTormenta20StartingWealth(1), '4d6');
  assert.equal(getTormenta20StartingWealth(20), 260000);
  assert.equal(rollTormenta20StartingWealth(() => 0), 4);
  assert.deepEqual(getTormenta20AttributeIncreaseIssues(13, {}), []);
  assert.match(getTormenta20AttributeIncreaseIssues(10, { 6: 'for', 10: 'for' })[0], /uma vez por patamar/);
  assert.match(getTormenta20AttributeIncreaseIssues(10, { 11: 'for' })[0], /nível atual/);

  const advanced = calculateTormenta20Stats({
    characterClass: 'Guerreiro',
    level: 4,
    baseAttributes: averageAttributes,
    attributeIncreases: { 4: 'con' },
  });
  assert.equal(advanced.attributes.con, 1);
  assert.equal(advanced.attributeIncreaseModifiers.con, 1);
});

test('requires origin benefits and a granted power for a chosen deity', () => {
  const validCharacterChoices = {
    method: 'points',
    attributes: averageAttributes,
    origin: 'Artesão',
    originBenefits: 'Ofício\nPercepção',
  };
  assert.deepEqual(getTormenta20CharacterCreationIssues(validCharacterChoices), []);
  assert.match(getTormenta20CharacterCreationIssues({
    ...validCharacterChoices,
    originBenefits: 'Ofício',
  })[0], /dois benefícios/);
  assert.match(getTormenta20CharacterCreationIssues({
    ...validCharacterChoices,
    deity: 'Khalmyr',
  })[0], /poder concedido/);
  assert.deepEqual(getTormenta20CharacterCreationIssues({
    ...validCharacterChoices,
    deity: 'Khalmyr',
    deityPower: 'Poder escolhido pelo jogador',
  }), []);
});

test('provides complete skill-training rules for every class', () => {
  for (const { name } of TORMENTA20_CLASSES) {
    const rules = getTormenta20SkillTrainingRules(name);
    assert.ok(Array.isArray(rules.fixed));
    assert.ok(Array.isArray(rules.alternatives));
    assert.ok(Array.isArray(rules.options));
    assert.ok(Number.isInteger(rules.choices));
  }
  assert.deepEqual(getTormenta20SkillTrainingRules('Bárbaro').alternatives, []);
});

test('validates class and Intelligence skill training choices', () => {
  const training = {
    alternativeChoices: { social: 'diplomacia' },
    classChoices: ['adestramento', 'atuacao', 'cavalgar', 'conhecimento'],
    intelligenceChoices: ['acrobacia', 'atletismo'],
    extraChoices: ['furtividade'],
  };

  assert.deepEqual(getTormenta20SkillTrainingIssues({
    characterClass: 'Nobre',
    intelligenceModifier: 2,
    training,
  }), []);
  assert.deepEqual(getTormenta20TrainedSkillIds('Nobre', training), [
    'vontade',
    'diplomacia',
    'adestramento',
    'atuacao',
    'cavalgar',
    'conhecimento',
    'acrobacia',
    'atletismo',
    'furtividade',
  ]);
  assert.match(getTormenta20SkillTrainingIssues({
    characterClass: 'Nobre',
    intelligenceModifier: 2,
    training: { ...training, intelligenceChoices: ['acrobacia'] },
  })[0], /Inteligência/);
});
