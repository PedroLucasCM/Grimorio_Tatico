import { addFeedEvent } from './feed.js';

export function rollDice(sides) {
  const count = parseInt(document.getElementById('dice-count').value) || 1;
  const mod = parseInt(document.getElementById('dice-mod').value) || 0;

  const rolls = [];
  let sum = 0;

  for (let i = 0; i < count; i++) {
    const roll = Math.floor(Math.random() * sides) + 1;
    rolls.push(roll);
    sum += roll;
  }

  const total = sum + mod;
  const time = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  const logEntry = {
    time,
    sides,
    count,
    mod,
    rolls,
    total
  };

  addDiceLogUI(logEntry);

  const modStr = mod !== 0 ? (mod > 0 ? ` + ${mod}` : ` - ${Math.abs(mod)}`) : '';
  addFeedEvent({
    type: 'dice',
    title: `Rolagem: ${count}d${sides}${modStr}`,
    badge: `Total: ${total}`,
    badgeColor: 'bg-blue-950 text-blue-400 border-blue-800',
    detail: `Dados: [${rolls.join(', ')}] ${modStr}\nTotal: **${total}**`,
    time
  });
}

export function addDiceLogUI(entry) {
  const logContainer = document.getElementById('dice-log');
  if (!logContainer) return;
  
  if (logContainer.querySelector('p')) {
    logContainer.innerHTML = '';
  }

  const card = document.createElement('div');
  card.className = "p-3 bg-zinc-950 border border-zinc-800 rounded-lg flex justify-between items-center text-xs animate-fade-in";

  if (entry.customText) {
    card.innerHTML = `
      <div class="w-full">
        <span class="block text-zinc-300 font-mono text-xs leading-relaxed">${entry.customText}</span>
        <span class="block text-[9px] text-zinc-600 text-right mt-1">${entry.time}</span>
      </div>
    `;
  } else {
    const modStr = entry.mod !== 0 ? (entry.mod > 0 ? ` + ${entry.mod}` : ` - ${Math.abs(entry.mod)}`) : '';
    const rollsDetail = entry.rolls.length > 1 ? `[${entry.rolls.join(', ')}]${modStr}` : `[${entry.rolls[0]}]${modStr}`;

    card.innerHTML = `
      <div>
        <span class="font-bold text-red-400 text-sm me-2">${entry.count}d${entry.sides}${modStr}</span>
        <span class="text-zinc-400 font-mono">${rollsDetail}</span>
      </div>
      <div class="text-right">
        <span class="font-black text-lg text-white font-mono">${entry.total}</span>
        <span class="block text-[9px] text-zinc-600">${entry.time}</span>
      </div>
    `;
  }

  logContainer.prepend(card);
}

export function clearDiceLog() {
  const logContainer = document.getElementById('dice-log');
  if (logContainer) {
    logContainer.innerHTML = '<p class="text-xs text-zinc-500 italic">Nenhum dado rolado ainda nesta sessão.</p>';
  }
}

