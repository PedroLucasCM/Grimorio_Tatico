import React, { useEffect, useState } from 'react';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.25;

export default function MapViewport({ imageUrl, alt, aspectRatio, children }) {
  const [zoom, setZoom] = useState(1);
  const [imageAspectRatio, setImageAspectRatio] = useState(null);
  const resolvedAspectRatio = aspectRatio || imageAspectRatio || '16 / 9';

  useEffect(() => {
    setZoom(1);
    setImageAspectRatio(null);
  }, [imageUrl]);

  const updateZoom = (change) => {
    setZoom((current) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current + change)));
  };

  return (
    <div className="relative overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
      <div className="max-h-[75vh] overflow-auto overscroll-contain">
        <div
          className="relative mx-auto"
          style={{ width: `${zoom * 100}%`, aspectRatio: resolvedAspectRatio }}
        >
          <img
            src={imageUrl}
            alt={alt}
            onLoad={(event) => {
              const { naturalWidth, naturalHeight } = event.currentTarget;
              if (!aspectRatio && naturalWidth && naturalHeight) {
                setImageAspectRatio(`${naturalWidth} / ${naturalHeight}`);
              }
            }}
            className="absolute inset-0 h-full w-full"
          />
          {children}
        </div>
      </div>
      <div className="absolute right-3 top-3 z-10 flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950/90 p-1 shadow-lg">
        <button
          type="button"
          onClick={() => updateZoom(-ZOOM_STEP)}
          disabled={zoom <= MIN_ZOOM}
          aria-label="Diminuir zoom do mapa"
          title="Diminuir zoom"
          className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-200 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <i className="fa-solid fa-minus"></i>
        </button>
        <button
          type="button"
          onClick={() => setZoom(1)}
          aria-label="Restaurar zoom original do mapa"
          title="Restaurar zoom"
          className="min-w-12 rounded-md px-1 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => updateZoom(ZOOM_STEP)}
          disabled={zoom >= MAX_ZOOM}
          aria-label="Aumentar zoom do mapa"
          title="Aumentar zoom"
          className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-200 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <i className="fa-solid fa-plus"></i>
        </button>
      </div>
    </div>
  );
}
