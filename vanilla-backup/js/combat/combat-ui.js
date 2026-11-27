import { state, ALL_CONDITIONS } from '../state.js';
import { escapeHtml } from '../ui.js';
import { getCondColor } from './combat-state.js';

/**
 * =========================================================================
 * INTERFACE VISUAL DO COMBATE (SETUP E ENCONTRO ATIVO)
 * =========================================================================
 * Renderiza o roster de seleção inicial de combatentes e o painel dinâmico
 * do combate ativo com barras de HP, recursos/mana, status e atalhos de ações.
 */

/**
 * Renderiza a lista de seleção pré-combate (Roster).
 */
export function renderCombatSetupRoster() {
  const rosterList = document.getElementById('combat-roster-list');
  if (!rosterList) return;
  rosterList.innerHTML = '';

  if (state.characters.length === 0) {
    rosterList.innerHTML = `
      <div class="col-span-full text-center py-8 text-zinc-500 text-sm">
        Nenhum personagem cadastrado. Crie fichas na aba de Fichas.
      </div>
    `;
    return;
  }

  state.characters.forEach(c => {
    const isSelected = state.selectedForCombat.includes(c.id);
    const item = document.createElement('div');
    item.onclick = (e) => {
      if (e.target.tagName !== 'BUTTON' && e.target.tagName !== 'I' && e.target.tagName !== 'INPUT') {
        window.toggleSelectForCombat(c.id);
      }
    };
    item.className = `p-3 rounded-xl border cursor-pointer flex justify-between items-center transition ${
      isSelected ? 'bg-red-950/40 border-red-700/80 text-white' : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
    }`;

    const numWeapons = Array.isArray(c.weapons) ? c.weapons.length : 0;
    const numSpells = Array.isArray(c.spells) ? c.spells.length : 0;
    const numItems = Array.isArray(c.consumables) ? c.consumables.length : 0;

    item.innerHTML = `
      <div class="flex items-center space-x-3">
        <input type="checkbox" ${isSelected ? 'checked' : ''} onchange="toggleSelectForCombat('${c.id}')" class="w-4 h-4 accent-red-600 rounded" />
        <div>
          <h4 class="font-bold text-sm text-zinc-100">${escapeHtml(c.name)}</h4>
          <p class="text-xs text-zinc-500">HP: ${c.hpMax} | Def: ${c.defense ?? 10} | Inic: +${c.initBonus} (${c.type})</p>
          <div class="flex items-center gap-2 mt-1 text-[10px] text-zinc-400">
            <span><i class="fa-solid fa-hand-fist text-red-400"></i> ${numWeapons} armas</span>
            <span><i class="fa-solid fa-wand-magic-sparkles text-purple-400"></i> ${numSpells} magias</span>
            <span><i class="fa-solid fa-flask text-emerald-400"></i> ${numItems} itens</span>
          </div>
        </div>
      </div>
    `;
    rosterList.appendChild(item);
  });
}

/**
 * Renderiza os combatentes na arena de combate ativa, com iniciativas e controles.
 */
export function renderActiveCombat() {
  const setupPanel = document.getElementById('combat-setup-panel');
  const activePanel = document.getElementById('combat-active-panel');
  const combatList = document.getElementById('combat-list');

  if (!setupPanel || !activePanel || !combatList) return;

  if (!state.combat.active) {
    setupPanel.classList.remove('hidden');
    activePanel.classList.add('hidden');
    return;
  }

  setupPanel.classList.add('hidden');
  activePanel.classList.remove('hidden');

  const roundCounter = document.getElementById('round-counter');
  if (roundCounter) roundCounter.innerText = state.combat.round;
  
  const currentCombatant = state.combat.combatants[state.combat.turnIndex];
  const activeTurnName = document.getElementById('active-turn-name');
  if (activeTurnName) activeTurnName.innerText = currentCombatant ? currentCombatant.name : '---';

  combatList.innerHTML = '';

  state.combat.combatants.forEach((c, idx) => {
    const isActive = idx === state.combat.turnIndex;
    const hpPercent = Math.max(0, Math.min(100, Math.round((c.hpCurrent / c.hpMax) * 100)));
    
    let hpBarColor = 'bg-emerald-500';
    if (hpPercent < 25) hpBarColor = 'bg-red-600';
    else if (hpPercent < 50) hpBarColor = 'bg-amber-500';

    const maxRes = c.resourceMax ?? 0;
    const curRes = c.resourceCurrent ?? 0;
    const resPercent = maxRes > 0 ? Math.max(0, Math.min(100, Math.round((curRes / maxRes) * 100))) : 0;

    // 1. Botões de Armas
    const weaponsBtns = (c.weapons && c.weapons.length > 0) ? c.weapons.map((w, wIdx) => `
      <button onclick="rollWeaponAction('${c.instanceId}', ${wIdx})" 
              class="w-full text-left px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-red-600 hover:bg-zinc-800 transition text-xs font-mono flex items-center justify-between group">
        <span class="truncate pr-2 text-zinc-300 group-hover:text-white">
          <i class="fa-solid fa-hand-fist text-red-400 me-1.5"></i> ${escapeHtml(w.name)} (+${w.hitBonus} | ${w.dice}${w.baseDamage ? '+' + w.baseDamage : ''})
        </span>
        <span class="text-[10px] font-bold uppercase text-red-400 bg-red-950/80 px-2 py-0.5 rounded border border-red-800/50 group-hover:bg-red-600 group-hover:text-white transition shrink-0">
          Atacar <i class="fa-solid fa-dice-d20 ms-1"></i>
        </span>
      </button>
    `).join('') : '';

    // 2. Botões de Magias
    const spellsBtns = (c.spells && c.spells.length > 0) ? c.spells.map((s, sIdx) => {
      const isHeal = s.spellType === 'heal';
      const typeLabel = isHeal ? 'Cura' : (s.spellType === 'effect' ? 'Efeito' : 'Ataque');
      const badgeColor = isHeal ? 'text-emerald-400 bg-emerald-950/80 border-emerald-800/50' : 'text-purple-400 bg-purple-950/80 border-purple-800/50';

      return `
        <button onclick="rollSpellAction('${c.instanceId}', ${sIdx})" 
                class="w-full text-left px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-purple-600 hover:bg-zinc-800 transition text-xs font-mono flex items-center justify-between group">
          <span class="truncate pr-2 text-zinc-300 group-hover:text-white">
            <i class="fa-solid fa-wand-magic-sparkles text-purple-400 me-1.5"></i> ${escapeHtml(s.name)} 
            <span class="text-[10px] text-zinc-500">(${typeLabel} | ${s.dice}${s.baseDamage ? '+' + s.baseDamage : ''}${s.cost ? ' | ' + s.cost + 'M' : ''})</span>
          </span>
          <span class="text-[10px] font-bold uppercase ${badgeColor} px-2 py-0.5 rounded border group-hover:bg-purple-600 group-hover:text-white transition shrink-0">
            Conjurar <i class="fa-solid fa-sparkles ms-1"></i>
          </span>
        </button>
      `;
    }).join('') : '';

    // 3. Botões de Consumíveis
    const itemsBtns = (c.consumables && c.consumables.length > 0) ? c.consumables.map((item, iIdx) => {
      const isDepleted = (item.quantity ?? 0) <= 0;
      const effectTag = item.effectType === 'cure_condition' 
        ? (item.conditionTarget || 'Status') 
        : (item.effectType === 'mana' ? '+' + item.value + ' Magia' : '+' + item.value + ' PV');

      return `
        <button onclick="useConsumableAction('${c.instanceId}', ${iIdx})" ${isDepleted ? 'disabled' : ''} 
                class="w-full text-left px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 ${isDepleted ? 'opacity-40 cursor-not-allowed' : 'hover:border-emerald-600 hover:bg-zinc-800'} transition text-xs font-mono flex items-center justify-between group">
          <span class="truncate pr-2 text-zinc-300 group-hover:text-white flex items-center gap-1.5">
            <i class="fa-solid fa-flask text-emerald-400"></i>
            <span class="text-amber-400 font-bold text-[10px] bg-amber-950/80 px-1 rounded">x${item.quantity ?? 1}</span>
            <span>${escapeHtml(item.name)}</span>
            <span class="text-[10px] text-zinc-500">(${effectTag})</span>
          </span>
          <span class="text-[10px] font-bold uppercase text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800/50 ${isDepleted ? '' : 'group-hover:bg-emerald-600 group-hover:text-white'} transition shrink-0">
            ${isDepleted ? 'Esgotado' : 'Usar'} <i class="fa-solid fa-check ms-1"></i>
          </span>
        </button>
      `;
    }).join('') : '';

    // 4. Habilidades em texto
    const renderTextSkills = (text) => {
      if (!text) return '';
      const lines = text.split('\n').filter(l => l.trim() !== '');
      return lines.map(line => `
        <button onclick="rollCombatAction('${c.instanceId}', '${escapeHtml(line.replace(/'/g, "\\'"))}', 'fa-solid fa-bolt')" 
                class="w-full text-left px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-amber-600 hover:bg-zinc-800 transition text-xs font-mono flex items-center justify-between group">
          <span class="truncate pr-2 text-zinc-300 group-hover:text-white">
            <i class="fa-solid fa-bolt text-amber-400 me-1.5"></i> ${escapeHtml(line)}
          </span>
          <span class="text-[10px] font-bold uppercase text-amber-400 bg-amber-950/80 px-2 py-0.5 rounded border border-amber-800/50 group-hover:bg-amber-600 group-hover:text-white transition shrink-0">
            Usar <i class="fa-solid fa-bolt ms-1"></i>
          </span>
        </button>
      `).join('');
    };

    const skillsBtns = renderTextSkills(c.skills);

    const card = document.createElement('div');
    card.className = `bg-zinc-900 border rounded-2xl p-4 transition-all ${
      isActive ? 'border-red-600 bg-zinc-900/90 glow-active ring-1 ring-red-500' : 'border-zinc-800 opacity-90 hover:opacity-100'
    }`;

    card.innerHTML = `
      <div class="space-y-4">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          
          <!-- Lado Esquerdo: Iniciativa e Nome -->
          <div class="flex items-center space-x-3">
            <div class="flex flex-col items-center justify-center min-w-[50px] py-2 px-1 bg-zinc-950 border border-zinc-800 rounded-xl">
              <span class="text-[9px] font-bold text-zinc-500 uppercase">Inic</span>
              <input type="number" value="${c.rolledInit}" onchange="updateCombatantInit('${c.instanceId}', this.value)" class="w-10 bg-transparent text-center font-black text-lg text-red-400 focus:outline-none" />
              <span class="text-[9px] text-zinc-600">d20: ${c.diceResult}</span>
            </div>

            <div>
              <div class="flex items-center space-x-2">
                <h4 class="font-extrabold text-base text-zinc-100">${escapeHtml(c.name)}</h4>
                ${isActive ? '<span class="text-[10px] bg-red-600 text-white font-black px-2 py-0.5 rounded-full uppercase animate-pulse">TURNO ATUAL</span>' : ''}
              </div>
              <div class="text-xs text-zinc-400 flex items-center gap-2 mt-0.5">
                <span class="text-[10px] px-1.5 py-0.2 bg-zinc-800 rounded text-zinc-300 font-semibold">${c.type}</span>
                <span class="text-[10px] px-1.5 py-0.2 bg-blue-950 text-blue-300 rounded border border-blue-900 font-bold">Def: ${c.defense ?? 10}</span>
              </div>
            </div>
          </div>

          <!-- Centro: Barra de Vida (HP) e Magias / Recursos -->
          <div class="flex-1 max-w-md space-y-2">
            
            <!-- Vida (HP) -->
            <div class="space-y-1">
              <div class="flex justify-between items-center text-xs">
                <span class="font-bold text-emerald-400 flex items-center gap-1">
                  <i class="fa-solid fa-heart text-[10px]"></i> Vida (HP)
                </span>
                <div class="flex items-center space-x-1 font-mono">
                  <input type="number" value="${c.hpCurrent}" onchange="setHpDirect('${c.instanceId}', this.value)" class="w-12 bg-zinc-950 border border-zinc-800 rounded text-center text-zinc-100 font-bold focus:outline-none focus:border-red-600 text-xs" />
                  <span class="text-zinc-600 text-xs">/ ${c.hpMax}</span>
                </div>
              </div>

              <div class="w-full bg-zinc-950 h-2.5 rounded-full overflow-hidden border border-zinc-800/80">
                <div class="${hpBarColor} h-full transition-all duration-300" style="width: ${hpPercent}%"></div>
              </div>

              <div class="flex items-center space-x-1 pt-0.5">
                <button onclick="alterHp('${c.instanceId}', -10)" class="px-1.5 py-0.5 bg-red-950 hover:bg-red-900 border border-red-800 text-red-300 text-[10px] font-bold rounded">-10</button>
                <button onclick="alterHp('${c.instanceId}', -5)" class="px-1.5 py-0.5 bg-red-950 hover:bg-red-900 border border-red-800 text-red-300 text-[10px] font-bold rounded">-5</button>
                <button onclick="alterHp('${c.instanceId}', -1)" class="px-1.5 py-0.5 bg-red-950 hover:bg-red-900 border border-red-800 text-red-300 text-[10px] font-bold rounded">-1</button>
                <span class="text-zinc-700 text-xs px-1">|</span>
                <button onclick="alterHp('${c.instanceId}', 1)" class="px-1.5 py-0.5 bg-emerald-950 hover:bg-emerald-900 border border-emerald-800 text-emerald-300 text-[10px] font-bold rounded">+1</button>
                <button onclick="alterHp('${c.instanceId}', 5)" class="px-1.5 py-0.5 bg-emerald-950 hover:bg-emerald-900 border border-emerald-800 text-emerald-300 text-[10px] font-bold rounded">+5</button>
                <button onclick="alterHp('${c.instanceId}', 10)" class="px-1.5 py-0.5 bg-emerald-950 hover:bg-emerald-900 border border-emerald-800 text-emerald-300 text-[10px] font-bold rounded">+10</button>
              </div>
            </div>

            <!-- Magias / Mana -->
            ${maxRes > 0 ? `
              <div class="space-y-1 pt-1 border-t border-zinc-800/50">
                <div class="flex justify-between items-center text-xs">
                  <span class="font-bold text-purple-400 flex items-center gap-1">
                    <i class="fa-solid fa-wand-magic-sparkles text-[10px]"></i> Usos de Magia / Mana
                  </span>
                  <div class="flex items-center space-x-1 font-mono">
                    <input type="number" min="0" max="${maxRes}" value="${curRes}" onchange="setResourceDirect('${c.instanceId}', this.value)" class="w-10 bg-zinc-950 border border-zinc-800 rounded text-center text-purple-300 font-bold text-xs focus:outline-none focus:border-purple-600" />
                    <span class="text-zinc-600 text-xs">/ ${maxRes}</span>
                    <button onclick="alterResource('${c.instanceId}', -1)" title="Gastar 1 Magia" class="px-1.5 py-0.2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[10px] rounded border border-zinc-700">-1</button>
                    <button onclick="alterResource('${c.instanceId}', 1)" title="Recuperar 1 Magia" class="px-1.5 py-0.2 bg-purple-950 hover:bg-purple-900 text-purple-300 text-[10px] rounded border border-purple-800">+1</button>
                  </div>
                </div>

                <div class="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden border border-zinc-800/80">
                  <div class="bg-purple-600 h-full transition-all duration-300" style="width: ${resPercent}%"></div>
                </div>
              </div>
            ` : ''}

          </div>

          <!-- Lado Direito: Status / Condições -->
          <div class="flex flex-col items-start lg:items-end justify-center space-y-2">
            <div class="flex flex-wrap gap-1 max-w-[240px]">
              ${c.conditions.map(cond => `
                <span class="text-[10px] font-semibold border px-2 py-0.5 rounded-full flex items-center gap-1 ${getCondColor(cond)}">
                  ${cond}
                  <button onclick="toggleCondition('${c.instanceId}', '${cond}')" class="hover:text-white"><i class="fa-solid fa-xmark"></i></button>
                </span>
              `).join('')}
            </div>

            <select onchange="addConditionFromSelect('${c.instanceId}', this)" class="bg-zinc-950 border border-zinc-800 text-zinc-400 text-[11px] rounded-lg px-2 py-1 focus:outline-none focus:border-red-600">
              <option value="">+ Condição / Status</option>
              ${ALL_CONDITIONS.map(cond => `<option value="${cond.name}">${cond.name}</option>`).join('')}
            </select>
          </div>

        </div>

        <!-- Painel de Ações Rápidas Dividido em Categorias -->
        ${(weaponsBtns || spellsBtns || itemsBtns || skillsBtns) ? `
          <div class="pt-3 border-t border-zinc-800/80 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            ${weaponsBtns ? `
              <div class="space-y-1.5 bg-zinc-950/40 p-2.5 rounded-xl border border-red-950/30">
                <span class="text-[10px] font-bold uppercase text-red-400 flex items-center gap-1.5">
                  <i class="fa-solid fa-hand-fist"></i> Armas (${c.weapons.length})
                </span>
                <div class="space-y-1">${weaponsBtns}</div>
              </div>
            ` : ''}

            ${spellsBtns ? `
              <div class="space-y-1.5 bg-zinc-950/40 p-2.5 rounded-xl border border-purple-950/30">
                <span class="text-[10px] font-bold uppercase text-purple-400 flex items-center gap-1.5">
                  <i class="fa-solid fa-wand-magic-sparkles"></i> Magias (${c.spells.length})
                </span>
                <div class="space-y-1">${spellsBtns}</div>
              </div>
            ` : ''}

            ${itemsBtns ? `
              <div class="space-y-1.5 bg-zinc-950/40 p-2.5 rounded-xl border border-emerald-950/30">
                <span class="text-[10px] font-bold uppercase text-emerald-400 flex items-center gap-1.5">
                  <i class="fa-solid fa-flask"></i> Consumíveis (${c.consumables.length})
                </span>
                <div class="space-y-1">${itemsBtns}</div>
              </div>
            ` : ''}

            ${skillsBtns ? `
              <div class="space-y-1.5 bg-zinc-950/40 p-2.5 rounded-xl border border-amber-950/30">
                <span class="text-[10px] font-bold uppercase text-amber-400 flex items-center gap-1.5">
                  <i class="fa-solid fa-bolt"></i> Habilidades
                </span>
                <div class="space-y-1">${skillsBtns}</div>
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>
    `;

    combatList.appendChild(card);
  });
}
