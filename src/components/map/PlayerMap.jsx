import React, { useState } from 'react';
import MapViewport from './MapViewport.jsx';

export default function PlayerMap({ imageUrl, alt, cities }) {
  const [selectedCityId, setSelectedCityId] = useState(null);
  const selectedCity = cities.find((city) => city.id === selectedCityId);

  return (
    <div className="space-y-3">
      <MapViewport imageUrl={imageUrl} alt={alt}>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
          aria-label="Cidades do mapa"
        >
          {cities.map((city) => (
            <circle
              key={city.id}
              cx={city.x}
              cy={city.y}
              r={city.capital ? 0.55 : 0.4}
              fill={selectedCityId === city.id ? '#fbbf24' : city.capital ? '#ef4444' : '#f8fafc'}
              stroke="#18181b"
              strokeWidth="0.18"
              className="cursor-pointer"
              onClick={() => setSelectedCityId(city.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  setSelectedCityId(city.id);
                }
              }}
              role="button"
              tabIndex={0}
              aria-label={city.name}
            >
              <title>{city.name}</title>
            </circle>
          ))}
        </svg>
      </MapViewport>

      <div className="flex items-center justify-between gap-3 text-xs text-zinc-400">
        <span>{cities.length} cidades marcadas · clique em um ponto para ver o nome</span>
        {selectedCity && (
          <span role="status" className="font-semibold text-zinc-100">{selectedCity.name}</span>
        )}
      </div>
    </div>
  );
}
