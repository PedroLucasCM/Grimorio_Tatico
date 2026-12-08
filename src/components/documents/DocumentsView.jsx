import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase.js';
import { useProfiles } from '../../context/ProfileContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

const BUCKET_NAME = 'campaign-documents';
const MAX_PDF_SIZE = 20 * 1024 * 1024; // 20 MB

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDateTime(isoString) {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function stripPdfExtension(filename) {
  return String(filename || 'Documento PDF').replace(/\.pdf$/i, '').trim() || 'Documento PDF';
}

export default function DocumentsView() {
  const { activeCampaign, isMaster, user, profiles } = useProfiles();
  const { showToast } = useToast();

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'mine' | 'shared' | 'pdf'

  // Draft state for editing the selected document
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);

  // PDF blob URL state
  const [pdfUrl, setPdfUrl] = useState('');
  const [loadingPdf, setLoadingPdf] = useState(false);
  const pdfInputRef = useRef(null);

  const playerProfiles = useMemo(
    () => profiles.filter((p) => p.role !== 'master'),
    [profiles]
  );

  const profileNameById = useMemo(() => {
    const map = new Map();
    profiles.forEach((p) => map.set(p.id, p.name));
    return map;
  }, [profiles]);

  const loadDocuments = useCallback(async () => {
    if (!supabase || !activeCampaign?.id) return;
    const { data, error: loadError } = await supabase
      .from('campaign_documents')
      .select('*')
      .eq('campaign_id', activeCampaign.id)
      .order('updated_at', { ascending: false });

    if (loadError) {
      setError(`Não foi possível carregar os documentos: ${loadError.message}`);
      return;
    }

    setError('');
    setDocuments(data || []);
    setSelectedId((prev) => {
      if (prev && (data || []).some((d) => d.id === prev)) return prev;
      return data?.[0]?.id || null;
    });
  }, [activeCampaign?.id]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadDocuments().finally(() => {
      if (active) setLoading(false);
    });

    if (!supabase || !activeCampaign?.id) {
      return () => {
        active = false;
      };
    }

    const channel = supabase
      .channel(`campaign-documents:${activeCampaign.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'campaign_documents',
          filter: `campaign_id=eq.${activeCampaign.id}`,
        },
        () => {
          loadDocuments().catch((err) => {
            console.error('Erro ao sincronizar documentos:', err);
          });
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [activeCampaign?.id, loadDocuments]);

  const selectedDoc = useMemo(
    () => documents.find((d) => d.id === selectedId) || null,
    [documents, selectedId]
  );

  const isAuthor = Boolean(selectedDoc && user?.id && selectedDoc.author_user_id === user.id);

  // Sync draft fields when switching selected document
  useEffect(() => {
    if (selectedDoc) {
      setDraftTitle(selectedDoc.title || '');
      setDraftContent(selectedDoc.content || '');
    } else {
      setDraftTitle('');
      setDraftContent('');
    }
  }, [selectedDoc?.id]);

  // Download PDF blob when a PDF document is selected
  useEffect(() => {
    let active = true;
    let createdUrl = '';

    if (!selectedDoc || selectedDoc.doc_type !== 'pdf' || !selectedDoc.pdf_path) {
      setPdfUrl('');
      setLoadingPdf(false);
      return () => {
        active = false;
      };
    }

    setLoadingPdf(true);
    setPdfUrl('');
    supabase.storage
      .from(BUCKET_NAME)
      .download(selectedDoc.pdf_path)
      .then(({ data, error: downloadError }) => {
        if (!active) return;
        if (downloadError) {
          setError(`Não foi possível abrir o PDF: ${downloadError.message}`);
          setPdfUrl('');
          return;
        }
        const pdfBlob = new Blob([data], { type: 'application/pdf' });
        createdUrl = URL.createObjectURL(pdfBlob);
        setPdfUrl(createdUrl);
      })
      .catch((err) => {
        if (!active) return;
        console.error('Erro ao baixar PDF:', err);
        setError('Não foi possível baixar o arquivo PDF.');
      })
      .finally(() => {
        if (active) setLoadingPdf(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [selectedDoc?.id, selectedDoc?.pdf_path]);

  const filteredDocuments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return documents.filter((doc) => {
      if (filterMode === 'mine' && doc.author_user_id !== user?.id) return false;
      if (filterMode === 'shared' && !doc.is_shared) return false;
      if (filterMode === 'pdf' && doc.doc_type !== 'pdf') return false;
      if (!query) return true;
      return (
        doc.title.toLowerCase().includes(query)
        || (doc.content && doc.content.toLowerCase().includes(query))
        || (doc.pdf_filename && doc.pdf_filename.toLowerCase().includes(query))
      );
    });
  }, [documents, filterMode, searchQuery, user?.id]);

  const hasUnsavedChanges = Boolean(
    selectedDoc
    && isAuthor
    && (
      draftTitle !== (selectedDoc.title || '')
      || (selectedDoc.doc_type === 'note' && draftContent !== (selectedDoc.content || ''))
    )
  );

  const handleCreateNote = async () => {
    if (!supabase || !activeCampaign?.id || !user?.id) return;
    setSaving(true);
    setError('');
    try {
      const { data, error: insertError } = await supabase
        .from('campaign_documents')
        .insert({
          campaign_id: activeCampaign.id,
          author_user_id: user.id,
          title: 'Nova anotação',
          doc_type: 'note',
          content: '',
          is_shared: false,
          shared_with_user_ids: [],
        })
        .select('*')
        .single();

      if (insertError) throw insertError;
      setDocuments((prev) => [data, ...prev]);
      setSelectedId(data.id);
      setDraftTitle(data.title);
      setDraftContent(data.content);
      showToast('Anotação criada!', 'success');
    } catch (err) {
      setError(err.message || 'Erro ao criar anotação.');
      showToast('Não foi possível criar a anotação.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleImportPdf = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !isMaster || !activeCampaign?.id || !user?.id) return;

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setError('Formato inválido. Selecione um arquivo PDF (.pdf).');
      return;
    }
    if (file.size > MAX_PDF_SIZE) {
      setError('O arquivo PDF deve ter no máximo 20 MB.');
      return;
    }

    setUploadingPdf(true);
    setError('');
    const docId = crypto.randomUUID();
    const storagePath = `${activeCampaign.id}/${docId}.pdf`;

    try {
      const { error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(storagePath, file, {
          contentType: 'application/pdf',
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data, error: insertError } = await supabase
        .from('campaign_documents')
        .insert({
          id: docId,
          campaign_id: activeCampaign.id,
          author_user_id: user.id,
          title: stripPdfExtension(file.name),
          doc_type: 'pdf',
          content: '',
          pdf_path: storagePath,
          pdf_filename: file.name,
          pdf_size_bytes: file.size,
          is_shared: false,
          shared_with_user_ids: [],
        })
        .select('*')
        .single();

      if (insertError) {
        await supabase.storage.from(BUCKET_NAME).remove([storagePath]).catch(() => {});
        throw insertError;
      }

      setDocuments((prev) => [data, ...prev]);
      setSelectedId(data.id);
      setDraftTitle(data.title);
      showToast('PDF importado com sucesso!', 'success');
    } catch (err) {
      setError(err.message || 'Erro ao importar PDF.');
      showToast('Erro ao importar PDF.', 'error');
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleSaveDocument = useCallback(async () => {
    if (!selectedDoc || !isAuthor || !supabase) return;
    const trimmedTitle = draftTitle.trim();
    if (!trimmedTitle) {
      setError('O título do documento não pode ficar vazio.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = selectedDoc.doc_type === 'note'
        ? { title: trimmedTitle, content: draftContent }
        : { title: trimmedTitle };

      const { data, error: updateError } = await supabase
        .from('campaign_documents')
        .update(payload)
        .eq('id', selectedDoc.id)
        .select('*')
        .single();

      if (updateError) throw updateError;
      setDocuments((prev) => prev.map((d) => (d.id === data.id ? data : d)));
      showToast('Documento salvo!', 'success');
    } catch (err) {
      setError(err.message || 'Erro ao salvar documento.');
      showToast('Erro ao salvar documento.', 'error');
    } finally {
      setSaving(false);
    }
  }, [draftContent, draftTitle, isAuthor, selectedDoc, showToast]);

  const handleUpdateSharing = async (nextIsShared, nextSharedWithUserIds) => {
    if (!selectedDoc || !isMaster || !isAuthor || !supabase) return;
    setSaving(true);
    setError('');
    try {
      const { data, error: updateError } = await supabase
        .from('campaign_documents')
        .update({
          is_shared: nextIsShared,
          shared_with_user_ids: nextIsShared ? nextSharedWithUserIds : [],
        })
        .eq('id', selectedDoc.id)
        .select('*')
        .single();

      if (updateError) throw updateError;
      setDocuments((prev) => prev.map((d) => (d.id === data.id ? data : d)));
      showToast(
        nextIsShared ? 'Documento compartilhado com os jogadores.' : 'Compartilhamento removido.',
        'success'
      );
    } catch (err) {
      setError(err.message || 'Erro ao atualizar compartilhamento.');
      showToast('Erro ao atualizar compartilhamento.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDocument = async () => {
    if (!selectedDoc || !isAuthor || !supabase) return;
    const confirmed = window.confirm(`Excluir o documento "${selectedDoc.title}"?`);
    if (!confirmed) return;

    setSaving(true);
    setError('');
    try {
      const { error: deleteError } = await supabase
        .from('campaign_documents')
        .delete()
        .eq('id', selectedDoc.id);

      if (deleteError) throw deleteError;

      if (selectedDoc.doc_type === 'pdf' && selectedDoc.pdf_path) {
        await supabase.storage.from(BUCKET_NAME).remove([selectedDoc.pdf_path]).catch(() => {});
      }

      setDocuments((prev) => {
        const remaining = prev.filter((d) => d.id !== selectedDoc.id);
        setSelectedId(remaining[0]?.id || null);
        return remaining;
      });
      showToast('Documento excluído.', 'info');
    } catch (err) {
      setError(err.message || 'Erro ao excluir documento.');
      showToast('Erro ao excluir documento.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleTargetPlayer = (playerId) => {
    if (!selectedDoc) return;
    const current = Array.isArray(selectedDoc.shared_with_user_ids)
      ? selectedDoc.shared_with_user_ids
      : [];
    const exists = current.includes(playerId);
    const next = exists ? current.filter((id) => id !== playerId) : [...current, playerId];
    handleUpdateSharing(true, next);
  };

  // Ctrl+S shortcut to save active note
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        if (selectedDoc && isAuthor && hasUnsavedChanges) {
          e.preventDefault();
          handleSaveDocument();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSaveDocument, hasUnsavedChanges, isAuthor, selectedDoc]);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-100 flex items-center gap-2">
            <i className="fa-solid fa-file-lines text-red-500"></i>
            <span>Documentos & Anotações</span>
          </h2>
          <p className="text-xs text-zinc-400">
            {isMaster
              ? 'Crie anotações, importe PDFs e compartilhe materiais com os jogadores da mesa.'
              : 'Crie suas anotações pessoais e consulte os documentos compartilhados pelo Mestre.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCreateNote}
            disabled={saving}
            className="px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white transition flex items-center gap-2 shadow"
          >
            <i className="fa-solid fa-plus"></i>
            <span>Nova Anotação</span>
          </button>

          {isMaster && (
            <>
              <button
                type="button"
                onClick={() => pdfInputRef.current?.click()}
                disabled={uploadingPdf}
                className="px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-zinc-100 border border-zinc-700 transition flex items-center gap-2"
              >
                <i className={`fa-solid ${uploadingPdf ? 'fa-spinner fa-spin' : 'fa-file-pdf text-red-400'}`}></i>
                <span>{uploadingPdf ? 'Importando...' : 'Importar PDF'}</span>
              </button>
              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleImportPdf}
                className="hidden"
              />
            </>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-900 bg-red-950/50 p-3 text-xs text-red-300 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="text-red-400 hover:text-red-200">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Sidebar: Lista de Documentos */}
        <aside className="lg:col-span-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3 space-y-3">
          <div className="relative">
            <i className="fa-solid fa-magnifying-glass text-zinc-500 text-xs absolute left-3 top-1/2 -translate-y-1/2"></i>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar documentos..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 pl-8 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {[
              { id: 'all', label: 'Todos' },
              { id: 'mine', label: 'Meus' },
              { id: 'shared', label: 'Compartilhados' },
              { id: 'pdf', label: 'PDFs' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                  filterMode === tab.id
                    ? 'bg-red-600 text-white'
                    : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="py-10 text-center text-xs text-zinc-400">
              <i className="fa-solid fa-spinner fa-spin me-2"></i>Carregando documentos...
            </div>
          ) : filteredDocuments.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500 space-y-2">
              <i className="fa-regular fa-folder-open text-2xl text-zinc-600 block"></i>
              <p>Nenhum documento encontrado.</p>
            </div>
          ) : (
            <ul className="space-y-1.5 max-h-[62vh] overflow-y-auto pr-1">
              {filteredDocuments.map((doc) => {
                const isSelected = doc.id === selectedId;
                const isMine = doc.author_user_id === user?.id;
                const authorName = isMine ? 'Você' : (profileNameById.get(doc.author_user_id) || 'Mestre');
                return (
                  <li key={doc.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(doc.id)}
                      className={`w-full text-left rounded-xl p-2.5 border transition space-y-1 ${
                        isSelected
                          ? 'bg-red-950/40 border-red-700/70 text-zinc-100'
                          : 'bg-zinc-950/60 border-zinc-800/80 text-zinc-300 hover:bg-zinc-800/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <i
                            className={`fa-solid ${
                              doc.doc_type === 'pdf'
                                ? 'fa-file-pdf text-red-400'
                                : 'fa-file-lines text-amber-400'
                            } text-xs shrink-0`}
                          ></i>
                          <span className="text-xs font-bold truncate">{doc.title}</span>
                        </div>
                        {doc.is_shared && (
                          <span className="shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-800/60">
                            Compartilhado
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-zinc-500">
                        <span>{authorName}</span>
                        <span>{formatDateTime(doc.updated_at)}</span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Main Pane: Editor / Visualizador */}
        <div className="lg:col-span-8 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-4 min-h-[65vh] flex flex-col">
          {!selectedDoc ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-center text-zinc-500 text-xl">
                <i className="fa-solid fa-book-open"></i>
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-zinc-200">Selecione ou crie um documento</h3>
                <p className="text-xs text-zinc-400 max-w-md">
                  {isMaster
                    ? 'Crie anotações da campanha ou importe arquivos PDF para compartilhar com seus jogadores.'
                    : 'Crie suas próprias anotações ou leia os documentos e PDFs compartilhados pelo Mestre.'}
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Toolbar do Documento */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
                <div className="flex-1 min-w-[200px]">
                  {isAuthor ? (
                    <input
                      type="text"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      maxLength={180}
                      placeholder="Título do documento"
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-sm font-bold text-zinc-100 focus:outline-none focus:border-red-600"
                    />
                  ) : (
                    <div className="space-y-0.5">
                      <h3 className="text-base font-extrabold text-zinc-100">{selectedDoc.title}</h3>
                      <p className="text-[11px] text-zinc-400">
                        Compartilhado por {profileNameById.get(selectedDoc.author_user_id) || 'Mestre'} • Atualizado em {formatDateTime(selectedDoc.updated_at)}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {isAuthor && hasUnsavedChanges && (
                    <span className="text-[11px] text-amber-400 font-medium">Alterações não salvas</span>
                  )}

                  {isAuthor && (
                    <button
                      type="button"
                      onClick={handleSaveDocument}
                      disabled={saving || !hasUnsavedChanges}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white transition flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-floppy-disk"></i>
                      <span>{saving ? 'Salvando...' : 'Salvar'}</span>
                    </button>
                  )}

                  {selectedDoc.doc_type === 'pdf' && pdfUrl && (
                    <>
                      <a
                        href={pdfUrl}
                        download={selectedDoc.pdf_filename || `${selectedDoc.title}.pdf`}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 transition flex items-center gap-1.5"
                      >
                        <i className="fa-solid fa-download"></i>
                        <span>Baixar</span>
                      </a>
                      <a
                        href={pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 transition flex items-center gap-1.5"
                      >
                        <i className="fa-solid fa-arrow-up-right-from-square"></i>
                        <span>Abrir</span>
                      </a>
                    </>
                  )}

                  {isAuthor && (
                    <button
                      type="button"
                      onClick={handleDeleteDocument}
                      disabled={saving}
                      title="Excluir documento"
                      className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-zinc-950 hover:bg-red-950 text-zinc-400 hover:text-red-300 border border-zinc-800 hover:border-red-800 transition"
                    >
                      <i className="fa-solid fa-trash"></i>
                    </button>
                  )}
                </div>
              </div>

              {/* Painel de Compartilhamento (somente Mestre autor) */}
              {isMaster && isAuthor && (
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-zinc-200">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedDoc.is_shared)}
                        onChange={(e) => handleUpdateSharing(e.target.checked, selectedDoc.shared_with_user_ids || [])}
                        disabled={saving}
                        className="rounded border-zinc-700 bg-zinc-900 text-red-600 focus:ring-red-600"
                      />
                      <span>Compartilhar este documento com os jogadores</span>
                    </label>

                    {selectedDoc.is_shared && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleUpdateSharing(true, [])}
                          disabled={saving}
                          className={`px-2 py-1 rounded text-[11px] font-semibold border transition ${
                            (selectedDoc.shared_with_user_ids || []).length === 0
                              ? 'bg-emerald-950/80 border-emerald-700 text-emerald-300'
                              : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          Todos os jogadores
                        </button>
                        {playerProfiles.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              if ((selectedDoc.shared_with_user_ids || []).length === 0) {
                                handleUpdateSharing(true, [playerProfiles[0].id]);
                              }
                            }}
                            disabled={saving}
                            className={`px-2 py-1 rounded text-[11px] font-semibold border transition ${
                              (selectedDoc.shared_with_user_ids || []).length > 0
                                ? 'bg-emerald-950/80 border-emerald-700 text-emerald-300'
                                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            Jogadores específicos
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {selectedDoc.is_shared && (selectedDoc.shared_with_user_ids || []).length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1 border-t border-zinc-800/80">
                      {playerProfiles.map((player) => {
                        const checked = (selectedDoc.shared_with_user_ids || []).includes(player.id);
                        return (
                          <label
                            key={player.id}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer transition ${
                              checked
                                ? 'bg-emerald-950/50 border-emerald-700/70 text-emerald-200'
                                : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleTargetPlayer(player.id)}
                              disabled={saving}
                              className="rounded border-zinc-700 bg-zinc-950 text-emerald-500"
                            />
                            <span>{player.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Conteúdo: Nota ou PDF */}
              {selectedDoc.doc_type === 'note' ? (
                isAuthor ? (
                  <div className="flex-1 flex flex-col space-y-2">
                    <textarea
                      value={draftContent}
                      onChange={(e) => setDraftContent(e.target.value)}
                      placeholder="Escreva suas anotações, pistas, história ou resumos de sessão aqui..."
                      className="flex-1 min-h-[380px] w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-red-600 resize-y leading-relaxed"
                    />
                    <div className="flex items-center justify-between text-[11px] text-zinc-500">
                      <span>Dica: use Ctrl+S para salvar rapidamente.</span>
                      <span>{draftContent.length} caracteres</span>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 text-sm text-zinc-200 whitespace-pre-wrap leading-relaxed overflow-y-auto max-h-[62vh]">
                    {selectedDoc.content || <span className="text-zinc-500 italic">Este documento ainda não possui texto.</span>}
                  </div>
                )
              ) : (
                <div className="flex-1 flex flex-col space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span>
                      <i className="fa-solid fa-file-pdf text-red-400 me-1.5"></i>
                      {selectedDoc.pdf_filename || 'documento.pdf'}
                    </span>
                    {selectedDoc.pdf_size_bytes && (
                      <span>{formatBytes(selectedDoc.pdf_size_bytes)}</span>
                    )}
                  </div>

                  {loadingPdf ? (
                    <div className="flex-1 min-h-[420px] rounded-xl border border-zinc-800 bg-zinc-950 flex items-center justify-center text-xs text-zinc-400">
                      <i className="fa-solid fa-spinner fa-spin me-2"></i>Carregando PDF...
                    </div>
                  ) : pdfUrl ? (
                    <iframe
                      src={pdfUrl}
                      title={selectedDoc.title}
                      className="w-full flex-1 min-h-[520px] rounded-xl border border-zinc-800 bg-zinc-950"
                    />
                  ) : (
                    <div className="flex-1 min-h-[300px] rounded-xl border border-zinc-800 bg-zinc-950 flex items-center justify-center text-xs text-zinc-500">
                      Não foi possível pré-visualizar o PDF.
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
