/**
 * Utilitário de rolagem matemática de dados para o sistema Ecos de Gaia v2.0.
 */
export function rollSingleDie(sides) {
  return Math.floor(Math.random() * sides) + 1;
}

/**
 * Rola teste de Atributo pelas regras oficiais de Ecos de Gaia (Definitivo):
 * - Atributos 1 a 5: Rola Xd20 e escolhe o MAIOR resultado.
 * - Atributo 0 (Regra do Sacrifício / Deficiência): Rola 2d20 e escolhe o MENOR resultado.
 * - Sucesso Crítico: Tirar 19 ou 20 no dado escolhido (Livro p. 5).
 * - Falha Crítica: Tirar 1 ou 2 no dado escolhido (Livro p. 6).
 * - Condição Exausto: Rola 1d20 a menos.
 */
export function rollEcosAttributeTest(attrValue = 1, mod = 0, isExhausted = false) {
  let effectiveAttr = parseInt(attrValue);
  if (isNaN(effectiveAttr)) effectiveAttr = 1;

  if (isExhausted && effectiveAttr > 0) {
    effectiveAttr -= 1;
  }

  // Atributo 0 ou Negativo: Rola 2d20 e escolhe o MENOR (Livro p. 4: caso tenha atributo negativo, retira 5 do resultado final)
  if (effectiveAttr <= 0) {
    const d1 = rollSingleDie(20);
    const d2 = rollSingleDie(20);
    const rolls = [d1, d2];
    const chosenDie = Math.min(d1, d2);
    const isCritSuccess = chosenDie >= 19;
    const isCritFail = chosenDie === 1 || chosenDie === 2;
    const negativePenalty = effectiveAttr < 0 ? -5 : 0;
    const total = chosenDie + mod + negativePenalty;

    const modStr = mod !== 0 ? (mod > 0 ? ` + ${mod}` : ` - ${Math.abs(mod)}`) : '';
    const negStr = negativePenalty !== 0 ? ' - 5 (Atributo Negativo)' : '';
    const formulaText = `2d20 desvantagem [${rolls.join(', ')}] ➔ menor: ${chosenDie}${modStr}${negStr} = ${total}`;

    return {
      attrValue: effectiveAttr,
      diceCount: 2,
      rolls,
      chosenDie,
      isDisadvantage: true,
      mod,
      total,
      isCritSuccess,
      isCritFail,
      formulaText
    };
  }

  // Atributos 1 a 5: Rola Xd20 e escolhe o MAIOR
  const diceCount = Math.min(10, Math.max(1, effectiveAttr));
  const rolls = [];
  for (let i = 0; i < diceCount; i++) {
    rolls.push(rollSingleDie(20));
  }
  const chosenDie = Math.max(...rolls);
  const isCritSuccess = chosenDie >= 19;
  const isCritFail = chosenDie === 1 || chosenDie === 2;
  const total = chosenDie + mod;

  const modStr = mod !== 0 ? (mod > 0 ? ` + ${mod}` : ` - ${Math.abs(mod)}`) : '';
  const formulaText = `${diceCount}d20 [${rolls.join(', ')}] ➔ maior: ${chosenDie}${modStr} = ${total}`;

  return {
    attrValue: effectiveAttr,
    diceCount,
    rolls,
    chosenDie,
    isDisadvantage: false,
    mod,
    total,
    isCritSuccess,
    isCritFail,
    formulaText
  };
}

export function parseAndRollDice(diceExpression) {
  if (!diceExpression) return { rolls: [1], sum: 1, text: '1' };
  
  const match = diceExpression.match(/(\d+)d(\d+)(?:\s*([+-]\s*\d+))?/i);
  if (!match) {
    const fixed = parseInt(diceExpression) || 0;
    return { rolls: [fixed], sum: fixed, text: `${fixed}` };
  }

  const count = parseInt(match[1]);
  const sides = parseInt(match[2]);
  const mod = match[3] ? parseInt(match[3].replace(/\s+/g, '')) : 0;

  const rolls = [];
  let sum = 0;
  for (let i = 0; i < count; i++) {
    const r = rollSingleDie(sides);
    rolls.push(r);
    sum += r;
  }

  const total = sum + mod;
  return {
    count,
    sides,
    mod,
    rolls,
    sum,
    total,
    text: `[${rolls.join(', ')}]${mod !== 0 ? (mod > 0 ? ` + ${mod}` : ` - ${Math.abs(mod)}`) : ''} = ${total}`
  };
}

export function formatTime() {
  return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
