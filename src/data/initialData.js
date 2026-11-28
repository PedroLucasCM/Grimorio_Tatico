export function generateId() {
  return 'id_' + Math.random().toString(36).substr(2, 9);
}

export function getInitialCharacters() {
  return [
    {
      id: generateId(),
      name: 'Eldrin',
      type: 'Jogador',
      race: 'Humano',
      humanBonusAttr: 'for',
      characterClass: 'Combatente',
      lineage: 'Guerreiro',
      god: 'bahamut',
      armor: 'medium', // Armadura Média (+10 DEF)
      description: 'Guerreiro humano destemido, devoto de Bahamut, leal aos seus companheiros.',
      hpMax: 22, // 20 + VIG (2)
      hpCurrent: 22,
      resourceMax: 4, // 3 + PRE (1)
      resourceCurrent: 4,
      humanityMax: 20, // Combatente = 20 Humanidade
      humanityCurrent: 20,
      defense: 18, // 5 base + 10 armadura média + 1 AGI + 2 Combatente
      movement: 7, // 6 + AGI (1)
      initBonus: 1, // AGI (1)
      baseAttributes: { for: 2, agi: 1, int: 1, vig: 2, pre: 1 },
      attributes: { for: 3, agi: 1, int: 1, vig: 2, pre: 1 },
      trainedSkills: ['luta', 'atletismo'],
      weapons: [
        { name: 'Espada Bastarda', hitBonus: 0, dice: '1d8', baseDamage: 0, type: 'cortante', attr: 'FOR', skill: 'Luta' },
        { name: 'Adaga', hitBonus: 0, dice: '1d4', baseDamage: 0, type: 'perfurante', attr: 'AGI', skill: 'Luta' }
      ],
      spells: [],
      consumables: [
        { name: 'Primeiros Socorros', quantity: 3, effectType: 'heal', value: '2d8', conditionTarget: 'Sangramento' },
        { name: 'Poção', quantity: 2, effectType: 'heal', value: '50', conditionTarget: '' }
      ],
      skills: 'Investida de Ruptura (1 PF)\nQuebra-Armadura (2 PF)\nImpacto Limite (3 PF)',
      notes: 'Armadura Média (Cota de Malha +10 CA). 200 EC na algibeira.'
    },
    {
      id: generateId(),
      name: 'Lyra das Sombras',
      type: 'Jogador',
      race: 'Felaris',
      humanBonusAttr: 'for',
      characterClass: 'Especialista',
      lineage: 'Espadachim',
      god: 'leviathan',
      armor: 'light', // Armadura Leve (+5 DEF)
      description: 'Duelista felina ágil de reflexos apurados e domínio da rapieira.',
      hpMax: 17, // 16 + VIG (1)
      hpCurrent: 17,
      resourceMax: 6, // 4 + PRE (2)
      resourceCurrent: 6,
      humanityMax: 20, // Especialista = 20 Humanidade
      humanityCurrent: 20,
      defense: 13, // 5 base + 5 armadura leve + 3 AGI
      movement: 9, // 6 + AGI (3)
      initBonus: 3, // AGI (3)
      baseAttributes: { for: 3, agi: 2, int: 1, vig: 1, pre: 1 },
      attributes: { for: 1, agi: 3, int: 1, vig: 1, pre: 2 },
      trainedSkills: ['acrobacia', 'furtividade', 'luta', 'pontaria', 'ladinagem', 'percepcao'],
      weapons: [
        { name: 'Rapieira', hitBonus: 0, dice: '1d6', baseDamage: 0, type: 'perfurante', attr: 'AGI', skill: 'Luta' },
        { name: 'Arco', hitBonus: 0, dice: '1d6', baseDamage: 0, type: 'perfurante', attr: 'AGI', skill: 'Pontaria' }
      ],
      spells: [],
      consumables: [
        { name: 'Poção', quantity: 2, effectType: 'heal', value: '50', conditionTarget: '' },
        { name: 'Fonte de Agilidade', quantity: 1, effectType: 'buff', value: '+2m / +2 AGI', conditionTarget: '' }
      ],
      skills: 'Golpe Enfraquecedor (1 PF)\nPostura de Saque: Iaijutsu (2 PF)\nCorte Decisivo (3 PF)',
      notes: 'Devota de Leviathan (+2 Acrobacia e Esquiva). Armadura Leve de couro batido. 200 EC.'
    },
    {
      id: generateId(),
      name: 'Mestre Aldous',
      type: 'Jogador',
      race: 'Genome',
      humanBonusAttr: 'for',
      characterClass: 'Místico',
      lineage: 'Feiticeiro',
      god: 'ramuh',
      armor: 'none', // Sem Armadura (+0 DEF)
      description: 'Sábio místico artificial com glifos rúnicos e domínio das artes elementais.',
      hpMax: 13, // 12 + VIG (1)
      hpCurrent: 13,
      resourceMax: 8, // 5 + PRE (3)
      resourceCurrent: 8,
      humanityMax: 15, // Místico = 15 Humanidade
      humanityCurrent: 15,
      defense: 6, // 5 base + 0 armadura + 1 AGI
      movement: 7, // 6 + AGI (1)
      initBonus: 3, // AGI (1) + Ramuh (+2)
      baseAttributes: { for: 2, agi: 1, int: 2, vig: 1, pre: 2 },
      attributes: { for: 0, agi: 1, int: 3, vig: 1, pre: 3 },
      trainedSkills: ['arcanismo', 'ocultismo'],
      weapons: [
        { name: 'Cajado Arcano', hitBonus: 0, dice: '1d2', baseDamage: 0, type: 'contundente', attr: 'INT', skill: 'Luta' }
      ],
      spells: [
        { name: 'Magias Arcanas', spellType: 'damage', hitBonus: 0, dice: '1d12', baseDamage: 0, cost: 1, condition: '' },
        { name: 'Moldar Elemento', spellType: 'damage', hitBonus: 0, dice: '2d8', baseDamage: 0, cost: 2, condition: '' }
      ],
      consumables: [
        { name: 'Éter', quantity: 1, effectType: 'mana', value: '5', conditionTarget: '' },
        { name: 'Antídoto', quantity: 2, effectType: 'cure_condition', value: '0', conditionTarget: 'Veneno' }
      ],
      skills: 'Magia Inata (1x por descanso longo)\nForçar Magia: sacrifique 1 ponto de Humanidade para adicionar 1 dado de dano ou cura.',
      notes: 'Devoto de Ramuh (+2 Iniciativa e Intuição). 200 EC.'
    }
  ];
}
