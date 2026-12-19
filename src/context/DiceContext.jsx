import React, { createContext, useContext, useState, useCallback } from 'react';
import { useFeed } from './FeedContext.jsx';
import { formatTime } from '../utils/diceRoller.js';

const DiceContext = createContext(null);

export function DiceProvider({ children }) {
  const [logs, setLogs] = useState([]);
  const { addFeedEvent } = useFeed();

  const addDiceLog = useCallback((entry) => {
    setLogs(prev => [entry, ...prev.slice(0, 49)]);
  }, []);

  const clearDiceLog = useCallback(() => {
    setLogs([]);
  }, []);

  const rollDice = useCallback((sides, count = 1, mod = 0, options = {}) => {
    const isPrivate = Boolean(options?.isPrivate);
    const rolls = [];
    let sum = 0;
    for (let i = 0; i < count; i++) {
      const r = Math.floor(Math.random() * sides) + 1;
      rolls.push(r);
      sum += r;
    }

    const total = sum + mod;
    const time = formatTime();

    const logEntry = {
      id: 'dice_' + Math.random().toString(36).substr(2, 9),
      time,
      sides,
      count,
      mod,
      rolls,
      total
    };

    addDiceLog(logEntry);

    const modStr = mod !== 0 ? (mod > 0 ? ` + ${mod}` : ` - ${Math.abs(mod)}`) : '';
    addFeedEvent({
      type: 'dice',
      title: `Rolagem: ${count}d${sides}${modStr}`,
      badge: `Total: ${total}`,
      badgeColor: 'bg-blue-950 text-blue-400 border-blue-800',
      detail: `Dados: [${rolls.join(', ')}] ${modStr}\nTotal: **${total}**`,
      time,
      isPrivate
    });

    return total;
  }, [addDiceLog, addFeedEvent]);

  return (
    <DiceContext.Provider value={{ logs, rollDice, addDiceLog, clearDiceLog }}>
      {children}
    </DiceContext.Provider>
  );
}

export function useDice() {
  const ctx = useContext(DiceContext);
  if (!ctx) throw new Error('useDice must be used within DiceProvider');
  return ctx;
}
