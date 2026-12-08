import React, { useState } from 'react';
import MapViewport from './MapViewport.jsx';
import { findShortestRoute } from './routeFinder.js';

function pathFromPoints(points) {
  return points
    .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x},${y}`)
    .join(' ');
}

export default function PlayerMap({ imageUrl, alt, mapLayers }) {
  const { width, height, cities, rivers, routes } = mapLayers;
  const [selectedFeature, setSelectedFeature] = useState(null);
  const [routeSelection, setRouteSelection] = useState(null);
  const markerRadius = mapLayers.hasOriginalDimensions ? 18 : 1.5;
  const riverHitWidth = mapLayers.hasOriginalDimensions ? 18 : 1;
  const routeHitWidth = mapLayers.hasOriginalDimensions ? 18 : 1;
  const riverStrokeWidth = mapLayers.hasOriginalDimensions ? 3 : 0.22;
  const routeStrokeWidth = mapLayers.hasOriginalDimensions ? 2 : 0.16;
  const visibleCityRadius = (city) => {
    if (mapLayers.hasOriginalDimensions) return city.capital ? 12 : 7;
    return city.capital ? 1 : 0.8;
  };

  const handleCityClick = (event, city) => {
    if (!event.ctrlKey || event.button !== 0) {
      setSelectedFeature({ type: 'city', id: city.id, name: city.name });
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    if (!routeSelection?.startCity || routeSelection.endCity) {
      setRouteSelection({ startCity: city, endCity: null, route: null });
      setSelectedFeature({ type: 'city', id: city.id, name: city.name });
      return;
    }

    if (routeSelection.startCity.id === city.id) {
      setRouteSelection({ startCity: city, endCity: null, route: null });
      return;
    }

    setRouteSelection({
      startCity: routeSelection.startCity,
      endCity: city,
      route: findShortestRoute(routeSelection.startCity, city, routes),
    });
    setSelectedFeature({ type: 'city', id: city.id, name: city.name });
  };

  const resetRouteSelection = () => setRouteSelection(null);

  return (
    <div className="space-y-3">
      <MapViewport
        imageUrl={imageUrl}
        alt={alt}
        aspectRatio={mapLayers.hasOriginalDimensions ? `${width} / ${height}` : undefined}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
          aria-label="Cidades, rios e rotas do mapa"
        >
          {routes.map((route) => (
            <path
              key={`route-${route.id}`}
              d={pathFromPoints(route.points)}
              fill="none"
              stroke="#f59e0b"
              strokeWidth={routeStrokeWidth}
              opacity="0.8"
            />
          ))}
          {rivers.map((river) => (
            <path
              key={`river-${river.id}`}
              d={pathFromPoints(river.points)}
              fill="none"
              stroke="#38bdf8"
              strokeWidth={riverStrokeWidth}
              opacity="0.9"
            />
          ))}
          {routeSelection?.route && (
            <path
              d={pathFromPoints(routeSelection.route.points)}
              fill="none"
              stroke="#facc15"
              strokeWidth={mapLayers.hasOriginalDimensions ? 12 : 0.48}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.95"
              pointerEvents="none"
            />
          )}
          {routes.map((route) => (
            <path
              key={`route-hit-${route.id}`}
              d={pathFromPoints(route.points)}
              fill="none"
              stroke="transparent"
              strokeWidth={routeHitWidth}
              pointerEvents="stroke"
              className="cursor-pointer"
              onClick={() => setSelectedFeature({
                type: 'route',
                name: route.group ? `Rota: ${route.group}` : 'Rota',
              })}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  setSelectedFeature({
                    type: 'route',
                    name: route.group ? `Rota: ${route.group}` : 'Rota',
                  });
                }
              }}
              role="button"
              tabIndex={0}
              aria-label={route.group ? `Rota: ${route.group}` : 'Rota'}
            >
              <title>{route.group ? `Rota: ${route.group}` : 'Rota'}</title>
            </path>
          ))}
          {rivers.map((river) => (
            <path
              key={`river-hit-${river.id}`}
              d={pathFromPoints(river.points)}
              fill="none"
              stroke="transparent"
              strokeWidth={riverHitWidth}
              pointerEvents="stroke"
              className="cursor-pointer"
              onClick={() => setSelectedFeature({
                type: 'river',
                name: river.name || 'Rio',
                detail: Number.isFinite(river.length) ? `${river.length} km` : '',
              })}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  setSelectedFeature({
                    type: 'river',
                    name: river.name || 'Rio',
                    detail: Number.isFinite(river.length) ? `${river.length} km` : '',
                  });
                }
              }}
              role="button"
              tabIndex={0}
              aria-label={river.name || 'Rio'}
            >
              <title>{river.name || 'Rio'}</title>
            </path>
          ))}
          {cities.map((city) => (
            <g
              key={city.id}
              className="cursor-pointer"
              onClick={(event) => handleCityClick(event, city)}
              onContextMenu={(event) => {
                if (event.ctrlKey) event.preventDefault();
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  handleCityClick(event, city);
                }
              }}
              role="button"
              tabIndex={0}
              aria-label={`Cidade: ${city.name}`}
            >
              <circle cx={city.x} cy={city.y} r={markerRadius} fill="transparent" />
              <circle
                cx={city.x}
                cy={city.y}
                r={visibleCityRadius(city)}
                fill={selectedFeature?.type === 'city' && selectedFeature.id === city.id ? '#fbbf24' : city.capital ? '#ef4444' : '#f8fafc'}
                stroke={mapLayers.hasOriginalDimensions ? '#18181b' : 'none'}
                strokeWidth={mapLayers.hasOriginalDimensions ? 3 : 0}
                pointerEvents="none"
              />
              <title>{city.name}</title>
            </g>
          ))}
        </svg>
      </MapViewport>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span><i className="fa-solid fa-circle me-1.5 text-zinc-100"></i>{cities.length} cidades</span>
          <span><i className="fa-solid fa-minus me-1.5 text-sky-400"></i>{rivers.length} rios</span>
          <span><i className="fa-solid fa-minus me-1.5 text-amber-400"></i>{routes.length} rotas</span>
        </div>
        {selectedFeature && (
          <span role="status" className="font-semibold text-zinc-100">
            {selectedFeature.name}{selectedFeature.detail ? ` · ${selectedFeature.detail}` : ''}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="text-zinc-500">Ctrl + clique esquerdo em duas cidades para destacar a menor rota pela rede de rotas do Azgaar.</p>
        {routeSelection && (
        <div className="flex flex-wrap items-center gap-3">
          <span role="status" className="text-amber-200">
            {!routeSelection.endCity
              ? `Origem: ${routeSelection.startCity.name}. Selecione outra cidade.`
              : routeSelection.route
                ? `Menor rota: ${routeSelection.startCity.name} → ${routeSelection.endCity.name}`
                : `Sem rota entre ${routeSelection.startCity.name} e ${routeSelection.endCity.name}.`}
          </span>
          <button type="button" onClick={resetRouteSelection} className="font-semibold text-zinc-300 hover:text-white">
            Limpar rota
          </button>
        </div>
        )}
      </div>
    </div>
  );
}
