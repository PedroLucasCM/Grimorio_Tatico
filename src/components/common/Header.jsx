import React, { useRef } from 'react';
import { useCharacters } from '../../context/CharacterContext.jsx';
import { useCombat } from '../../context/CombatContext.jsx';
import ThemeToggleButton from './ThemeToggleButton.jsx';

export default function Header({
  activeTab,
  setActiveTab,
  currentProfile,
  isMaster,
  currentCampaign,
  campaigns,
  onSelectCampaign,
  onExitCampaign,
  onLogout,
}) {
  const { visibleCharacters, exportData, importData } = useCharacters();
  const { combat } = useCombat();
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      importData(file);
      e.target.value = '';
    }
  };

  return (
    <header className="border-b border-zinc-800 bg-zinc-950 sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap justify-between items-center gap-3">
        {/* Logo e Título */}
        <div className="header-branding flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-red-600 to-zinc-900 flex items-center justify-center text-white font-extrabold text-xl shadow-lg border border-red-500/30">
            <i className="fa-solid fa-dragon text-red-400 me-0.5"></i>
          </div>
          <div>
            <h1 className="font-extrabold text-lg md:text-xl tracking-tight text-zinc-100 flex items-center gap-2">
              GRIMÓRIO TÁTICO
              <span className="text-xs font-semibold px-2 py-0.5 bg-red-950/80 text-red-400 border border-red-800/50 rounded-full">
                Ecos de Gaia
              </span>
            </h1>
            <p className="text-xs text-zinc-400 hidden sm:block">
              Gerenciador de Fichas, Magias & Combate por Turnos
            </p>
          </div>
        </div>

        {/* Navegação Principal */}
        <nav className="flex items-center bg-zinc-900/90 p-1 rounded-lg border border-zinc-800 space-x-1">
          <button
            onClick={() => setActiveTab('chars')}
            className={`px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-all flex items-center gap-2 ${
              activeTab === 'chars'
                ? 'bg-red-600 text-white shadow'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <i className="fa-solid fa-users text-xs"></i>
            <span>Personagens</span>
            <span className="text-[10px] text-zinc-400 bg-zinc-950/60 px-1.5 py-0.2 rounded-full border border-zinc-700/50">
              {visibleCharacters.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('map')}
            className={`px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-all flex items-center gap-2 ${
              activeTab === 'map'
                ? 'bg-red-600 text-white shadow'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <i className="fa-solid fa-map text-xs"></i>
            <span>Mapa</span>
          </button>

          <button
            onClick={() => setActiveTab('combat')}
            className={`px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-all flex items-center gap-2 ${
              activeTab === 'combat'
                ? 'bg-red-600 text-white shadow'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <i className="fa-solid fa-swords text-xs"></i>
            <span>Combate</span>
            {combat.active && (
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('dice')}
            className={`px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-all flex items-center gap-2 ${
              activeTab === 'dice'
                ? 'bg-red-600 text-white shadow'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <i className="fa-solid fa-dice-d20 text-xs"></i>
            <span>Dados</span>
          </button>

          <button
            onClick={() => setActiveTab('documents')}
            className={`px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-all flex items-center gap-2 ${
              activeTab === 'documents'
                ? 'bg-red-600 text-white shadow'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <i className="fa-solid fa-file-lines text-xs"></i>
            <span>Documentos</span>
          </button>

          {isMaster && (
            <button
              onClick={() => setActiveTab('settings')}
              className={`px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-all flex items-center gap-2 ${
                activeTab === 'settings'
                  ? 'bg-red-600 text-white shadow'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
              }`}
            >
              <i className="fa-solid fa-gear text-xs"></i>
              <span>Configurações</span>
            </button>
          )}
        </nav>

        {/* Ações de Backup */}
        <div className="flex items-center space-x-2">
          {campaigns.length > 1 ? (
            <label className="sr-only" htmlFor="active-campaign-select">Campanha ativa</label>
          ) : null}
          {campaigns.length > 1 ? (
            <select
              id="active-campaign-select"
              value={currentCampaign.id}
              onChange={(event) => onSelectCampaign(event.target.value)}
              className="max-w-40 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-2 text-xs text-zinc-300"
            >
              {campaigns.map((campaign) => (
                <option key={campaign.id} value={campaign.id}>{campaign.name}</option>
              ))}
            </select>
          ) : (
            <span className="hidden lg:inline max-w-40 truncate text-xs text-zinc-500" title={currentCampaign.name}>
              <i className="fa-solid fa-book-open me-1.5"></i>{currentCampaign.name}
            </span>
          )}
          <span className="hidden sm:inline text-xs text-zinc-400">
            <i className="fa-solid fa-user me-1.5"></i>{currentProfile.name}
          </span>
          <ThemeToggleButton />
          <button
            onClick={onExitCampaign}
            title="Voltar para seleção de mesas"
            className="p-2 text-xs bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-lg border border-zinc-800 transition flex items-center gap-1.5"
          >
            <i className="fa-solid fa-table-list"></i>
            <span className="hidden md:inline">Mesas</span>
          </button>
          <button
            onClick={onLogout}
            title="Sair da conta"
            className="p-2 text-xs bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-lg border border-zinc-800 transition"
          >
            <i className="fa-solid fa-right-from-bracket"></i>
            <span className="sr-only">Sair da conta</span>
          </button>
          <button
            onClick={exportData}
            title="Exportar Backup JSON"
            className="p-2 text-xs bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-lg border border-zinc-800 transition flex items-center gap-1.5"
          >
            <i className="fa-solid fa-download"></i>
            <span className="hidden sm:inline">Backup</span>
          </button>

          <label
            title="Importar Backup JSON"
            className="p-2 text-xs bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-lg border border-zinc-800 transition cursor-pointer flex items-center gap-1.5"
          >
            <i className="fa-solid fa-upload"></i>
            <span className="hidden sm:inline">Restaurar</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>
      </div>
    </header>
  );
}
