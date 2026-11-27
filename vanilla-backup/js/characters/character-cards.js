import { state, saveData, generateId } from '../state.js';
import { showToast, escapeHtml } from '../ui.js';
import { renderAll } from '../main.js';
import { openCharModal } from './character-form.js';

/**
 * =========================================================================
 * RENDERIZAÇÃO E GESTÃO DOS CARDS DE FICHAS DE PERSONAGENS
 * =========================================================================
 * Controla os filtros por categoria (Jogadores, NPCs, Monstros), a contagem
 * nos badges do cabeçalho, a renderização dos cards na listagem e as ações
 * de duplicar e excluir fichas.
 */

/**
 * Altera o filtro ativo de categorias de fichas (ALL | Jogador | NPC | Monstro).
 */
export function setCharCategoryFilter(category) {
  state.charCategoryFilter = category;
  
  const btnAll = document.getElementById('subtab-all-btn');
  const btnPjs = document.getElementById('subtab-pjs-btn');
  const btnNpcs = document.getElementById('subtab-npcs-btn');
  const btnMonsters = document.getElementById('subtab-monsters-btn');

  const activeClasses = "px-3 py-1.5 text-xs font-bold rounded-md transition bg-red-600 text-white shadow whitespace-nowrap";
  const inactiveClasses = "px-3 py-1.5 text-xs font-bold rounded-md transition text-zinc-400 hover:text-white whitespace-nowrap";

  if (btnAll) btnAll.className = category === 'ALL' ? activeClasses : inactiveClasses;
  if (btnPjs) btnPjs.className = category === 'Jogador' ? activeClasses : inactiveClasses;
  if (btnNpcs) btnNpcs.className = category === 'NPC' ? activeClasses : inactiveClasses;
  if (btnMonsters) btnMonsters.className = category === 'Monstro' ? activeClasses : inactiveClasses;

  renderCharacters();
}

/**
 * Atualiza os contadores numéricos nos badges das abas de personagens.
 */
export function updateCharBadges() {
  const total = state.characters.length;
  const pjs = state.characters.filter(c => c.type === 'Jogador').length;
  const npcs = state.characters.filter(c => c.type === 'NPC').length;
  const monsters = state.characters.filter(c => c.type === 'Monstro').length;

  const bTotal = document.getElementById('char-count-badge');
  const bAll = document.getElementById('count-all');
  const bPjs = document.getElementById('count-pjs');
  const bNpcs = document.getElementById('count-npcs');
  const bMonsters = document.getElementById('count-monsters');

  if (bTotal) bTotal.innerText = total;
  if (bAll) bAll.innerText = total;
  if (bPjs) bPjs.innerText = pjs;
  if (bNpcs) bNpcs.innerText = npcs;
  if (bMonsters) bMonsters.innerText = monsters;
}

/**
 * Renderiza o grid de cards de personagens de acordo com filtros e busca.
 */
export function renderCharacters() {
  const grid = document.getElementById('characters-grid');
  if (!grid) return;
  const searchInput = document.getElementById('search-char-input');
  const search = searchInput ? searchInput.value.toLowerCase() : '';
  const filterCategory = state.charCategoryFilter;

  grid.innerHTML = '';

  const filtered = state.characters.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(search) || (c.characterClass && c.characterClass.toLowerCase().includes(search));
    const matchesCategory = filterCategory === 'ALL' || c.type === filterCategory;
    return matchesSearch && matchesCategory;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full text-center py-12 bg-zinc-900/50 rounded-xl border border-zinc-800">
        <i class="fa-solid fa-address-card text-4xl text-zinc-600 mb-2"></i>
        <p class="text-sm text-zinc-400">Nenhuma ficha encontrada nesta categoria.</p>
      </div>
    `;
    return;
  }

  filtered.forEach(c => {
    let badgeStyle = 'bg-red-950 text-red-400 border-red-800'; 
    if (c.type === 'Jogador') badgeStyle = 'bg-blue-950 text-blue-400 border-blue-800';
    if (c.type === 'NPC') badgeStyle = 'bg-amber-950 text-amber-400 border-amber-800';

    const weaponsList = Array.isArray(c.weapons) ? c.weapons : [];
    const spellsList = Array.isArray(c.spells) ? c.spells : [];
    const consumablesList = Array.isArray(c.consumables) ? c.consumables : [];

    // Atributos Ecos de Gaia com retrocompatibilidade
    const attrFor = c.attributes?.for ?? 10;
    const attrDes = c.attributes?.des ?? c.attributes?.agi ?? 10;
    const attrInt = c.attributes?.int ?? 10;
    const attrSab = c.attributes?.sab ?? c.attributes?.pre ?? 10;
    const attrCon = c.attributes?.con ?? c.attributes?.vig ?? 10;
    const attrCar = c.attributes?.car ?? 10;

    const card = document.createElement('div');
    card.className = "bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col justify-between hover:border-zinc-700 transition space-y-3 shadow-lg";
    
    card.innerHTML = `
      <div class="space-y-3">
        <!-- Header -->
        <div class="flex justify-between items-start gap-2">
          <div>
            <h3 class="font-extrabold text-base text-zinc-100 flex items-center gap-2">
              ${escapeHtml(c.name)}
            </h3>
            <div class="flex items-center gap-1.5 mt-0.5">
              <span class="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${badgeStyle}">
                ${c.type}
              </span>
              ${c.characterClass ? `<span class="text-xs text-zinc-400 font-medium">${escapeHtml(c.characterClass)}</span>` : ''}
            </div>
          </div>

          <div class="flex space-x-1">
            <button onclick="openCharModal('${c.id}')" title="Editar Ficha" class="text-zinc-400 hover:text-white p-1.5 text-xs rounded bg-zinc-950 border border-zinc-800 hover:border-zinc-700 transition"><i class="fa-solid fa-pen-to-square"></i></button>
            <button onclick="duplicateCharacter('${c.id}')" title="Duplicar" class="text-zinc-400 hover:text-white p-1.5 text-xs rounded bg-zinc-950 border border-zinc-800 hover:border-zinc-700 transition"><i class="fa-solid fa-copy"></i></button>
            <button onclick="deleteCharacter('${c.id}')" title="Excluir" class="text-zinc-400 hover:text-red-400 p-1.5 text-xs rounded bg-zinc-950 border border-zinc-800 hover:border-red-900 transition"><i class="fa-solid fa-trash"></i></button>
          </div>
        </div>

        <!-- Atributos vitais -->
        <div class="grid grid-cols-4 gap-1.5 text-center text-xs">
          <div class="bg-zinc-950 p-1.5 rounded-lg border border-zinc-800">
            <span class="text-zinc-500 block text-[9px] font-bold uppercase">HP Máx</span>
            <span class="font-black text-emerald-400 text-sm">${c.hpMax}</span>
          </div>
          <div class="bg-zinc-950 p-1.5 rounded-lg border border-zinc-800">
            <span class="text-zinc-500 block text-[9px] font-bold uppercase">Defesa</span>
            <span class="font-black text-blue-400 text-sm">${c.defense ?? 10}</span>
          </div>
          <div class="bg-zinc-950 p-1.5 rounded-lg border border-zinc-800">
            <span class="text-zinc-500 block text-[9px] font-bold uppercase">Iniciativa</span>
            <span class="font-black text-zinc-200 text-sm">+${c.initBonus}</span>
          </div>
          <div class="bg-zinc-950 p-1.5 rounded-lg border border-zinc-800">
            <span class="text-zinc-500 block text-[9px] font-bold uppercase">Magias / Mana</span>
            <span class="font-black text-purple-400 text-sm">${c.resourceMax ?? 0}</span>
          </div>
        </div>

        <!-- Atributos de Ecos de Gaia -->
        <div class="grid grid-cols-6 gap-1 bg-zinc-950 px-2 py-1.5 rounded-lg border border-zinc-800/80 text-[10px] font-mono font-bold text-center text-zinc-400">
          <div><span class="text-[9px] text-zinc-500 block">FOR</span><strong class="text-zinc-200">${attrFor}</strong></div>
          <div><span class="text-[9px] text-zinc-500 block">DES</span><strong class="text-zinc-200">${attrDes}</strong></div>
          <div><span class="text-[9px] text-zinc-500 block">INT</span><strong class="text-zinc-200">${attrInt}</strong></div>
          <div><span class="text-[9px] text-zinc-500 block">SAB</span><strong class="text-zinc-200">${attrSab}</strong></div>
          <div><span class="text-[9px] text-zinc-500 block">CON</span><strong class="text-zinc-200">${attrCon}</strong></div>
          <div><span class="text-[9px] text-zinc-500 block">CAR</span><strong class="text-zinc-200">${attrCar}</strong></div>
        </div>

        <!-- Armas Cadastradas -->
        ${weaponsList.length > 0 ? `
          <div class="bg-zinc-950/60 p-2 rounded-lg border border-zinc-800/60 space-y-1">
            <span class="block text-[10px] font-bold uppercase text-red-400 flex items-center gap-1">
              <i class="fa-solid fa-hand-fist"></i> Armas:
            </span>
            <div class="space-y-1">
              ${weaponsList.map(w => `
                <div class="text-xs text-zinc-300 font-mono flex justify-between bg-zinc-900 px-2 py-1 rounded border border-zinc-800">
                  <span class="font-bold text-zinc-200">${escapeHtml(w.name)}</span>
                  <span class="text-zinc-400">Acerto: <strong class="text-blue-400">+${w.hitBonus}</strong> | Dano: <strong class="text-red-400">${w.dice}</strong>${w.baseDamage ? ` + <strong class="text-emerald-400">${w.baseDamage}</strong>` : ''}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <!-- Magias Cadastradas -->
        ${spellsList.length > 0 ? `
          <div class="bg-zinc-950/60 p-2 rounded-lg border border-purple-950/40 space-y-1">
            <span class="block text-[10px] font-bold uppercase text-purple-400 flex items-center gap-1">
              <i class="fa-solid fa-wand-magic-sparkles"></i> Magias:
            </span>
            <div class="space-y-1">
              ${spellsList.map(s => `
                <div class="text-xs text-zinc-300 font-mono flex justify-between items-center bg-zinc-900 px-2 py-1 rounded border border-zinc-800">
                  <div class="flex items-center gap-1.5">
                    <span class="font-bold text-purple-300">${escapeHtml(s.name)}</span>
                    <span class="text-[9px] px-1 py-0.2 rounded ${s.spellType === 'heal' ? 'bg-emerald-950 text-emerald-400' : 'bg-purple-950 text-purple-400'}">${s.spellType === 'heal' ? 'Cura' : 'Ataque'}</span>
                  </div>
                  <span class="text-zinc-400 text-[11px]">${s.dice}${s.baseDamage ? '+' + s.baseDamage : ''} | Custo: <strong class="text-purple-300">${s.cost ?? 1}</strong></span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : (typeof c.spells === 'string' && c.spells.trim() !== '' ? `
          <div class="bg-zinc-950/60 p-2 rounded-lg border border-purple-950/40 space-y-0.5">
            <span class="block text-[10px] font-bold uppercase text-purple-400 flex items-center gap-1">
              <i class="fa-solid fa-wand-magic-sparkles"></i> Magias:
            </span>
            <p class="text-xs text-zinc-300 font-mono whitespace-pre-line leading-relaxed">${escapeHtml(c.spells)}</p>
          </div>
        ` : '')}

        <!-- Consumíveis Cadastrados -->
        ${consumablesList.length > 0 ? `
          <div class="bg-zinc-950/60 p-2 rounded-lg border border-emerald-950/40 space-y-1">
            <span class="block text-[10px] font-bold uppercase text-emerald-400 flex items-center gap-1">
              <i class="fa-solid fa-flask"></i> Consumíveis:
            </span>
            <div class="space-y-1">
              ${consumablesList.map(item => `
                <div class="text-xs text-zinc-300 font-mono flex justify-between items-center bg-zinc-900 px-2 py-1 rounded border border-zinc-800">
                  <span class="font-bold text-zinc-200 flex items-center gap-1">
                    <span class="text-amber-400 font-black text-[10px] px-1 bg-amber-950 rounded">x${item.quantity ?? 1}</span>
                    ${escapeHtml(item.name)}
                  </span>
                  <span class="text-emerald-400 text-[11px]">${item.effectType === 'cure_condition' ? (item.conditionTarget ? 'Cura ' + item.conditionTarget : 'Cura Status') : (item.effectType === 'mana' ? '+' + item.value + ' Magia' : '+' + item.value + ' PV')}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${c.skills ? `
          <div class="bg-zinc-950/60 p-2 rounded-lg border border-zinc-800/60 space-y-0.5">
            <span class="block text-[10px] font-bold uppercase text-amber-400 flex items-center gap-1">
              <i class="fa-solid fa-bolt"></i> Habilidades:
            </span>
            <p class="text-xs text-zinc-300 font-mono whitespace-pre-line leading-relaxed">${escapeHtml(c.skills)}</p>
          </div>
        ` : ''}

        ${c.notes ? `<p class="text-xs text-zinc-400 italic bg-zinc-950/30 p-2 rounded border border-zinc-800/40 line-clamp-2">${escapeHtml(c.notes)}</p>` : ''}
      </div>
    `;
    grid.appendChild(card);
  });
}

/**
 * Cria uma cópia duplicada de uma ficha de personagem.
 */
export function duplicateCharacter(id) {
  const original = state.characters.find(c => c.id === id);
  if (!original) return;

  const copy = JSON.parse(JSON.stringify(original));
  copy.id = generateId();
  copy.name = `${original.name} (Cópia)`;
  state.characters.push(copy);
  
  saveData();
  renderAll();
  showToast(`Cópia da ficha de "${original.name}" criada.`);
}

/**
 * Exclui uma ficha de personagem com confirmação.
 */
export function deleteCharacter(id) {
  const char = state.characters.find(c => c.id === id);
  if (!char) return;

  if (confirm(`Tem certeza que deseja excluir a ficha de "${char.name}"?`)) {
    state.characters = state.characters.filter(c => c.id !== id);
    state.selectedForCombat = state.selectedForCombat.filter(sId => sId !== id);
    saveData();
    renderAll();
    showToast(`Ficha removida.`);
  }
}
