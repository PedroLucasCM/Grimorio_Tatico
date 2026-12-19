import React, { useEffect, useMemo, useState } from 'react';
import { useCombat } from '../../context/CombatContext.jsx';
import { useProfiles } from '../../context/ProfileContext.jsx';
import CombatantCard from './CombatantCard.jsx';
import CombatGrid from './CombatGrid.jsx';

function getCombatantId(combatant, idx) {
  return combatant?.instanceId || combatant?.combatantId || `${combatant?.id}-${idx}`;
}

export default function ActiveCombat() {
  const { combat, nextTurn, prevTurn, endCombat, endMyTurn } = useCombat();
  const { isMaster, configured, user } = useProfiles();
  const canControlCombat = !configured || isMaster;

  const activeCombatant = combat.combatants[combat.turnIndex] || null;
  const activeCombatantId = activeCombatant ? getCombatantId(activeCombatant, combat.turnIndex) : null;
  const isMyTurn = Boolean(activeCombatant && user?.id && activeCombatant.ownerProfileId === user.id);

  const [selectedCombatantId, setSelectedCombatantId] = useState(activeCombatantId);

  useEffect(() => {
    setSelectedCombatantId(activeCombatantId);
  }, [activeCombatantId]);

  const displayedEntry = useMemo(() => {
    const idx = combat.combatants.findIndex(
      (c, i) => getCombatantId(c, i) === selectedCombatantId
    );
    if (idx !== -1) {
      return { combatant: combat.combatants[idx], index: idx, isActive: idx === combat.turnIndex };
    }
    if (activeCombatant) {
      return { combatant: activeCombatant, index: combat.turnIndex, isActive: true };
    }
    return null;
  }, [activeCombatant, combat.combatants, combat.turnIndex, selectedCombatantId]);

  return (
    <div className="space-y-4">
      {/* Turn & Round Control Header */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 sm:p-5 shadow-xl flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center space-x-4">
          <div className="bg-red-950/80 border border-red-700/50 rounded-xl px-5 py-2.5 text-center shadow-inner">
            <span className="block text-xs uppercase font-bold text-red-400 tracking-wider">Rodada</span>
            <span className="text-3xl font-black text-white">{combat.round}</span>
          </div>
          <div>
            <span className="text-xs font-semibold uppercase text-zinc-400">Turno Atual:</span>
            <h3 className="text-xl sm:text-2xl font-black text-red-400 tracking-tight flex items-center gap-2">
              {activeCombatant ? (
                <>
                  <i className="fa-solid fa-play text-red-500 text-sm animate-pulse"></i>
                  {activeCombatant.name}
                </>
              ) : (
                '---'
              )}
            </h3>
          </div>
        </div>

        {canControlCombat ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={prevTurn}
              className="px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-sm rounded-xl border border-zinc-700 transition flex items-center gap-1.5 active:scale-95"
              title="Voltar ao turno anterior"
            >
              <i className="fa-solid fa-backward-step"></i> Anterior
            </button>
            <button
              type="button"
              onClick={nextTurn}
              className="px-6 py-2.5 bg-red-600 hover:bg-red-500 text-white font-extrabold text-sm rounded-xl shadow-lg shadow-red-950 transition flex items-center gap-2 transform active:scale-95"
              title="Avançar para o próximo turno"
            >
              Próximo <i className="fa-solid fa-forward-step"></i>
            </button>
            <button
              type="button"
              onClick={endCombat}
              className="px-3.5 py-2.5 bg-zinc-950 hover:bg-red-950 text-red-400 hover:text-red-300 font-bold text-xs rounded-xl border border-zinc-800 hover:border-red-800 transition flex items-center gap-1 active:scale-95"
              title="Encerrar o combate e limpar a iniciativa"
            >
              <i className="fa-solid fa-stop"></i> Encerrar
            </button>
          </div>
        ) : isMyTurn ? (
          <button
            type="button"
            onClick={endMyTurn}
            className="px-6 py-2.5 bg-red-600 hover:bg-red-500 text-white font-extrabold text-sm rounded-xl shadow-lg shadow-red-950 transition flex items-center gap-2 transform active:scale-95"
            title="Encerrar seu turno atual e passar para o próximo combatente"
          >
            <i className="fa-solid fa-forward-step"></i> Encerrar Meu Turno
          </button>
        ) : (
          <span className="text-xs font-semibold text-zinc-400 bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-lg">
            <i className="fa-solid fa-eye me-1.5 text-zinc-500"></i>
            {activeCombatant ? `Turno de ${activeCombatant.name}` : 'Modo Jogador (sincronizado)'}
          </span>
        )}
      </div>

      {/* Main Tactical Layout: Initiative List (Left) + Active Card & Grid (Center/Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Sidebar: Compact Initiative Order */}
        <aside className="lg:col-span-4 xl:col-span-3 bg-zinc-900 border border-zinc-800 rounded-xl p-3 space-y-2.5 shadow-xl">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
              <i className="fa-solid fa-list-ol text-red-500"></i>
              <span>Ordem de Iniciativa</span>
            </h4>
            <span className="text-[11px] text-zinc-500 font-semibold">
              {combat.combatants.length}
            </span>
          </div>

          <ul className="space-y-1.5 max-h-[75vh] overflow-y-auto pr-1">
            {combat.combatants.map((combatant, idx) => {
              const id = getCombatantId(combatant, idx);
              const isTurn = idx === combat.turnIndex;
              const isSelected = id === displayedEntry?.combatant?.instanceId || id === selectedCombatantId;
              const showPrivate = !configured || isMaster || combatant.hasPrivateState !== false;
              const hpMax = combatant.hpMax ?? 0;
              const hpCurrent = combatant.hpCurrent ?? hpMax;

              let typeDot = 'bg-red-500';
              if (combatant.type === 'Jogador') typeDot = 'bg-blue-500';
              if (combatant.type === 'NPC') typeDot = 'bg-amber-500';

              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => setSelectedCombatantId(id)}
                    className={`w-full text-left rounded-xl p-2 border transition flex items-center justify-between gap-2 ${
                      isTurn
                        ? 'bg-red-950/40 border-red-600/80 shadow'
                        : isSelected
                        ? 'bg-zinc-800/80 border-zinc-600'
                        : 'bg-zinc-950/60 border-zinc-800/80 hover:bg-zinc-800/50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-center text-xs font-black text-zinc-200 shrink-0">
                        {combatant.rolledInit ?? 0}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${typeDot}`}></span>
                          <span className="text-xs font-bold text-zinc-100 truncate">
                            {combatant.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-zinc-400">
                          {isTurn && (
                            <span className="text-red-400 font-bold uppercase">Turno ativo</span>
                          )}
                          {showPrivate && (
                            <span className="text-emerald-400 font-semibold">
                              PV {hpCurrent}/{hpMax}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {isTurn && (
                      <i className="fa-solid fa-play text-red-500 text-xs shrink-0 animate-pulse"></i>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Center/Right Column: Active Combatant Card (Top) + Gridded Map (Bottom) */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
          {displayedEntry && (
            <div className="space-y-2">
              {!displayedEntry.isActive && activeCombatantId && (
                <div className="flex items-center justify-between bg-zinc-900/90 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs">
                  <span className="text-zinc-400">
                    Visualizando <strong className="text-zinc-200">{displayedEntry.combatant.name}</strong> (fora do turno ativo)
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedCombatantId(activeCombatantId)}
                    className="text-red-400 hover:text-red-300 font-bold"
                  >
                    Voltar ao turno ativo
                  </button>
                </div>
              )}

              <CombatantCard
                combatant={displayedEntry.combatant}
                isActive={displayedEntry.isActive}
                index={displayedEntry.index}
              />
            </div>
          )}

          <CombatGrid
            selectedCombatantId={selectedCombatantId}
            onSelectCombatant={setSelectedCombatantId}
          />
        </div>
      </div>
    </div>
  );
}
