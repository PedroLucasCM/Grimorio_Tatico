import React, { useState } from 'react';
import { useDice } from '../../context/DiceContext.jsx';
import { useProfiles } from '../../context/ProfileContext.jsx';

export default function DiceRoller() {
  const { logs, rollDice, clearDiceLog } = useDice();
  const { isMaster } = useProfiles();
  const [count, setCount] = useState(1);
  const [mod, setMod] = useState(0);
  const [isPrivateRoll, setIsPrivateRoll] = useState(false);

  const handleRoll = (sides) => {
    rollDice(sides, Number(count) || 1, Number(mod) || 0, { isPrivate: isMaster && isPrivateRoll });
  };

  const diceTypes = [
    { sides: 4, label: 'd4', color: 'text-zinc-200' },
    { sides: 6, label: 'd6', color: 'text-zinc-200' },
    { sides: 8, label: 'd8', color: 'text-zinc-200' },
    { sides: 10, label: 'd10', color: 'text-zinc-200' },
    { sides: 12, label: 'd12', color: 'text-zinc-200' },
    { sides: 20, label: 'd20', color: 'text-red-400 font-extrabold' },
    { sides: 100, label: 'd100 (Porcentagem)', color: 'text-zinc-200 col-span-3' }
  ];

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Dice Controls */}
        <div className="lg:col-span-1 bg-zinc-900 border border-zinc-800 rounded-xl p-6 space-y-5 shadow-xl">
          <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
            <i className="fa-solid fa-dice-d20 text-red-500"></i> Rolar Dados
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1">
                Quantidade de Dados
              </label>
              <input
                type="number"
                value={count}
                min="1"
                max="50"
                onChange={(e) => setCount(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 focus:border-red-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1">
                Modificador (+ / -)
              </label>
              <input
                type="number"
                value={mod}
                onChange={(e) => setMod(parseInt(e.target.value) || 0)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 focus:border-red-600 focus:outline-none"
              />
            </div>

            {isMaster && (
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-zinc-300 bg-zinc-950/70 border border-zinc-800 rounded-lg px-3 py-2">
                <input
                  type="checkbox"
                  checked={isPrivateRoll}
                  onChange={(e) => setIsPrivateRoll(e.target.checked)}
                  className="rounded border-zinc-700 bg-zinc-900 text-red-600 focus:ring-red-600"
                />
                <span>Rolagem oculta (só Mestre)</span>
              </label>
            )}

            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-2">
                Escolha o Dado
              </label>
              <div className="grid grid-cols-3 gap-2">
                {diceTypes.map((die) => (
                  <button
                    key={die.sides}
                    type="button"
                    onClick={() => handleRoll(die.sides)}
                    className={`p-3 bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 hover:border-red-600 rounded-lg font-bold text-sm transition active:scale-95 ${die.color}`}
                  >
                    {die.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Dice History Log */}
        <div className="lg:col-span-2 bg-zinc-900 border border-zinc-800 rounded-xl p-6 flex flex-col justify-between shadow-xl">
          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
                <i className="fa-solid fa-scroll text-zinc-400"></i> Histórico de Rolagens
              </h3>
              {logs.length > 0 && (
                <button
                  type="button"
                  onClick={clearDiceLog}
                  className="text-xs text-zinc-500 hover:text-red-400 transition"
                >
                  <i className="fa-solid fa-trash me-1"></i> Limpar Histórico
                </button>
              )}
            </div>

            <div className="space-y-2 max-h-[440px] overflow-y-auto pr-2">
              {logs.length === 0 ? (
                <p className="text-xs text-zinc-500 italic py-8 text-center">
                  Nenhum dado rolado ainda nesta sessão.
                </p>
              ) : (
                logs.map((log) => {
                  const modStr = log.mod !== 0 ? (log.mod > 0 ? `+${log.mod}` : `${log.mod}`) : '';
                  return (
                    <div
                      key={log.id}
                      className="bg-zinc-950 p-3 rounded-lg border border-zinc-800/80 flex justify-between items-start text-xs font-mono transition hover:border-zinc-700"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 font-sans font-bold text-zinc-300">
                          <i className="fa-solid fa-dice-d20 text-red-400"></i>
                          <span>
                            {log.count}d{log.sides} {modStr}
                          </span>
                        </div>
                        {log.customText ? (
                          <div className="text-[11px] text-zinc-400 whitespace-pre-line font-mono">
                            {log.customText}
                          </div>
                        ) : (
                          <div className="text-[11px] text-zinc-400">
                            Rolagens: [{log.rolls?.join(', ')}] {modStr}
                          </div>
                        )}
                      </div>

                      <div className="text-right">
                        <span className="text-base font-extrabold text-red-400 font-sans">
                          {log.total}
                        </span>
                        <span className="block text-[10px] text-zinc-500">{log.time}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
