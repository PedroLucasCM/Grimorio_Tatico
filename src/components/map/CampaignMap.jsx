import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase.js';
import { useProfiles } from '../../context/ProfileContext.jsx';
import AzgaarMapExplorer from './AzgaarMapExplorer.jsx';
import { createPublicMapLayers, normalizePublicMapLayers, parseAzgaarMap } from './azgaar.js';
import MapViewport from './MapViewport.jsx';
import PlayerMap from './PlayerMap.jsx';

const BUCKET_NAME = 'campaign-maps';
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const IMAGE_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
};

export default function CampaignMap() {
  const { activeCampaign, isMaster } = useProfiles();
  const [imagePath, setImagePath] = useState(null);
  const [azgaarJsonPath, setAzgaarJsonPath] = useState(null);
  const [publicMapLayers, setPublicMapLayers] = useState({ cities: [], rivers: [], routes: [] });
  const [imageUrl, setImageUrl] = useState('');
  const [azgaarMap, setAzgaarMap] = useState(null);
  const [loadingAzgaarMap, setLoadingAzgaarMap] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadMap = async () => {
      const { data, error: loadError } = await supabase
        .from('campaign_maps')
        .select('image_path, azgaar_json_path, public_cities, public_map_layers')
        .eq('campaign_id', activeCampaign.id)
        .maybeSingle();

      if (!active) return;
      if (loadError) {
        setError(`Não foi possível carregar o mapa: ${loadError.message}`);
      } else {
        setImagePath(data?.image_path || null);
        setAzgaarJsonPath(data?.azgaar_json_path || null);
        setPublicMapLayers(normalizePublicMapLayers(data?.public_map_layers, data?.public_cities));
      }
      setLoading(false);
    };

    setLoading(true);
    loadMap().catch((loadError) => {
      if (!active) return;
      console.error('Erro ao carregar mapa da campanha:', loadError);
      setError('Não foi possível carregar o mapa. Tente novamente.');
      setLoading(false);
    });

    const channel = supabase
      .channel(`campaign-map:${activeCampaign.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'campaign_maps',
          filter: `campaign_id=eq.${activeCampaign.id}`,
        },
        () => {
          loadMap().catch((loadError) => {
            if (!active) return;
            console.error('Erro ao atualizar o mapa da campanha:', loadError);
            setError('Não foi possível atualizar o mapa da campanha.');
          });
        }
      )
      .subscribe((status, subscribeError) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('Erro na sincronização do mapa da campanha:', subscribeError);
        }
      });

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [activeCampaign.id]);

  useEffect(() => {
    let active = true;

    if (!imagePath) {
      setImageUrl('');
      return () => {
        active = false;
      };
    }

    setError('');
    supabase.storage
      .from(BUCKET_NAME)
      .download(imagePath)
      .then(({ data, error: downloadError }) => {
        if (!active) return;
        if (downloadError) {
          setError(`Não foi possível exibir o mapa: ${downloadError.message}`);
          setImageUrl('');
          return;
        }
        setImageUrl(URL.createObjectURL(data));
      })
      .catch((downloadError) => {
        if (!active) return;
        console.error('Erro ao baixar o mapa da campanha:', downloadError);
        setError('Não foi possível exibir o mapa. Tente novamente.');
        setImageUrl('');
      });

    return () => {
      active = false;
    };
  }, [imagePath]);

  useEffect(() => {
    let active = true;

    if (!isMaster || !azgaarJsonPath) {
      setAzgaarMap(null);
      setLoadingAzgaarMap(false);
      return () => {
        active = false;
      };
    }

    setAzgaarMap(null);
    setLoadingAzgaarMap(true);
    supabase.storage
      .from(BUCKET_NAME)
      .download(azgaarJsonPath)
      .then(async ({ data, error: downloadError }) => {
        if (!active) return;
        if (downloadError) throw downloadError;
        const parsed = parseAzgaarMap(JSON.parse(await data.text()));
        const nextPublicMapLayers = createPublicMapLayers(parsed);
        const nextPlayerMapLayers = normalizePublicMapLayers(nextPublicMapLayers);
        if (!active) return;
        setAzgaarMap(parsed);
        setPublicMapLayers(nextPlayerMapLayers);

        const { data: currentMap, error: currentMapError } = await supabase
          .from('campaign_maps')
          .select('public_cities, public_map_layers')
          .eq('campaign_id', activeCampaign.id)
          .maybeSingle();
        if (currentMapError) {
          console.error('Não foi possível verificar as camadas compartilhadas do mapa:', currentMapError);
          setError(`O mapa está visível para você, mas não foi possível preparar as camadas para os jogadores: ${currentMapError.message}`);
          return;
        }

        const currentPublicMapLayers = normalizePublicMapLayers(
          currentMap?.public_map_layers,
          currentMap?.public_cities
        );
        if (JSON.stringify(currentPublicMapLayers) === JSON.stringify(nextPlayerMapLayers)) {
          return;
        }

        const { error: publishError } = await supabase
          .from('campaign_maps')
          .update({
            public_cities: nextPublicMapLayers.cities,
            public_map_layers: nextPublicMapLayers,
          })
          .eq('campaign_id', activeCampaign.id);
        if (!active) return;
        if (publishError) {
          console.error('Não foi possível publicar as camadas do mapa para os jogadores:', publishError);
          setError(`O mapa está visível para você, mas não foi possível compartilhar as cidades, rios e rotas com os jogadores: ${publishError.message}`);
          return;
        }
        setError('');
      })
      .catch((mapError) => {
        if (!active) return;
        console.error('Erro ao carregar dados do mapa Azgaar:', mapError);
        setError(mapError instanceof SyntaxError
          ? 'O arquivo JSON compartilhado está inválido.'
          : mapError.message || 'Não foi possível carregar os dados do mapa.');
        setAzgaarMap(null);
      })
      .finally(() => {
        if (active) setLoadingAzgaarMap(false);
      });

    return () => {
      active = false;
    };
  }, [activeCampaign.id, azgaarJsonPath, isMaster]);

  useEffect(() => () => {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
  }, [imageUrl]);

  const handleUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!IMAGE_TYPES[file.type]) {
      setError('Formato inválido. Use uma imagem JPG, PNG, WebP, GIF ou SVG.');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError('A imagem deve ter no máximo 10 MB.');
      return;
    }

    setError('');
    setSaving(true);
    const extension = IMAGE_TYPES[file.type];
    const uniqueId = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const newPath = `${activeCampaign.id}/${uniqueId}.${extension}`;

    try {
      const { error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(newPath, file, { contentType: file.type, cacheControl: '3600' });
      if (uploadError) {
        setError(`Não foi possível enviar a imagem: ${uploadError.message}`);
        return;
      }

      const { error: saveError } = await supabase
        .from('campaign_maps')
        .upsert(
          {
            campaign_id: activeCampaign.id,
            image_path: newPath,
            azgaar_json_path: azgaarJsonPath,
            public_cities: publicMapLayers.cities,
            public_map_layers: publicMapLayers,
          },
          { onConflict: 'campaign_id' }
        );
      if (saveError) {
        const { error: cleanupError } = await supabase.storage.from(BUCKET_NAME).remove([newPath]);
        if (cleanupError) console.error('Não foi possível remover o upload incompleto:', cleanupError);
        setError(`A imagem foi enviada, mas não foi possível salvar o mapa: ${saveError.message}`);
        return;
      }

      setImagePath(newPath);
      if (imagePath) {
        const { error: removeError } = await supabase.storage.from(BUCKET_NAME).remove([imagePath]);
        if (removeError) {
          console.error('Não foi possível remover o mapa anterior:', removeError);
          setError('O novo mapa foi salvo, mas não foi possível remover a imagem anterior.');
        }
      }
    } catch (uploadError) {
      console.error('Erro ao trocar o mapa da campanha:', uploadError);
      setError('Não foi possível trocar o mapa. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  const handleAzgaarJsonUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.json')) {
      setError('Selecione um arquivo JSON exportado pelo Azgaar.');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError('O arquivo JSON deve ter no máximo 10 MB.');
      return;
    }

    setError('');
    setSaving(true);
    let newPath = null;
    try {
      const fileContents = await file.text();
      const parsedMap = parseAzgaarMap(JSON.parse(fileContents));
      const nextPublicMapLayers = createPublicMapLayers(parsedMap);

      const uniqueId = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      newPath = `${activeCampaign.id}/${uniqueId}.json`;
      const { error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(newPath, file, { contentType: 'application/json', cacheControl: '3600' });
      if (uploadError) {
        setError(`Não foi possível enviar o JSON: ${uploadError.message}`);
        return;
      }

      const { error: saveError } = await supabase
        .from('campaign_maps')
        .upsert(
          {
            campaign_id: activeCampaign.id,
            image_path: imagePath,
            azgaar_json_path: newPath,
            public_cities: nextPublicMapLayers.cities,
            public_map_layers: nextPublicMapLayers,
          },
          { onConflict: 'campaign_id' }
        );
      if (saveError) {
        const { error: cleanupError } = await supabase.storage.from(BUCKET_NAME).remove([newPath]);
        if (cleanupError) console.error('Não foi possível remover o JSON não salvo:', cleanupError);
        setError(`O arquivo foi enviado, mas não foi possível salvar os dados do mapa: ${saveError.message}`);
        return;
      }

      setAzgaarJsonPath(newPath);
      setPublicMapLayers(nextPublicMapLayers);
      if (azgaarJsonPath) {
        const { error: removeError } = await supabase.storage.from(BUCKET_NAME).remove([azgaarJsonPath]);
        if (removeError) {
          console.error('Não foi possível remover o JSON anterior:', removeError);
          setError('Os novos dados foram salvos, mas não foi possível remover o JSON anterior.');
        }
      }
    } catch (uploadError) {
      if (newPath) {
        const { error: cleanupError } = await supabase.storage.from(BUCKET_NAME).remove([newPath]);
        if (cleanupError) console.error('Não foi possível remover o JSON não salvo:', cleanupError);
      }
      console.error('Erro ao importar JSON do Azgaar:', uploadError);
      setError(uploadError instanceof SyntaxError
        ? 'O arquivo não contém um JSON válido.'
        : uploadError.message || 'Não foi possível importar o JSON do Azgaar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="w-full space-y-4 px-3 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-zinc-100">Mapa da campanha</h2>
          <p className="mt-1 text-sm text-zinc-400">
            {isMaster ? 'Compartilhe uma imagem e, se quiser, os dados do mapa Azgaar com os jogadores.' : 'Mapa e dados compartilhados pelo mestre.'}
          </p>
        </div>
        {isMaster && (
          <div className="flex flex-wrap gap-2">
            <label className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-500">
              <i className={`fa-solid ${saving ? 'fa-spinner fa-spin' : 'fa-image'} me-2`}></i>
              {saving ? 'Salvando...' : imagePath ? 'Trocar imagem' : 'Enviar imagem'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,.svg"
                onChange={handleUpload}
                disabled={saving}
                className="hidden"
              />
            </label>
            <label className="cursor-pointer rounded-lg border border-zinc-700 px-4 py-2 text-sm font-semibold text-zinc-200 transition hover:bg-zinc-800">
              <i className={`fa-solid ${saving ? 'fa-spinner fa-spin' : 'fa-file-import'} me-2`}></i>
              {azgaarJsonPath ? 'Trocar dados Azgaar' : 'Importar JSON Azgaar'}
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleAzgaarJsonUpload}
                disabled={saving}
                className="hidden"
              />
            </label>
          </div>
        )}
      </div>

      {error && <p role="alert" className="rounded-lg border border-red-900 bg-red-950/50 p-3 text-sm text-red-300">{error}</p>}

      {loading || (imagePath && !imageUrl && !error) ? (
        <div className="flex min-h-80 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 p-3">
          <p className="text-sm text-zinc-400"><i className="fa-solid fa-spinner fa-spin me-2"></i>Carregando mapa...</p>
        </div>
      ) : isMaster && azgaarMap ? (
        <AzgaarMapExplorer mapData={azgaarMap} imageUrl={imageUrl} />
      ) : imageUrl ? (
        publicMapLayers.cities.length > 0 ? (
          <PlayerMap
            imageUrl={imageUrl}
            alt={`Mapa da campanha ${activeCampaign.name}`}
            mapLayers={publicMapLayers}
          />
        ) : (
          <MapViewport imageUrl={imageUrl} alt={`Mapa da campanha ${activeCampaign.name}`} />
        )
      ) : (
        <div className="flex min-h-80 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 p-3">
          <p className="text-center text-sm text-zinc-500">
            {isMaster ? 'Envie uma imagem ou os dados JSON do Azgaar para compartilhar o mapa.' : 'O mestre ainda não adicionou um mapa.'}
          </p>
        </div>
      )}
      {loadingAzgaarMap && <p className="text-sm text-zinc-400"><i className="fa-solid fa-spinner fa-spin me-2"></i>Carregando dados do Azgaar...</p>}
      {isMaster && (
        <p className="text-xs text-zinc-500">
          Imagem: JPG, PNG, WebP, GIF ou SVG. JSON: exportação de dados do Azgaar. Até 10 MB por arquivo.
          Envie a imagem exportada do mesmo mapa para alinhar cidades, rios e rotas.
        </p>
      )}
    </section>
  );
}
