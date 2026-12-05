import * as ecosGaiaRules from '../constants/rules.js';
import * as tormenta20PlayerSheet from './tormenta20/player-sheet.js';

export const DEFAULT_SYSTEM_ID = 'ecos_gaia';

export const GAME_SYSTEMS = [
  {
    id: 'ecos_gaia',
    name: 'Ecos de Gaia',
    version: '2.0',
    available: true,
    rules: ecosGaiaRules,
  },
  {
    id: 'dnd_5e',
    name: 'D&D',
    version: 'Edição a definir',
    available: false,
    rules: null,
  },
  {
    id: 'tormenta20',
    name: 'Tormenta20',
    version: 'Jogo do Ano 1.3',
    available: true,
    rules: null,
    playerSheet: tormenta20PlayerSheet,
  },
];

export function getGameSystem(systemId) {
  return GAME_SYSTEMS.find((system) => system.id === systemId) || null;
}
