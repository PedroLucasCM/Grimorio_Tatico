import React from 'react';
import { useCombat } from '../../context/CombatContext.jsx';
import { useProfiles } from '../../context/ProfileContext.jsx';
import CombatantCard from './CombatantCard.jsx';

export default function ActiveCombat() {
  const { combat, nextTurn, prevTurn, endCombat, endMyTurn } = useCombat();
  const { isMaster, configured, user } = useProfiles();
  const canControlCombat = !configured || isMaster;

  const activeCombatant = combat.combatants[combat.turnIndex] || null;
  const isMyTurn = Boolean(activeCombatant && user?.id && activeCombatant.ownerProfileId === user.id);

  return (
    <div className="space-y-6">
      {/* Turn & Round Control Header */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 sm:p-6 shadow-xl flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center space-x-4">
          <div className="bg-red-950/80 border border-red-700/50 rounded-xl px-5 py-3 text-center shadow-inner">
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

      {/* Combatants List Ordered by Initiative */}
      <div className="space-y-3">
        {combat.combatants.map((combatant, idx) => (
          <CombatantCard
            key={combatant.instanceId || `${combatant.id}-${idx}`}
            combatant={combatant}
            isActive={idx === combat.turnIndex}
            index={idx}
          />
        ))}
      </div>
    </div>
  );
}
