import React, { useMemo, useState } from 'react';
import MapViewport from './MapViewport.jsx';
import { findShortestRoute } from './routeFinder.js';

const tabOptions = [
  { id: 'settlements', label: 'Cidades', icon: 'fa-city' },
  { id: 'states', label: 'Reinos', icon: 'fa-flag' },
  { id: 'rivers', label: 'Rios', icon: 'fa-water' },
  { id: 'routes', label: 'Rotas', icon: 'fa-route' },
];

function formatPopulation(population) {
  if (!Number.isFinite(population)) return 'População não informada';
  return `População: ${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(population)}`;
}

function formatNumber(value) {
  return Number.isFinite(value)
    ? new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(value)
    : null;
}

export default function AzgaarMapExplorer({ mapData, imageUrl }) {
  const [activeTab, setActiveTab] = useState('settlements');
  const [search, setSearch] = useState('');
  const [selectedStateId, setSelectedStateId] = useState(null);
  const [selectedSettlementId, setSelectedSettlementId] = useState(null);
  const [routeSelection, setRouteSelection] = useState(null);
  const [showRivers, setShowRivers] = useState(true);
  const [showRoutes, setShowRoutes] = useState(false);

  const selectedSettlement = mapData.settlements.find((place) => place.id === selectedSettlementId);
  const filteredSettlements = useMemo(() => mapData.settlements.filter((place) => (
    (selectedStateId === null || place.stateId === selectedStateId)
    && place.name.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR'))
  )), [mapData.settlements, search, selectedStateId]);

  const filteredStates = useMemo(() => mapData.states.filter((state) => (
    state.name.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR'))
  )), [mapData.states, search]);

  const filteredRivers = useMemo(() => mapData.rivers.filter((river) => (
    river.name.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR'))
  )), [mapData.rivers, search]);

  const filteredRoutes = useMemo(() => mapData.routes.filter((route) => (
    route.group.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR'))
  )), [mapData.routes, search]);

  const settlementCountsByState = useMemo(() => {
    const counts = new Map();
    mapData.settlements.forEach((place) => counts.set(place.stateId, (counts.get(place.stateId) || 0) + 1));
    return counts;
  }, [mapData.settlements]);

  const handleSettlementClick = (event, place) => {
    if (!event.ctrlKey || event.button !== 0) {
      setSelectedSettlementId(place.id);
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    if (!routeSelection?.startCity || routeSelection.endCity) {
      setRouteSelection({ startCity: place, endCity: null, route: null });
      setSelectedSettlementId(place.id);
      return;
    }

    if (routeSelection.startCity.id === place.id) {
      setRouteSelection({ startCity: place, endCity: null, route: null });
      return;
    }

    setRouteSelection({
      startCity: routeSelection.startCity,
      endCity: place,
      route: findShortestRoute(routeSelection.startCity, place, mapData.routes),
    });
    setSelectedSettlementId(place.id);
  };

  const resetRouteSelection = () => setRouteSelection(null);

  const pathFromPoints = (points) => points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point[0]},${point[1]}`)
    .join(' ');

  const renderMapOverlay = (width, height) => (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="absolute inset-0 h-full w-full"
      aria-label="Pontos do mapa Azgaar"
    >
      {showRoutes && mapData.routes.map((route) => (
        <path key={`route-${route.id}`} d={pathFromPoints(route.points)} fill="none" stroke="#f59e0b" strokeWidth="2" opacity="0.7" />
      ))}
      {showRivers && mapData.rivers.map((river) => (
        <path key={`river-${river.id}`} d={pathFromPoints(river.points)} fill="none" stroke="#38bdf8" strokeWidth="3" opacity="0.8" />
      ))}
      {routeSelection?.route && (
        <path
          d={pathFromPoints(routeSelection.route.points)}
          fill="none"
          stroke="#facc15"
          strokeWidth="12"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.95"
          pointerEvents="none"
        />
      )}
      {mapData.settlements.map((place) => (
        <g
          key={`settlement-${place.id}`}
          className="cursor-pointer"
          onClick={(event) => handleSettlementClick(event, place)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              handleSettlementClick(event, place);
            }
          }}
          onContextMenu={(event) => {
            if (event.ctrlKey) event.preventDefault();
          }}
          role="button"
          tabIndex={0}
          aria-label={`${place.name}, ${place.stateName}`}
        >
          <circle cx={place.x} cy={place.y} r="20" fill="transparent" />
          <circle
            cx={place.x}
            cy={place.y}
            r={selectedSettlementId === place.id ? 12 : 7}
            fill={selectedSettlementId === place.id ? '#fbbf24' : place.capital ? '#ef4444' : '#f8fafc'}
            stroke="#18181b"
            strokeWidth="3"
            pointerEvents="none"
          />
          <title>{place.name} — {place.stateName}</title>
        </g>
      ))}
    </svg>
  );

  return (
    <div className="flex flex-col gap-5">
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="font-bold text-zinc-100">{mapData.info.name}</h3>
            <p className="text-xs text-zinc-500">
              {mapData.settlements.length} cidades · {mapData.states.length} reinos · {mapData.rivers.length} rios · {mapData.routes.length} rotas
            </p>
          </div>
          {mapData.info.version && <span className="text-xs text-zinc-500">Azgaar {mapData.info.version}</span>}
        </div>

        {imageUrl ? (
          <MapViewport
            imageUrl={imageUrl}
            alt={`Mapa de ${mapData.info.name}`}
            aspectRatio={`${mapData.info.width} / ${mapData.info.height}`}
          >
            {renderMapOverlay(mapData.info.width, mapData.info.height)}
          </MapViewport>
        ) : (
          <div className="flex min-h-64 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 p-6 text-center text-sm text-zinc-500">
            Envie também uma imagem SVG ou PNG para ver os pontos e os caminhos sobre o mapa.
          </div>
        )}

        {selectedSettlement && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-900/70 p-3">
            <div>
              <p className="font-semibold text-zinc-100">{selectedSettlement.name}</p>
              <p className="text-xs text-zinc-400">
                {selectedSettlement.stateName} · {formatPopulation(selectedSettlement.population)}
              </p>
            </div>
            <button type="button" onClick={() => setSelectedSettlementId(null)} className="text-xs text-zinc-400 hover:text-white">
              Limpar seleção
            </button>
          </div>
        )}

        {routeSelection && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-700/50 bg-amber-950/30 p-3 text-sm">
            <p className="text-amber-100">
              {!routeSelection.endCity
                ? `Origem: ${routeSelection.startCity.name}. Ctrl + clique em outra cidade para traçar a rota.`
                : routeSelection.route
                  ? `Menor rota: ${routeSelection.startCity.name} → ${routeSelection.endCity.name}`
                  : `Não foi encontrada uma rota entre ${routeSelection.startCity.name} e ${routeSelection.endCity.name}.`}
            </p>
            <button type="button" onClick={resetRouteSelection} className="text-xs font-semibold text-amber-200 hover:text-white">
              Limpar rota
            </button>
          </div>
        )}

        <p className="text-xs text-zinc-500">Ctrl + clique esquerdo em duas cidades para destacar a menor rota pela rede de rotas do Azgaar.</p>

        {imageUrl && (
          <div className="flex flex-wrap gap-4 text-xs text-zinc-300">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={showRivers} onChange={(event) => setShowRivers(event.target.checked)} />
              <span><i className="fa-solid fa-water me-1 text-sky-400"></i>Rios</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={showRoutes} onChange={(event) => setShowRoutes(event.target.checked)} />
              <span><i className="fa-solid fa-route me-1 text-amber-400"></i>Rotas</span>
            </label>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60">
        <div className="flex flex-wrap gap-1 border-b border-zinc-800 p-2">
          {tabOptions.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setSearch('');
              }}
              className={`rounded-md px-2.5 py-2 text-xs font-semibold ${
                activeTab === tab.id ? 'bg-red-600 text-white' : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'
              }`}
            >
              <i className={`fa-solid ${tab.icon} me-1.5`}></i>{tab.label}
            </button>
          ))}
        </div>

        <div className="space-y-3 p-3">
          <label className="block">
            <span className="sr-only">Buscar dados do mapa</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={`Buscar ${activeTab === 'settlements' ? 'cidades' : activeTab === 'states' ? 'reinos' : activeTab === 'rivers' ? 'rios' : 'rotas'}...`}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
            />
          </label>

          {activeTab === 'settlements' && (
            <>
              <label className="block">
                <span className="mb-1 block text-xs text-zinc-500">Filtrar por reino</span>
                <select
                  value={selectedStateId === null ? '' : selectedStateId}
                  onChange={(event) => setSelectedStateId(event.target.value === '' ? null : Number(event.target.value))}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                >
                  <option value="">Todos os reinos</option>
                  {mapData.states.map((state) => (
                    <option key={state.id} value={state.id}>{state.name}</option>
                  ))}
                </select>
              </label>
              <ul className="max-h-[28rem] divide-y divide-zinc-800 overflow-y-auto">
                {filteredSettlements.slice(0, 100).map((place) => (
                  <li key={place.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedSettlementId(place.id)}
                      className={`w-full px-2 py-2 text-left hover:bg-zinc-800/70 ${selectedSettlementId === place.id ? 'bg-zinc-800' : ''}`}
                    >
                      <span className="flex items-center justify-between gap-2 text-sm font-medium text-zinc-100">
                        <span className="truncate">{place.name}</span>
                        {place.capital && <span className="text-[10px] uppercase tracking-wide text-red-300">Capital</span>}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-zinc-500">{place.stateName} · {formatPopulation(place.population)}</span>
                    </button>
                  </li>
                ))}
                {filteredSettlements.length === 0 && (
                  <li className="px-2 py-4 text-sm text-zinc-500">Nenhuma cidade encontrada.</li>
                )}
              </ul>
              <p className="text-xs text-zinc-500">
                Exibindo {Math.min(filteredSettlements.length, 100)} de {filteredSettlements.length} cidades.
              </p>
            </>
          )}

          {activeTab === 'states' && (
            <ul className="max-h-[34rem] divide-y divide-zinc-800 overflow-y-auto">
              {filteredStates.map((state) => (
                <li key={state.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStateId(state.id);
                      setActiveTab('settlements');
                      setSearch('');
                    }}
                    className="flex w-full items-center justify-between gap-2 px-2 py-3 text-left hover:bg-zinc-800/70"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-zinc-100">{state.name}</span>
                      <span className="mt-0.5 block text-xs text-zinc-500">
                        {formatNumber(state.area) !== null && `Área: ${formatNumber(state.area)}${mapData.info.areaUnit ? ` ${mapData.info.areaUnit}` : ''}`}
                        {state.urban !== null && state.rural !== null && ` · Pop.: ${formatNumber(state.urban + state.rural)}`}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-zinc-500">{settlementCountsByState.get(state.id) || 0} cidades</span>
                  </button>
                </li>
              ))}
              {filteredStates.length === 0 && <li className="px-2 py-4 text-sm text-zinc-500">Nenhum reino encontrado.</li>}
            </ul>
          )}

          {activeTab === 'rivers' && (
            <ul className="max-h-[34rem] divide-y divide-zinc-800 overflow-y-auto">
              {filteredRivers.map((river) => (
                <li key={river.id} className="flex items-center justify-between gap-2 px-2 py-3">
                  <span className="truncate text-sm text-zinc-100">{river.name}</span>
                  {Number.isFinite(river.length) && <span className="shrink-0 text-xs text-zinc-500">{river.length} km</span>}
                </li>
              ))}
              {filteredRivers.length === 0 && <li className="px-2 py-4 text-sm text-zinc-500">Nenhum rio encontrado.</li>}
            </ul>
          )}

          {activeTab === 'routes' && (
            <ul className="max-h-[34rem] divide-y divide-zinc-800 overflow-y-auto">
              {filteredRoutes.map((route) => (
                <li key={route.id} className="px-2 py-3">
                  <p className="text-sm text-zinc-100">{route.group}</p>
                  <p className="text-xs text-zinc-500">{route.points.length} pontos</p>
                </li>
              ))}
              {filteredRoutes.length === 0 && <li className="px-2 py-4 text-sm text-zinc-500">Nenhuma rota encontrada.</li>}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
