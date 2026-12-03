import React, { useState, useEffect, useRef } from "react";
import { useCharacters } from "../../context/CharacterContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { useProfiles } from "../../context/ProfileContext.jsx";
import { MONSTER_PRESETS } from "../../constants/presets.js";
import {
  ECOS_RACES,
  ECOS_CLASSES,
  ECOS_GODS,
  ECOS_ARMORS,
  ECOS_SKILLS,
  SKILL_TRAINING_TIERS,
  getSkillTrainingKey,
  HUMAN_BONUS_CHOICES,
  getRacialModifiers,
  calculateFinalAttributes,
  calculateEcosMaxPv,
  calculateEcosMaxPf,
  calculateEcosHumanity,
  calculateEcosDefense,
  calculateEcosMovement,
  calculateEcosInitBonus,
  buildPermanentPassiveEffects,
  getArmorRules,
  getArmorAdjustedStats,
} from "../../constants/rules.js";
import { ALL_CONDITIONS, WEAPON_BUFFS } from "../../constants/conditions.js";
import { ELEMENTAL_DAMAGE_TYPES } from "../../constants/weaponEffects.js";
import { CHARACTER_LORE_FIELDS } from "../../constants/characterLore.js";
import { getWeaponPrimaryAttribute } from "../../utils/weaponAttributes.js";

const SKILL_TRAINING_LEVEL_KEYS = Object.keys(SKILL_TRAINING_TIERS);
const PRIMARY_ATTRIBUTE_OPTIONS = [
  { id: "FOR", label: "Força (FOR)" },
  { id: "AGI", label: "Agilidade (AGI)" },
  { id: "INT", label: "Intelecto (INT)" },
  { id: "VIG", label: "Vigor (VIG)" },
  { id: "PRE", label: "Presença (PRE)" },
];

function normalizePrimaryAttribute(value, fallback = PRIMARY_ATTRIBUTE_OPTIONS[0].id) {
  const attribute = typeof value === "string" ? value.toUpperCase() : "";
  return PRIMARY_ATTRIBUTE_OPTIONS.some((option) => option.id === attribute)
    ? attribute
    : fallback;
}

function buildPassiveEffectList(raceId, className, godId, lineageId = "") {
  return buildPermanentPassiveEffects(raceId, className, lineageId, godId);
}

function getSkillTrainingMap(character) {
  return Object.fromEntries(ECOS_SKILLS.map((skill) => [
    skill.id,
    getSkillTrainingKey(character, skill.id),
  ]));
}

function getTrainedSkillIds(character) {
  return ECOS_SKILLS
    .filter((skill) => getSkillTrainingKey(character, skill.id) !== "nao_treinado")
    .map((skill) => skill.id);
}

function updateSkillTraining(character, skillId, trainingKey) {
  const skillTraining = {
    ...getSkillTrainingMap(character),
    [skillId]: trainingKey,
  };
  return {
    ...character,
    skillTraining,
    trainedSkills: getTrainedSkillIds({ skillTraining }),
  };
}

async function optimizeAvatar(file) {
  if (!file.type.startsWith("image/")) {
    throw new Error("Selecione um arquivo de imagem válido.");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("A imagem deve ter no máximo 10 MB.");
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error("Não foi possível abrir esta imagem."));
      image.src = imageUrl;
    });

    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 40000000) {
      throw new Error("A resolução da imagem é muito alta para processar.");
    }

    const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Não foi possível processar esta imagem.");

    context.fillStyle = "#18181b";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export default function CharacterModal() {
  const { isModalOpen, editingCharacter, closeModal, saveCharacter, compendiumWeapons, compendiumSpells, compendiumConsumables } = useCharacters();
  const { showToast } = useToast();
  const { profiles, currentProfile, isMaster } = useProfiles();
  const avatarInputRef = useRef(null);

  // Estado para o popup de descrição da perícia
  const [activeSkillModal, setActiveSkillModal] = useState(null);
  const [activeEditTab, setActiveEditTab] = useState("ficha");

  // Fecha o popup de perícia ao pressionar Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && activeSkillModal) {
        setActiveSkillModal(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeSkillModal]);

  const [formData, setFormData] = useState({
    id: "",
    name: "",
    type: "Jogador",
    race: "Humano",
    humanBonusAttr: "for",
    characterClass: "Combatente",
    lineage: "",
    god: "nenhum",
    armor: "medium",
    description: "",
    avatar: "",
    hpMax: 22,
    resourceMax: 4,
    humanityMax: 20,
    defense: 18,
    movement: 7,
    initBonus: 1,
    baseAttributes: { for: 2, agi: 1, int: 1, vig: 2, pre: 1 },
    attributes: { for: 3, agi: 1, int: 1, vig: 2, pre: 1 },
    skillTraining: getSkillTrainingMap({ trainedSkills: ["luta", "atletismo"] }),
    trainedSkills: ["luta", "atletismo"],
    weapons: [{ name: "Espada Bastarda", hitBonus: 0, dice: "1d8", baseDamage: 0, type: "cortante", attr: "FOR", skill: "Luta" }],
    spells: [],
    consumables: [],
    activeEffects: [],
    freeNextSpell: false,
    longRestAbilitiesUsed: [],
    skills: "",
    passiveEffects: [],
    originStory: "",
    personality: "",
    appearance: "",
    journeyGoals: "",
    notes: "",
    autoCalculate: true,
  });

  // Carrega ou reseta os dados do formulário
  useEffect(() => {
    if (editingCharacter) {
      const isEditingMonster = editingCharacter.type === "Monstro";
      const race = editingCharacter.race || (isEditingMonster ? "" : "Humano");
      const humanBonus = editingCharacter.humanBonusAttr || "for";

      // Se personagem já tem baseAttributes salva, usa diretamente; caso contrário deduz dos atributos finais
      let baseAttrs = editingCharacter.baseAttributes;
      if (!baseAttrs && editingCharacter.attributes) {
        const mods = getRacialModifiers(race, humanBonus);
        baseAttrs = {
          for: Math.max(-1, Math.min(5, (editingCharacter.attributes.for ?? 1) - (mods.for ?? 0))),
          agi: Math.max(-1, Math.min(5, (editingCharacter.attributes.agi ?? editingCharacter.attributes.des ?? 1) - (mods.agi ?? 0))),
          int: Math.max(-1, Math.min(5, (editingCharacter.attributes.int ?? 1) - (mods.int ?? 0))),
          vig: Math.max(-1, Math.min(5, (editingCharacter.attributes.vig ?? editingCharacter.attributes.con ?? 1) - (mods.vig ?? 0))),
          pre: Math.max(-1, Math.min(5, (editingCharacter.attributes.pre ?? editingCharacter.attributes.sab ?? 1) - (mods.pre ?? 0))),
        };
      }
      if (!baseAttrs) {
        baseAttrs = { for: 1, agi: 1, int: 1, vig: 1, pre: 1 };
      }
      baseAttrs = Object.fromEntries(
        ["for", "agi", "int", "vig", "pre"].map((key) => {
          const parsed = parseInt(baseAttrs[key]);
          return [key, Number.isNaN(parsed) ? 1 : Math.max(0, Math.min(5, parsed))];
        }),
      );

      const finalAttrs = calculateFinalAttributes(baseAttrs, race, humanBonus);
      const characterClass = isEditingMonster ? "" : editingCharacter.characterClass || "Combatente";
      const armorStats = getArmorAdjustedStats({
        ...editingCharacter,
        race,
        characterClass,
        armor: editingCharacter.armor || "medium",
        attributes: finalAttrs,
      });
      const availableLineages = Object.keys(ECOS_CLASSES[characterClass]?.lineages || {});
      const lineage = availableLineages.includes(editingCharacter.lineage) ? editingCharacter.lineage : "";
      const generatedPassiveEffects = buildPassiveEffectList(race, characterClass, editingCharacter.god || "nenhum", lineage);
      const savedPassiveEffects = Array.isArray(editingCharacter.passiveEffects)
        ? [
            ...generatedPassiveEffects,
            ...editingCharacter.passiveEffects.filter((saved) => !generatedPassiveEffects.some((generated) => generated.name === saved.name)),
          ]
        : generatedPassiveEffects;

      setFormData({
        id: editingCharacter.id,
        name: editingCharacter.name || "",
        ownerProfileId: editingCharacter.ownerProfileId || "",
        showToPlayers: editingCharacter.showToPlayers === true,
        type: editingCharacter.type || "Jogador",
        race,
        humanBonusAttr: humanBonus,
        characterClass,
        lineage,
        god: editingCharacter.god || "nenhum",
        armor: editingCharacter.armor || "medium",
        armorRulesVersion: 2,
        description: editingCharacter.description || "",
        avatar: editingCharacter.avatar || "",
        hpMax: editingCharacter.hpMax ?? calculateEcosMaxPv(characterClass, finalAttrs.vig),
        resourceMax: editingCharacter.resourceMax ?? calculateEcosMaxPf(characterClass, finalAttrs.pre),
        humanityMax: editingCharacter.humanityMax ?? calculateEcosHumanity(characterClass),
        defense: armorStats.defense,
        movement: armorStats.movement,
        initBonus: editingCharacter.initBonus ?? calculateEcosInitBonus(finalAttrs.agi, race, editingCharacter.god),
        baseAttributes: baseAttrs,
        attributes: finalAttrs,
        skillTraining: getSkillTrainingMap(editingCharacter),
        trainedSkills: getTrainedSkillIds(editingCharacter),
        weapons:
          Array.isArray(editingCharacter.weapons) && editingCharacter.weapons.length > 0
            ? editingCharacter.weapons.map((weapon) => ({
                ...weapon,
                attr: getWeaponPrimaryAttribute(weapon),
              }))
            : [{ name: "", hitBonus: 0, dice: "1d6", baseDamage: 0, attr: "FOR" }],
        spells: Array.isArray(editingCharacter.spells)
          ? editingCharacter.spells.map((spell) => ({
              ...spell,
              attr: normalizePrimaryAttribute(spell.attr, "INT"),
            }))
          : [],
        consumables: Array.isArray(editingCharacter.consumables) ? editingCharacter.consumables : [],
        activeEffects: Array.isArray(editingCharacter.activeEffects) ? editingCharacter.activeEffects : [],
        freeNextSpell: editingCharacter.freeNextSpell === true,
        longRestAbilitiesUsed: Array.isArray(editingCharacter.longRestAbilitiesUsed) ? editingCharacter.longRestAbilitiesUsed : [],
        skills: editingCharacter.skills || "",
        passiveEffects: savedPassiveEffects,
        originStory: editingCharacter.originStory || "",
        personality: editingCharacter.personality || "",
        appearance: editingCharacter.appearance || "",
        journeyGoals: editingCharacter.journeyGoals || "",
        notes: editingCharacter.notes || "",
        autoCalculate: false,
      });
    } else {
      const defaultBase = { for: 2, agi: 1, int: 1, vig: 2, pre: 1 };
      const defaultRace = "Humano";
      const defaultHumanBonus = "for";
      const defaultFinal = calculateFinalAttributes(defaultBase, defaultRace, defaultHumanBonus);
      const defaultClass = "Combatente";
      const armorBonus = 10; // medium

      setFormData({
        id: "",
        name: "",
        ownerProfileId: isMaster ? "" : currentProfile?.id || "",
        showToPlayers: false,
        type: "Jogador",
        race: defaultRace,
        humanBonusAttr: defaultHumanBonus,
        characterClass: defaultClass,
        lineage: "",
        god: "nenhum",
        armor: "medium",
        armorRulesVersion: 2,
        description: "",
        avatar: "",
        hpMax: calculateEcosMaxPv(defaultClass, defaultFinal.vig),
        resourceMax: calculateEcosMaxPf(defaultClass, defaultFinal.pre),
        humanityMax: calculateEcosHumanity(defaultClass),
        defense: calculateEcosDefense(armorBonus, defaultFinal.agi, defaultRace, defaultClass, 0, "medium", defaultFinal),
        movement: calculateEcosMovement(defaultFinal.agi, defaultRace, 0, "medium", defaultFinal),
        initBonus: calculateEcosInitBonus(defaultFinal.agi, defaultRace, "nenhum"),
        baseAttributes: defaultBase,
        attributes: defaultFinal,
        skillTraining: getSkillTrainingMap({ trainedSkills: ["luta", "atletismo"] }),
        trainedSkills: ["luta", "atletismo"],
        weapons: [{ name: "Espada Bastarda", hitBonus: 0, dice: "1d8", baseDamage: 0, type: "cortante", attr: "FOR", skill: "Luta" }],
        spells: [],
        consumables: [{ name: "Poção", quantity: 2, effectType: "heal", value: "50", conditionTarget: "" }],
        activeEffects: [],
        freeNextSpell: false,
        longRestAbilitiesUsed: [],
        skills: "",
        passiveEffects: buildPassiveEffectList(defaultRace, defaultClass, "nenhum", ""),
        originStory: "",
        personality: "",
        appearance: "",
        journeyGoals: "",
        notes: "Começa com 200 EC.",
        autoCalculate: true,
      });
    }
  }, [currentProfile?.id, editingCharacter, isMaster, isModalOpen]);

  useEffect(() => {
    setActiveEditTab("ficha");
  }, [editingCharacter?.id, isModalOpen]);

  if (!isModalOpen) return null;
  const isMonster = formData.type === "Monstro";

  const handleAvatarChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const avatar = await optimizeAvatar(file);
      setFormData((previous) => ({ ...previous, avatar }));
      showToast("Imagem adicionada à ficha.");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não foi possível processar a imagem.", "error");
    } finally {
      event.target.value = "";
    }
  };

  const removeAvatar = () => {
    setFormData((previous) => ({ ...previous, avatar: "" }));
    if (avatarInputRef.current) avatarInputRef.current.value = "";
  };

  const applyArmorCalculations = (updated) => {
    const armor = ECOS_ARMORS.find((item) => item.id === updated.armor);
    const agility = updated.attributes?.agi ?? 0;
    return {
      ...updated,
      defense: calculateEcosDefense(armor?.bonusCa || 0, agility, updated.race, updated.characterClass, 0, updated.armor, updated.attributes),
      movement: calculateEcosMovement(agility, updated.race, 0, updated.armor, updated.attributes),
    };
  };

  // Recálculo automático das estatísticas vitais oficiais de Ecos de Gaia
  const applyAutoCalculations = (updated) => {
    if (!updated.autoCalculate) return applyArmorCalculations(updated);

    const baseAttrs = updated.baseAttributes || { for: 1, agi: 1, int: 1, vig: 1, pre: 1 };
    const humanBonus = updated.humanBonusAttr || "for";
    const finalAttrs = calculateFinalAttributes(baseAttrs, updated.race, humanBonus);

    const vig = finalAttrs.vig ?? 1;
    const pre = finalAttrs.pre ?? 1;
    const agi = finalAttrs.agi ?? 1;

    const hpMax = calculateEcosMaxPv(updated.characterClass, vig);
    const resourceMax = calculateEcosMaxPf(updated.characterClass, pre);
    const humanityMax = calculateEcosHumanity(updated.characterClass);

    const initBonus = calculateEcosInitBonus(agi, updated.race, updated.god);

    return {
      ...updated,
      attributes: finalAttrs,
      hpMax,
      resourceMax,
      humanityMax,
      initBonus,
      ...applyArmorCalculations({ ...updated, attributes: finalAttrs }),
    };
  };

  // Alteração de atributo base (0 a 5) com respeito aos pontos livres e regra do sacrifício
  const handleBaseAttrChange = (attrKey, targetVal) => {
    const parsed = parseInt(targetVal);
    const val = isNaN(parsed) ? 1 : Math.max(0, Math.min(5, parsed));
    const currentBase = formData.baseAttributes || { for: 1, agi: 1, int: 1, vig: 1, pre: 1 };
    const oldVal = currentBase[attrKey] ?? 1;

    // Regra do Sacrifício: apenas 1 atributo base pode ser reduzido a 0
    if (val === 0) {
      const otherSubOnes = Object.entries(currentBase).filter(([k, v]) => k !== attrKey && (parseInt(v) ?? 1) < 1).length;
      if (otherSubOnes > 0) {
        alert("A Regra do Sacrifício permite reduzir apenas UM atributo base para 0.");
        return;
      }
    }

    // Ao tentar aumentar, verifica se possui pontos livres suficientes
    if (val > oldVal) {
      const baseList = ["for", "agi", "int", "vig", "pre"].map((k) => (k === attrKey ? oldVal : (parseInt(currentBase[k]) ?? 1)));
      const subOneAttr = baseList.find((v) => v < 1);
      const sacrificeBonus = subOneAttr !== undefined ? 1 : 0;
      const maxBudget = 3 + sacrificeBonus;
      const spentPoints = baseList.reduce((acc, v) => acc + (v > 1 ? v - 1 : 0), 0);
      const remaining = maxBudget - spentPoints;
      const diff = val - oldVal;
      if (diff > remaining) {
        return;
      }
    }

    setFormData((prev) => {
      const nextBase = { ...prev.baseAttributes, [attrKey]: val };
      const nextAttrs = calculateFinalAttributes(nextBase, prev.race, prev.humanBonusAttr);
      const next = {
        ...prev,
        baseAttributes: nextBase,
        attributes: nextAttrs,
      };
      return prev.autoCalculate ? applyAutoCalculations(next) : applyArmorCalculations(next);
    });
  };

  // Alteração do bônus livre de Humano (+1 à escolha)
  const handleHumanBonusChange = (bonusAttr) => {
    setFormData((prev) => {
      const nextAttrs = calculateFinalAttributes(prev.baseAttributes, prev.race, bonusAttr);
      const next = {
        ...prev,
        humanBonusAttr: bonusAttr,
        attributes: nextAttrs,
      };
      return prev.autoCalculate ? applyAutoCalculations(next) : applyArmorCalculations(next);
    });
  };

  // Seleção de Raça
  const handleRaceChange = (raceId) => {
    setFormData((prev) => {
      if (prev.type === "Monstro") {
        return { ...prev, race: raceId };
      }

      const nextAttrs = calculateFinalAttributes(prev.baseAttributes, raceId, prev.humanBonusAttr);
      const next = {
        ...prev,
        race: raceId,
        passiveEffects: buildPassiveEffectList(raceId, prev.characterClass, prev.god, prev.lineage),
        attributes: nextAttrs,
      };
      return prev.autoCalculate ? applyAutoCalculations(next) : applyArmorCalculations(next);
    });
  };

  // Seleção de Classe
  const handleClassChange = (className) => {
    setFormData((prev) => {
      const lineage = "";
      const next = {
        ...prev,
        characterClass: className,
        lineage,
        passiveEffects: buildPassiveEffectList(prev.race, className, prev.god, lineage),
        humanityMax: calculateEcosHumanity(className),
      };
      return prev.autoCalculate ? applyAutoCalculations(next) : applyArmorCalculations(next);
    });
  };

  const handleLineageChange = (lineage) => {
    setFormData((prev) => ({
      ...prev,
      lineage,
      passiveEffects: buildPassiveEffectList(prev.race, prev.characterClass, prev.god, lineage),
    }));
  };

  // Seleção de Divindade
  const handleGodChange = (godId) => {
    setFormData((prev) => {
      const next = {
        ...prev,
        god: godId,
        passiveEffects: buildPassiveEffectList(prev.race, prev.characterClass, godId, prev.lineage),
      };
      return prev.autoCalculate ? applyAutoCalculations(next) : next;
    });
  };

  // Seleção de Armadura
  const handleArmorChange = (armorId) => {
    setFormData((prev) => {
      const next = { ...prev, armor: armorId };
      return prev.autoCalculate ? applyAutoCalculations(next) : applyArmorCalculations(next);
    });
  };

  // Forçar recálculo
  const handleForceRecalculate = () => {
    setFormData((prev) => applyAutoCalculations({ ...prev, autoCalculate: true }));
  };

  const handleMonsterPreset = (presetId) => {
    if (!presetId) return;
    const preset = MONSTER_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;

    setFormData((previous) => ({
      ...previous,
      type: "Monstro",
      name: previous.name || preset.name,
      race: previous.race,
      characterClass: "",
      lineage: "",
      god: "nenhum",
      armor: "none",
      armorRulesVersion: 2,
      description: preset.description,
      hpMax: preset.hpMax,
      resourceMax: 0,
      humanityMax: 20,
      defense: preset.defense,
      movement: preset.movement,
      initBonus: preset.initBonus,
      baseAttributes: preset.attributes,
      attributes: preset.attributes,
      skillTraining: getSkillTrainingMap({}),
      trainedSkills: [],
      weapons: preset.weapons.map((weapon) => ({
        ...weapon,
        attr: getWeaponPrimaryAttribute(weapon),
      })),
      spells: preset.spells.map((spell) => ({
        ...spell,
        attr: normalizePrimaryAttribute(spell.attr),
        cost: 0,
      })),
      consumables: [],
      activeEffects: [],
      skills: preset.skills,
      passiveEffects: [],
      originStory: "",
      personality: "",
      appearance: "",
      journeyGoals: "",
      notes: preset.notes,
      autoCalculate: false,
    }));
  };

  const handleAdjustSkillTraining = (skillId, amount) => {
    setFormData((previous) => {
      const currentIndex = SKILL_TRAINING_LEVEL_KEYS.indexOf(getSkillTrainingKey(previous, skillId));
      const nextIndex = Math.max(0, Math.min(SKILL_TRAINING_LEVEL_KEYS.length - 1, currentIndex + amount));
      return updateSkillTraining(previous, skillId, SKILL_TRAINING_LEVEL_KEYS[nextIndex]);
    });
  };

  const handleTogglePlayerSkill = (skillId) => {
    const currentSkills = getTrainedSkillIds(formData);
    if (currentSkills.includes(skillId)) {
      setFormData((previous) => updateSkillTraining(previous, skillId, "nao_treinado"));
      return;
    }

    const maxSkills = formData.characterClass === "Especialista" ? 6 : 2;
    if (currentSkills.length >= maxSkills) {
      showToast(`O limite desta classe é ${maxSkills} perícias treinadas.`, "error");
      return;
    }
    setFormData((previous) => updateSkillTraining(previous, skillId, "treinado"));
  };

  // --- ARMAS ---
  const handleAddWeapon = (
    weapon = {
      name: "",
      hitBonus: 0,
      dice: "1d6",
      baseDamage: 0,
      type: "cortante",
      attr: "FOR",
      skill: "Luta",
      condition: "",
      elementalDamageType: "",
      elementalDamageDice: "",
      buffEffectId: "",
      buffTarget: "attacker",
    },
  ) => {
    const normalizedWeapon = {
      ...weapon,
      attr: getWeaponPrimaryAttribute(weapon),
    };
    setFormData((prev) => {
      if (prev.weapons.length === 1 && !prev.weapons[0].name.trim()) {
        return { ...prev, weapons: [normalizedWeapon] };
      }
      return { ...prev, weapons: [...prev.weapons, normalizedWeapon] };
    });
  };

  const handleWeaponChange = (idx, field, value) => {
    setFormData((prev) => {
      const copy = [...prev.weapons];
      copy[idx] = { ...copy[idx], [field]: value };
      return { ...prev, weapons: copy };
    });
  };

  const handleRemoveWeapon = (idx) => {
    setFormData((prev) => ({
      ...prev,
      weapons: prev.weapons.filter((_, i) => i !== idx),
    }));
  };

  // --- HABILIDADES ---
  const handleAddSpell = (spell = { name: "", spellType: "damage", hitBonus: 0, dice: "1d20", baseDamage: 0, cost: 1, condition: "" }) => {
    const spellWithDefaults = {
      name: "",
      spellType: "damage",
      hitBonus: 0,
      dice: "1d20",
      baseDamage: 0,
      cost: 1,
      condition: "",
      ...spell,
      attr: normalizePrimaryAttribute(spell.attr),
    };
    setFormData((prev) => ({
      ...prev,
      spells: [
        ...prev.spells,
        prev.type === "Monstro"
          ? { ...spellWithDefaults, cost: 0, dice: spellWithDefaults.dice || "1d6" }
          : spellWithDefaults,
      ],
    }));
  };

  const handleSpellChange = (idx, field, value) => {
    setFormData((prev) => {
      const copy = [...prev.spells];
      copy[idx] = { ...copy[idx], [field]: value };
      return { ...prev, spells: copy };
    });
  };

  const handleRemoveSpell = (idx) => {
    setFormData((prev) => ({
      ...prev,
      spells: prev.spells.filter((_, i) => i !== idx),
    }));
  };

  // --- CONSUMÍVEIS ---
  const handleAddConsumable = (item = { name: "", quantity: 1, effectType: "heal", value: "50", conditionTarget: "" }) => {
    setFormData((prev) => ({ ...prev, consumables: [...prev.consumables, item] }));
  };

  const handleConsumableChange = (idx, field, value) => {
    setFormData((prev) => {
      const copy = [...prev.consumables];
      copy[idx] = { ...copy[idx], [field]: value };
      return { ...prev, consumables: copy };
    });
  };

  const handleRemoveConsumable = (idx) => {
    setFormData((prev) => ({
      ...prev,
      consumables: prev.consumables.filter((_, i) => i !== idx),
    }));
  };

  // Submit do formulário
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      alert("Por favor, preencha o nome do personagem.");
      return;
    }

    saveCharacter({
      ...formData,
      armorRulesVersion: 2,
      hpMax: Number(formData.hpMax) || 1,
      hpCurrent: Number(formData.hpMax) || 1,
      defense: Number(formData.defense) || 5,
      initBonus: Number(formData.initBonus) || 0,
      resourceMax: Number(formData.resourceMax) || 0,
      resourceCurrent: Number(formData.resourceMax) || 0,
      humanityMax: Number(formData.humanityMax) || 20,
      humanityCurrent: Number(formData.humanityMax) || 20,
      movement: Number(formData.movement) || 6,
      skillTraining: formData.skillTraining || getSkillTrainingMap(formData),
      trainedSkills: getTrainedSkillIds(formData),
      baseAttributes: formData.baseAttributes,
      attributes: formData.attributes,
      weapons: formData.weapons.filter((w) => w.name && w.name.trim()),
      spells: formData.spells.filter((s) => s.name && s.name.trim()),
      consumables: formData.consumables.filter((c) => c.name && c.name.trim()),
    });

    closeModal();
  };

  // Orçamento oficial de pontos livres de Ecos de Gaia:
  // Base 1 em cada um dos 5 atributos + 3 pontos livres para gastar.
  // Regra do Sacrifício: reduzir 1 atributo base para 0 concede +1 ponto extra (total 4 livres).
  // BÔNUS RACIAIS NÃO CONSOMEM PONTOS LIVRES!
  const currentBaseAttrs = formData.baseAttributes || { for: 1, agi: 1, int: 1, vig: 1, pre: 1 };
  const attrKeys = ["for", "agi", "int", "vig", "pre"];
  const baseList = attrKeys.map((k) => (isNaN(parseInt(currentBaseAttrs[k])) ? 1 : parseInt(currentBaseAttrs[k])));
  const subOneAttr = baseList.find((v) => v < 1);
  const sacrificeActive = subOneAttr !== undefined;
  const sacrificeBonus = sacrificeActive ? 1 : 0;
  const maxBudget = 3 + sacrificeBonus;
  const spentPoints = baseList.reduce((acc, v) => acc + (v > 1 ? v - 1 : 0), 0);
  const remainingPoints = maxBudget - spentPoints;

  const racialMods = getRacialModifiers(formData.race, formData.humanBonusAttr);
  const selectedRaceObj = ECOS_RACES.find((r) => r.id === formData.race);
  const selectedClassObj = ECOS_CLASSES[formData.characterClass];
  const selectedLineageObj = selectedClassObj?.lineages?.[formData.lineage];
  const selectedGodObj = ECOS_GODS.find((g) => g.id === formData.god);
  const selectedArmorObj = ECOS_ARMORS.find((a) => a.id === formData.armor);
  const armorRules = getArmorRules(formData.armor, formData.attributes);
  const defenseBreakdown = {
    base: 5,
    armor: selectedArmorObj?.bonusCa || 0,
    agility:
      armorRules.agilityDefenseCap === null || armorRules.agilityDefenseCap === undefined
        ? formData.attributes?.agi || 0
        : Math.min(formData.attributes?.agi || 0, armorRules.agilityDefenseCap),
    classBonus: formData.characterClass === "Combatente" ? 2 : 0,
    raceBonus: formData.race === "Argoniano" ? 2 : formData.race === "Rakshasa" ? 1 : 0,
    vulnerablePenalty: armorRules.vulnerable ? 2 : 0,
  };
  const activeSkillTrainingKey = activeSkillModal
    ? getSkillTrainingKey(formData, activeSkillModal.id)
    : null;
  const activeSkillTraining = activeSkillTrainingKey
    ? SKILL_TRAINING_TIERS[activeSkillTrainingKey]
    : null;
  const activeSkillTrainingIndex = activeSkillTrainingKey
    ? SKILL_TRAINING_LEVEL_KEYS.indexOf(activeSkillTrainingKey)
    : -1;
  const maxTrainedSkills = formData.characterClass === "Especialista" ? 6 : 2;
  const trainedSkillCount = getTrainedSkillIds(formData).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/95 overflow-y-auto">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-fade-in my-auto">
        {/* Modal Header */}
        <div className="p-4 sm:px-6 bg-zinc-950/80 border-b border-zinc-800 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2">
            <i className="fa-solid fa-feather-pointed text-red-500 text-lg"></i>
            <h2 className="text-lg font-bold text-zinc-100">{formData.id ? `Editar Ficha: ${formData.name}` : "Criar Nova Ficha de Personagem"}</h2>
            <span className="text-[10px] bg-red-950 text-red-400 font-bold px-2 py-0.5 rounded border border-red-800/60 ml-2">
              Ecos de Gaia v2.0 Definitivo
            </span>
          </div>
          <button type="button" onClick={closeModal} className="text-zinc-400 hover:text-white p-1 text-lg rounded-lg transition">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        {editingCharacter && (
          <nav
            aria-label="Abas da edição da ficha"
            className="flex shrink-0 gap-1 overflow-x-auto border-b border-zinc-800 bg-zinc-950/50 px-3 pt-2 sm:px-5"
          >
            {[
              ["ficha", "Ficha", "fa-address-card"],
              ["lore", "Lore", "fa-book-open"],
              ["pericias", "Perícias", "fa-graduation-cap"],
              ["efeitos", "Efeitos", "fa-wand-sparkles"],
            ].map(([tab, label, icon]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveEditTab(tab)}
                aria-pressed={activeEditTab === tab}
                className={`shrink-0 rounded-t-lg border-x border-t px-3 py-2 text-xs font-bold transition ${
                  activeEditTab === tab
                    ? "border-zinc-700 bg-zinc-900 text-red-300"
                    : "border-transparent text-zinc-500 hover:bg-zinc-900/60 hover:text-zinc-200"
                }`}
              >
                <i className={`fa-solid ${icon} mr-1.5`}></i>{label}
              </button>
            ))}
          </nav>
        )}

        {/* Modal Form Scrollable Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1">
          {(!editingCharacter || activeEditTab === "ficha") && (
            <>
          {/* 1. IDENTIFICAÇÃO & PILARES DO LIVRO */}
          <div className="bg-zinc-950/60 p-4 rounded-xl border border-zinc-800 space-y-4">
            <span className="block text-xs font-bold text-red-400 uppercase tracking-wider flex items-center gap-1.5">
              <i className="fa-solid fa-id-card"></i> 1. {isMonster ? "Identidade & Raça" : "Identidade, Raça & Classe"}
            </span>

            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-700 bg-zinc-950 text-zinc-600">
                {formData.avatar ? (
                  <img src={formData.avatar} alt={`Avatar de ${formData.name || "personagem"}`} className="h-full w-full object-cover" />
                ) : (
                  <i className="fa-solid fa-user text-2xl"></i>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div>
                  <span className="block text-xs font-semibold text-zinc-200">Foto / avatar</span>
                  <span className="text-[10px] text-zinc-500">Será reduzida para até 512 px e incluída nos backups.</span>
                </div>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                  aria-label="Enviar imagem do personagem"
                />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-blue-600 hover:text-blue-300"
                >
                  <i className="fa-solid fa-upload mr-1.5"></i>
                  {formData.avatar ? "Trocar imagem" : "Enviar imagem"}
                </button>
                {formData.avatar && (
                  <button
                    type="button"
                    onClick={removeAvatar}
                    className="rounded-lg border border-red-900/70 bg-red-950/40 px-3 py-1.5 text-xs font-semibold text-red-300 transition hover:bg-red-900/60"
                  >
                    Remover
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Nome */}
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Nome do Personagem *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ex: Eldrin, Lyra..."
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-sm text-zinc-100 focus:border-red-600 focus:outline-none"
                />
              </div>

              {/* Tipo de Ficha */}
              {isMaster ? (
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Tipo de Ficha</label>
                  <select
                    value={formData.type}
                    onChange={(e) => {
                      const type = e.target.value;
                      setFormData((previous) =>
                        type === "Monstro"
                          ? {
                              ...previous,
                              type,
                              race: "",
                              characterClass: "",
                              lineage: "",
                              hpMax: previous.hpMax || 10,
                              resourceMax: 0,
                              defense: previous.defense || 10,
                              movement: previous.movement || 6,
                              initBonus: previous.initBonus || 0,
                              skillTraining: getSkillTrainingMap({}),
                              trainedSkills: [],
                              consumables: [],
                            }
                          : {
                              ...previous,
                              type,
                              race: previous.race || "Humano",
                              characterClass: previous.characterClass || "Combatente",
                            },
                      );
                    }}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-sm text-zinc-200 focus:border-red-600 focus:outline-none"
                  >
                    <option value="Jogador">Jogador (PJ)</option>
                    <option value="NPC">Aliado / NPC</option>
                    <option value="Monstro">Inimigo / Monstro</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Tipo de Ficha</label>
                  <div className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-300">
                    {formData.type === "NPC" ? "Aliado / NPC" : formData.type === "Monstro" ? "Inimigo / Monstro" : "Jogador (PJ)"}
                  </div>
                </div>
              )}

              {isMaster && (
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Dono da Ficha</label>
                  <select
                    value={formData.ownerProfileId || ""}
                    onChange={(e) => setFormData({ ...formData, ownerProfileId: e.target.value })}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-sm text-zinc-200 focus:border-red-600 focus:outline-none"
                  >
                    <option value="">Sem dono</option>
                    {formData.ownerProfileId && !profiles.some((profile) => profile.id === formData.ownerProfileId) && (
                      <option value={formData.ownerProfileId}>Perfil removido</option>
                    )}
                    {profiles.map((profile) => (
                      <option key={profile.id} value={profile.id}>
                        {profile.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Raça */}
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">{isMonster ? "Raça do Monstro" : "Raça de Gaia"}</label>
                <select
                  value={formData.race || ""}
                  onChange={(e) => handleRaceChange(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-sm text-amber-300 font-semibold focus:border-red-600 focus:outline-none"
                >
                  {isMonster && <option value="">Sem raça</option>}
                  {ECOS_RACES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.bonusDescription})
                    </option>
                  ))}
                </select>
              </div>

              {!isMonster && (
                <>
                  {/* Classe */}
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Classe Base</label>
                    <select
                      value={formData.characterClass}
                      onChange={(e) => handleClassChange(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-sm text-red-400 font-bold focus:border-red-600 focus:outline-none"
                    >
                      <option value="Combatente">Combatente (PV: 20+VIG, PF: 3+PRE)</option>
                      <option value="Especialista">Especialista (PV: 16+VIG, PF: 4+PRE)</option>
                      <option value="Místico">Místico (PV: 12+VIG, PF: 5+PRE)</option>
                    </select>
                  </div>

                  {editingCharacter && (
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Linhagem</label>
                      <select
                        value={formData.lineage}
                        onChange={(e) => handleLineageChange(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-sm text-amber-300 font-semibold focus:border-red-600 focus:outline-none"
                      >
                        <option value="">Nenhuma linhagem</option>
                        {Object.entries(selectedClassObj?.lineages || {}).map(([id, lineage]) => (
                          <option key={id} value={id}>
                            {lineage.name}
                          </option>
                        ))}
                      </select>
                      {selectedLineageObj?.mainAttrs && (
                        <p className="mt-1 text-[10px] text-zinc-500">Atributos principais: {selectedLineageObj.mainAttrs.join(" e ")}</p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {!isMonster && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {/* Divindade */}
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Divindade (Panteão de Gaia)</label>
                  <select
                    value={formData.god}
                    onChange={(e) => handleGodChange(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-sm text-purple-300 focus:border-red-600 focus:outline-none"
                  >
                    {ECOS_GODS.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} - {g.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Armadura Corporal (CA) */}
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Armadura Corporal (Defesa)</label>
                  <select
                    value={formData.armor}
                    onChange={(e) => handleArmorChange(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-sm text-blue-300 focus:border-red-600 focus:outline-none"
                  >
                    {ECOS_ARMORS.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                  {selectedArmorObj?.description && (
                    <>
                      <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">{selectedArmorObj.description}</p>
                      {selectedArmorObj.id !== "none" && (
                        <p className={`mt-1 text-[10px] font-semibold ${armorRules.meetsRequirements ? "text-emerald-400" : "text-amber-300"}`}>
                          {armorRules.meetsRequirements
                            ? "Requisitos atendidos."
                            : "Atributos insuficientes: penalidades por armadura serão aplicadas."}
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Informações da Raça e Divindade selecionadas */}
            {!isMonster && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] pt-1">
                {selectedRaceObj && (
                  <div className="bg-zinc-900/70 p-2.5 rounded-lg border border-zinc-800/80">
                    <span className="font-bold text-amber-400 block mb-1">
                      <i className="fa-solid fa-paw me-1"></i> Traços Raciais: {selectedRaceObj.name}
                    </span>
                    <ul className="text-zinc-400 space-y-0.5 list-disc list-inside">
                      {selectedRaceObj.traits.map((t, idx) => (
                        <li key={idx}>
                          <strong className="text-zinc-300">{t.name}:</strong> {t.effect}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedGodObj && selectedGodObj.id !== "nenhum" && (
                  <div className="bg-zinc-900/70 p-2.5 rounded-lg border border-purple-900/40">
                    <span className="font-bold text-purple-400 block mb-1">
                      <i className="fa-solid fa-ankh me-1"></i> {selectedGodObj.name} ({selectedGodObj.title})
                    </span>
                    <p className="text-zinc-300">
                      <strong className="text-emerald-400">Bênção:</strong> {selectedGodObj.blessing}
                    </p>
                    <p className="text-zinc-400 mt-0.5">
                      <strong className="text-red-400">Fardo:</strong> {selectedGodObj.burden}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. ATRIBUTOS PRINCIPAIS & DISTRIBUIÇÃO DE PONTOS */}
          {!isMonster && (
            <div className="bg-zinc-950/60 p-4 rounded-xl border border-zinc-800 space-y-3">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div>
                  <span className="text-xs font-bold text-red-400 uppercase tracking-wider flex items-center gap-1.5">
                    <i className="fa-solid fa-chart-simple"></i> 2. Atributos Principais (Distribuição de Pontos)
                  </span>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Base inicial: <strong>1 em todos os atributos</strong> + <strong>3 pontos livres</strong> (ou até 4 com a{" "}
                    <em>Regra do Sacrifício</em> reduzindo 1 atributo a 0). Bônus raciais somam automaticamente sem gastar pontos livres!
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {sacrificeActive && (
                    <span className="text-[10px] bg-purple-950 text-purple-300 border border-purple-800/80 px-2 py-0.5 rounded font-bold">
                      <i className="fa-solid fa-skull me-1"></i> Sacrifício Ativo (+{sacrificeBonus} pt{sacrificeBonus > 1 ? "s" : ""} livre
                      {sacrificeBonus > 1 ? "s" : ""})
                    </span>
                  )}
                  <div
                    className={`text-xs font-mono font-bold px-2.5 py-1 rounded border flex items-center gap-1.5 ${
                      remainingPoints === 0
                        ? "bg-emerald-950 text-emerald-400 border-emerald-800"
                        : remainingPoints > 0
                          ? "bg-amber-950 text-amber-400 border-amber-800"
                          : "bg-red-950 text-red-400 border-red-800"
                    }`}
                  >
                    <span className="font-sans font-semibold text-[11px]">Pontos Livres:</span>
                    <span>
                      {remainingPoints} / {maxBudget}
                    </span>
                  </div>
                </div>
              </div>

              {/* Seletor de Bônus Humano (+1 à escolha) */}
              {formData.race === "Humano" && (
                <div className="bg-zinc-900/90 p-2.5 rounded-xl border border-amber-800/50 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-amber-300 font-bold flex items-center gap-1.5">
                    <i className="fa-solid fa-user-plus"></i> Bônus Humano (+1 à sua escolha):
                  </span>
                  <div className="flex gap-1.5">
                    {HUMAN_BONUS_CHOICES.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => handleHumanBonusChange(b.id)}
                        className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition ${
                          formData.humanBonusAttr === b.id
                            ? "bg-amber-600 text-white border-amber-400 shadow-md scale-105"
                            : "bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-zinc-200"
                        }`}
                      >
                        {b.id.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Grid dos 5 Atributos com botões e sem setas do input */}
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-center">
                {[
                  { id: "for", label: "FOR", name: "Força" },
                  { id: "agi", label: "AGI", name: "Agilidade" },
                  { id: "int", label: "INT", name: "Intelecto" },
                  { id: "vig", label: "VIG", name: "Vigor" },
                  { id: "pre", label: "PRE", name: "Presença" },
                ].map((attr) => {
                  const baseVal = currentBaseAttrs[attr.id] ?? 1;
                  const rMod = racialMods[attr.id] ?? 0;
                  const finalVal = formData.attributes[attr.id] ?? baseVal;

                  return (
                    <div
                      key={attr.id}
                      className="bg-zinc-900 p-3 rounded-xl border border-zinc-800 hover:border-zinc-700 transition flex flex-col justify-between"
                    >
                      <div>
                        <span className="block text-xs font-black text-red-400">{attr.label}</span>
                        <span className="block text-[10px] text-zinc-400 mb-1">{attr.name}</span>
                      </div>

                      {/* Controle da Base (Pontos Livres) */}
                      <div className="bg-zinc-950/70 p-1.5 rounded-lg border border-zinc-800/80 my-1">
                        <span className="text-[9px] text-zinc-500 font-semibold uppercase block mb-1">Base Livre</span>
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleBaseAttrChange(attr.id, baseVal - 1)}
                            disabled={baseVal <= 0 || (baseVal <= 1 && baseList.some((v, idx) => v < 1 && idx !== attrKeys.indexOf(attr.id)))}
                            className="w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold text-sm flex items-center justify-center transition disabled:opacity-20 disabled:cursor-not-allowed active:scale-95 shadow-sm"
                            title="Diminuir 1 ponto base (Mínimo: 0)"
                          >
                            -
                          </button>

                          <span className="w-8 text-center text-base font-black text-zinc-100 select-none font-mono py-0.5">{baseVal}</span>

                          <button
                            type="button"
                            onClick={() => handleBaseAttrChange(attr.id, baseVal + 1)}
                            disabled={baseVal >= 5 || remainingPoints <= 0}
                            className="w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold text-sm flex items-center justify-center transition disabled:opacity-20 disabled:cursor-not-allowed active:scale-95 shadow-sm"
                            title="Aumentar 1 ponto base"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      {/* Bônus Racial e Total Final */}
                      <div className="mt-1 pt-1.5 border-t border-zinc-800/80 space-y-1">
                        <div className="flex justify-between items-center text-[10px]">
                          <span className="text-zinc-500">Racial:</span>
                          <span className={`font-mono font-bold ${rMod > 0 ? "text-emerald-400" : rMod < 0 ? "text-red-400" : "text-zinc-500"}`}>
                            {rMod > 0 ? `+${rMod}` : rMod}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-xs bg-zinc-950 px-2 py-1 rounded border border-zinc-800">
                          <span className="text-zinc-300 font-bold">Total:</span>
                          <span className="font-mono font-black text-amber-400 text-sm">{finalVal}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

            </>
          )}

          {editingCharacter && activeEditTab === "pericias" && (
            <section className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
              <h3 className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-400">
                <i className="fa-solid fa-graduation-cap"></i> Perícias
              </h3>
              <p className="mb-3 text-[11px] text-zinc-500">
                Ajuste os níveis com os botões ao lado dos diamantes. * indica perícia que exige treinamento.
              </p>
              <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {ECOS_SKILLS.map((skill) => {
                  const trainingKey = getSkillTrainingKey(formData, skill.id);
                  const training = SKILL_TRAINING_TIERS[trainingKey];
                  const trainingIndex = SKILL_TRAINING_LEVEL_KEYS.indexOf(trainingKey);
                  const isTrained = trainingKey !== "nao_treinado";

                  return (
                    <li key={skill.id} className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="min-w-0 text-sm font-semibold text-zinc-100">
                          {skill.name}
                          {skill.trainedOnly && !isTrained && (
                            <span className="ml-1 text-red-400" title="Exige treinamento" aria-label="exige treinamento">*</span>
                          )}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          <span className="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                            {skill.attr}
                          </span>
                          <button
                            type="button"
                            onClick={() => setActiveSkillModal(skill)}
                            aria-label={`Ver descrição de ${skill.name}`}
                            title={`Ver descrição de ${skill.name}`}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-800 hover:text-cyan-400"
                          >
                            <i className="fa-solid fa-circle-info text-xs"></i>
                          </button>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleAdjustSkillTraining(skill.id, -1)}
                          disabled={trainingIndex === 0}
                          aria-label={`Diminuir nível de ${skill.name}`}
                          className="h-7 w-7 rounded border border-zinc-700 bg-zinc-950 text-sm font-bold text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          -
                        </button>
                        <div
                          className="flex items-center justify-center gap-3"
                          aria-label={`Nível de treinamento: ${training.label}`}
                        >
                          {SKILL_TRAINING_LEVEL_KEYS.map((levelKey, index) => {
                            const level = SKILL_TRAINING_TIERS[levelKey];
                            const isActive = index === trainingIndex;
                            return (
                              <span
                                key={levelKey}
                                role="img"
                                aria-label={`${level.label}${isActive ? ", ativo" : ""}`}
                                title={`${level.label} (+${level.bonus})`}
                                className={`inline-flex h-4 w-4 rotate-45 items-center justify-center border ${
                                  isActive ? "border-red-500 bg-red-950/50" : "border-zinc-600 bg-black"
                                }`}
                              >
                                {isActive && <span className="h-2 w-2 bg-red-500" />}
                              </span>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAdjustSkillTraining(skill.id, 1)}
                          disabled={trainingIndex === SKILL_TRAINING_LEVEL_KEYS.length - 1}
                          aria-label={`Aumentar nível de ${skill.name}`}
                          className="h-7 w-7 rounded border border-red-900/70 bg-red-950/40 text-sm font-bold text-red-400 transition hover:border-red-600 hover:bg-red-950 hover:text-red-300 disabled:cursor-not-allowed disabled:border-zinc-700 disabled:bg-zinc-950 disabled:text-zinc-600 disabled:opacity-60"
                        >
                          +
                        </button>
                      </div>
                      <p className={`mt-2 text-center text-[10px] font-semibold ${isTrained ? "text-red-300" : "text-zinc-500"}`}>
                        {training.label} (+{training.bonus})
                      </p>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Seleção limitada de perícias para criação de personagens jogadores */}
          {!editingCharacter && formData.type === "Jogador" && (
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-400">
                    <i className="fa-solid fa-graduation-cap"></i> 2.1 Perícias Treinadas (+5 de Bônus Oficial)
                  </span>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    {formData.characterClass === "Especialista"
                      ? "Especialista: começa com 2 perícias iniciais + 4 adicionais de classe (total: 6)."
                      : "Personagens iniciam com 2 perícias treinadas à sua escolha."}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 rounded border border-emerald-800 bg-emerald-950 px-2.5 py-1 font-mono text-xs font-bold text-emerald-400">
                  Perícias: {trainedSkillCount} / {maxTrainedSkills}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {ECOS_SKILLS.map((skill) => {
                  const isTrained = getSkillTrainingKey(formData, skill.id) !== "nao_treinado";
                  return (
                    <div
                      key={skill.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleTogglePlayerSkill(skill.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          handleTogglePlayerSkill(skill.id);
                        }
                      }}
                      className={`group relative flex h-14 cursor-pointer select-none flex-col justify-between rounded-lg border p-2 text-left text-xs transition ${
                        isTrained
                          ? "border-red-700 bg-red-950/60 text-red-200 shadow-sm"
                          : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span className="flex-1 truncate text-[11px] font-semibold" title={skill.name}>{skill.name}</span>
                        <div className="flex shrink-0 items-center gap-1">
                          <span className="rounded border border-zinc-800 bg-zinc-950 px-1 font-mono text-[9px] text-zinc-500">{skill.attr}</span>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              setActiveSkillModal(skill);
                            }}
                            className="rounded p-0.5 text-zinc-500 transition hover:bg-zinc-800 hover:text-cyan-400"
                            title={`Ver descrição de ${skill.name}`}
                          >
                            <i className="fa-solid fa-circle-info text-[11px]"></i>
                          </button>
                        </div>
                      </div>
                      <div className="mt-1 flex w-full items-center justify-between text-[10px]">
                        <span className={isTrained ? "font-bold text-red-400" : "text-zinc-500"}>
                          {isTrained ? "+5 Treinado" : "+0 Base"}
                        </span>
                        <i className={`fa-solid ${isTrained ? "fa-check text-red-400" : "fa-plus text-zinc-600"}`}></i>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Progressão livre de perícias durante a criação de NPCs */}
          {!editingCharacter && formData.type === "NPC" && (
            <div className="bg-zinc-950/60 p-4 rounded-xl border border-zinc-800 space-y-3">
              <div>
                <span className="text-xs font-bold text-red-400 uppercase tracking-wider flex items-center gap-1.5">
                  <i className="fa-solid fa-graduation-cap"></i> 2.1 Níveis de perícia
                </span>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Escolha qualquer nível para cada perícia. O bônus selecionado é aplicado automaticamente nos testes.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 pt-1">
                {ECOS_SKILLS.map((sk) => {
                  const trainingKey = getSkillTrainingKey(formData, sk.id);
                  const training = SKILL_TRAINING_TIERS[trainingKey];
                  const isTrained = trainingKey !== "nao_treinado";
                  const trainingIndex = SKILL_TRAINING_LEVEL_KEYS.indexOf(trainingKey);
                  return (
                    <div
                      key={sk.id}
                      className={`p-2 rounded-lg border transition text-xs flex flex-col justify-between min-h-20 group relative ${
                        isTrained
                          ? "bg-red-950/60 border-red-700 text-red-200 shadow-sm"
                          : "bg-zinc-900 border-zinc-800 text-zinc-400"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full gap-1">
                        <span className="font-semibold truncate text-[11px] flex-1" title={sk.name}>
                          {sk.name}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-[9px] font-mono px-1 rounded bg-zinc-950 border border-zinc-800 text-zinc-500">{sk.attr}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveSkillModal(sk);
                            }}
                            className="text-zinc-500 hover:text-cyan-400 p-0.5 transition rounded hover:bg-zinc-800"
                            title={`Ver descrição de ${sk.name}`}
                          >
                            <i className="fa-solid fa-circle-info text-[11px]"></i>
                          </button>
                        </div>
                      </div>
                      <div className="mt-2 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => handleAdjustSkillTraining(sk.id, -1)}
                            disabled={trainingIndex === 0}
                            aria-label={`Diminuir nível de ${sk.name}`}
                            className="h-6 w-6 shrink-0 rounded border border-zinc-700 bg-zinc-950 text-sm font-bold text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            -
                          </button>
                          <span className={`min-w-0 truncate text-center text-[10px] font-semibold ${isTrained ? "text-red-300" : "text-zinc-400"}`}>
                            {training.label} (+{training.bonus})
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAdjustSkillTraining(sk.id, 1)}
                            disabled={trainingIndex === SKILL_TRAINING_LEVEL_KEYS.length - 1}
                            aria-label={`Aumentar nível de ${sk.name}`}
                            className="h-6 w-6 shrink-0 rounded border border-red-900/70 bg-red-950/40 text-sm font-bold text-red-400 transition hover:border-red-600 hover:bg-red-950 hover:text-red-300 disabled:cursor-not-allowed disabled:border-zinc-700 disabled:bg-zinc-950 disabled:text-zinc-600 disabled:opacity-60"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {(!editingCharacter || activeEditTab === "ficha") && (
            <>
          {/* 3. ESTATÍSTICAS DERIVADAS & COMBATE (ALINHAMENTO 100% CORRIGIDO) */}
          {isMonster ? (
            <div className="bg-zinc-950/60 p-4 rounded-xl border border-amber-900/40 space-y-4">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                <i className="fa-solid fa-dragon"></i> Criação rápida do monstro
              </span>
              <div className="flex items-center gap-3">
                <label htmlFor="monster-preset" className="text-[11px] font-semibold text-zinc-400">
                  Ficha básica
                </label>
                <select
                  id="monster-preset"
                  defaultValue=""
                  onChange={(event) => {
                    handleMonsterPreset(event.target.value);
                    event.target.value = "";
                  }}
                  className="flex-1 max-w-md rounded-lg border border-amber-900/60 bg-zinc-900 px-3 py-2 text-xs text-amber-300 focus:border-amber-600 focus:outline-none"
                >
                  <option value="">Selecionar modelo de zumbi...</option>
                  {MONSTER_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  ["for", "FOR"],
                  ["agi", "AGI"],
                  ["int", "INT"],
                  ["vig", "VIG"],
                  ["pre", "PRE"],
                ].map(([key, label]) => (
                  <label key={key} className="text-center">
                    <span className="block text-[10px] font-bold text-zinc-400 mb-1">{label}</span>
                    <input
                      type="number"
                      min="-1"
                      max="10"
                      value={formData.attributes?.[key] ?? 1}
                      onChange={(e) =>
                        setFormData((previous) => ({
                          ...previous,
                          attributes: { ...previous.attributes, [key]: parseInt(e.target.value) || 0 },
                          baseAttributes: { ...previous.baseAttributes, [key]: parseInt(e.target.value) || 0 },
                        }))
                      }
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg py-2 text-center text-lg font-black text-amber-300 focus:border-amber-600 focus:outline-none"
                    />
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  ["hpMax", "PV máximo", "text-emerald-400"],
                  ["defense", "Defesa", "text-blue-400"],
                  ["initBonus", "Iniciativa", "text-amber-400"],
                  ["movement", "Deslocamento", "text-cyan-400"],
                ].map(([key, label, colorClass]) => (
                  <label key={key}>
                    <span className={`block text-[10px] font-bold mb-1 ${colorClass}`}>{label}</span>
                    <input
                      type="number"
                      min={key === "hpMax" || key === "defense" ? "1" : "0"}
                      value={formData[key]}
                      onChange={(e) => setFormData((previous) => ({ ...previous, [key]: parseInt(e.target.value) || 0 }))}
                      className={`w-full bg-zinc-900 border border-zinc-800 rounded-lg py-2 text-center text-lg font-black ${colorClass} focus:outline-none`}
                    />
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-zinc-950/60 p-4 rounded-xl border border-zinc-800 space-y-3">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <span className="text-xs font-bold text-red-400 uppercase tracking-wider flex items-center gap-1.5">
                  <i className="fa-solid fa-heart-pulse"></i> 3. Estatísticas Derivadas & Combate
                </span>
                <div className="flex items-center gap-3">
                  <label className="text-xs text-zinc-400 flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.autoCalculate}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setFormData((prev) =>
                          checked ? applyAutoCalculations({ ...prev, autoCalculate: true }) : { ...prev, autoCalculate: false },
                        );
                      }}
                      className="rounded border-zinc-700 bg-zinc-900 text-red-600 focus:ring-red-600"
                    />
                    Calcular automaticamente pelas regras
                  </label>
                  <button
                    type="button"
                    onClick={handleForceRecalculate}
                    className="text-[11px] bg-zinc-800 hover:bg-zinc-700 text-zinc-200 px-2 py-0.5 rounded transition"
                    title="Recalcular PV, PF, CA, Deslocamento e Iniciativa"
                  >
                    <i className="fa-solid fa-rotate me-1"></i> Recalcular
                  </button>
                </div>
              </div>

              {/* Grid dos 6 campos de atributos derivados perfeitamente alinhados */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
                {/* Pontos de Vida (PV) */}
                <div className="flex flex-col justify-end">
                  <div className="min-h-[38px] flex items-center justify-center text-center pb-1">
                    <label className="text-[11px] font-bold text-emerald-400 leading-tight">
                      PV Máx <span className="block text-[10px] text-zinc-400 font-normal">({selectedClassObj?.name || "Classe"} + VIG)</span>
                    </label>
                  </div>
                  <input
                    type="number"
                    min="1"
                    required
                    value={formData.hpMax}
                    onChange={(e) => setFormData({ ...formData, hpMax: parseInt(e.target.value) || 1, autoCalculate: false })}
                    className="w-full bg-zinc-900/90 border border-zinc-800 rounded-xl py-2 text-center text-lg font-black text-emerald-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 focus:outline-none transition shadow-inner"
                  />
                </div>

                {/* Pontos de Foco (PF) */}
                <div className="flex flex-col justify-end">
                  <div className="min-h-[38px] flex items-center justify-center text-center pb-1">
                    <label className="text-[11px] font-bold text-purple-400 leading-tight">
                      PF Máx <span className="block text-[10px] text-zinc-400 font-normal">({selectedClassObj?.name || "Classe"} + PRE)</span>
                    </label>
                  </div>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formData.resourceMax}
                    onChange={(e) => setFormData({ ...formData, resourceMax: parseInt(e.target.value) || 0, autoCalculate: false })}
                    className="w-full bg-zinc-900/90 border border-zinc-800 rounded-xl py-2 text-center text-lg font-black text-purple-400 focus:border-purple-500 focus:ring-1 focus:ring-purple-500/40 focus:outline-none transition shadow-inner"
                  />
                </div>

                {/* Defesa */}
                <div className="flex flex-col justify-end">
                  <div className="min-h-[38px] flex items-center justify-center text-center pb-1">
                    <label className="text-[11px] font-bold text-blue-400 leading-tight">
                      Defesa
                      <span className="block text-[9px] text-zinc-400 font-normal">
                        {defenseBreakdown.base} + {defenseBreakdown.armor} armadura + {defenseBreakdown.agility} AGI
                        {defenseBreakdown.classBonus ? ` + ${defenseBreakdown.classBonus} classe` : ""}
                        {defenseBreakdown.raceBonus ? ` + ${defenseBreakdown.raceBonus} raça` : ""}
                        {defenseBreakdown.vulnerablePenalty ? ` - ${defenseBreakdown.vulnerablePenalty} Vulnerável` : ""}
                      </span>
                    </label>
                  </div>
                  <input
                    type="number"
                    min="1"
                    required
                    value={formData.defense}
                    onChange={(e) => setFormData({ ...formData, defense: parseInt(e.target.value) || 5, autoCalculate: false })}
                    className="w-full bg-zinc-900/90 border border-zinc-800 rounded-xl py-2 text-center text-lg font-black text-blue-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500/40 focus:outline-none transition shadow-inner"
                  />
                </div>

                {/* Humanidade */}
                <div className="flex flex-col justify-end">
                  <div className="min-h-[38px] flex items-center justify-center text-center pb-1">
                    <label className="text-[11px] font-bold text-pink-400 leading-tight">
                      Humanidade <span className="block text-[10px] text-zinc-400 font-normal">(Máx: 20 ou 15)</span>
                    </label>
                  </div>
                  <input
                    type="number"
                    min="0"
                    max="20"
                    required
                    value={formData.humanityMax}
                    onChange={(e) => setFormData({ ...formData, humanityMax: parseInt(e.target.value) || 20 })}
                    className="w-full bg-zinc-900/90 border border-zinc-800 rounded-xl py-2 text-center text-lg font-black text-pink-400 focus:border-pink-500 focus:ring-1 focus:ring-pink-500/40 focus:outline-none transition shadow-inner"
                  />
                </div>

                {/* Iniciativa */}
                <div className="flex flex-col justify-end">
                  <div className="min-h-[38px] flex items-center justify-center text-center pb-1">
                    <label className="text-[11px] font-bold text-amber-400 leading-tight">
                      Iniciativa <span className="block text-[10px] text-zinc-400 font-normal">(AGI)</span>
                    </label>
                  </div>
                  <input
                    type="number"
                    value={formData.initBonus}
                    onChange={(e) => setFormData({ ...formData, initBonus: parseInt(e.target.value) || 0, autoCalculate: false })}
                    className="w-full bg-zinc-900/90 border border-zinc-800 rounded-xl py-2 text-center text-lg font-black text-amber-400 focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40 focus:outline-none transition shadow-inner"
                  />
                </div>

                {/* Deslocamento */}
                <div className="flex flex-col justify-end">
                  <div className="min-h-[38px] flex items-center justify-center text-center pb-1">
                    <label className="text-[11px] font-bold text-cyan-400 leading-tight">
                      Deslocamento <span className="block text-[10px] text-zinc-400 font-normal">(6m + AGI)</span>
                    </label>
                  </div>
                  <input
                    type="number"
                    min="1"
                    value={formData.movement}
                    onChange={(e) => setFormData({ ...formData, movement: parseInt(e.target.value) || 6, autoCalculate: false })}
                    className="w-full bg-zinc-900/90 border border-zinc-800 rounded-xl py-2 text-center text-lg font-black text-cyan-400 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/40 focus:outline-none transition shadow-inner"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 4. ARMAS & ATAQUES */}
          <div className="bg-zinc-950/60 p-4 rounded-xl border border-zinc-800 space-y-3">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <span className="text-xs font-bold text-red-400 uppercase tracking-wider flex items-center gap-1.5">
                <i className="fa-solid fa-hand-fist"></i> 4. Armas & Ataques
              </span>
              <div className="flex items-center gap-2">
                <select
                  onChange={(e) => {
                    if (!e.target.value) return;
                    const preset = compendiumWeapons.find((w) => (w.nome || w.name) === e.target.value);
                    if (preset) {
                      handleAddWeapon({
                        name: preset.nome || preset.name,
                        hitBonus: preset.hitBonus || preset.acerto || 0,
                        dice: preset.dado || preset.damageDice || preset.dice || "1d6",
                        baseDamage: preset.danoBase || preset.baseDamage || 0,
                        type: preset.tipoDano || preset.type || "cortante",
                        attr: getWeaponPrimaryAttribute({
                          name: preset.nome || preset.name,
                          attr: preset.atributo || preset.attr,
                        }),
                        skill: preset.pericia || preset.skill || "Luta",
                      });
                    }
                    e.target.value = "";
                  }}
                  className="text-xs bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-lg px-2.5 py-1 focus:outline-none"
                >
                  <option value="">+ Adicionar do Livro...</option>
                  {compendiumWeapons.map((w, idx) => {
                    const price = w.preco || w.price;
                    return (
                      <option key={idx} value={w.nome || w.name}>
                        {w.nome || w.name} ({w.dado || w.damageDice || w.dice} - {getWeaponPrimaryAttribute(w)}
                        {price ? ` | ${price}` : ""})
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  onClick={() => handleAddWeapon()}
                  className="text-xs bg-red-950 hover:bg-red-900 text-red-300 border border-red-800/60 font-bold px-2.5 py-1 rounded-lg transition"
                >
                  <i className="fa-solid fa-plus me-1"></i> Nova Arma
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {formData.weapons.map((w, idx) => (
                <div key={idx} className="bg-zinc-900 p-2.5 rounded-xl border border-zinc-800 flex flex-wrap items-center gap-2 text-xs">
                  <div className="flex-1 min-w-[140px]">
                    <input
                      type="text"
                      placeholder="Nome da Arma"
                      value={w.name}
                      onChange={(e) => handleWeaponChange(idx, "name", e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                    />
                  </div>
                  <div className="w-24">
                    <input
                      type="text"
                      placeholder="Dado (1d8)"
                      value={w.dice}
                      onChange={(e) => handleWeaponChange(idx, "dice", e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 font-mono text-center text-zinc-200"
                    />
                  </div>
                  <div className="w-20">
                    <select
                      aria-label={`Atributo principal de ${w.name || "esta arma"}`}
                      value={getWeaponPrimaryAttribute(w)}
                      onChange={(e) => handleWeaponChange(idx, "attr", e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-zinc-300"
                    >
                      {PRIMARY_ATTRIBUTE_OPTIONS.map(({ id }) => (
                        <option key={id} value={id}>{id}</option>
                      ))}
                    </select>
                  </div>
                  <div className="w-24">
                    <select
                      value={w.type || "cortante"}
                      onChange={(e) => handleWeaponChange(idx, "type", e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-zinc-400"
                    >
                      <option value="cortante">Cortante</option>
                      <option value="perfurante">Perfurante</option>
                      <option value="contundente">Contundente</option>
                      <option value="mágico">Mágico</option>
                    </select>
                  </div>
                  <button type="button" onClick={() => handleRemoveWeapon(idx)} className="text-zinc-500 hover:text-red-400 p-1" title="Remover Arma">
                    <i className="fa-solid fa-trash"></i>
                  </button>
                  <div className="basis-full grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    <select
                      aria-label={`Condição aplicada por ${w.name || "esta arma"}`}
                      value={w.condition || ""}
                      onChange={(e) => handleWeaponChange(idx, "condition", e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-300"
                    >
                      <option value="">Sem condição</option>
                      {ALL_CONDITIONS.map((condition) => (
                        <option key={condition.name} value={condition.name}>
                          {condition.name}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <select
                        aria-label={`Dano elemental de ${w.name || "esta arma"}`}
                        value={w.elementalDamageType || ""}
                        onChange={(e) => {
                          handleWeaponChange(idx, "elementalDamageType", e.target.value);
                          if (e.target.value && !w.elementalDamageDice) {
                            handleWeaponChange(idx, "elementalDamageDice", "1d4");
                          }
                        }}
                        className="min-w-0 flex-1 bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-300"
                      >
                        <option value="">Sem dano elemental</option>
                        {ELEMENTAL_DAMAGE_TYPES.map((damageType) => (
                          <option key={damageType.id} value={damageType.id}>
                            {damageType.name}
                          </option>
                        ))}
                      </select>
                      {w.elementalDamageType && (
                        <input
                          type="text"
                          aria-label={`Dados de dano elemental de ${w.name || "esta arma"}`}
                          placeholder="1d4"
                          value={w.elementalDamageDice || ""}
                          onChange={(e) => handleWeaponChange(idx, "elementalDamageDice", e.target.value)}
                          className="w-20 bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-center font-mono text-zinc-200"
                        />
                      )}
                    </div>
                    <div className="flex gap-2">
                      <select
                        aria-label={`Buff aplicado por ${w.name || "esta arma"}`}
                        value={w.buffEffectId || ""}
                        onChange={(e) => handleWeaponChange(idx, "buffEffectId", e.target.value)}
                        className="min-w-0 flex-1 bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-300"
                      >
                        <option value="">Sem buff</option>
                        {WEAPON_BUFFS.map((effect) => (
                          <option key={effect.id} value={effect.id}>
                            {effect.name}
                          </option>
                        ))}
                      </select>
                      {w.buffEffectId && (
                        <select
                          aria-label={`Quem recebe o buff de ${w.name || "esta arma"}`}
                          value={w.buffTarget || "attacker"}
                          onChange={(e) => handleWeaponChange(idx, "buffTarget", e.target.value)}
                          className="w-28 bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-300"
                        >
                          <option value="attacker">Atacante</option>
                          <option value="target">Alvo</option>
                        </select>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 5. Habilidades & Magias */}
          <div className={`bg-zinc-950/60 p-4 rounded-xl space-y-3 ${isMonster ? "border border-amber-950/40" : "border border-purple-950/40"}`}>
            <div className="flex flex-wrap justify-between items-center gap-2">
              <span
                className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${isMonster ? "text-amber-400" : "text-purple-400"}`}
              >
                <i className={`fa-solid ${isMonster ? "fa-bolt" : "fa-wand-magic-sparkles"}`}></i>
                {isMonster ? "5. Habilidades do Monstro" : "5. Habilidades & Magias"}
              </span>
              <div className="flex items-center gap-2">
                {!isMonster && (
                  <select
                    onChange={(e) => {
                      if (!e.target.value) return;
                      const preset = compendiumSpells.find((s) => s.name === e.target.value);
                      if (preset) {
                        handleAddSpell({
                          name: preset.name,
                          spellType: preset.spellType || "damage",
                          hitBonus: preset.hitBonus || 0,
                          dice: preset.dice || "1d20",
                          baseDamage: preset.baseDamage || 0,
                          cost: preset.cost ?? 1,
                          condition: preset.condition || "",
                          attr: normalizePrimaryAttribute(preset.attr, "INT"),
                        });
                      }
                      e.target.value = "";
                    }}
                    className="text-xs bg-zinc-900 border border-zinc-800 text-purple-300 rounded-lg px-2.5 py-1 focus:outline-none"
                  >
                    <option value="">+ Adicionar Habilidade do Livro...</option>
                    {compendiumSpells.map((s, idx) => (
                      <option key={idx} value={s.name}>
                        {s.name} ({s.cost} PF - {s.dice})
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() =>
                    handleAddSpell(
                      isMonster ? { name: "", spellType: "damage", hitBonus: 0, dice: "1d6", baseDamage: 0, cost: 0, condition: "" } : undefined,
                    )
                  }
                  className={`text-xs font-bold px-2.5 py-1 rounded-lg transition ${
                    isMonster
                      ? "bg-amber-950 hover:bg-amber-900 text-amber-300 border border-amber-800/60"
                      : "bg-purple-950 hover:bg-purple-900 text-purple-300 border border-purple-800/60"
                  }`}
                >
                  <i className="fa-solid fa-plus me-1"></i> Nova Habilidade
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {formData.spells.map((s, idx) => (
                <div key={idx} className="bg-zinc-900 p-2.5 rounded-xl border border-zinc-800 flex flex-wrap items-center gap-2 text-xs">
                  <div className="flex-1 min-w-[140px]">
                    <input
                      type="text"
                      placeholder="Nome da Habilidade"
                      value={s.name}
                      onChange={(e) => handleSpellChange(idx, "name", e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                    />
                  </div>
                  {!isMonster && (
                    <div className="w-20">
                      <input
                        type="number"
                        min="0"
                        placeholder="Custo PF"
                        value={s.cost}
                        onChange={(e) => handleSpellChange(idx, "cost", parseInt(e.target.value) || 0)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-purple-400 font-bold text-center"
                        title="Custo em Pontos de Foco (PF)"
                      />
                    </div>
                  )}
                  <div className="w-24">
                    <input
                      type="text"
                      placeholder="Dado (1d20)"
                      value={s.dice}
                      onChange={(e) => handleSpellChange(idx, "dice", e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 font-mono text-center text-zinc-200"
                    />
                  </div>
                  <div className="w-24">
                    <select
                      value={s.spellType || "damage"}
                      onChange={(e) => handleSpellChange(idx, "spellType", e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-zinc-300"
                    >
                      <option value="damage">Dano</option>
                      <option value="heal">Cura</option>
                      <option value="buff">Suporte</option>
                    </select>
                  </div>
                  <div className="w-32">
                    <label htmlFor={`spell-attribute-${idx}`} className="sr-only">
                      Atributo principal de {s.name || `habilidade ${idx + 1}`}
                    </label>
                    <select
                      id={`spell-attribute-${idx}`}
                      value={normalizePrimaryAttribute(s.attr)}
                      onChange={(e) => handleSpellChange(idx, "attr", e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-zinc-300"
                    >
                      {PRIMARY_ATTRIBUTE_OPTIONS.map((attribute) => (
                        <option key={attribute.id} value={attribute.id}>
                          {attribute.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveSpell(idx)}
                    className="text-zinc-500 hover:text-red-400 p-1"
                    title="Remover Habilidade"
                  >
                    <i className="fa-solid fa-trash"></i>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 6. ITENS CONSUMÍVEIS */}
          {!isMonster && (
            <div className="bg-zinc-950/60 p-4 rounded-xl border border-emerald-950/40 space-y-3">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                  <i className="fa-solid fa-flask"></i> 6. Itens Consumíveis (Inventário)
                </span>
                <div className="flex items-center gap-2">
                  <select
                    onChange={(e) => {
                      if (!e.target.value) return;
                      const preset = compendiumConsumables.find((c) => (c.nome || c.name) === e.target.value);
                      if (preset) {
                        handleAddConsumable({
                          name: preset.nome || preset.name,
                          quantity: preset.limiteCarga || preset.quantidade || 1,
                          effectType: preset.tipoEfeito || preset.effectType || "heal",
                          value: preset.valor || preset.value || "50",
                          conditionTarget: preset.condicaoAlvo || preset.conditionTarget || "",
                        });
                      }
                      e.target.value = "";
                    }}
                    className="text-xs bg-zinc-900 border border-zinc-800 text-emerald-300 rounded-lg px-2.5 py-1 focus:outline-none"
                  >
                    <option value="">+ Adicionar Consumível do Livro...</option>
                    {compendiumConsumables.map((c, idx) => (
                      <option key={idx} value={c.nome || c.name}>
                        {c.nome || c.name} ({c.preco || c.price || ""} | Carga: {c.limiteCarga || c.quantity || 1})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleAddConsumable()}
                    className="text-xs bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-800/60 font-bold px-2.5 py-1 rounded-lg transition"
                  >
                    <i className="fa-solid fa-plus me-1"></i> Novo Item
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {formData.consumables.map((c, idx) => (
                  <div key={idx} className="bg-zinc-900 p-2.5 rounded-xl border border-zinc-800 flex flex-wrap items-center gap-2 text-xs">
                    <div className="flex-1 min-w-[140px]">
                      <input
                        type="text"
                        placeholder="Nome do Item"
                        value={c.name}
                        onChange={(e) => handleConsumableChange(idx, "name", e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                      />
                    </div>
                    <div className="w-16">
                      <input
                        type="number"
                        min="1"
                        placeholder="Qtd"
                        value={c.quantity}
                        onChange={(e) => handleConsumableChange(idx, "quantity", parseInt(e.target.value) || 1)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-emerald-400 font-bold text-center"
                        title="Quantidade"
                      />
                    </div>
                    <div className="w-24">
                      <select
                        value={c.effectType || "heal"}
                        onChange={(e) => handleConsumableChange(idx, "effectType", e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-zinc-300"
                      >
                        <option value="heal">Cura PV</option>
                        <option value="mana">Restaura PF</option>
                        <option value="cure_condition">Cura Status</option>
                        <option value="buff">Bônus</option>
                      </select>
                    </div>
                    <div className="w-24">
                      <input
                        type="text"
                        placeholder="Valor (50 ou 1d8)"
                        value={c.value}
                        onChange={(e) => handleConsumableChange(idx, "value", e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-center text-zinc-200 font-mono"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveConsumable(idx)}
                      className="text-zinc-500 hover:text-red-400 p-1"
                      title="Remover Item"
                    >
                      <i className="fa-solid fa-trash"></i>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

            </>
          )}

          {/* 7. PASSIVAS & NOTAS */}
          {(!editingCharacter || activeEditTab === "efeitos") && (!isMonster || editingCharacter) && (
            <div className={`grid grid-cols-1 gap-4 ${isMonster ? "" : "md:grid-cols-2"}`}>
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-semibold text-zinc-300">
                    <i className="fa-solid fa-shield-halved text-emerald-400 me-1"></i> Habilidades Passivas (Raça, Classe & Divindade)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        passiveEffects: buildPassiveEffectList(prev.race, prev.characterClass, prev.god, prev.lineage),
                      }))
                    }
                    className="text-[10px] text-emerald-400 hover:text-emerald-300 underline"
                  >
                    Atualizar efeitos
                  </button>
                </div>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {(Array.isArray(formData.passiveEffects) ? formData.passiveEffects : []).map((passive, idx) => (
                    <div key={`${passive.source}-${passive.name}-${idx}`} className="bg-zinc-950 border border-zinc-800 rounded-lg p-2.5">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-bold text-zinc-200">{passive.name}</span>
                        <span className="text-[9px] uppercase tracking-wide text-emerald-400 bg-emerald-950/40 border border-emerald-900/50 px-1.5 py-0.5 rounded">
                          {passive.source}
                        </span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-zinc-400">{passive.effect}</p>
                    </div>
                  ))}
                  {(!Array.isArray(formData.passiveEffects) || formData.passiveEffects.length === 0) && (
                    <p className="text-xs text-zinc-500 italic">Nenhuma habilidade passiva definida.</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  <i className="fa-solid fa-book text-zinc-400 me-1"></i> Equipamentos / Moedas (EC) / Outras anotações
                </label>
                <textarea
                  rows={4}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Ex: Começa com 200 EC. Acessórios equipados, votos de honra..."
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 text-xs text-zinc-200 focus:border-red-600 focus:outline-none resize-none"
                ></textarea>
              </div>
            </div>
          )}

          {(!editingCharacter || activeEditTab === "lore") && (
          <section className="bg-zinc-950/60 p-4 rounded-xl space-y-3 border border-emerald-950/40">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              <i className="fa-solid fa-book-open me-1.5"></i>Lore do Personagem
            </h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {CHARACTER_LORE_FIELDS.map((field) => (
                <div key={field.key}>
                  <label
                    htmlFor={`character-${field.key}`}
                    className="mb-1 block text-[11px] font-semibold text-zinc-300"
                  >
                    {field.title}
                  </label>
                  <p className="mb-1.5 text-[10px] leading-relaxed text-zinc-500">{field.prompt}</p>
                  <textarea
                    id={`character-${field.key}`}
                    rows={4}
                    value={formData[field.key] || ""}
                    onChange={(e) => setFormData((previous) => ({
                      ...previous,
                      [field.key]: e.target.value,
                    }))}
                    className="w-full resize-y rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 text-xs text-zinc-200 focus:border-red-600 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </section>
          )}

          {/* Botões do Rodapé */}
          <div className="flex justify-end space-x-2 pt-4 border-t border-zinc-800 shrink-0">
            <button
              type="button"
              onClick={closeModal}
              className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold rounded-lg transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-6 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-lg shadow-lg shadow-red-950 transition active:scale-95"
            >
              Salvar Ficha no Grimório
            </button>
          </div>
        </form>

        {/* POPUP DE DESCRIÇÃO DA PERÍCIA (FECHA AO CLICAR FORA) */}
        {activeSkillModal && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-zinc-950/95 animate-fade-in"
            onClick={() => setActiveSkillModal(null)}
          >
            <div
              className="bg-zinc-900 border border-zinc-700 rounded-2xl p-5 max-w-md w-full shadow-2xl space-y-4 relative animate-scale-up"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Cabeçalho do Popup */}
              <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-red-950/60 border border-red-800/80 flex items-center justify-center text-red-400 shrink-0 shadow-inner">
                    <i className="fa-solid fa-graduation-cap text-base"></i>
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-zinc-100 flex items-center gap-2">
                      {activeSkillModal.name}
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                        {activeSkillModal.attr}
                      </span>
                    </h3>
                    <span className="text-[11px] text-zinc-400 flex items-center gap-1 mt-0.5">
                      <i className="fa-solid fa-circle-info text-cyan-400 text-[10px]"></i>
                      {activeSkillModal.trainedOnly ? "Somente Treinada" : "Perícia Geral (Qualquer um pode testar)"}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSkillModal(null)}
                  className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-zinc-800 transition text-sm"
                  title="Fechar"
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              </div>

              {/* Descrição Oficial */}
              <div className="space-y-1.5 text-xs">
                <span className="text-[10px] uppercase font-bold text-red-400 flex items-center gap-1 tracking-wider">
                  <i className="fa-solid fa-book-open text-xs"></i> Descrição Oficial do Livro
                </span>
                <p className="bg-zinc-950/80 p-3.5 rounded-xl border border-zinc-800 text-zinc-200 leading-relaxed text-xs">
                  {activeSkillModal.desc}
                </p>
              </div>

              {/* Informações mecânicas */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-zinc-950/60 p-2.5 rounded-xl border border-zinc-800">
                  <span className="text-zinc-500 block text-[10px] font-semibold">Atributo Base</span>
                  <strong className="text-amber-400 font-bold text-xs mt-0.5 block">
                    {activeSkillModal.attr === "FOR"
                      ? "Força (FOR)"
                      : activeSkillModal.attr === "AGI"
                        ? "Agilidade (AGI)"
                        : activeSkillModal.attr === "INT"
                          ? "Intelecto (INT)"
                          : activeSkillModal.attr === "VIG"
                            ? "Vigor (VIG)"
                            : "Presença (PRE)"}
                  </strong>
                </div>
                <div className="bg-zinc-950/60 p-2.5 rounded-xl border border-zinc-800">
                  <span className="text-zinc-500 block text-[10px] font-semibold">Bônus de Treinamento</span>
                  <strong className="text-emerald-400 font-bold text-xs mt-0.5 block">
                    {`${SKILL_TRAINING_TIERS[getSkillTrainingKey(formData, activeSkillModal.id)].label} (+${SKILL_TRAINING_TIERS[getSkillTrainingKey(formData, activeSkillModal.id)].bonus}) no teste de D20`}
                  </strong>
                </div>
              </div>

              <div className="pt-2 flex justify-between items-center border-t border-zinc-800 gap-2">
                <div className="flex flex-1 items-center gap-2 text-[11px] text-zinc-400">
                  <span>Nível:</span>
                  <button
                    type="button"
                    onClick={() => handleAdjustSkillTraining(activeSkillModal.id, -1)}
                    disabled={activeSkillTrainingIndex === 0}
                    aria-label={`Diminuir nível de ${activeSkillModal.name}`}
                    className="h-7 w-7 rounded border border-zinc-700 bg-zinc-900 text-sm font-bold text-zinc-200 transition hover:border-red-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    -
                  </button>
                  <strong className="min-w-28 text-center text-xs text-red-300">
                    {activeSkillTraining.label} (+{activeSkillTraining.bonus})
                  </strong>
                  <button
                    type="button"
                    onClick={() => handleAdjustSkillTraining(activeSkillModal.id, 1)}
                    disabled={activeSkillTrainingIndex === SKILL_TRAINING_LEVEL_KEYS.length - 1}
                    aria-label={`Aumentar nível de ${activeSkillModal.name}`}
                    className="h-7 w-7 rounded border border-zinc-700 bg-zinc-900 text-sm font-bold text-zinc-200 transition hover:border-red-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveSkillModal(null)}
                  className="text-xs text-zinc-300 hover:text-white px-3.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 transition font-medium"
                >
                  Fechar (Esc)
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
