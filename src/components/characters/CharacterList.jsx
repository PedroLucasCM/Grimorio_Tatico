import React, { useRef } from 'react';
import { useCharacters } from '../../context/CharacterContext.jsx';
import CharacterCard from './CharacterCard.jsx';
import CharacterModal from './CharacterModal.jsx';
import CharacterViewModal from './CharacterViewModal.jsx';

export default function CharacterList() {
  const {
    visibleCharacters,
    sharedCharacters,
    categoryFilter,
    setCategoryFilter,
    searchQuery,
    setSearchQuery,
    openModal,
    importCharacter
  } = useCharacters();
  const importInputRef = useRef(null);

  const countAll = visibleCharacters.length + sharedCharacters.length;
  const countPjs = visibleCharacters.filter(c => c.type === 'Jogador').length;
  const countNpcs = visibleCharacters.filter(c => c.type === 'NPC').length;
  const countMonsters = visibleCharacters.filter(c => c.type === 'Monstro').length;

  const filteredCharacters = visibleCharacters.filter(c => {
    const matchesCategory = categoryFilter === 'ALL' || c.type === categoryFilter;
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.characterClass && c.characterClass.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  }).map((character) => ({ character, restricted: false }));
  if (categoryFilter === 'ALL') {
    filteredCharacters.push(...sharedCharacters
      .filter((character) => character.name.toLowerCase().includes(searchQuery.toLowerCase()))
      .map((character) => ({ character, restricted: true })));
  }

  const getSubtabClass = (category) => {
    const isActive = categoryFilter === category;
    return `px-3 py-1.5 text-xs font-bold rounded-md transition whitespace-nowrap ${
      isActive ? 'bg-red-600 text-white shadow' : 'text-zinc-400 hover:text-white'
    }`;
  };

  const handleImportChange = (event) => {
    const file = event.target.files?.[0];
    if (file) importCharacter(file);
    event.target.value = '';
  };

  return (
    <div className="space-y-4">
      {/* Barra Superior: Filtros de Categoria e Pesquisa */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-3 bg-zinc-950/60 p-3 rounded-xl border border-zinc-800">
        <div className="flex items-center space-x-1 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
          <button onClick={() => setCategoryFilter('ALL')} className={getSubtabClass('ALL')}>
            Todos ({countAll})
          </button>
          <button onClick={() => setCategoryFilter('Jogador')} className={getSubtabClass('Jogador')}>
            Jogadores ({countPjs})
          </button>
          <button onClick={() => setCategoryFilter('NPC')} className={getSubtabClass('NPC')}>
            NPCs ({countNpcs})
          </button>
          <button onClick={() => setCategoryFilter('Monstro')} className={getSubtabClass('Monstro')}>
            Monstros ({countMonsters})
          </button>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-zinc-500 text-xs"></i>
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Buscar por nome ou classe..."
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9 pr-3 py-1.5 text-sm text-zinc-200 focus:outline-none focus:border-red-600"
            />
          </div>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="px-3 py-2 border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 font-semibold text-sm rounded-lg transition flex items-center gap-2 whitespace-nowrap"
          >
            <i className="fa-solid fa-file-import text-xs"></i>
            <span>Importar ficha</span>
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportChange}
            className="hidden"
          />

          <button
            onClick={() => openModal()}
            className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-bold text-sm rounded-lg shadow transition flex items-center gap-2 whitespace-nowrap"
          >
            <i className="fa-solid fa-user-plus text-xs"></i>
            <span>Criar Ficha</span>
          </button>
        </div>
      </div>

      {/* Grid de Fichas */}
      {filteredCharacters.length === 0 ? (
        <div className="text-center py-12 bg-zinc-900/50 rounded-xl border border-zinc-800">
          <i className="fa-solid fa-address-card text-4xl text-zinc-600 mb-2"></i>
          <p className="text-sm text-zinc-400">Nenhuma ficha encontrada nesta categoria.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCharacters.map(({ character, restricted }) => (
            <CharacterCard key={character.id} character={character} restricted={restricted} />
          ))}
        </div>
      )}

      {/* Modal de Criação / Edição */}
      <CharacterModal />
      <CharacterViewModal />
    </div>
  );
}
