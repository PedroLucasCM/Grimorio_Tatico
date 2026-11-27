import { WEAPON_PRESETS, SPELL_PRESETS, CONSUMABLE_PRESETS } from '../state.js';
import { showToast } from '../ui.js';
import { addWeaponField, addSpellField, addConsumableField } from './character-form.js';

/**
 * =========================================================================
 * COMPÊNDIO & PRESETS DE EQUIPAMENTOS, MAGIAS E CONSUMÍVEIS
 * =========================================================================
 * Carrega dinamicamente os catálogos dos arquivos JSON oficiais (com fallback
 * síncrono para os presets locais) e provê funções de adição direta à ficha.
 */

/**
 * Carrega os presets dos arquivos JSON oficiais e popula os seletores da interface.
 */
export function loadWeaponPresets() {
  const weaponSelect = document.getElementById('compendium-weapons-select');
  const spellSelect = document.getElementById('spell-preset-select');
  const consumableSelect = document.getElementById('consumable-preset-select');

  // Inicialização síncrona com fallback de state.js (instantâneo)
  if (weaponSelect && weaponSelect.options.length <= 1) {
    weaponSelect.innerHTML = '<option value="">+ Carregar Arma do Livro...</option>';
    WEAPON_PRESETS.forEach(w => {
      const opt = document.createElement('option');
      opt.value = w.name;
      opt.textContent = `${w.name} (${w.dice}) - ${w.desc || 'Livro'}`;
      weaponSelect.appendChild(opt);
    });
  }

  if (spellSelect && spellSelect.options.length <= 1) {
    spellSelect.innerHTML = '<option value="">+ Carregar Magia do Livro...</option>';
    SPELL_PRESETS.forEach(s => {
      const opt = document.createElement('option');
      opt.value = s.name;
      const typeLabel = s.spellType === 'heal' ? 'Cura' : 'Dano';
      opt.textContent = `${s.name} (${s.dice} ${typeLabel}) - ${s.desc || 'Livro'}`;
      spellSelect.appendChild(opt);
    });
  }

  if (consumableSelect && consumableSelect.options.length <= 1) {
    consumableSelect.innerHTML = '<option value="">+ Carregar Consumível do Livro...</option>';
    CONSUMABLE_PRESETS.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.name;
      opt.textContent = `${c.name} - ${c.desc || 'Item'}`;
      consumableSelect.appendChild(opt);
    });
  }

  // Carrega armas e consumíveis do JSON oficial
  fetch('data/weapon_presets.json')
    .then(response => response.json())
    .then(data => {
      if (data && Array.isArray(data.armas)) {
        window.compendiumWeaponsData = data.armas;
        if (weaponSelect) {
          weaponSelect.innerHTML = '<option value="">+ Carregar Arma do Livro...</option>';
          data.armas.forEach(weapon => {
            const option = document.createElement('option');
            option.value = weapon.id;
            option.textContent = `${weapon.nome} (${weapon.dado} - ${weapon.tipoDano}) - ${weapon.preco || 'Livro'}`;
            weaponSelect.appendChild(option);
          });
        }
      }

      if (data && Array.isArray(data.consumiveis)) {
        window.compendiumConsumablesData = data.consumiveis;
        if (consumableSelect) {
          consumableSelect.innerHTML = '<option value="">+ Carregar Consumível do Livro...</option>';
          data.consumiveis.forEach(item => {
            const option = document.createElement('option');
            option.value = item.id;
            const summary = item.tipoEfeito === 'cure_condition' 
              ? `Cura ${item.condicaoAlvo}` 
              : (item.tipoEfeito === 'mana' ? `+${item.valor} Magia` : `+${item.valor} PV`);
            option.textContent = `${item.nome} (${summary}) - ${item.preco || 'Livro'}`;
            consumableSelect.appendChild(option);
          });
        }
      }
    })
    .catch(error => {
      console.warn('Usando presets locais de armas e consumíveis:', error);
    });

  // Carrega magias e habilidades do JSON oficial
  fetch('data/magias.json')
    .then(response => response.json())
    .then(data => {
      const allSpells = [
        ...(Array.isArray(data?.magias) ? data.magias : []),
        ...(Array.isArray(data?.habilidades) ? data.habilidades : [])
      ];
      if (allSpells.length > 0) {
        window.compendiumSpellsData = allSpells;
        if (spellSelect) {
          spellSelect.innerHTML = '<option value="">+ Carregar Magia do Livro...</option>';

          const byClass = {};
          allSpells.forEach(s => {
            const cls = s.classe || 'Geral';
            if (!byClass[cls]) byClass[cls] = [];
            byClass[cls].push(s);
          });

          Object.keys(byClass).sort().forEach(cls => {
            const group = document.createElement('optgroup');
            group.label = `─── ${cls} ───`;
            byClass[cls].forEach(s => {
              const opt = document.createElement('option');
              opt.value = s.id;
              const typeBadge = s.tipo === 'heal' ? 'Cura' : 'Dano';
              opt.textContent = `${s.nome} (${s.dado} ${typeBadge} - Custo: ${s.custo ?? 1})`;
              group.appendChild(opt);
            });
            spellSelect.appendChild(group);
          });
        }
      }
    })
    .catch(error => {
      console.warn('Usando presets locais de magias:', error);
    });
}

/**
 * Adiciona a arma selecionada no seletor de compêndio diretamente aos campos da ficha.
 */
export function addSelectedCompendiumWeapon(weaponId = null) {
  const select = document.getElementById('compendium-weapons-select');
  const targetId = weaponId || (select ? select.value : '');
  if (!targetId) return;

  const weaponsList = window.compendiumWeaponsData || WEAPON_PRESETS;
  const weapon = (Array.isArray(weaponsList) ? weaponsList : []).find(w => w.id === targetId || w.nome === targetId || w.name === targetId)
    || WEAPON_PRESETS.find(w => w.name === targetId);

  if (weapon) {
    // Se existir apenas uma linha em branco (placeholder padrão), substitui
    const container = document.getElementById('weapons-container');
    if (container) {
      const rows = container.querySelectorAll('.weapon-row');
      if (rows.length === 1) {
        const firstInput = rows[0].querySelector('.weapon-name');
        if (firstInput && !firstInput.value.trim()) {
          rows[0].remove();
        }
      }
    }

    addWeaponField({
      name: weapon.nome || weapon.name,
      hitBonus: weapon.acerto ?? weapon.hitBonus ?? 0,
      dice: weapon.dado || weapon.dice || '1d6',
      baseDamage: weapon.danoBase ?? weapon.baseDamage ?? 0
    });

    if (select) select.value = '';
    showToast(`Arma "${weapon.nome || weapon.name}" adicionada à ficha!`);
  }
}

/**
 * Adiciona a magia/habilidade selecionada no compêndio aos campos da ficha.
 */
export function addSpellPreset(idOrIndex) {
  if (!idOrIndex) return;
  const allSpells = window.compendiumSpellsData || [];
  let spell = allSpells.find(s => s.id === idOrIndex || s.nome === idOrIndex);
  if (!spell && !isNaN(idOrIndex)) {
    spell = SPELL_PRESETS[parseInt(idOrIndex)];
  }
  if (!spell) {
    spell = SPELL_PRESETS.find(s => s.name === idOrIndex);
  }
  if (!spell) return;

  const container = document.getElementById('spells-container');
  if (container) {
    const rows = container.querySelectorAll('.spell-row');
    if (rows.length === 1) {
      const firstInput = rows[0].querySelector('.spell-name');
      if (firstInput && !firstInput.value.trim()) {
        rows[0].remove();
      }
    }
  }

  addSpellField({
    name: spell.nome || spell.name,
    spellType: spell.tipo || spell.spellType || 'damage',
    hitBonus: spell.acerto ?? spell.hitBonus ?? 0,
    dice: spell.dado || spell.dice || '2d8',
    baseDamage: spell.danoBase ?? spell.baseDamage ?? 0,
    cost: spell.custo ?? spell.cost ?? 1,
    condition: spell.condicao || spell.condition || ''
  });

  const select = document.getElementById('spell-preset-select');
  if (select) select.value = '';
  showToast(`Magia "${spell.nome || spell.name}" adicionada à ficha!`);
}

/**
 * Adiciona o item consumível selecionado no compêndio aos campos da ficha.
 */
export function addConsumablePreset(idOrIndex) {
  if (!idOrIndex) return;
  const allConsumables = window.compendiumConsumablesData || [];
  let item = allConsumables.find(c => c.id === idOrIndex || c.nome === idOrIndex);
  if (!item && !isNaN(idOrIndex)) {
    item = CONSUMABLE_PRESETS[parseInt(idOrIndex)];
  }
  if (!item) {
    item = CONSUMABLE_PRESETS.find(c => c.name === idOrIndex);
  }
  if (!item) return;

  const container = document.getElementById('consumables-container');
  if (container) {
    const rows = container.querySelectorAll('.consumable-row');
    if (rows.length === 1) {
      const firstInput = rows[0].querySelector('.item-name');
      if (firstInput && !firstInput.value.trim()) {
        rows[0].remove();
      }
    }
  }

  addConsumableField({
    name: item.nome || item.name,
    quantity: item.quantidade ?? item.quantity ?? 1,
    effectType: item.tipoEfeito || item.effectType || 'heal',
    value: item.valor || item.value || '10',
    conditionTarget: item.condicaoAlvo || item.conditionTarget || ''
  });

  const select = document.getElementById('consumable-preset-select');
  if (select) select.value = '';
  showToast(`Consumível "${item.nome || item.name}" adicionado à ficha!`);
}
