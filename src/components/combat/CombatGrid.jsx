import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useCombat } from '../../context/CombatContext.jsx';
import { useProfiles } from '../../context/ProfileContext.jsx';

const BASE_CELL_SIZE = 44;

function getTokenColors(type) {
  if (type === 'Jogador') return 'border-blue-600 bg-blue-100 text-blue-950';
  if (type === 'NPC') return 'border-amber-500 bg-amber-100 text-amber-950';
  return 'border-red-600 bg-red-100 text-red-950';
}

export default function CombatGrid({ selectedCombatantId, onSelectCombatant }) {
  const { combat, moveCombatantToken, updateGridSize } = useCombat();
  const { isMaster, configured, user } = useProfiles();
  const canControlCombat = !configured || isMaster;

  const cols = Number.isFinite(combat.gridCols) ? combat.gridCols : 20;
  const rows = Number.isFinite(combat.gridRows) ? combat.gridRows : 15;

  const [zoom, setZoom] = useState(1);
  const [draftCols, setDraftCols] = useState(cols);
  const [draftRows, setDraftRows] = useState(rows);
  const [draggingId, setDraggingId] = useState(null);
  const [hoverCell, setHoverCell] = useState(null);

  const gridRef = useRef(null);
  const dragOriginRef = useRef(null);

  useEffect(() => {
    setDraftCols(cols);
    setDraftRows(rows);
  }, [cols, rows]);

  const cellSize = Math.round(BASE_CELL_SIZE * zoom);
  const activeCombatant = combat.combatants[combat.turnIndex] || null;
  const activeId = activeCombatant ? (activeCombatant.instanceId || activeCombatant.combatantId || activeCombatant.id) : null;

  const canMoveCombatant = (combatant) => {
    if (!combatant) return false;
    if (canControlCombat) return true;
    return Boolean(user?.id && combatant.ownerProfileId === user.id);
  };

  const getCellFromPointer = (clientX, clientY) => {
    if (!gridRef.current) return null;
    const rect = gridRef.current.getBoundingClientRect();
    const relX = clientX - rect.left;
    const relY = clientY - rect.top;
    const x = Math.max(0, Math.min(cols - 1, Math.floor(relX / cellSize)));
    const y = Math.max(0, Math.min(rows - 1, Math.floor(relY / cellSize)));
    return { x, y };
  };

  useEffect(() => {
    if (!draggingId) return undefined;

    const handlePointerMove = (event) => {
      const cell = getCellFromPointer(event.clientX, event.clientY);
      if (cell) setHoverCell(cell);
    };

    const handlePointerUp = (event) => {
      const cell = getCellFromPointer(event.clientX, event.clientY);
      if (cell) {
        moveCombatantToken(draggingId, cell.x, cell.y);
      }
      setDraggingId(null);
      setHoverCell(null);
      dragOriginRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  });

  const handleApplyGridSize = (event) => {
    event.preventDefault();
    updateGridSize(draftCols, draftRows);
  };

  const distanceLabel = useMemo(() => {
    if (!draggingId || !hoverCell || !dragOriginRef.current) return null;
    const dx = Math.abs(hoverCell.x - dragOriginRef.current.x);
    const dy = Math.abs(hoverCell.y - dragOriginRef.current.y);
    const squares = Math.max(dx, dy);
    const meters = (squares * 1.5).toFixed(1).replace('.0', '');
    return `${squares} quad. (${meters}m)`;
  }, [draggingId, hoverCell]);

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 sm:p-4 shadow-xl space-y-3">
      {/* Grid Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h4 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-zinc-200 flex items-center gap-2">
            <i className="fa-solid fa-border-all text-red-500"></i>
            <span>Mapa Tático</span>
          </h4>
          <span className="text-[11px] text-zinc-400 bg-zinc-950 border border-zinc-800 px-2 py-0.5 rounded-md">
            {cols}×{rows}
          </span>
          {distanceLabel && (
            <span className="text-[11px] font-bold text-amber-300 bg-amber-950/70 border border-amber-700/60 px-2 py-0.5 rounded-md">
              <i className="fa-solid fa-ruler me-1"></i>{distanceLabel}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canControlCombat && (
            <form onSubmit={handleApplyGridSize} className="flex items-center gap-1.5 text-xs">
              <label className="sr-only" htmlFor="grid-cols-input">Colunas</label>
              <input
                id="grid-cols-input"
                type="number"
                min={5}
                max={60}
                value={draftCols}
                onChange={(e) => setDraftCols(e.target.value)}
                title="Colunas do grid"
                className="w-14 rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-200 text-center"
              />
              <span className="text-zinc-500">×</span>
              <label className="sr-only" htmlFor="grid-rows-input">Linhas</label>
              <input
                id="grid-rows-input"
                type="number"
                min={5}
                max={60}
                value={draftRows}
                onChange={(e) => setDraftRows(e.target.value)}
                title="Linhas do grid"
                className="w-14 rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-200 text-center"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold border border-zinc-700 transition"
              >
                Aplicar
              </button>
            </form>
          )}

          <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
              title="Diminuir zoom"
              className="px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800 transition"
            >
              <i className="fa-solid fa-minus"></i>
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              title="Zoom padrão"
              className="px-2 py-1 text-[11px] font-semibold text-zinc-400 hover:text-zinc-100 border-x border-zinc-800"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
              title="Aumentar zoom"
              className="px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800 transition"
            >
              <i className="fa-solid fa-plus"></i>
            </button>
          </div>
        </div>
      </div>

      {/* White Gridded Canvas */}
      <div className="overflow-auto rounded-xl border border-zinc-700 bg-zinc-950 p-2 max-h-[68vh]">
        <div
          ref={gridRef}
          className="relative bg-white select-none shadow-inner mx-auto"
          style={{
            width: cols * cellSize,
            height: rows * cellSize,
            backgroundImage:
              'linear-gradient(to right, #d4d4d8 1px, transparent 1px), linear-gradient(to bottom, #d4d4d8 1px, transparent 1px)',
            backgroundSize: `${cellSize}px ${cellSize}px`,
            borderRight: '1px solid #d4d4d8',
            borderBottom: '1px solid #d4d4d8',
          }}
          onClick={(event) => {
            if (draggingId) return;
            if (!selectedCombatantId) return;
            const target = combat.combatants.find((c) => (c.instanceId || c.combatantId || c.id) === selectedCombatantId);
            if (!canMoveCombatant(target)) return;
            const cell = getCellFromPointer(event.clientX, event.clientY);
            if (cell) moveCombatantToken(selectedCombatantId, cell.x, cell.y);
          }}
        >
          {/* Hover drop preview */}
          {draggingId && hoverCell && (
            <div
              className="absolute pointer-events-none bg-red-500/20 border-2 border-red-500/70 rounded-sm"
              style={{
                left: hoverCell.x * cellSize,
                top: hoverCell.y * cellSize,
                width: cellSize,
                height: cellSize,
              }}
            />
          )}

          {/* Combatant Tokens */}
          {combat.combatants.map((combatant) => {
            const id = combatant.instanceId || combatant.combatantId || combatant.id;
            const x = Math.max(0, Math.min(combatant.gridX ?? 0, cols - 1));
            const y = Math.max(0, Math.min(combatant.gridY ?? 0, rows - 1));
            const isTurn = id === activeId;
            const isSelected = id === selectedCombatantId;
            const movable = canMoveCombatant(combatant);
            const isDragging = draggingId === id;

            return (
              <div
                key={id}
                onPointerDown={(event) => {
                  event.stopPropagation();
                  onSelectCombatant?.(id);
                  if (!movable) return;
                  event.currentTarget.setPointerCapture?.(event.pointerId);
                  setDraggingId(id);
                  dragOriginRef.current = { x, y };
                  setHoverCell({ x, y });
                }}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelectCombatant?.(id);
                }}
                title={`${combatant.name}${movable ? ' (arraste para mover)' : ''}`}
                className={`absolute flex flex-col items-center justify-center transition-all duration-100 ${
                  movable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                } ${isDragging ? 'z-30 scale-110 opacity-85' : isTurn ? 'z-20' : 'z-10'}`}
                style={{
                  left: x * cellSize + 2,
                  top: y * cellSize + 2,
                  width: cellSize - 4,
                  height: cellSize - 4,
                  touchAction: 'none',
                }}
              >
                <div
                  className={`w-full h-full rounded-full border-2 flex items-center justify-center overflow-hidden font-extrabold text-xs shadow-md ${getTokenColors(
                    combatant.type
                  )} ${
                    isTurn
                      ? 'ring-2 ring-red-500 ring-offset-1 ring-offset-white'
                      : isSelected
                      ? 'ring-2 ring-zinc-900'
                      : ''
                  }`}
                >
                  {combatant.avatar ? (
                    <img
                      src={combatant.avatar}
                      alt={combatant.name}
                      draggable={false}
                      className="w-full h-full object-cover pointer-events-none"
                    />
                  ) : (
                    <span>{combatant.name?.slice(0, 2)?.toUpperCase() || '?'}</span>
                  )}
                </div>
                <span className="pointer-events-none -mt-1 max-w-[68px] truncate rounded bg-zinc-900/85 px-1 text-[9px] font-bold text-white shadow">
                  {combatant.name}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <p className="text-[11px] text-zinc-500 flex flex-wrap items-center justify-between gap-2">
        <span>
          <i className="fa-solid fa-hand-pointer me-1"></i>
          {canControlCombat
            ? 'Arraste qualquer token pelo mapa ou clique em um token e depois no quadrado desejado.'
            : 'Arraste o token do seu personagem para movê-lo no grid.'}
        </span>
        <span>1 quadrado = 1,5 m</span>
      </p>
    </div>
  );
}
