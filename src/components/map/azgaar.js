function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isCoordinate(point, width, height) {
  return Array.isArray(point)
    && Number.isFinite(point[0])
    && Number.isFinite(point[1])
    && point[0] >= 0
    && point[0] <= width
    && point[1] >= 0
    && point[1] <= height;
}

export function parseAzgaarMap(data) {
  const info = data?.info;
  const pack = data?.pack;
  const width = Number(info?.width);
  const height = Number(info?.height);

  if (
    !isRecord(data)
    || !isRecord(pack)
    || !Array.isArray(pack.cells)
    || !Array.isArray(pack.burgs)
    || !Array.isArray(pack.states)
    || !Number.isFinite(width)
    || !Number.isFinite(height)
    || width <= 0
    || height <= 0
  ) {
    throw new Error('O arquivo não parece ser um mapa JSON válido do Azgaar.');
  }

  const states = pack.states
    .filter((state) => isRecord(state) && Number.isInteger(state.i) && typeof state.name === 'string')
    .map((state) => ({
      id: state.i,
      name: state.name,
      area: Number.isFinite(state.area) ? state.area : null,
      urban: Number.isFinite(state.urban) ? state.urban : null,
      rural: Number.isFinite(state.rural) ? state.rural : null,
    }));
  const stateNames = new Map(states.map((state) => [state.id, state.name]));

  const settlements = pack.burgs
    .filter((burg) => (
      isRecord(burg)
      && Number.isInteger(burg.i)
      && burg.i > 0
      && typeof burg.name === 'string'
      && isCoordinate([burg.x, burg.y], width, height)
    ))
    .map((burg) => ({
      id: burg.i,
      name: burg.name,
      cell: Number.isInteger(burg.cell) ? burg.cell : null,
      x: burg.x,
      y: burg.y,
      stateId: Number.isInteger(burg.state) ? burg.state : 0,
      stateName: stateNames.get(burg.state) || 'Sem reino',
      population: Number.isFinite(burg.population) ? burg.population : null,
      type: typeof burg.group === 'string' ? burg.group : burg.type || '',
      capital: Boolean(burg.capital),
    }));

  const rivers = (Array.isArray(pack.rivers) ? pack.rivers : [])
    .filter((river) => isRecord(river))
    .map((river, index) => {
      const points = (Array.isArray(river.cells) ? river.cells : [])
        .map((cellId) => pack.cells[cellId]?.p)
        .filter((point) => isCoordinate(point, width, height));
      return {
        id: Number.isInteger(river.i) ? river.i : index,
        name: typeof river.name === 'string' && river.name ? river.name : `Rio ${index + 1}`,
        length: Number.isFinite(river.length) ? river.length : null,
        points,
      };
    });

  const routes = (Array.isArray(pack.routes) ? pack.routes : [])
    .filter((route) => isRecord(route))
    .map((route, index) => ({
      id: Number.isInteger(route.i) ? route.i : index,
      group: typeof route.group === 'string' ? route.group : 'Rota',
      points: (Array.isArray(route.points) ? route.points : [])
        .filter((point) => isCoordinate(point, width, height)),
    }))
    .filter((route) => route.points.length > 1);

  return {
    info: {
      name: typeof info.mapName === 'string' && info.mapName ? info.mapName : 'Mapa do Azgaar',
      version: typeof info.version === 'string' ? info.version : '',
      width,
      height,
      areaUnit: typeof data.settings?.areaUnit === 'string' ? data.settings.areaUnit : '',
    },
    states,
    settlements,
    rivers,
    routes,
  };
}

export function createPublicCities(mapData) {
  return mapData.settlements.map((settlement) => ({
    id: settlement.id,
    name: settlement.name,
    cell: settlement.cell,
    x: (settlement.x / mapData.info.width) * 100,
    y: (settlement.y / mapData.info.height) * 100,
    capital: settlement.capital,
  }));
}

export function normalizePublicCities(cities) {
  if (!Array.isArray(cities)) return [];

  return cities.filter((city) => (
    city
    && Number.isInteger(city.id)
    && typeof city.name === 'string'
    && Number.isFinite(city.x)
    && city.x >= 0
    && city.x <= 100
    && Number.isFinite(city.y)
    && city.y >= 0
    && city.y <= 100
  )).map((city) => ({
    id: city.id,
    name: city.name,
    cell: Number.isInteger(city.cell) ? city.cell : null,
    x: city.x,
    y: city.y,
    capital: Boolean(city.capital),
  }));
}

export function createPublicMapLayers(mapData) {
  return {
    width: mapData.info.width,
    height: mapData.info.height,
    cities: mapData.settlements.map((settlement) => ({
      id: settlement.id,
      name: settlement.name,
      cell: settlement.cell,
      x: settlement.x,
      y: settlement.y,
      capital: settlement.capital,
    })),
    rivers: mapData.rivers
      .filter((river) => river.points.length > 1)
      .map((river) => ({
        id: river.id,
        name: river.name,
        length: river.length,
        points: river.points,
      })),
    routes: mapData.routes.map((route) => ({
      id: route.id,
      group: route.group,
      points: route.points,
    })),
  };
}

function normalizePublicPaths(paths, width, height) {
  if (!Array.isArray(paths)) return [];

  return paths.filter((path) => (
    path
    && Number.isInteger(path.id)
    && Array.isArray(path.points)
    && path.points.length > 1
  )).map((path) => ({
    id: path.id,
    name: typeof path.name === 'string' ? path.name : '',
    length: Number.isFinite(path.length) ? path.length : null,
    group: typeof path.group === 'string' ? path.group : '',
    points: path.points.filter((point) => (
      Array.isArray(point)
      && Number.isFinite(point[0])
      && point[0] >= 0
      && point[0] <= width
      && Number.isFinite(point[1])
      && point[1] >= 0
      && point[1] <= height
    )),
  })).filter((path) => path.points.length > 1);
}

export function normalizePublicMapLayers(layers, legacyCities = []) {
  const hasOriginalDimensions = Number.isFinite(layers?.width)
    && layers.width > 0
    && Number.isFinite(layers?.height)
    && layers.height > 0;
  const width = hasOriginalDimensions ? layers.width : 100;
  const height = hasOriginalDimensions ? layers.height : 100;
  const cities = Array.isArray(layers?.cities) && layers.cities.length > 0
    ? layers.cities
    : legacyCities;

  return {
    width,
    height,
    hasOriginalDimensions,
    cities: cities.filter((city) => (
      city
      && Number.isInteger(city.id)
      && typeof city.name === 'string'
      && Number.isFinite(city.x)
      && city.x >= 0
      && city.x <= width
      && Number.isFinite(city.y)
      && city.y >= 0
      && city.y <= height
    )).map((city) => ({
      id: city.id,
      name: city.name,
      cell: Number.isInteger(city.cell) ? city.cell : null,
      x: city.x,
      y: city.y,
      capital: Boolean(city.capital),
    })),
    rivers: normalizePublicPaths(layers?.rivers, width, height),
    routes: normalizePublicPaths(layers?.routes, width, height),
  };
}
