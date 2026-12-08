function getPointKey(point) {
  return Number.isInteger(point[2])
    ? `cell:${point[2]}`
    : `point:${point[0]},${point[1]}`;
}

function addEdge(graph, fromKey, toKey, weight) {
  if (!graph.has(fromKey)) graph.set(fromKey, new Map());
  if (!graph.has(toKey)) graph.set(toKey, new Map());
  const forwardEdges = graph.get(fromKey);
  const reverseEdges = graph.get(toKey);
  forwardEdges.set(toKey, Math.min(forwardEdges.get(toKey) ?? Infinity, weight));
  reverseEdges.set(fromKey, Math.min(reverseEdges.get(fromKey) ?? Infinity, weight));
}

function pushHeap(heap, item) {
  let index = heap.length;
  heap.push(item);
  while (index > 0) {
    const parentIndex = Math.floor((index - 1) / 2);
    if (heap[parentIndex].distance <= item.distance) break;
    heap[index] = heap[parentIndex];
    index = parentIndex;
  }
  heap[index] = item;
}

function popHeap(heap) {
  if (heap.length === 0) return null;
  const first = heap[0];
  const last = heap.pop();
  if (heap.length === 0 || !last) return first;

  let index = 0;
  while (true) {
    const leftIndex = index * 2 + 1;
    const rightIndex = leftIndex + 1;
    if (leftIndex >= heap.length) break;
    const childIndex = rightIndex < heap.length
      && heap[rightIndex].distance < heap[leftIndex].distance
      ? rightIndex
      : leftIndex;
    if (heap[childIndex].distance >= last.distance) break;
    heap[index] = heap[childIndex];
    index = childIndex;
  }
  heap[index] = last;
  return first;
}

function findNearestNode(graph, point) {
  let nearestKey = null;
  let nearestDistance = Infinity;
  for (const [key, node] of graph) {
    const distance = Math.hypot(node.x - point.x, node.y - point.y);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestKey = key;
    }
  }
  return nearestKey;
}

export function findShortestRoute(startCity, endCity, routes) {
  if (!startCity || !endCity || startCity.id === endCity.id || !Array.isArray(routes)) {
    return null;
  }

  const graph = new Map();
  const nodes = new Map();

  routes.forEach((route) => {
    if (!Array.isArray(route.points)) return;
    const points = route.points.filter((point) => (
      Array.isArray(point)
      && Number.isFinite(point[0])
      && Number.isFinite(point[1])
    ));

    points.forEach((point) => {
      const key = getPointKey(point);
      if (!nodes.has(key)) nodes.set(key, { x: point[0], y: point[1] });
    });

    for (let index = 1; index < points.length; index += 1) {
      const previous = points[index - 1];
      const current = points[index];
      const previousKey = getPointKey(previous);
      const currentKey = getPointKey(current);
      const weight = Math.hypot(current[0] - previous[0], current[1] - previous[1]);
      if (previousKey !== currentKey && weight > 0) {
        addEdge(graph, previousKey, currentKey, weight);
      }
    }
  });

  if (graph.size === 0) return null;

  const getCityNode = (city) => {
    if (Number.isInteger(city.cell)) {
      const cellKey = `cell:${city.cell}`;
      if (graph.has(cellKey)) return cellKey;
    }
    return findNearestNode(graph, city);
  };

  const startKey = getCityNode(startCity);
  const endKey = getCityNode(endCity);
  if (!startKey || !endKey || startKey === endKey) return null;

  const distances = new Map([[startKey, 0]]);
  const previousNodes = new Map();
  const heap = [];
  pushHeap(heap, { key: startKey, distance: 0 });

  while (heap.length > 0) {
    const current = popHeap(heap);
    if (!current) break;
    if (current.distance > (distances.get(current.key) ?? Infinity)) continue;
    if (current.key === endKey) break;

    for (const [neighborKey, edgeDistance] of graph.get(current.key) || []) {
      const nextDistance = current.distance + edgeDistance;
      if (nextDistance < (distances.get(neighborKey) ?? Infinity)) {
        distances.set(neighborKey, nextDistance);
        previousNodes.set(neighborKey, current.key);
        pushHeap(heap, { key: neighborKey, distance: nextDistance });
      }
    }
  }

  if (!distances.has(endKey)) return null;

  const pathKeys = [];
  let currentKey = endKey;
  while (currentKey) {
    pathKeys.push(currentKey);
    if (currentKey === startKey) break;
    currentKey = previousNodes.get(currentKey);
  }
  if (pathKeys[pathKeys.length - 1] !== startKey) return null;

  const points = pathKeys.reverse().map((key) => {
    const point = nodes.get(key);
    return [point.x, point.y];
  });

  if (points[0][0] !== startCity.x || points[0][1] !== startCity.y) {
    points.unshift([startCity.x, startCity.y]);
  }
  const lastPoint = points[points.length - 1];
  if (lastPoint[0] !== endCity.x || lastPoint[1] !== endCity.y) {
    points.push([endCity.x, endCity.y]);
  }

  return { points, distance: distances.get(endKey) };
}
