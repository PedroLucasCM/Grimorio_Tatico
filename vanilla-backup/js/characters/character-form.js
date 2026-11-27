import { state, saveData, generateId, ALL_CONDITIONS } from '../state.js';
import { showToast, escapeHtml } from '../ui.js';
import { renderAll } from '../main.js';
import { loadWeaponPresets } from './compendium.js';

/**
 * =========================================================================
 * FORMULÁRIO E MODAL DE PERSONAGENS (CRIAÇÃO / EDIÇÃO)
 * =========================================================================
 * Gerencia o ciclo de vida do modal, a inserção e remoção dinâmica de
 * campos para armas, magias e consumíveis, e a persistência dos dados.
 */

/**
 * Adiciona uma linha de arma dinâmica no container do modal.
 */
export function addWeaponField(weapon = { name: '', hitBonus: 0, dice: '1d8', baseDamage: 0 }) {
  const container = document.getElementById('weapons-container');
  if (!container) return;
  const id = 'weapon_' + Math.random().toString(36).substr(2, 7);

  const row = document.createElement('div');
  row.className = "weapon-row grid grid-cols-12 gap-2 items-center bg-zinc-950/80 p-2 rounded-lg border border-zinc-800";
  row.id = id;

  row.innerHTML = `
    <div class="col-span-12 sm:col-span-4">
      <input type="text" placeholder="Nome (ex: Espada Longa)" value="${escapeHtml(weapon.name)}" class="weapon-name w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-xs text-zinc-100 focus:border-red-600 focus:outline-none" />
    </div>
    <div class="col-span-4 sm:col-span-2">
      <input type="number" placeholder="Acerto (+)" value="${weapon.hitBonus ?? 0}" title="Bônus de Acerto" class="weapon-hit w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-xs text-center font-bold text-blue-400 focus:border-red-600 focus:outline-none" />
    </div>
    <div class="col-span-4 sm:col-span-3">
      <input type="text" placeholder="Dado (1d8)" value="${escapeHtml(weapon.dice || '1d8')}" title="Dado de Dano (ex: 1d6, 1d8, 2d6)" class="weapon-dice w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-xs text-center font-mono text-red-400 focus:border-red-600 focus:outline-none" />
    </div>
    <div class="col-span-3 sm:col-span-2">
      <input type="number" placeholder="Dano Base" value="${weapon.baseDamage ?? 0}" title="Dano Fixo Adicional" class="weapon-base-dmg w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-xs text-center font-bold text-emerald-400 focus:border-red-600 focus:outline-none" />
    </div>
    <div class="col-span-1 text-right">
      <button type="button" onclick="document.getElementById('${id}').remove()" class="text-zinc-500 hover:text-red-400 text-xs p-1" title="Remover Arma"><i class="fa-solid fa-trash"></i></button>
    </div>
  `;

  container.appendChild(row);
}

/**
 * Adiciona uma linha de magia dinâmica no container do modal.
 */
export function addSpellField(spell = { name: '', spellType: 'damage', hitBonus: 0, dice: '2d8', baseDamage: 0, cost: 1, condition: '' }) {
  const container = document.getElementById('spells-container');
  if (!container) return;
  const id = 'spell_' + Math.random().toString(36).substr(2, 7);

  const row = document.createElement('div');
  row.className = "spell-row bg-zinc-950/80 p-2.5 rounded-lg border border-purple-950/60 hover:border-purple-800/80 transition space-y-2";
  row.id = id;

  row.innerHTML = `
    <div class="grid grid-cols-12 gap-2 items-center">
      <div class="col-span-12 sm:col-span-4">
        <input type="text" placeholder="Nome (ex: Chama Sagrada)" value="${escapeHtml(spell.name)}" class="spell-name w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-xs text-zinc-100 focus:border-purple-600 focus:outline-none font-semibold" />
      </div>
      <div class="col-span-6 sm:col-span-3">
        <select class="spell-type w-full bg-zinc-900 border border-zinc-800 rounded px-1.5 py-1 text-xs text-purple-300 focus:border-purple-600 focus:outline-none font-medium">
          <option value="damage" ${spell.spellType === 'damage' ? 'selected' : ''}>⚔️ Ataque/Dano</option>
          <option value="heal" ${spell.spellType === 'heal' ? 'selected' : ''}>✨ Cura PV</option>
          <option value="effect" ${spell.spellType === 'effect' ? 'selected' : ''}>🌀 Efeito/Buff</option>
        </select>
      </div>
      <div class="col-span-6 sm:col-span-2">
        <input type="text" placeholder="Dado (2d8)" value="${escapeHtml(spell.dice || '2d8')}" title="Dado de Efeito/Dano (ex: 2d8, 1d12)" class="spell-dice w-full bg-zinc-900 border border-zinc-800 rounded px-1.5 py-1 text-xs text-center font-mono text-purple-400 focus:border-purple-600 focus:outline-none" />
      </div>
      <div class="col-span-4 sm:col-span-1">
        <input type="number" placeholder="Bônus" value="${spell.baseDamage ?? 0}" title="Bônus Base Fixo (+)" class="spell-base-dmg w-full bg-zinc-900 border border-zinc-800 rounded px-1 py-1 text-xs text-center font-bold text-emerald-400 focus:border-purple-600 focus:outline-none" />
      </div>
      <div class="col-span-4 sm:col-span-1">
        <input type="number" placeholder="Acerto" value="${spell.hitBonus ?? 0}" title="Bônus de Acerto (+)" class="spell-hit w-full bg-zinc-900 border border-zinc-800 rounded px-1 py-1 text-xs text-center font-bold text-blue-400 focus:border-purple-600 focus:outline-none" />
      </div>
      <div class="col-span-4 sm:col-span-1 text-right flex items-center justify-end">
        <button type="button" onclick="document.getElementById('${id}').remove()" class="text-zinc-500 hover:text-red-400 text-xs p-1" title="Remover Magia"><i class="fa-solid fa-trash"></i></button>
      </div>
    </div>
    <div class="grid grid-cols-12 gap-2 items-center text-[11px] text-zinc-400 pt-1.5 border-t border-zinc-800/50">
      <div class="col-span-12 sm:col-span-5 flex items-center gap-1.5">
        <span class="text-purple-400 font-semibold shrink-0"><i class="fa-solid fa-sparkles"></i> Custo Magia:</span>
        <input type="number" min="0" value="${spell.cost ?? 1}" class="spell-cost w-14 bg-zinc-900 border border-zinc-800 rounded px-1.5 py-0.5 text-center text-xs text-zinc-100 font-bold" />
      </div>
      <div class="col-span-12 sm:col-span-7 flex items-center gap-1.5">
        <span class="text-zinc-400 shrink-0">Aplica Condição:</span>
        <select class="spell-condition w-full bg-zinc-900 border border-zinc-800 rounded px-1.5 py-0.5 text-xs text-zinc-300">
          <option value="">Nenhuma</option>
          ${ALL_CONDITIONS.map(c => `<option value="${c.name}" ${spell.condition === c.name ? 'selected' : ''}>${c.name}</option>`).join('')}
        </select>
      </div>
    </div>
  `;

  container.appendChild(row);
}

/**
 * Adiciona uma linha de consumível dinâmica no container do modal.
 */
export function addConsumableField(item = { name: '', quantity: 2, effectType: 'heal', value: '10', conditionTarget: '' }) {
  const container = document.getElementById('consumables-container');
  if (!container) return;
  const id = 'item_' + Math.random().toString(36).substr(2, 7);

  const row = document.createElement('div');
  row.className = "consumable-row bg-zinc-950/80 p-2.5 rounded-lg border border-emerald-950/60 hover:border-emerald-800/80 transition space-y-2";
  row.id = id;

  row.innerHTML = `
    <div class="grid grid-cols-12 gap-2 items-center">
      <div class="col-span-12 sm:col-span-4">
        <input type="text" placeholder="Nome (ex: Poção)" value="${escapeHtml(item.name)}" class="item-name w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-xs text-zinc-100 focus:border-emerald-600 focus:outline-none font-semibold" />
      </div>
      <div class="col-span-4 sm:col-span-2">
        <input type="number" min="0" placeholder="Qtd" value="${item.quantity ?? 1}" title="Quantidade de Carga/Estoque" class="item-qty w-full bg-zinc-900 border border-zinc-800 rounded px-1.5 py-1 text-xs text-center font-bold text-amber-400 focus:border-emerald-600 focus:outline-none" />
      </div>
      <div class="col-span-8 sm:col-span-3">
        <select class="item-type w-full bg-zinc-900 border border-zinc-800 rounded px-1.5 py-1 text-xs text-emerald-300 focus:border-emerald-600 focus:outline-none font-medium">
          <option value="heal" ${item.effectType === 'heal' ? 'selected' : ''}>💚 Cura PV</option>
          <option value="mana" ${item.effectType === 'mana' ? 'selected' : ''}>🔮 Restaura Magia</option>
          <option value="cure_condition" ${item.effectType === 'cure_condition' ? 'selected' : ''}>🛡️ Cura Status</option>
          <option value="elixir" ${item.effectType === 'elixir' ? 'selected' : ''}>🌟 Elixir / Tenda</option>
          <option value="damage" ${item.effectType === 'damage' ? 'selected' : ''}>💥 Dano / Ofensivo</option>
        </select>
      </div>
      <div class="col-span-10 sm:col-span-2">
        <input type="text" placeholder="Valor (10/1d8)" value="${escapeHtml(item.value || '10')}" title="Valor fixo ou dado (ex: 10, 70, 150, 1d8, 1, 3)" class="item-value w-full bg-zinc-900 border border-zinc-800 rounded px-1.5 py-1 text-xs text-center font-mono text-emerald-400 focus:border-emerald-600 focus:outline-none" />
      </div>
      <div class="col-span-2 sm:col-span-1 text-right flex items-center justify-end">
        <button type="button" onclick="document.getElementById('${id}').remove()" class="text-zinc-500 hover:text-red-400 text-xs p-1" title="Remover Consumível"><i class="fa-solid fa-trash"></i></button>
      </div>
    </div>
    <div class="grid grid-cols-12 gap-2 items-center text-[11px] text-zinc-400 pt-1.5 border-t border-zinc-800/50">
      <div class="col-span-12 flex items-center gap-1.5">
        <span class="text-zinc-400 shrink-0">Condição Tratada (se curar status):</span>
        <select class="item-condition w-full bg-zinc-900 border border-zinc-800 rounded px-1.5 py-0.5 text-xs text-zinc-300">
          <option value="">Nenhuma / Apenas Restauração</option>
          <option value="ALL" ${item.conditionTarget === 'ALL' ? 'selected' : ''}>🌟 Todos os Status Negativos (Tenda / Elixir)</option>
          ${ALL_CONDITIONS.map(c => `<option value="${c.name}" ${item.conditionTarget === c.name ? 'selected' : ''}>${c.name}</option>`).join('')}
        </select>
      </div>
    </div>
  `;

  container.appendChild(row);
}

/**
 * Abre o modal de criação ou edição de ficha de personagem.
 */
export function openCharModal(id = null) {
  const modal = document.getElementById('char-modal');
  const form = document.getElementById('char-form');
  const weaponsContainer = document.getElementById('weapons-container');
  const spellsContainer = document.getElementById('spells-container');
  const consumablesContainer = document.getElementById('consumables-container');

  loadWeaponPresets();
  if (!modal || !form) return;
  form.reset();
  if (weaponsContainer) weaponsContainer.innerHTML = '';
  if (spellsContainer) spellsContainer.innerHTML = '';
  if (consumablesContainer) consumablesContainer.innerHTML = '';

  if (id) {
    const char = state.characters.find(c => c.id === id);
    if (char) {
      document.getElementById('modal-title').innerText = "Editar Ficha de Personagem";
      document.getElementById('char-id').value = char.id;
      document.getElementById('form-name').value = char.name;
      document.getElementById('form-type').value = char.type;
      document.getElementById('form-class').value = char.characterClass;
      document.getElementById('form-description').value = char.description || char.notes || '';
      document.getElementById('form-hp-max').value = char.hpMax;
      document.getElementById('form-defense').value = char.defense ?? 0;
      document.getElementById('form-init-bonus').value = char.initBonus;
      document.getElementById('form-resource-max').value = char.resourceMax ?? 5;

      // 5 Atributos (com suporte a variações de nomenclatura)
      document.getElementById('form-attr-for').value = char.attributes?.for ?? 0;
      document.getElementById('form-attr-agi').value = char.attributes?.agi ?? char.attributes?.des ?? 0;
      document.getElementById('form-attr-int').value = char.attributes?.int ?? 0;
      document.getElementById('form-attr-vig').value = char.attributes?.vig ?? char.attributes?.con ?? 0;
      document.getElementById('form-attr-pre').value = char.attributes?.pre ?? char.attributes?.sab ?? 0;

      // Armas
      if (Array.isArray(char.weapons) && char.weapons.length > 0) {
        char.weapons.forEach(w => addWeaponField(w));
      } else {
        addWeaponField();
      }

      // Magias
      if (Array.isArray(char.spells) && char.spells.length > 0) {
        char.spells.forEach(s => addSpellField(s));
      } else if (typeof char.spells === 'string' && char.spells.trim() !== '') {
        addSpellField({ name: char.spells.trim(), spellType: 'damage', hitBonus: 0, dice: '2d8', baseDamage: 0, cost: 1, condition: '' });
      }

      // Consumíveis
      if (Array.isArray(char.consumables) && char.consumables.length > 0) {
        char.consumables.forEach(c => addConsumableField(c));
      }

      document.getElementById('form-skills').value = char.skills || '';
      document.getElementById('form-notes').value = char.notes || '';
    }
  } else {
    document.getElementById('modal-title').innerText = "Criar Ficha de Personagem";
    document.getElementById('char-id').value = '';
    document.getElementById('form-hp-max').value = 30;
    document.getElementById('form-defense').value = 12;
    document.getElementById('form-init-bonus').value = 0;
    document.getElementById('form-resource-max').value = 5;

    document.getElementById('form-attr-for').value = 5;
    document.getElementById('form-attr-agi').value = 5;
    document.getElementById('form-attr-int').value = 5;
    document.getElementById('form-attr-vig').value = 5;
    document.getElementById('form-attr-pre').value = 5;

    addWeaponField(); // Adiciona 1 campo de arma por padrão
  }

  modal.classList.remove('hidden');
}

/**
 * Fecha o modal de ficha.
 */
export function closeCharModal() {
  const modal = document.getElementById('char-modal');
  if (modal) modal.classList.add('hidden');
}

/**
 * Coleta os dados do formulário e salva a ficha no estado global.
 */
export function saveCharacter(e) {
  e.preventDefault();
  const id = document.getElementById('char-id').value;
  const name = document.getElementById('form-name').value.trim();
  const type = document.getElementById('form-type').value;
  const characterClass = document.getElementById('form-class').value.trim();
  const hpMax = parseInt(document.getElementById('form-hp-max').value) || 10;
  const defense = parseInt(document.getElementById('form-defense').value) || 10;
  const initBonus = parseInt(document.getElementById('form-init-bonus').value) || 0;
  const resourceMax = parseInt(document.getElementById('form-resource-max').value) || 0;

  const forVal = parseInt(document.getElementById('form-attr-for').value) || 0;
  const agiVal = parseInt(document.getElementById('form-attr-agi').value) || 0;
  const intVal = parseInt(document.getElementById('form-attr-int').value) || 0;
  const vigVal = parseInt(document.getElementById('form-attr-vig').value) || 0;
  const preVal = parseInt(document.getElementById('form-attr-pre').value) || 0;

  const attributes = {
    for: forVal,
    agi: agiVal,
    des: agiVal,
    int: intVal,
    vig: vigVal,
    con: vigVal,
    pre: preVal,
    sab: preVal
  };

  // Coleta Armas
  const weaponRows = document.querySelectorAll('.weapon-row');
  const weapons = [];
  weaponRows.forEach(row => {
    const wName = row.querySelector('.weapon-name').value.trim();
    if (wName) {
      weapons.push({
        name: wName,
        hitBonus: parseInt(row.querySelector('.weapon-hit').value) || 0,
        dice: row.querySelector('.weapon-dice').value.trim() || '1d6',
        baseDamage: parseInt(row.querySelector('.weapon-base-dmg').value) || 0
      });
    }
  });

  // Coleta Magias
  const spellRows = document.querySelectorAll('.spell-row');
  const spells = [];
  spellRows.forEach(row => {
    const sName = row.querySelector('.spell-name').value.trim();
    if (sName) {
      spells.push({
        name: sName,
        spellType: row.querySelector('.spell-type').value || 'damage',
        hitBonus: parseInt(row.querySelector('.spell-hit').value) || 0,
        dice: row.querySelector('.spell-dice').value.trim() || '2d8',
        baseDamage: parseInt(row.querySelector('.spell-base-dmg').value) || 0,
        cost: parseInt(row.querySelector('.spell-cost').value) || 1,
        condition: row.querySelector('.spell-condition').value || ''
      });
    }
  });

  // Coleta Consumíveis
  const consumableRows = document.querySelectorAll('.consumable-row');
  const consumables = [];
  consumableRows.forEach(row => {
    const iName = row.querySelector('.item-name').value.trim();
    if (iName) {
      consumables.push({
        name: iName,
        quantity: parseInt(row.querySelector('.item-qty').value) || 1,
        effectType: row.querySelector('.item-type').value || 'heal',
        value: row.querySelector('.item-value').value.trim() || '10',
        conditionTarget: row.querySelector('.item-condition').value || ''
      });
    }
  });

  const description = document.getElementById('form-description')?.value.trim() || '';
  const skills = document.getElementById('form-skills').value.trim();
  const notes = document.getElementById('form-notes').value.trim();

  const characterData = {
    id: id || generateId(),
    name,
    type,
    characterClass,
    description,
    hpMax,
    defense,
    initBonus,
    resourceMax,
    attributes,
    weapons,
    spells,
    consumables,
    skills,
    notes
  };

  if (id) {
    const index = state.characters.findIndex(c => c.id === id);
    if (index !== -1) {
      state.characters[index] = characterData;
      showToast(`Ficha de "${name}" atualizada!`);
    }
  } else {
    state.characters.push(characterData);
    showToast(`Ficha de "${name}" criada com sucesso!`);
  }

  saveData();
  renderAll();
  closeCharModal();
}
