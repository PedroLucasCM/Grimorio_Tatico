import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ECOS_ARMORS, ECOS_CLASSES } from '../src/constants/rules.js';
import {
  CONSUMABLE_PRESETS,
  SPELL_PRESETS,
  WEAPON_PRESETS,
} from '../src/constants/presets.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalogDirectories = ['data', 'public/data'];

function assertUnique(items, label) {
  const names = items.map((item) => item.name);
  if (new Set(names).size !== names.length) {
    throw new Error(`O catálogo ${label} contém nomes duplicados.`);
  }
}

function getClassForSpell(spellName) {
  for (const characterClass of Object.values(ECOS_CLASSES)) {
    for (const lineage of Object.values(characterClass.lineages || {})) {
      const hasSkill = (lineage.skills || []).some((skill) => (
        skill.name.replace(/\s*\([^)]*\)\s*$/, '').trim() === spellName
      ));
      if (hasSkill) return lineage.name;
    }
  }
  throw new Error(`A habilidade "${spellName}" não está definida em rules.js.`);
}

function writeCatalog(fileName, data) {
  const content = `${JSON.stringify(data, null, 2)}\n`;
  for (const directory of catalogDirectories) {
    const outputDirectory = path.join(root, directory);
    mkdirSync(outputDirectory, { recursive: true });
    writeFileSync(path.join(outputDirectory, fileName), content, 'utf8');
  }
}

assertUnique(WEAPON_PRESETS, 'armas');
assertUnique(SPELL_PRESETS, 'habilidades');
assertUnique(CONSUMABLE_PRESETS, 'consumíveis');

const weapons = WEAPON_PRESETS.map((weapon) => ({
  id: weapon.id,
  nome: weapon.name,
  dado: weapon.dice,
  tipoDano: weapon.type,
  atributo: weapon.attr,
  pericia: weapon.skill,
  categoria: weapon.weaponType,
  acerto: weapon.hitBonus,
  danoBase: weapon.baseDamage,
  descricao: weapon.desc,
}));

const armors = ECOS_ARMORS
  .filter((armor) => armor.id !== 'none')
  .map((armor) => ({
    id: armor.id,
    nome: armor.name,
    bonusDefesa: armor.bonusCa,
    descricao: armor.description,
  }));

const consumables = CONSUMABLE_PRESETS.map((item) => ({
  id: item.id,
  nome: item.name,
  quantidade: item.limiteCarga,
  limiteCarga: item.limiteCarga,
  tipoEfeito: item.effectType,
  alvo: item.target,
  valor: item.value,
  condicaoAlvo: item.conditionTarget,
  preco: item.price,
  descricao: item.desc,
}));

writeCatalog('weapon_presets.json', {
  armas: weapons,
  armaduras: armors,
  acessorios: [],
  consumiveis: consumables,
});

const spells = SPELL_PRESETS.map((spell) => ({
  id: spell.id,
  nome: spell.name,
  tipo: spell.spellType,
  tipoDano: spell.damageType,
  acerto: spell.hitBonus,
  dado: spell.dice,
  danoBase: spell.baseDamage,
  custo: spell.cost,
  condicao: spell.condition,
  descricao: spell.desc,
  classe: getClassForSpell(spell.name),
}));
const magicClasses = new Set(['Feiticeiro', 'Clérigo', 'Druida']);

writeCatalog('magias.json', {
  magias: spells.filter((spell) => magicClasses.has(spell.classe)),
  habilidades: spells.filter((spell) => !magicClasses.has(spell.classe)),
});
