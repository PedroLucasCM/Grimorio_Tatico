import { state, saveData } from '../state.js';
import { showToast, escapeHtml } from '../ui.js';
import { addDiceLogUI } from '../dice.js';
import { addFeedEvent } from '../feed.js';
import { alterHp, getCondColor } from './combat-state.js';
import { renderActiveCombat } from './combat-ui.js';

/**
 * =========================================================================
 * AÇÕES DE COMBATE, ROLAGENS E RESOLUÇÃO DE DANO/CURA
 * =========================================================================
 * Gerencia a seleção de alvos, rolagens de acerto (1d20 + bônus vs Defesa),
 * cálculo de dados de dano/cura/efeito, aplicação de condições e histórico
 * no log de dados e feed.
 */

let pendingAction = null;

/**
 * Prepara uma ação de ataque com arma e abre a seleção de alvos.
 */
export function rollWeaponAction(attackerInstanceId, weaponIndex) {
  const attacker = state.combat.combatants.find(i => i.instanceId === attackerInstanceId);
  if (!attacker || !attacker.weapons || !attacker.weapons[weaponIndex]) return;

  const weapon = attacker.weapons[weaponIndex];
  pendingAction = {
    type: 'weapon',
    actor: attacker,
    weapon
  };

  openTargetModal();
}

/**
 * Prepara o lançamento de magia e valida custo de recursos antes do alvo.
 */
export function rollSpellAction(casterInstanceId, spellIndex) {
  const caster = state.combat.combatants.find(i => i.instanceId === casterInstanceId);
  if (!caster || !caster.spells || !caster.spells[spellIndex]) return;

  const spell = caster.spells[spellIndex];
  const curRes = caster.resourceCurrent ?? 0;
  const spellCost = spell.cost ?? 1;

  if (curRes < spellCost && (caster.resourceMax ?? 0) > 0) {
    if (!confirm(`Atenção: ${caster.name} só possui ${curRes} magia(s) disponível(is) e esta magia custa ${spellCost}. Deseja forçar o lançamento da magia mesmo assim?`)) {
      return;
    }
  }

  pendingAction = {
    type: 'spell',
    actor: caster,
    spell,
    spellIndex
  };

  openTargetModal();
}

/**
 * Prepara o uso de item consumível e valida quantidade em estoque.
 */
export function useConsumableAction(userInstanceId, itemIndex) {
  const user = state.combat.combatants.find(i => i.instanceId === userInstanceId);
  if (!user || !user.consumables || !user.consumables[itemIndex]) return;

  const item = user.consumables[itemIndex];
  if ((item.quantity ?? 0) <= 0) {
    showToast(`O item "${item.name}" está esgotado!`, "error");
    return;
  }

  pendingAction = {
    type: 'item',
    actor: user,
    item,
    itemIndex
  };

  openTargetModal();
}

/**
 * Abre o modal de seleção de alvo para a ação pendente.
 */
export function openTargetModal() {
  if (!pendingAction) return;

  const { type, actor, weapon, spell, item } = pendingAction;

  let targetModal = document.getElementById('target-modal');
  if (!targetModal) {
    targetModal = document.createElement('div');
    targetModal.id = 'target-modal';
    targetModal.className = 'fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4';
    document.body.appendChild(targetModal);
  }

  let title = "Selecionar Alvo";
  let description = "";
  let isBeneficial = false;
  let isGroupAllowed = false;

  if (type === 'weapon') {
    title = `⚔️ Ataque com ${escapeHtml(weapon.name)}`;
    description = `<strong class="text-zinc-200">${escapeHtml(actor.name)}</strong> atacará com <strong class="text-red-400">${escapeHtml(weapon.name)}</strong> (+${weapon.hitBonus} acerto, ${weapon.dice}${weapon.baseDamage ? '+' + weapon.baseDamage : ''} dano).`;
  } else if (type === 'spell') {
    const isHeal = spell.spellType === 'heal';
    isBeneficial = isHeal;
    isGroupAllowed = true;
    title = isHeal ? `✨ Canalizar Cura: ${escapeHtml(spell.name)}` : `🔮 Conjurar Magia: ${escapeHtml(spell.name)}`;
    description = `<strong class="text-zinc-200">${escapeHtml(actor.name)}</strong> conjurará <strong class="text-purple-400">${escapeHtml(spell.name)}</strong> (${isHeal ? 'Cura' : 'Dano'}: ${spell.dice}${spell.baseDamage ? '+' + spell.baseDamage : ''} | Custo: ${spell.cost ?? 1} Magia).`;
  } else if (type === 'item') {
    isBeneficial = item.effectType !== 'damage';
    isGroupAllowed = item.name.includes('Máxima') || item.name.includes('Máximo') || item.name.includes('Grande') || item.name === 'Tenda';
    title = `🧪 Usar Consumível: ${escapeHtml(item.name)}`;
    description = `<strong class="text-zinc-200">${escapeHtml(actor.name)}</strong> usará <strong class="text-emerald-400">${escapeHtml(item.name)}</strong> (Restam: ${item.quantity}).`;
  }

  const allCombatants = state.combat.combatants;

  targetModal.innerHTML = `
    <div class="bg-zinc-900 border border-zinc-800 w-full max-w-md rounded-2xl p-5 shadow-2xl space-y-4 animate-fade-in max-h-[90vh] overflow-y-auto">
      <div class="flex justify-between items-center border-b border-zinc-800 pb-3">
        <h3 class="font-bold text-sm text-zinc-100 flex items-center gap-2">
          ${title}
        </h3>
        <button onclick="closeTargetModal()" class="text-zinc-500 hover:text-white p-1"><i class="fa-solid fa-xmark"></i></button>
      </div>

      <p class="text-xs text-zinc-400 leading-relaxed">
        ${description}
      </p>

      <!-- Opção Especial: Em Si Mesmo (para curas/itens) -->
      ${isBeneficial ? `
        <div class="p-2.5 rounded-xl bg-purple-950/30 border border-purple-800/50 flex justify-between items-center">
          <div>
            <span class="block text-xs font-bold text-purple-300">Em Si Mesmo (${escapeHtml(actor.name)})</span>
            <span class="text-[10px] text-zinc-400">HP: ${actor.hpCurrent}/${actor.hpMax} | Magias: ${actor.resourceCurrent}/${actor.resourceMax}</span>
          </div>
          <button onclick="executePendingAction('${actor.instanceId}')" class="px-3 py-1 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-lg transition shadow">
            Aplicar em Si
          </button>
        </div>
      ` : ''}

      <!-- Opção Especial: Todos os Aliados (para itens em área) -->
      ${isGroupAllowed ? `
        <button onclick="executePendingAction(null, true)" class="w-full p-2.5 rounded-xl bg-blue-950/40 border border-blue-800/60 hover:bg-blue-900/60 text-blue-300 hover:text-white transition flex justify-between items-center text-xs font-bold">
          <span><i class="fa-solid fa-users me-1.5"></i> Aplicar em Todos os Aliados / Grupo</span>
          <span class="text-[10px] bg-blue-900 px-2 py-0.5 rounded">Em Área <i class="fa-solid fa-arrow-right ms-1"></i></span>
        </button>
      ` : ''}

      <!-- Lista de Alvos -->
      <div class="space-y-2">
        <span class="block text-[10px] font-bold uppercase tracking-wider text-zinc-500">
          ${isBeneficial ? 'Ou escolha um Aliado / Combatente:' : 'Escolha o Inimigo / Alvo:'}
        </span>
        <div class="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          ${allCombatants.map(t => {
            const isSelf = t.instanceId === actor.instanceId;
            const hpPct = Math.round((t.hpCurrent / t.hpMax) * 100);
            return `
              <button onclick="executePendingAction('${t.instanceId}')" 
                      class="w-full text-left p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-red-600 hover:bg-zinc-800/80 transition flex justify-between items-center group">
                <div>
                  <div class="flex items-center gap-1.5">
                    <span class="font-bold text-xs text-zinc-200 group-hover:text-white">${escapeHtml(t.name)}</span>
                    <span class="text-[9px] px-1 py-0.2 rounded bg-zinc-800 text-zinc-400">${t.type}</span>
                    ${isSelf ? '<span class="text-[9px] px-1 py-0.2 rounded bg-purple-900 text-purple-200 font-bold">Você</span>' : ''}
                  </div>
                  <div class="text-[10px] text-zinc-500 mt-0.5 flex items-center gap-2">
                    <span class="${hpPct < 30 ? 'text-red-400 font-bold' : (hpPct < 60 ? 'text-amber-400' : 'text-emerald-400')}">HP: ${t.hpCurrent}/${t.hpMax}</span>
                    <span>Def: ${t.defense ?? 10}</span>
                  </div>
                  ${t.conditions.length > 0 ? `
                    <div class="flex gap-1 mt-1">
                      ${t.conditions.map(c => `<span class="text-[8px] px-1 rounded ${getCondColor(c)}">${c}</span>`).join('')}
                    </div>
                  ` : ''}
                </div>
                <span class="text-xs font-bold text-red-400 bg-red-950/80 border border-red-800/60 px-2.5 py-1 rounded-lg group-hover:bg-red-600 group-hover:text-white transition">
                  Selecionar <i class="fa-solid fa-crosshairs ms-1"></i>
                </span>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <div class="pt-3 border-t border-zinc-800 flex justify-between items-center">
        <button onclick="executePendingAction(null, false)" class="text-xs text-zinc-500 hover:text-zinc-300 underline">
          Executar sem Alvo Definido
        </button>
        <button onclick="closeTargetModal()" class="px-3.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold rounded-lg transition">
          Cancelar
        </button>
      </div>
    </div>
  `;

  targetModal.classList.remove('hidden');
}

/**
 * Fecha o modal de alvos e descarta a ação pendente.
 */
export function closeTargetModal() {
  const modal = document.getElementById('target-modal');
  if (modal) modal.classList.add('hidden');
  pendingAction = null;
}

/**
 * Executa a ação pendente (arma, magia ou consumível) no alvo especificado.
 */
export function executePendingAction(targetInstanceId, isGroup = false) {
  if (!pendingAction) return;

  const { type, actor, weapon, spell, item, itemIndex } = pendingAction;
  const target = targetInstanceId ? state.combat.combatants.find(i => i.instanceId === targetInstanceId) : null;

  closeTargetModal();

  const currentTime = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  // 1. ATAQUE COM ARMA
  if (type === 'weapon') {
    const d20 = Math.floor(Math.random() * 20) + 1;
    const hitBonus = weapon.hitBonus || 0;
    const hitTotal = d20 + hitBonus;

    const diceMatch = (weapon.dice || '1d6').match(/(\d+)d(\d+)/i);
    let damageRolls = [];
    let diceSum = 0;
    if (diceMatch) {
      const count = parseInt(diceMatch[1]);
      const sides = parseInt(diceMatch[2]);
      for (let i = 0; i < count; i++) {
        const roll = Math.floor(Math.random() * sides) + 1;
        damageRolls.push(roll);
        diceSum += roll;
      }
    }

    const baseDmg = weapon.baseDamage || 0;
    const totalDamage = diceSum + baseDmg;

    let hitResultText = "";
    let isHit = true;

    if (target) {
      const targetDef = target.defense ?? 10;
      isHit = hitTotal >= targetDef;
      hitResultText = isHit 
        ? ` 🟢 **ACERTOU!** (${hitTotal} vs Defesa ${targetDef})`
        : ` 🔴 **ERROU!** (${hitTotal} vs Defesa ${targetDef})`;
    }

    let logText = `⚔️ **${actor.name}** atacou **${target ? target.name : 'sem alvo'}** com *${weapon.name}*.\n`;
    logText += `🎯 **Acerto:** 1d20 (${d20}) ${hitBonus >= 0 ? '+' : ''}${hitBonus} = **${hitTotal}**${hitResultText}\n`;
    
    if (!target || isHit) {
      logText += `💥 **Dano:** [${damageRolls.join(', ')}] ${baseDmg ? '+ ' + baseDmg : ''} = **${totalDamage}** de Dano`;
    } else {
      logText += `🛡️ **Dano:** Nulo (Ataque bloqueado pela Defesa)`;
    }

    addDiceLogUI({
      time: currentTime,
      sides: 20,
      count: 1,
      mod: hitBonus,
      rolls: [d20],
      total: hitTotal,
      customText: logText
    });

    addFeedEvent({
      type: 'combat',
      title: `${actor.name} atacou ${target ? target.name : 'sem alvo'}`,
      badge: isHit ? 'Acertou' : 'Errou',
      badgeColor: isHit ? 'bg-emerald-950 text-emerald-400 border-emerald-800' : 'bg-red-950 text-red-400 border-red-800',
      detail: `Arma: **${weapon.name}**
Acerto: 1d20 (${d20}) + ${hitBonus} = **${hitTotal}** ${isHit ? '(Superou Defesa ' + (target ? target.defense : 10) + ')' : '(Errou Defesa ' + (target ? target.defense : 10) + ')'}
${isHit ? '💥 Dano: **' + totalDamage + '**' : '🛡️ Ataque Bloqueado'}`
    });

    if (target && isHit) {
      alterHp(target.instanceId, -totalDamage);
      showToast(`💥 ${actor.name} acertou ${target.name} causando ${totalDamage} de dano!`);
    } else if (target && !isHit) {
      showToast(`🛡️ ${actor.name} errou o ataque em ${target.name}!`, "error");
    } else {
      showToast(`${actor.name} atacou com ${weapon.name}! (Dano: ${totalDamage})`);
    }
  }

  // 2. CONJURAÇÃO DE MAGIA
  else if (type === 'spell') {
    const cost = spell.cost ?? 1;
    if ((actor.resourceMax ?? 0) > 0) {
      actor.resourceCurrent = Math.max(0, (actor.resourceCurrent ?? actor.resourceMax) - cost);
    }

    const diceMatch = (spell.dice || '2d8').match(/(\d+)d(\d+)/i);
    let spellRolls = [];
    let diceSum = 0;
    if (diceMatch) {
      const count = parseInt(diceMatch[1]);
      const sides = parseInt(diceMatch[2]);
      for (let i = 0; i < count; i++) {
        const roll = Math.floor(Math.random() * sides) + 1;
        spellRolls.push(roll);
        diceSum += roll;
      }
    }
    const baseValue = spell.baseDamage || 0;
    const totalEffect = diceSum + baseValue;

    // Magia em grupo (Área)
    if (isGroup) {
      const isHeal = spell.spellType === 'heal';
      let targetsList = isHeal 
        ? state.combat.combatants.filter(c => c.type === actor.type || c.type === 'Jogador')
        : state.combat.combatants.filter(c => c.instanceId !== actor.instanceId);

      if (targetsList.length === 0) targetsList = state.combat.combatants;

      targetsList.forEach(t => {
        if (isHeal) {
          alterHp(t.instanceId, totalEffect);
        } else {
          alterHp(t.instanceId, -totalEffect);
          if (spell.condition && !t.conditions.includes(spell.condition)) {
            t.conditions.push(spell.condition);
          }
        }
      });

      let logText = `🔮 **${actor.name}** conjurou a magia em área *${spell.name}*!\n`;
      logText += `✨ **Efeito:** [${spellRolls.join(', ')}] ${baseValue ? '+ ' + baseValue : ''} = **${totalEffect}** ${isHeal ? 'PV restaurados a todos os aliados' : 'de dano em área'}!\n`;
      logText += `🔮 **Custo:** -${cost} Magia (Restam: ${actor.resourceCurrent}/${actor.resourceMax})`;

      addDiceLogUI({ time: currentTime, sides: 20, count: 1, mod: 0, rolls: [totalEffect], total: totalEffect, customText: logText });
      showToast(`✨ ${actor.name} conjurou ${spell.name} afetando ${targetsList.length} combatentes!`);
      addFeedEvent({
        type: 'spell',
        title: `${actor.name} conjurou ${spell.name} em área`,
        badge: isHeal ? `+${totalEffect} PV` : `${totalEffect} Dano`,
        badgeColor: isHeal ? 'bg-emerald-950 text-emerald-400 border-emerald-800' : 'bg-purple-950 text-purple-400 border-purple-800',
        detail: `Alvos: **${targetsList.length} combatentes**
Efeito: **${totalEffect}** ${isHeal ? 'PV restaurados' : 'de dano'}
Custo: -${cost} Magia`
      });
    } 
    // Magia de Cura individual
    else if (spell.spellType === 'heal') {
      const healTarget = target || actor;
      alterHp(healTarget.instanceId, totalEffect);

      let logText = `✨ **${actor.name}** canalizou a magia divina *${spell.name}* em **${healTarget.name}**.\n`;
      logText += `💚 **Cura:** [${spellRolls.join(', ')}] ${baseValue ? '+ ' + baseValue : ''} = **+${totalEffect} PV** restaurados! (HP Atual: ${healTarget.hpCurrent}/${healTarget.hpMax})\n`;
      logText += `🔮 **Custo:** -${cost} Magia (Restam: ${actor.resourceCurrent}/${actor.resourceMax})`;

      addDiceLogUI({ time: currentTime, sides: 20, count: 1, mod: 0, rolls: spellRolls, total: totalEffect, customText: logText });
      showToast(`💚 ${actor.name} curou ${healTarget.name} em +${totalEffect} PV!`);
      addFeedEvent({
        type: 'heal',
        title: `✨ ${actor.name} curou ${healTarget.name}`,
        badge: `+${totalEffect} PV`,
        badgeColor: 'bg-emerald-950 text-emerald-400 border-emerald-800',
        detail: `Magia: **${spell.name}**
Dados: [${spellRolls.join(', ')}] ${baseValue ? '+ ' + baseValue : ''} = **+${totalEffect} PV**
Custo: -${cost} Magia (Restam: ${actor.resourceCurrent}/${actor.resourceMax})`
      });
    }
    // Magia de Dano individual
    else {
      const d20 = Math.floor(Math.random() * 20) + 1;
      const hitBonus = spell.hitBonus || 0;
      const hitTotal = d20 + hitBonus;

      let hitResultText = "";
      let isHit = true;

      if (target) {
        const targetDef = target.defense ?? 10;
        isHit = hitTotal >= targetDef;
        hitResultText = isHit 
          ? ` 🟢 **ACERTOU!** (${hitTotal} vs Defesa ${targetDef})`
          : ` 🔴 **ERROU!** (${hitTotal} vs Defesa ${targetDef})`;
      }

      let logText = `🔮 **${actor.name}** conjurou *${spell.name}* contra **${target ? target.name : 'sem alvo'}**.\n`;
      logText += `🎯 **Acerto Mágico:** 1d20 (${d20}) ${hitBonus >= 0 ? '+' : ''}${hitBonus} = **${hitTotal}**${hitResultText}\n`;
      
      if (!target || isHit) {
        logText += `💥 **Dano:** [${spellRolls.join(', ')}] ${baseValue ? '+ ' + baseValue : ''} = **${totalEffect}** de Dano Mágico\n`;
        if (target && spell.condition && !target.conditions.includes(spell.condition)) {
          target.conditions.push(spell.condition);
          logText += `⚡ **Condição:** Aplicou **${spell.condition}**!\n`;
        }
      } else {
        logText += `🛡️ **Dano:** Nulo (A magia falhou em superar a Defesa)\n`;
      }
      logText += `🔮 **Custo:** -${cost} Magia (Restam: ${actor.resourceCurrent}/${actor.resourceMax})`;

      addDiceLogUI({ time: currentTime, sides: 20, count: 1, mod: hitBonus, rolls: [d20], total: hitTotal, customText: logText });
      addFeedEvent({
        type: 'spell',
        title: `🔮 ${actor.name} conjurou em ${target ? target.name : 'sem alvo'}`,
        badge: isHit ? `${totalEffect} Dano` : 'Errou',
        badgeColor: isHit ? 'bg-purple-950 text-purple-400 border-purple-800' : 'bg-red-950 text-red-400 border-red-800',
        detail: `Magia: **${spell.name}**
Acerto: 1d20 (${d20}) + ${hitBonus} = **${hitTotal}** ${isHit ? '(Acertou)' : '(Errou)'}
${isHit ? '💥 Dano: **' + totalEffect + '**' + (spell.condition ? '\n⚡ Condição: **' + spell.condition + '**' : '') : '🛡️ Magia evadida'}
Custo: -${cost} Magia`
      });

      if (target && isHit) {
        alterHp(target.instanceId, -totalEffect);
        showToast(`🔮 ${actor.name} atingiu ${target.name} com ${spell.name} causando ${totalEffect} de dano!`);
      } else if (target && !isHit) {
        showToast(`🛡️ ${actor.name} errou o lançamento de ${spell.name} em ${target.name}!`, "error");
      } else {
        showToast(`${actor.name} lançou ${spell.name}! (Efeito: ${totalEffect})`);
      }
    }
  }

  // 3. USO DE CONSUMÍVEL
  else if (type === 'item') {
    item.quantity = Math.max(0, (item.quantity ?? 1) - 1);

    const baseChar = state.characters.find(c => c.id === actor.id);
    if (baseChar && Array.isArray(baseChar.consumables) && baseChar.consumables[itemIndex]) {
      baseChar.consumables[itemIndex].quantity = item.quantity;
    }

    // Item em grupo
    if (isGroup) {
      const allies = state.combat.combatants.filter(c => c.type === actor.type || c.type === 'Jogador');
      const targetGroup = allies.length > 0 ? allies : state.combat.combatants;

      targetGroup.forEach(c => {
        if (item.name.includes('Poção Máxima')) {
          alterHp(c.instanceId, 150);
        } else if (item.name.includes('Éter Máximo')) {
          c.resourceCurrent = Math.min(c.resourceMax || 5, (c.resourceCurrent || 0) + 7);
        } else if (item.name.includes('Elixir Grande')) {
          c.hpCurrent = c.hpMax;
          c.resourceCurrent = c.resourceMax;
          c.conditions = [];
        } else if (item.name === 'Tenda') {
          c.hpCurrent = Math.min(c.hpMax, c.hpCurrent + Math.floor(c.hpMax * 0.5));
          c.resourceCurrent = c.resourceMax;
          c.conditions = [];
        }
      });

      let logText = `🧪 **${actor.name}** usou o item em grupo *${item.name}*!\n`;
      logText += `🌟 **Efeito:** Aplicado a todos os ${targetGroup.length} aliados!\n`;
      logText += `📦 **Estoque:** Restam **${item.quantity}** unidades.`;

      addDiceLogUI({ time: currentTime, sides: 100, count: 1, mod: 0, rolls: [100], total: 100, customText: logText });
      showToast(`🌟 ${actor.name} usou ${item.name} em todo o grupo!`);
      addFeedEvent({
        type: 'item',
        title: `🧪 ${actor.name} usou ${item.name}`,
        badge: 'Grupo',
        badgeColor: 'bg-blue-950 text-blue-400 border-blue-800',
        detail: `Item em grupo aplicado a todos os aliados!
Restam: **${item.quantity}** unidade(s)`
      });
    }
    // Uso individual
    else {
      const itemTarget = target || actor;
      let effectDetail = "";

      if (item.effectType === 'heal') {
        let healAmount = 0;
        const diceMatch = (item.value || '').match(/(\d+)d(\d+)/i);
        if (diceMatch) {
          const count = parseInt(diceMatch[1]);
          const sides = parseInt(diceMatch[2]);
          for (let i = 0; i < count; i++) {
            healAmount += Math.floor(Math.random() * sides) + 1;
          }
        } else {
          healAmount = parseInt(item.value) || 10;
        }

        alterHp(itemTarget.instanceId, healAmount);
        effectDetail = `Restaurou **+${healAmount} PV** (HP: ${itemTarget.hpCurrent}/${itemTarget.hpMax})`;

        if (item.name.toLowerCase().includes('primeiros socorros') || item.conditionTarget === 'Sangrando') {
          if (itemTarget.conditions.includes('Sangrando')) {
            itemTarget.conditions = itemTarget.conditions.filter(c => c !== 'Sangrando');
            effectDetail += ` | 🩸 **Sangramento estancado!**`;
          }
        }
      }
      else if (item.effectType === 'mana') {
        const manaGain = parseInt(item.value) || 1;
        itemTarget.resourceCurrent = Math.min(itemTarget.resourceMax || 5, (itemTarget.resourceCurrent || 0) + manaGain);
        effectDetail = `Restaurou **+${manaGain} uso(s) de magia** (${itemTarget.resourceCurrent}/${itemTarget.resourceMax})`;
      }
      else if (item.effectType === 'cure_condition') {
        const condToCure = item.conditionTarget;
        if (condToCure === 'ALL') {
          itemTarget.conditions = [];
          effectDetail = `Removeu **todos os status negativos**!`;
        } else if (condToCure) {
          itemTarget.conditions = itemTarget.conditions.filter(c => c !== condToCure);
          effectDetail = `Removeu o status **${condToCure}**!`;
        } else {
          effectDetail = `Condição purificada.`;
        }
      }
      else if (item.effectType === 'elixir') {
        alterHp(itemTarget.instanceId, 30);
        itemTarget.resourceCurrent = itemTarget.resourceMax;
        itemTarget.conditions = [];
        effectDetail = `Restaurou +30 PV, recuperou todas as magias e limpou status negativos!`;
      }
      else if (item.effectType === 'damage') {
        let dmg = parseInt(item.value) || 5;
        alterHp(itemTarget.instanceId, -dmg);
        effectDetail = `Causou **${dmg} de dano** em ${itemTarget.name}!`;
      }

      let logText = `🧪 **${actor.name}** usou *${item.name}* em **${itemTarget.name}**.\n`;
      logText += `✨ **Efeito:** ${effectDetail}\n`;
      logText += `📦 **Estoque:** Restam **${item.quantity}** unidades.`;

      addDiceLogUI({ time: currentTime, sides: 20, count: 1, mod: 0, rolls: [1], total: 1, customText: logText });
      showToast(`🧪 ${actor.name} usou ${item.name} em ${itemTarget.name}!`);
      addFeedEvent({
        type: 'item',
        title: `🧪 ${actor.name} usou ${item.name}`,
        badge: item.effectType === 'heal' ? 'Cura' : (item.effectType === 'mana' ? 'Magia' : 'Item'),
        badgeColor: 'bg-emerald-950 text-emerald-400 border-emerald-800',
        detail: `Alvo: **${itemTarget.name}**
Efeito: **${effectDetail}**
Estoque restante: **${item.quantity}**`
      });
    }
  }

  saveData();
  renderActiveCombat();
}

/**
 * Rola uma ação rápida extraída do texto de habilidades do personagem.
 */
export function rollCombatAction(instanceId, actionText, icon) {
  const c = state.combat.combatants.find(i => i.instanceId === instanceId);
  if (!c) return;

  const hitMatch = actionText.match(/([+-]\d+)\s*acerto/i) || actionText.match(/([+-]\d+)/);
  const hitBonus = hitMatch ? parseInt(hitMatch[1]) : 0;

  const diceMatch = actionText.match(/(\d+)d(\d+)(?:\s*([+-]\s*\d+))?/i);

  const d20 = Math.floor(Math.random() * 20) + 1;
  const hitTotal = d20 + hitBonus;

  let rollDetail = `Acerto: 1d20 (${d20}) ${hitBonus >= 0 ? '+' : ''}${hitBonus} = ${hitTotal}`;

  if (diceMatch) {
    const numDice = parseInt(diceMatch[1]);
    const diceSides = parseInt(diceMatch[2]);
    const damageMod = diceMatch[3] ? parseInt(diceMatch[3].replace(/\s+/g, '')) : 0;

    const damageRolls = [];
    let damageSum = 0;
    for (let i = 0; i < numDice; i++) {
      const roll = Math.floor(Math.random() * diceSides) + 1;
      damageRolls.push(roll);
      damageSum += roll;
    }
    const damageTotal = damageSum + damageMod;

    rollDetail += ` | Efeito/Dano: [${damageRolls.join(', ')}] ${damageMod >= 0 ? '+' : ''}${damageMod} = ${damageTotal}`;
  }

  const logEntry = {
    time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    sides: 20,
    count: 1,
    mod: hitBonus,
    rolls: [d20],
    total: hitTotal,
    customText: `⚡ **${c.name}** usou "${actionText}":\n${rollDetail}`
  };

  addDiceLogUI(logEntry);
  showToast(`${c.name} usou "${actionText.split('(')[0].trim()}"!`);
  addFeedEvent({
    type: 'combat',
    title: `⚡ ${c.name} usou habilidade`,
    badge: 'Habilidade',
    badgeColor: 'bg-amber-950 text-amber-400 border-amber-800',
    detail: `Habilidade: **${actionText.split('(')[0].trim()}**\n${rollDetail}`
  });
}
