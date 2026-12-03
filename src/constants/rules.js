// =======================================================
// REGRAS & DADOS OFICIAIS DEFINITIVOS: ECOS DE GAIA v2.0
// Baseado no Livro Oficial de Regras Definitivo
// =======================================================

// -------------------------------------------------------
// 1. RAÇAS DE GAIA (Capítulo 3)
// -------------------------------------------------------
export const ECOS_RACES = [
  {
    id: "Humano",
    name: "Humano",
    description: "A raça mais versátil e adaptável de Gaia. Concede +1 em um atributo à sua escolha, sem sofrer penalidades inatas de atributo.",
    attrModifiers: { for: 0, agi: 0, int: 0, vig: 0, pre: 0 },
    bonusDescription: "+1 em um atributo à sua escolha",
    defenseBonus: 0,
    initBonus: 0,
    movementBonus: 0,
    traits: [
      {
        name: "Adaptação Rápida (Passivo)",
        effect: "+2 em testes de perícia relacionados à adaptação ambiental, aprendizado ou integração social.",
      },
      {
        name: "Determinação Humana (1x por descanso longo)",
        effect:
          "Ao ser afetado por uma condição negativa (como Atordoado, Lento ou Exausto), pode usar sua Reação para encerrar imediatamente essa condição.",
      },
      {
        name: "Corpo Mortal (Limitação)",
        effect:
          "Sofre -2 em testes de Vigor contra perigos ambientais e toxinas, e -2 em testes de Percepção em penumbra ou escuridão sem fonte de luz artificial.",
      },
    ],
  },
  {
    id: "Argoniano",
    name: "Argoniano",
    description: "Humanoides reptilianos e dracônicos de escamas espessas, disciplina militar, tenacidade física e orgulho inabalável.",
    attrModifiers: { for: 1, agi: -2, int: 0, vig: 1, pre: 0 },
    bonusDescription: "+1 Vigor, +1 Força, -2 Agilidade",
    defenseBonus: 2,
    initBonus: 0,
    movementBonus: 0,
    traits: [
      {
        name: "Couraça Escamosa (Passivo)",
        effect: "+2 permanente na Defesa (CA).",
      },
      {
        name: "Resistência Ancestral (Passivo)",
        effect: "Reduz em -2 qualquer dano recebido de Fogo ou Veneno.",
      },
      {
        name: "Orgulho Dracônico & Fisiologia Rígida (Limitação)",
        effect: "Penalidade de movimento em espaços muito apertados e recebe +2 de dano adicional vindo de magias ou efeitos de Gelo e Frio intenso.",
      },
    ],
  },
  {
    id: "Creimire",
    name: "Creimire",
    description: "Humanoides roedores esguios e adaptáveis, famosos por agilidade, inteligência pragmática e incrível sobrevivência.",
    attrModifiers: { for: -1, agi: 1, int: 1, vig: -1, pre: 0 },
    bonusDescription: "+1 Inteligência, +1 Agilidade, -1 Vigor, -1 Força",
    defenseBonus: 0,
    initBonus: 0,
    movementBonus: 0,
    traits: [
      {
        name: "Habitante do Subsolo (Passivo)",
        effect:
          "Enxerga na penumbra, ignora penalidades de movimento em espaços apertados e recebe +2 em testes voltados para Furtividade, Infiltração e Sobrevivência Urbana.",
      },
      {
        name: "Resistência a Toxinas (Passivo)",
        effect: "+2 em testes de resistência contra Doenças e Venenos.",
      },
      {
        name: "Fragilidade Física & Instinto de Presa (Limitação)",
        effect:
          "+2 de dano adicional ao ser atingido por acertos críticos ou armas de porte Pesado; -2 em testes de Vontade para resistir à condição Amedrontado contra predadores ou criaturas de grande porte.",
      },
    ],
  },
  {
    id: "Felaris",
    name: "Felaris",
    description: "Humanoides felinos conhecidos por sua graça extraordinária, mobilidade fluida e profunda conexão com os ambientes selvagens de Ecos de Gaia.",
    attrModifiers: { for: -2, agi: 1, int: 0, vig: 0, pre: 1 },
    bonusDescription: "+1 Agilidade, +1 Presença, -2 Força",
    defenseBonus: 0,
    initBonus: 0,
    movementBonus: 0,
    traits: [
      {
        name: "Visão Felina (Passivo)",
        effect: "Enxerga com clareza absoluta em ambientes de baixa luminosidade e escuridão, ignorando penalidades de visão noturna.",
      },
      {
        name: "Graça Predatória (Passivo)",
        effect:
          "Garras retráteis causam 1d4 de dano cortante em ataques desarmados e recebem um bônus de +2 em testes de perícia voltados para Furtividade, Acrobacia, Escalada e Rastreamento.",
      },
      {
        name: "Fisiologia Sensível (Limitação)",
        effect:
          "Sofre -2 em testes de Vigor contra frio intenso (recebendo +2 de dano adicional de fontes de dano de Gelo) e sofre -2 em testes de Vontade para resistir a provocações, ilusões ou distrações emocionais durante o combate.",
      },
    ],
  },
  {
    id: "Genome",
    name: "Genome",
    description: "Humanoides místicos criados artificialmente com pele coberta de glifos arcanos e cauda preênsil.",
    attrModifiers: { for: -2, agi: 0, int: 1, vig: 0, pre: 1 },
    bonusDescription: "+1 Inteligência, +1 Presença, -2 Força",
    defenseBonus: 0,
    initBonus: 0,
    movementBonus: 0,
    traits: [
      {
        name: "Ressonância Arcana (Passivo)",
        effect: "Recupera 1 PF durante descansos curtos e recebe +2 no dano de feitiços ou magias elementais.",
      },
      {
        name: "Vínculo Rúnico (Passivo)",
        effect: "+2 em testes de perícia voltados para Conhecimento Arcano (Arcanismo), Investigação e Identificação de Artefatos.",
      },
      {
        name: "Mente Instável & Alienação (Limitação)",
        effect:
          "Desvantagem em testes de resistência contra magias de charme ou controle mental; desconforto e penalidades sociais ao interagir com raças naturais em ambientes urbanos.",
      },
    ],
  },
  {
    id: "Rakshasa",
    name: "Rakshasa",
    description: "Seres nobres com aparência de tigres humanoides, mestres das artes arcanas, diplomacia e presença magnética.",
    attrModifiers: { for: -1, agi: 1, int: 0, vig: -1, pre: 1 },
    bonusDescription: "+1 Presença, +1 Agilidade, -1 Força, -1 Vigor",
    defenseBonus: 1,
    initBonus: 2,
    movementBonus: 0,
    traits: [
      {
        name: "Presença Magnética (Passivo)",
        effect: "+2 em testes voltados para Persuasão, Enganação e Intimidação.",
      },
      {
        name: "Reflexos Predatórios (Passivo)",
        effect: "+1 permanente na Defesa (CA) e +2 em testes de Iniciativa no início de um confronto.",
      },
      {
        name: "Orgulho Desmedido & Ambição (Limitação)",
        effect:
          "-2 em testes ao prestar ou receber ações cooperativas nas quais não exerça a liderança; -2 em testes de Vontade contra provocações ao seu orgulho.",
      },
    ],
  },
  {
    id: "Varg",
    name: "Varg",
    description: "Humanoides lupinos imponentes que combinam força bruta, astúcia predatória e lealdade de matilha inquebrável.",
    attrModifiers: { for: 1, agi: 0, int: -1, vig: 1, pre: -1 },
    bonusDescription: "+1 Força, +1 Vigor, -1 Presença, -1 Inteligência",
    defenseBonus: 0,
    initBonus: 0,
    movementBonus: 0,
    traits: [
      {
        name: "Sentidos de Alcateia (Passivo)",
        effect: "Olfato e audição extraordinários, visão na penumbra; +2 em testes de Percepção e Rastreamento.",
      },
      {
        name: "Foco Predatório (Passivo)",
        effect: "+2 nas rolagens de dano físico contra alvos que já tenham sofrido dano na mesma rodada.",
      },
      {
        name: "Instinto Solitário & Impulso de Combate (Limitação)",
        effect:
          "-2 em testes para realizar ou receber ações cooperativas; sofre -2 em testes de Vontade para realizar ações não ofensivas ou recuar com inimigo no alcance.",
      },
    ],
  },
  {
    id: "Vultrani",
    name: "Vultrani",
    description: "Humanoides vulpinos astutos e esbeltos, de agilidade extraordinária, percepção afiada e elegância de movimentos.",
    attrModifiers: { for: 0, agi: 1, int: 0, vig: -2, pre: 1 },
    bonusDescription: "+1 Agilidade, +1 Presença, -2 Vigor",
    defenseBonus: 0,
    initBonus: 0,
    movementBonus: 2,
    traits: [
      {
        name: "Instinto Vulpino (Passivo)",
        effect: "+2 em testes de perícia voltados para Percepção, Furtividade e Reflexos.",
      },
      {
        name: "Mobilidade Fluida (Passivo)",
        effect: "Ignora penalidades de movimento impostas por terrenos difíceis e recebe +2 metros em seu Deslocamento base.",
      },
      {
        name: "Fisiologia Frágil & Vaidade (Limitação)",
        effect:
          "+2 de dano adicional ao sofrer ataques contundentes ou armas de porte Pesado; -2 em testes de Vontade contra provocações e manipulações morais.",
      },
    ],
  },
];

// Opções de bônus do Humano (+1 em um atributo à sua escolha)
export const HUMAN_BONUS_CHOICES = [
  { id: "for", label: "+1 em Força (FOR)", mods: { for: 1, agi: 0, int: 0, vig: 0, pre: 0 } },
  { id: "agi", label: "+1 em Agilidade (AGI)", mods: { for: 0, agi: 1, int: 0, vig: 0, pre: 0 } },
  { id: "int", label: "+1 em Intelecto (INT)", mods: { for: 0, agi: 0, int: 1, vig: 0, pre: 0 } },
  { id: "vig", label: "+1 em Vigor (VIG)", mods: { for: 0, agi: 0, int: 0, vig: 1, pre: 0 } },
  { id: "pre", label: "+1 em Presença (PRE)", mods: { for: 0, agi: 0, int: 0, vig: 0, pre: 1 } },
];

// -------------------------------------------------------
// 2. CLASSES & LINHAGENS (Capítulo 2)
// -------------------------------------------------------
export const ECOS_CLASSES = {
  Combatente: {
    name: "Combatente",
    basePv: 20,
    basePf: 3,
    baseHumanidade: 20, // Livro p. 9: 20 Pontos de Humanidade
    defenseBonus: 2, // Livro p. 9: +2 permanente na Defesa
    damageBonus: 2, // Livro p. 9: +2 no dano de todos os seus ataques físicos
    formulaPv: "20 + Vigor",
    formulaPf: "3 + Presença",
    description:
      "Pilar de força, resiliência física e presença na linha de frente. Recebe permanentemente +2 na Defesa e +2 no dano de todos os seus ataques físicos.",
    lineages: {
      Guerreiro: {
        name: "Guerreiro",
        mainAttrs: ["Força", "Vigor"],
        description: "Especialista absoluto no combate corpo a corpo, absorção de impacto e controle de linha.",
        skills: [
          {
            name: "Mestre em Armas (Passivo)",
            type: "Passivo",
            cost: "0 PF",
            effect: "Proficiente no uso de qualquer tipo de arma física, manejando equipamentos leves ou pesados sem sofrer penalidades.",
          },
          {
            name: "Investida de Ruptura (1 PF)",
            type: "Ativo",
            cost: "1 PF",
            effect:
              "Avança até 3m contra um alvo. Causa 1d6 contundente e força teste de Força (DT 10 + FOR do Guerreiro); falha: Deslocamento pela metade na próxima rodada e -2 na Defesa até o início do seu próximo turno.",
          },
          {
            name: "Quebra-Armadura (2 PF)",
            type: "Ativo",
            cost: "2 PF",
            effect:
              "Golpe focado em articulações/placas (DT 15). Causa 1d10 de dano físico e reduz a Defesa do alvo em -3 até o final da cena (não acumulativo).",
          },
          {
            name: "Impacto Limite (3 PF)",
            type: "Ativo",
            cost: "3 PF",
            effect:
              "Salto e golpe vertical: 2d8 físico (+ dano base da arma). Se o alvo estiver com <50% PV, causa +1d8 e força teste de Vigor (DT 10 + FOR Guerreiro) ou fica Atordoado por 1 rodada.",
          },
        ],
      },
      Bárbaro: {
        name: "Bárbaro",
        mainAttrs: ["Força", "Vigor"],
        description: "Guerreiro feroz e impetuoso, canaliza fúria avassaladora e resiste a castigos brutais.",
        skills: [
          {
            name: "Resistência Natural (Passivo)",
            type: "Passivo",
            cost: "0 PF",
            effect: "Corpo calejado: recebe um bônus permanente de +2 em seus Pontos de Vida (PV) máximos por Nível.",
          },
          {
            name: "Fúria (2 PF)",
            type: "Ativo",
            cost: "2 PF",
            effect:
              "Transe sanguinário por 3 rodadas: +3 nas rolagens de dano corpo a corpo e Resistência 2 a dano físico (reduz em 2 todo dano físico sofrido). Sem inimigo no alcance de movimento no início do turno, deve passar em teste de Vontade (DT 12) ou ataca a criatura viva mais próxima. Não pode conjurar magias, usar itens ou Desengajar.",
          },
          {
            name: "Golpe Sanguinário (2 PF)",
            type: "Ativo",
            cost: "2 PF",
            effect:
              "Causa 1d10 de dano físico. Se estiver com menos de 50% dos PV máximos, aumenta para 2d10 e recupera metade do dano total causado em PV.",
          },
          {
            name: "Massacre Descontrolado (3 PF)",
            type: "Ativo",
            cost: "3 PF",
            effect:
              "Varrimento circular em todas as criaturas a até 2m: causa 2d8 físico (+ dano da arma) e força teste de Força (DT 10 + FOR Bárbaro); falha: empurrados 2m e Atordoados por 1 rodada.",
          },
        ],
      },
      Lutador: {
        name: "Lutador",
        mainAttrs: ["Força", "Agilidade"],
        description: "Mestre das artes marciais e combate desarmado, canaliza energia interna em golpes rápidos.",
        skills: [
          {
            name: "Punho de Ferro (Passivo)",
            type: "Passivo",
            cost: "0 PF",
            effect: "Ataques desarmados causam 1d8 de dano base e contam como armas físicas. Recebe +2 na Defesa enquanto desarmado.",
          },
          {
            name: "Ataque Rápido (1 PF)",
            type: "Ativo",
            cost: "1 PF",
            effect:
              "Desfere sequência fluida e veloz de golpes: causa dano desarmado base + 1d6 de dano contundente e permite reposicionar-se até 2 metros sem provocar Ataques de Oportunidade.",
          },
          {
            name: "Impacto Energizado (2 PF)",
            type: "Ativo",
            cost: "2 PF",
            effect: "Golpe místico: causa 1d10 de dano de energia e força o alvo a teste de Vigor (DT 10); falha: Atordoado por 1 rodada.",
          },
          {
            name: "Onda de Choque (3 PF)",
            type: "Ativo",
            cost: "3 PF",
            effect:
              "Onda de energia azul-brilhante até 6m: 2d10 de dano de energia e força teste de Força (DT 10 + FOR Lutador) ou empurrado 2m e sem Reações até seu próximo turno.",
          },
        ],
      },
    },
  },
  Especialista: {
    name: "Especialista",
    basePv: 16,
    basePf: 4,
    baseHumanidade: 20, // Livro p. 13: 20 Pontos de Humanidade
    extraTrainedSkills: 4, // Livro p. 13: pode escolher 4 perícias treinadas adicionais na criação
    formulaPv: "16 + Vigor",
    formulaPf: "4 + Presença",
    description: "Mestre da precisão, mobilidade e uso estratégico de perícias. Pode escolher 4 perícias treinadas adicionais na criação (total 6).",
    lineages: {
      Espadachim: {
        name: "Espadachim",
        mainAttrs: ["Agilidade", "Força"],
        description: "Duelista refinado de rapieira ou katana, desarmando as defesas do oponente golpe a golpe.",
        skills: [
          {
            name: "Marca da Lâmina (Passivo)",
            type: "Passivo",
            cost: "0 PF",
            effect:
              "A cada golpe bem-sucedido na cena contra o mesmo alvo, acumula marca de precisão. Cada marca reduz a Defesa do alvo em -1 (máx -4).",
          },
          {
            name: "Golpe Enfraquecedor (1 PF)",
            type: "Ativo",
            cost: "1 PF",
            effect: "Ataque em pontos nervosos: causa 1d6 perfurante e aplica -2 nos testes de ataque e dano do alvo por 2 rodadas.",
          },
          {
            name: "Postura de Saque: Iaijutsu (2 PF)",
            type: "Ativo",
            cost: "2 PF",
            effect:
              "O Espadachim alinha sua postura e canaliza sua energia em um corte fulminante de saque rápido. O ataque causa 1d10 de dano cortante e força o alvo a realizar um teste de resistência de Agilidade (DT 10 + Agilidade do Espadachim), em caso de falha, o inimigo tem sua arma desarmada ou sofre redução de metade do seu Deslocamento por 2 rodadas.",
          },
          {
            name: "Corte Decisivo (3 PF)",
            type: "Ativo",
            cost: "3 PF",
            effect:
              "Causa 2d6 cortante ou perfurante. Consome todas as Marcas da Lâmina ativas causando +1d6 de dano por marca consumida e deixa o alvo Vulnerável por 1 rodada (+2 em ataques de aliados contra ele).",
          },
        ],
      },
      Assassino: {
        name: "Assassino",
        mainAttrs: ["Agilidade", "Intelecto"],
        description: "Mestre do combate furtivo, infiltração silenciosa e emboscadas com eliminação cirúrgica.",
        skills: [
          {
            name: "Empunhadura Dupla (Passivo)",
            type: "Passivo",
            cost: "0 PF",
            effect: "Perito no uso simultâneo de duas armas leves sem sofrer penalidades de manuseio na mão secundária.",
          },
          {
            name: "Ataque Furtivo (1 PF)",
            type: "Ativo",
            cost: "1 PF",
            effect: "Ao atingir alvo desprevenido, surpreso ou flanqueado por aliado, causa +1d6 de dano adicional na rolagem.",
          },
          {
            name: "Camuflagem Sombria (1 PF)",
            type: "Ativo",
            cost: "1 PF",
            effect: "Permite realizar teste de Furtividade para se esconder em penumbra ou escuridão mesmo sob observação direta.",
          },
          {
            name: "Fumaça Encobridora (2 PF)",
            type: "Ativo",
            cost: "2 PF",
            effect:
              "Nuvem de fumaça de 3m de raio por 2 rodadas: inimigos sofrem -2 em testes de ataque; Assassino ganha +2 em Furtividade e move sem Ataques de Oportunidade.",
          },
          {
            name: "Execução Precisa (3 PF)",
            type: "Ativo",
            cost: "3 PF",
            effect:
              "Contra alvo Vulnerável: causa 2d8 perfurante e rola os dados de dano duas vezes escolhendo o maior resultado. Se o alvo for um lacaio de nível inferior com menos de 50% dos PV máximos, é eliminado instantaneamente.",
          },
        ],
      },
      Arqueiro: {
        name: "Arqueiro",
        mainAttrs: ["Agilidade", "Presença"],
        description: "Atirador de precisão milimétrica, controle de terreno e disparos elementais a longa distância.",
        skills: [
          {
            name: "Olhos de Águia (Passivo)",
            type: "Passivo",
            cost: "0 PF",
            effect: "Enxerga o dobro da distância padrão e não sofre penalidades de precisão em disparos a longa distância.",
          },
          {
            name: "Disparo Preciso (1 PF)",
            type: "Ativo",
            cost: "1 PF",
            effect: "+2 no teste de ataque à distância e causa 1d6 de dano perfurante.",
          },
          {
            name: "Rajada de Energia (2 PF)",
            type: "Ativo",
            cost: "2 PF",
            effect:
              "Imbui flecha com energia elemental causando +1d8 de dano. Fogo: Queimando no início do próximo turno; Gelo: metade do Deslocamento por 1 rodada; Eletricidade: -2 no próximo ataque do alvo.",
          },
          {
            name: "Chuva de Flechas (3 PF)",
            type: "Ativo",
            cost: "3 PF",
            effect:
              "Área de 3m de raio a até 12m: causa 2d8 perfurante em todos os inimigos e força teste de Agilidade (DT 10 + AGI Arqueiro) ou têm Deslocamento reduzido à metade por 1 rodada.",
          },
        ],
      },
    },
  },
  Místico: {
    name: "Místico",
    basePv: 12,
    basePf: 5,
    baseHumanidade: 15, // Livro p. 17: 15 Pontos de Humanidade
    canForceMagic: true, // Pode sacrificar Humanidade para Forçar Magia (+1 dado de dano ou cura)
    formulaPv: "12 + Vigor",
    formulaPf: "5 + Presença",
    description:
      "Canalizador das forças arcanas e divinas de Gaia. Inicia com 15 de Humanidade e não a consome no uso comum, podendo sacrificá-la para Forçar Magia (+1 dado de dano/cura).",
    lineages: {
      Feiticeiro: {
        name: "Feiticeiro",
        mainAttrs: ["Intelecto", "Presença"],
        description: "Manipulador arcano e elemental, empunhando cajados ou lâminas leves para canalizar feitiços devastadores.",
        skills: [
          {
            name: "Magia de Combate (Passivo)",
            type: "Passivo",
            cost: "0 PF",
            effect:
              "Proficiente no manejo de armas leves de curto alcance. Ao conjurar feitiços com lâmina em vez de cajado místico, causa apenas metade do dano da magia.",
          },
          {
            name: "Magia Inata (0 PF - 1x por descanso longo)",
            type: "Ativo",
            cost: "0 PF",
            effect: "1x por descanso longo: canaliza sua reserva mística profunda para conjurar 1 feitiço conhecido sem consumir Pontos de Foco.",
          },
          {
            name: "Magias Arcanas (1 PF)",
            type: "Ativo",
            cost: "1 PF",
            effect: "Descarga de força mística (fogo, raio ou gelo) a até 6m ou imbuída na arma: causa 1d12 de dano arcano.",
          },
          {
            name: "Moldar Elemento (2 PF)",
            type: "Ativo",
            cost: "2 PF",
            effect: "Conjura elemento escolhido (fogo, gelo ou raio permanente) em sua arma ou ataque místico: causa 2d8 de dano elemental.",
          },
          {
            name: "Afinidade Elemental (3 PF)",
            type: "Ativo",
            cost: "3 PF",
            effect: "Explosão massiva em área de 3m: todos os alvos sofrem 2d12 de dano elemental.",
          },
        ],
      },
      Clérigo: {
        name: "Clérigo",
        mainAttrs: ["Presença", "Intelecto"],
        description: "Guardião da fé e canal divino em Gaia, equilibrando restauração sagrada com milagres e bênçãos protetoras.",
        skills: [
          {
            name: "Canalização Divina (Passivo)",
            type: "Passivo",
            cost: "0 PF",
            effect: "Com cajado sagrado canaliza 100% da cura. Com arma de curto alcance, a energia dispersa e restaura apenas metade da cura total.",
          },
          {
            name: "Cura Divina (1 PF)",
            type: "Ativo",
            cost: "1 PF",
            effect: "Bênção sobre si ou aliado a até 5m: restaura 1d12 Pontos de Vida (PV).",
          },
          {
            name: "Toque Purificador (0 PF - 1x por descanso longo)",
            type: "Ativo",
            cost: "0 PF",
            effect: "Remove 1 condição de status negativo simples ativa no alvo adjacente e restaura imediatamente 1 PF a ele.",
          },
          {
            name: "Bênção Coletiva (0 PF)",
            type: "Ativo",
            cost: "0 PF",
            effect:
              "Prece expansiva para todos os aliados a até 6m: rola 2d12 PV de cura base e cada aliado recupera metade do valor obtido (sujeito à Canalização Divina).",
          },
          {
            name: "Força do Além (2 PF)",
            type: "Ativo",
            cost: "2 PF",
            effect: "Proteção divina sobre um aliado: concede +5 na Defesa (CA) por 2 turnos.",
          },
          {
            name: "Chama Sagrada (2 PF)",
            type: "Ativo",
            cost: "2 PF",
            effect: "Coluna de luz radiante sobre inimigo: causa 2d20 de dano sagrado (dobrado contra mortos-vivos e criaturas das trevas).",
          },
        ],
      },
      Druida: {
        name: "Druida",
        mainAttrs: ["Intelecto", "Agilidade"],
        description: "Guardião primordial conectado aos espíritos da floresta, fauna, flora e metamorfose em bestas ancestrais.",
        skills: [
          {
            name: "Comunhão Selvagem [Magias da Natureza] (Passivo)",
            type: "Passivo",
            cost: "0 PF",
            effect:
              "Ligação espiritual inata com seres vivos: comunica-se com animais, compreende comportamentos e orienta o grupo rastreando ameaças.",
          },
          {
            name: "Canalização da Natureza (Passivo)",
            type: "Passivo",
            cost: "0 PF",
            effect:
              "Com cajado natural canaliza 100% da eficácia. Com arma de curto alcance, aplica apenas metade (50%) do dano ou efeito místico total.",
          },
          {
            name: "Toxina da Terra (1 PF)",
            type: "Ativo",
            cost: "1 PF",
            effect:
              "Infunde arma ou lança projétil a até 6m: causa 1d12 de dano de natureza e aplica uma condição de status negativo simples aleatório por 2 rodadas.",
          },
          {
            name: "Equilíbrio Primordial (2 PF)",
            type: "Ativo",
            cost: "2 PF",
            effect:
              "Altera os fluxos da natureza contra alvo a até 6m por 2 rodadas: Fortalecer (+5 na Defesa e +5 no dano a um aliado) OU Enfraquecer (-5 na Defesa e -5 no dano a um inimigo).",
          },
          {
            name: "Forma Selvagem (3 PF - 1x por descanso longo)",
            type: "Ativo",
            cost: "3 PF",
            effect:
              "Metamorfoseia-se em besta ancestral até o fim da cena ou até seus 10 PV temporários chegarem a 0: recebe +3 na Defesa e ataques corpo a corpo causam 2d12 de dano físico (aplicando toxinas a cada acerto). Também pode assumir formas de animais pequenos sem receber os bônus de combate.",
          },
        ],
      },
    },
  },
};

// -------------------------------------------------------
// 3. DEUSES & DIVINDADES DO PANTEÃO (Capítulo 5)
// -------------------------------------------------------
export const ECOS_GODS = [
  {
    id: "nenhum",
    name: "Nenhum / Agnóstico",
    title: "Sem devoção divina",
    blessing: "Nenhum bônus divino.",
    burden: "Nenhum fardo divino.",
  },
  {
    id: "ifrit",
    name: "Ifrit",
    title: "Deus do Fogo",
    blessing: "+2 de dano no primeiro ataque ou feitiço que acertar em cada rodada.",
    burden: "-2 em testes para resistir a provocações ou manter o controle emocional diante de conflitos.",
  },
  {
    id: "ramuh",
    name: "Ramuh",
    title: "Deus do Trovão",
    blessing: "+2 em testes de Iniciativa e Intuição.",
    burden: "-2 em testes de Enganação, devido à conexão com a verdade inflexível.",
  },
  {
    id: "shiva",
    name: "Shiva",
    title: "Deusa do Gelo",
    blessing: "+2 em testes de resistência mental (Vontade) contra medo ou ilusões.",
    burden: "-2 em testes de Empatia e interações sociais calorosas.",
  },
  {
    id: "titan",
    name: "Titan",
    title: "Deus da Terra",
    blessing: "+2 em testes de resistência física (Vigor).",
    burden: "-2 em testes de Iniciativa, devido à movimentação pesada e ponderada.",
  },
  {
    id: "anima",
    name: "Anima",
    title: "Deusa da Morte",
    blessing: "+2 em testes de perícia voltados para Furtividade e Ocultação.",
    burden: "-2 em testes de Persuasão com pessoas comuns, devido à aura inquietante.",
  },
  {
    id: "leviathan",
    name: "Leviathan",
    title: "Deusa dos Mares",
    blessing: "+2 em testes de Acrobacia, Esquiva e Natação.",
    burden: "-2 em testes para manter a concentração ou paciência em tarefas longas e repetitivas.",
  },
  {
    id: "bahamut",
    name: "Bahamut",
    title: "Deus da Guerra",
    blessing: "+2 nos testes de ataque contra o inimigo de maior ameaça (chefe) e +2 em testes de Intimidação e Comando.",
    burden: "-2 em testes para recuar, fugir ou realizar manobras evasivas.",
  },
  {
    id: "phoenix",
    name: "Phoenix",
    title: "Deusa da Ressurreição",
    blessing: "+2 PV adicionais em qualquer magia, habilidade ou item de cura aplicados por você ou em você.",
    burden: "Pode optar por sacrificar até 5 PV próprios para transferir instantaneamente como cura/escudo para um aliado a até 6m.",
  },
];

export function buildPermanentPassiveEffects(raceId, className, lineageId, godId) {
  const effects = [];
  const race = ECOS_RACES.find((item) => item.id === raceId);
  if (race) {
    (race.traits || [])
      .filter((trait) => /passivo/i.test(trait.name))
      .forEach((trait) => effects.push({
        source: "Raça",
        sourceName: race.name,
        name: trait.name,
        effect: trait.effect,
      }));
  }

  const characterClass = ECOS_CLASSES[className];
  if (characterClass) {
    if (!characterClass.defenseBonus && !characterClass.damageBonus) {
      effects.push({
        source: "Classe",
        sourceName: characterClass.name,
        name: "Pilar da classe",
        effect: characterClass.description,
      });
    }
    if (characterClass.defenseBonus) {
      effects.push({
        source: "Classe",
        sourceName: characterClass.name,
        name: "Bônus da classe",
        effect: `+${characterClass.defenseBonus} permanente na Defesa.`,
      });
    }
    if (characterClass.damageBonus) {
      effects.push({
        source: "Classe",
        sourceName: characterClass.name,
        name: "Pilar de força",
        effect: `+${characterClass.damageBonus} no dano de todos os ataques físicos.`,
      });
    }

    const lineage = characterClass.lineages?.[lineageId];
    (lineage?.skills || [])
      .filter((skill) => skill.type === "Passivo" || /passivo/i.test(skill.name))
      .forEach((skill) => effects.push({
        source: "Classe",
        sourceName: lineage.name,
        name: skill.name,
        effect: skill.effect,
      }));
  }

  const god = ECOS_GODS.find((item) => item.id === godId);
  if (god && god.id !== "nenhum") {
    effects.push({
      source: "Divindade",
      sourceName: god.name,
      name: `Bênção de ${god.name}`,
      effect: god.blessing,
    });
    if (god.burden) {
      effects.push({
        source: "Divindade",
        sourceName: god.name,
        name: `Fardo de ${god.name}`,
        effect: god.burden,
      });
    }
  }

  return effects;
}

// -------------------------------------------------------
// 4. ARMADURAS CORPORAIS (Capítulo 6 - pág. 38-39)
// -------------------------------------------------------
export const ECOS_ARMORS = [
  {
    id: "none",
    name: "Sem Armadura (+0 DEF)",
    bonusCa: 0,
    description: "Sem traje corporal equipado.",
  },
  {
    id: "light",
    name: "Armadura Leve (+5 DEF)",
    bonusCa: 5,
    requirementMode: "all",
    strengthRequirement: 0,
    vigorRequirement: 0,
    agilityDefenseCap: null,
    movementPenalty: 0,
    skillPenalties: {},
    description: "Túnicas reforçadas, couro leve ou vestes místicas. Requer FOR 0 e VIG 0; soma toda a AGI à Defesa, sem penalidade de movimento, Furtividade ou Acrobacia, e permite todas as Reações Defensivas.",
  },
  {
    id: "medium",
    name: "Armadura Média (+10 DEF)",
    bonusCa: 10,
    requirementMode: "any",
    strengthRequirement: 1,
    vigorRequirement: 2,
    agilityDefenseCap: 2,
    movementPenalty: 1.5,
    skillPenalties: { furtividade: -2, acrobacia: -2 },
    description: "Gibões de couro batido, cotas de malha parciais ou peitorais de liga metálica. Requer FOR 1 ou VIG 2; limita a AGI na Defesa a +2, reduz o Deslocamento em 1,5 m, impõe -2 em Furtividade e Acrobacia, e limita o bônus de Reflexos ao Esquivar a +5. Sem requisito: Deslocamento -3 m e condição Sobrecarregado (-2 em rolagens físicas).",
  },
  {
    id: "heavy",
    name: "Armadura Pesada (+15 DEF)",
    bonusCa: 15,
    requirementMode: "all",
    strengthRequirement: 2,
    vigorRequirement: 2,
    agilityDefenseCap: 0,
    movementPenalty: 3,
    skillPenalties: { furtividade: -5, acrobacia: -5, atletismo: -5 },
    physicalResistance: 3,
    canDodge: false,
    description: "Placas completas de metal ou armaduras industriais. Requer FOR 2 e VIG 2; não soma AGI à Defesa, reduz o Deslocamento em 3 m, impõe -5 em Furtividade, Acrobacia e Atletismo (natação e saltos), proíbe Esquivar e concede RD 3 contra dano físico cortante, de impacto ou perfurante. Sem requisito: Deslocamento pela metade, não pode correr e fica Vulnerável (-2 DEF; sem Reações).",
  },
];

export function getArmorRules(armorId = "none", attributes = {}) {
  const armor = ECOS_ARMORS.find((item) => item.id === armorId) || ECOS_ARMORS[0];
  const strength = Number(attributes.for ?? attributes.str ?? 0);
  const vigor = Number(attributes.vig ?? attributes.con ?? 0);
  const strengthMet = strength >= (armor.strengthRequirement ?? 0);
  const vigorMet = vigor >= (armor.vigorRequirement ?? 0);
  const meetsRequirements = armor.requirementMode === "any"
    ? strengthMet || vigorMet
    : strengthMet && vigorMet;

  return {
    ...armor,
    meetsRequirements,
    overloaded: armor.id === "medium" && !meetsRequirements,
    vulnerable: armor.id === "heavy" && !meetsRequirements,
    movementPenalty: armor.id === "medium" && !meetsRequirements
      ? 3
      : (armor.movementPenalty || 0),
    movementMultiplier: armor.id === "heavy" && !meetsRequirements ? 0.5 : 1,
    canReact: !(armor.id === "heavy" && !meetsRequirements),
    canDodge: armor.id !== "heavy",
    physicalResistance: armor.physicalResistance || 0,
  };
}

// -------------------------------------------------------
// 5. LISTA GERAL DE PERÍCIAS (Capítulo 4 - pág. 29-32)
// -------------------------------------------------------
export const ECOS_SKILLS = [
  {
    id: "acrobacia",
    name: "Acrobacia",
    attr: "AGI",
    trainedOnly: false,
    desc: "Equilíbrio em superfícies estreitas, saltos, amortecimento de quedas, esquiva e contorcionismo.",
  },
  {
    id: "adestramento",
    name: "Adestramento",
    attr: "PRE",
    trainedOnly: true,
    desc: "Comandar, acalmar, treinar e manejar animais selvagens ou domésticos.",
  },
  {
    id: "alquimia",
    name: "Alquimia & Herborismo",
    attr: "INT",
    trainedOnly: true,
    desc: "Preparação de poções, venenos, óleos inflamáveis, compostos químicos e remédios.",
  },
  {
    id: "arcanismo",
    name: "Arcanismo",
    attr: "INT",
    trainedOnly: true,
    desc: "Identificação de feitiços, runas, itens mágicos, energia arcana e planos de existência.",
  },
  {
    id: "artes",
    name: "Artes & Atuação",
    attr: "PRE",
    trainedOnly: false,
    desc: "Interpretação de disfarces sociais, performance musical, canto e entretenimento.",
  },
  {
    id: "atletismo",
    name: "Atletismo",
    attr: "FOR",
    trainedOnly: false,
    desc: "Corridas de velocidade, escalada de superfícies íngremes, natação contra correntezas e saltos.",
  },
  {
    id: "ciencia",
    name: "Ciência & Mecânica",
    attr: "INT",
    trainedOnly: true,
    desc: "Engenharia, arquitetura, reparo e criação de máquinas, engenhocas e análise estrutural.",
  },
  {
    id: "diplomacia",
    name: "Diplomacia",
    attr: "PRE",
    trainedOnly: false,
    desc: "Persuasão, acordos comerciais, negociação de paz, etiqueta e resolução pacífica de conflitos.",
  },
  {
    id: "enganacao",
    name: "Enganação",
    attr: "PRE",
    trainedOnly: false,
    desc: "Mentiras, manipulação, dissimulação, falsos pretextos e ventriloquismo.",
  },
  {
    id: "forca_bruta",
    name: "Força Bruta",
    attr: "FOR",
    trainedOnly: false,
    desc: "Erguer e carregar pesos colossais, arrastar obstáculos, quebrar objetos e arrombar portas à pancada.",
  },
  {
    id: "fortitude",
    name: "Fortitude",
    attr: "VIG",
    trainedOnly: false,
    desc: "Resistência orgânica contra venenos, doenças, exaustão, temperaturas extremas e dor física.",
  },
  {
    id: "furtividade",
    name: "Furtividade",
    attr: "AGI",
    trainedOnly: false,
    desc: "Mover-se silenciosamente, esconder-se nas sombras e aproximações indetectáveis.",
  },
  {
    id: "historia",
    name: "História & Culturas",
    attr: "INT",
    trainedOnly: false,
    desc: "Conhecimento sobre eventos históricos, lendas, tradições religiosas, leis e geopolítica.",
  },
  {
    id: "intimidacao_fisica",
    name: "Intimidação Física",
    attr: "FOR",
    trainedOnly: false,
    desc: "Coagir e amedrontar alvos utilizando porte muscular, postura ameaçadora ou destruição física.",
  },
  {
    id: "intimidacao_social",
    name: "Intimidação Social",
    attr: "PRE",
    trainedOnly: false,
    desc: "Ameaças verbais, imposição de autoridade, pressão política, chantagem e tortura psicológica.",
  },
  {
    id: "intuicao",
    name: "Intuição",
    attr: "PRE",
    trainedOnly: false,
    desc: "Sentir segundas intenções, notar microexpressões, detectar mentiras e pressentimentos.",
  },
  {
    id: "investigacao",
    name: "Investigação",
    attr: "INT",
    trainedOnly: false,
    desc: "Encontrar pistas ocultas, decifrar códigos, análise dedutiva e busca minuciosa em cenas de crime.",
  },
  {
    id: "ladinagem",
    name: "Ladinagem",
    attr: "AGI",
    trainedOnly: false,
    desc: "Mãos leves, abrir fechaduras com gazuas, desarmar armadilhas e sabotar mecanismos.",
  },
  {
    id: "luta",
    name: "Luta",
    attr: "FOR",
    trainedOnly: false,
    desc: "Combate corpo a corpo desarmado, briga de rua e manejo de armas brancas (espadas, machados, martelos, lanças).",
  },
  {
    id: "medicina",
    name: "Medicina",
    attr: "INT",
    trainedOnly: false,
    desc: "Primeiros socorros, anatomia, diagnóstico de enfermidades, tratamento e estabilização de feridos.",
  },
  {
    id: "montaria",
    name: "Montaria & Pilotagem",
    attr: "AGI",
    trainedOnly: true,
    desc: "Condução de montarias em combate, controle de carruagens, embarcações e veículos.",
  },
  {
    id: "ocultismo",
    name: "Ocultismo & Monstros",
    attr: "INT",
    trainedOnly: true,
    desc: "Estudo de criaturas, mortos-vivos, seres místicos, fraquezas, hábitos e folclore sombrio.",
  },
  {
    id: "percepcao",
    name: "Percepção",
    attr: "PRE",
    trainedOnly: false,
    desc: "Uso dos sentidos para notar detalhes discretos, ouvir ruídos baixos, evitar surpresas e rastrear.",
  },
  {
    id: "pontaria",
    name: "Pontaria",
    attr: "AGI",
    trainedOnly: false,
    desc: "Precisão com armas de disparo à distância (arcos, bestas) e armas de arremesso (facas, machados).",
  },
  {
    id: "reflexos",
    name: "Reflexos",
    attr: "AGI",
    trainedOnly: false,
    desc: "Reação rápida corporal para esquivar de ataques, desviar de armadilhas e mitigar danos em área.",
  },
  {
    id: "sobrevivencia",
    name: "Sobrevivência",
    attr: "VIG",
    trainedOnly: false,
    desc: "Guiar no ermo, construir abrigos de emergência, caçar, encontrar água potável e orientação natural.",
  },
  {
    id: "tecnologia",
    name: "Tecnologia",
    attr: "INT",
    trainedOnly: true,
    desc: "Sistemas digitais/computacionais, programação, hacking, análise de dados e circuitos eletrônicos.",
  },
  {
    id: "trabalho_pesado",
    name: "Trabalho Pesado",
    attr: "FOR",
    trainedOnly: false,
    desc: "Tarefas físicas contínuas e exaustivas: operar armas de cerco, remar forte, maquinário pesado.",
  },
  {
    id: "vontade",
    name: "Vontade",
    attr: "PRE",
    trainedOnly: false,
    desc: "Resistência mental contra medo, paralisia, hipnose, ilusões e controle místico da mente.",
  },
];

export const SKILL_TRAINING_TIERS = {
  nao_treinado: { label: "Não-Treinado", bonus: 0 },
  novato: { label: "Novato", bonus: 2 },
  treinado: { label: "Treinado", bonus: 5 },
  veterano: { label: "Veterano", bonus: 10 },
  expert: { label: "Expert", bonus: 15 },
};

export function getSkillTrainingKey(character, skillId) {
  const skillTraining = character?.skillTraining;
  if (
    skillTraining
    && typeof skillTraining === "object"
    && !Array.isArray(skillTraining)
    && Object.prototype.hasOwnProperty.call(skillTraining, skillId)
  ) {
    return Object.prototype.hasOwnProperty.call(SKILL_TRAINING_TIERS, skillTraining[skillId])
      ? skillTraining[skillId]
      : "nao_treinado";
  }

  return Array.isArray(character?.trainedSkills) && character.trainedSkills.includes(skillId)
    ? "treinado"
    : "nao_treinado";
}

export function getSkillTrainingBonus(character, skillId) {
  return SKILL_TRAINING_TIERS[getSkillTrainingKey(character, skillId)].bonus;
}

export function isSkillTrained(character, skillId) {
  return getSkillTrainingKey(character, skillId) !== "nao_treinado";
}

// -------------------------------------------------------
// 6. FUNÇÕES DE CÁLCULO OFICIAIS DEFINITIVAS
// -------------------------------------------------------

/**
 * Retorna os modificadores de atributo raciais.
 * Para humanos, aplica o atributo escolhido (+1 em 1 atributo).
 */
export function getRacialModifiers(raceId, humanBonusAttr = "for") {
  if (raceId === "Humano") {
    const mods = { for: 0, agi: 0, int: 0, vig: 0, pre: 0 };
    if (mods[humanBonusAttr] !== undefined) {
      mods[humanBonusAttr] = 1;
    } else {
      mods.for = 1;
    }
    return mods;
  }
  const race = ECOS_RACES.find((r) => r.id === raceId);
  return race?.attrModifiers || { for: 0, agi: 0, int: 0, vig: 0, pre: 0 };
}

/**
 * Soma os atributos base (0 a 5) aos modificadores raciais; o total pode chegar a -1.
 */
export function calculateFinalAttributes(baseAttributes = {}, raceId = "Humano", humanBonusAttr = "for") {
  const mods = getRacialModifiers(raceId, humanBonusAttr);
  const keys = ["for", "agi", "int", "vig", "pre"];
  const finalAttrs = {};
  for (const k of keys) {
    const parsedBase = parseInt(baseAttributes[k]);
    const base = Number.isNaN(parsedBase) ? 1 : Math.max(0, Math.min(5, parsedBase));
    const mod = mods[k] ?? 0;
    finalAttrs[k] = Math.max(-1, Math.min(5, base + mod));
  }
  return finalAttrs;
}

/**
 * Pontos de Vida (PV) - Livro p. 6 & 9:
 * Inicial = Classe + Vigor (VIG).
 * Combatente: 20 + VIG
 * Especialista: 16 + VIG
 * Místico: 12 + VIG
 */
export function calculateEcosMaxPv(characterClass, vig = 0, bonus = 0) {
  const cls = ECOS_CLASSES[characterClass];
  const base = cls ? cls.basePv : 20;
  return Math.max(1, base + (parseInt(vig) || 0) + (parseInt(bonus) || 0));
}

/**
 * Pontos de Foco (PF) - Livro p. 7 & 9:
 * Combatente: 3 + Presença
 * Especialista: 4 + Presença
 * Místico: 5 + Presença
 */
export function calculateEcosMaxPf(characterClass, pre = 0, bonus = 0) {
  const cls = ECOS_CLASSES[characterClass];
  const base = cls ? cls.basePf : 3;
  return Math.max(0, base + (parseInt(pre) || 0) + (parseInt(bonus) || 0));
}

/**
 * Humanidade Inicial - Livro p. 8, 9, 13, 17:
 * Combatente: 20
 * Especialista: 20
 * Místico: 15
 */
export function calculateEcosHumanity(characterClass) {
  return characterClass === "Místico" ? 15 : 20;
}

/**
 * Defesa (DEF):
 * Base 5 + armadura + Agilidade permitida pela categoria + bônus de classe/raça e outros.
 */
export function calculateEcosDefense(
  armorBonus = 0,
  agi = 0,
  raceId = "",
  characterClass = "",
  bonus = 0,
  armorId = "none",
  attributes = {}
) {
  const armor = getArmorRules(armorId, attributes);
  const agilityBonus = armor.agilityDefenseCap === null || armor.agilityDefenseCap === undefined
    ? (parseInt(agi) || 0)
    : Math.min(parseInt(agi) || 0, armor.agilityDefenseCap);
  let total = 5 + (parseInt(armorBonus) || 0) + agilityBonus + (parseInt(bonus) || 0);
  if (characterClass === "Combatente") total += 2; // Combatente: +2 permanente na Defesa (p. 9)
  if (raceId === "Argoniano") total += 2; // Couraça Escamosa: +2 na Defesa (p. 23)
  if (raceId === "Rakshasa") total += 1; // Reflexos Predatórios: +1 na Defesa (p. 26)
  if (armor.vulnerable) total -= 2;
  return Math.max(5, total);
}

/**
 * Deslocamento:
 * Base 6 metros + Agilidade e bônus raciais, ajustados pela armadura corporal.
 * Vultrani recebe +2 metros de bônus base (Mobilidade Fluida p. 28).
 */
export function calculateEcosMovement(agi = 0, raceId = "", bonus = 0, armorId = "none", attributes = {}) {
  let total = 6 + (parseInt(agi) || 0) + (parseInt(bonus) || 0);
  if (raceId === "Vultrani") total += 2; // Mobilidade Fluida
  const armor = getArmorRules(armorId, attributes);
  total = (total - armor.movementPenalty) * armor.movementMultiplier;
  return Math.max(1, total);
}

export function getArmorAdjustedStats(character) {
  const attributes = character.attributes || {};
  const agility = attributes.agi ?? attributes.des ?? 0;
  const characterClass = character.type === "Monstro" ? "" : character.characterClass;
  const armor = ECOS_ARMORS.find((item) => item.id === character.armor);
  const armorId = armor?.id || "none";
  const calculatedDefense = calculateEcosDefense(
    armor?.bonusCa || 0,
    agility,
    character.race,
    characterClass,
    0,
    armorId,
    attributes
  );
  const previousDefenseFormula = 5
    + (armor?.bonusCa || 0)
    + agility
    + (characterClass === "Combatente" ? 2 : 0)
    + (character.race === "Argoniano" ? 2 : character.race === "Rakshasa" ? 1 : 0);
  const calculatedMovement = calculateEcosMovement(agility, character.race, 0, armorId, attributes);
  const previousMovementFormula = 6 + agility + (character.race === "Vultrani" ? 2 : 0);

  return {
    defense: character.armorRulesVersion === 2
      ? (character.defense ?? calculatedDefense)
      : (character.defense ?? previousDefenseFormula) + calculatedDefense - previousDefenseFormula,
    movement: character.armorRulesVersion === 2
      ? (character.movement ?? calculatedMovement)
      : (character.movement ?? previousMovementFormula) + calculatedMovement - previousMovementFormula,
  };
}

/**
 * Bônus de Iniciativa - Livro p. 42, 26, 33, 34:
 * 1d20 + Agilidade (AGI).
 * Rakshasa recebe +2 em testes de Iniciativa (p. 26).
 * Devoção a Ramuh: +2 em Iniciativa (p. 33).
 * Devoção a Titan: -2 em Iniciativa (p. 34).
 */
export function calculateEcosInitBonus(agi = 0, raceId = "", godId = "", bonus = 0) {
  let total = (parseInt(agi) || 0) + (parseInt(bonus) || 0);
  if (raceId === "Rakshasa") total += 2;
  if (godId === "ramuh") total += 2;
  if (godId === "titan") total -= 2;
  return total;
}
