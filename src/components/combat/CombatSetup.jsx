import React from 'react';
import { useCharacters } from '../../context/CharacterContext.jsx';
import { useCombat } from '../../context/CombatContext.jsx';
import { useProfiles } from '../../context/ProfileContext.jsx';

export default function CombatSetup() {
  const { visibleCharacters } = useCharacters();
  const { isMaster, configured } = useProfiles();
  const {
    selectedForCombat,
    toggleSelectForCombat,
    selectAllForCombat,
    startCombat
  } = useCombat();

  if (configured && !isMaster) {
    return (
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-10 text-center shadow-xl space-y-2">
        <i className="fa-solid fa-hourglass-half text-3xl text-zinc-500"></i>
        <h2 className="text-lg font-bold text-zinc-100">Nenhum combate ativo no momento</h2>
        <p className="text-sm text-zinc-400">
          Aguardando o Mestre iniciar o combate. Assim que começar, a ordem de iniciativa aparecerá aqui automaticamente.
        </p>
      </div>
    );
  }

  const getTypeBadge = (type) => {
    switch (type) {
      case 'Jogador':
        return <span className="text-[10px] bg-red-950 text-red-400 px-2 py-0.5 rounded font-bold border border-red-800/50">Jogador</span>;
      case 'Monstro':
        return <span className="text-[10px] bg-amber-950 text-amber-400 px-2 py-0.5 rounded font-bold border border-amber-800/50">Monstro</span>;
      case 'NPC':
      default:
        return <span className="text-[10px] bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded font-bold border border-zinc-700">NPC</span>;
    }
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 shadow-xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-zinc-800">
        <div>
          <h2 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
            <i className="fa-solid fa-crosshairs text-red-500"></i> Preparar Novo Combate
          </h2>
          <p className="text-sm text-zinc-400">
            Selecione quem fará parte do encontro para rolar a iniciativa automaticamente.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => selectAllForCombat(true)}
            className="px-3 py-1.5 text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg transition"
          >
            <i className="fa-solid fa-check-double me-1"></i> Selecionar Todos
          </button>
          <button
            type="button"
            onClick={() => selectAllForCombat(false)}
            className="px-3 py-1.5 text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg transition"
          >
            <i className="fa-solid fa-xmark me-1"></i> Desmarcar Todos
          </button>
        </div>
      </div>

      {visibleCharacters.length === 0 ? (
        <div className="text-center py-12 text-zinc-500">
          <i className="fa-solid fa-users text-3xl mb-2 text-zinc-600 block"></i>
          Nenhum personagem cadastrado. Crie fichas na aba "Fichas & Personagens" antes de iniciar o combate.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 my-6">
          {visibleCharacters.map(char => {
            const isSelected = selectedForCombat.includes(char.id);
            return (
              <label
                key={char.id}
                className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer select-none transition-all ${
                  isSelected
                    ? 'bg-red-950/20 border-red-800/80 shadow-md shadow-red-950/20'
                    : 'bg-zinc-950/60 border-zinc-800/70 hover:border-zinc-700'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => toggleSelectForCombat(char.id)}
                  className="rounded border-zinc-700 bg-zinc-900 text-red-600 focus:ring-red-600 focus:ring-offset-zinc-900 w-4 h-4 cursor-pointer"
                />
                <div className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 font-bold text-sm shrink-0">
                  {char.name?.charAt(0)?.toUpperCase() || '?'}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-zinc-200 truncate">{char.name}</span>
                    {getTypeBadge(char.type)}
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-zinc-400 mt-0.5">
                    <span title="Pontos de Vida"><i className="fa-solid fa-heart text-red-500 me-0.5"></i> {char.hpMax} HP</span>
                    <span title="Defesa / CA"><i className="fa-solid fa-shield text-blue-500 me-0.5"></i> {char.defense} CA</span>
                    <span title="Bônus de Iniciativa"><i className="fa-solid fa-forward text-amber-500 me-0.5"></i> +{char.initBonus || 0}</span>
                  </div>
                </div>
              </label>
            );
          })}
        </div>
      )}

      <div className="pt-4 border-t border-zinc-800 flex flex-wrap justify-between items-center gap-4">
        <div className="text-xs text-zinc-500">
          * A iniciativa é calculada com <span className="text-red-400 font-semibold">1d20 + Bônus de Iniciativa</span>. Desempate automático por Agilidade.
        </div>
        <button
          type="button"
          onClick={startCombat}
          disabled={selectedForCombat.length === 0}
          className={`px-6 py-3 font-bold text-base rounded-xl shadow-lg flex items-center gap-2 transition transform active:scale-95 ${
            selectedForCombat.length === 0
              ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed opacity-50'
              : 'bg-gradient-to-r from-red-700 to-red-600 hover:from-red-600 hover:to-red-500 text-white shadow-red-900/30'
          }`}
        >
          <i className="fa-solid fa-dice-d20 text-lg"></i>
          Iniciar Combate e Rolar Iniciativa ({selectedForCombat.length})
        </button>
      </div>
    </div>
  );
}
