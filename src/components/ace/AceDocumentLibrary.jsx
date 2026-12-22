import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Eye,
  FileImage,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { api } from '../../services/api';

const ALLOWED_EXTS = ['.pdf', '.ppt', '.pptx', '.docx', '.txt', '.png', '.jpg', '.jpeg'];

function formatBytes(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function FileTypeIcon({ fileType }) {
  if (fileType === 'image') return <FileImage className="h-5 w-5 text-amber-600" />;
  if (fileType === 'ppt' || fileType === 'pptx') return <FileSpreadsheet className="h-5 w-5 text-orange-600" />;
  return <FileText className="h-5 w-5 text-indigo-600" />;
}

export default function AceDocumentLibrary({ onNavigateTab }) {
  const fileInputRef = useRef(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [queuedFiles, setQueuedFiles] = useState([]);
  const [subject, setSubject] = useState('General');
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [activeJob, setActiveJob] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [deletingId, setDeletingId] = useState(null);

  const [inspectOpen, setInspectOpen] = useState(false);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [inspectedDoc, setInspectedDoc] = useState(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.aceListDocuments();
      setDocuments(res.documents || []);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load documents.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocuments();
    const savedJobId = localStorage.getItem('ace_active_job_id');
    if (savedJobId) {
      api.aceGetJobStatus(savedJobId)
        .then((res) => {
          setActiveJob(res.job);
          if (res.job?.status === 'completed' || res.job?.status === 'failed') {
            localStorage.removeItem('ace_active_job_id');
          }
        })
        .catch(() => localStorage.removeItem('ace_active_job_id'));
    }
  }, [loadDocuments]);

  useEffect(() => {
    if (!activeJob || activeJob.status === 'completed' || activeJob.status === 'failed') return;
    const timer = setInterval(async () => {
      try {
        const res = await api.aceGetJobStatus(activeJob.id);
        setActiveJob(res.job);
        if (res.job?.status === 'completed' || res.job?.status === 'failed') {
          localStorage.removeItem('ace_active_job_id');
          loadDocuments();
        }
      } catch {
        // ignore transient poll errors
      }
    }, 1800);
    return () => clearInterval(timer);
  }, [activeJob, loadDocuments]);

  const queueFiles = (fileList) => {
    const valid = [];
    for (const f of Array.from(fileList || [])) {
      const ext = f.name.slice(f.name.lastIndexOf('.')).toLowerCase();
      if (!ALLOWED_EXTS.includes(ext)) {
        setError(`Unsupported file '${f.name}'. Allowed: ${ALLOWED_EXTS.join(', ')}`);
        continue;
      }
      valid.push(f);
    }
    if (valid.length) {
      setError('');
      setQueuedFiles((prev) => [...prev, ...valid]);
    }
  };

  const handleUploadAndChunk = async () => {
    if (!queuedFiles.length) return;
    setUploading(true);
    setError('');
    try {
      await api.aceUploadDocuments(queuedFiles, subject);
      setQueuedFiles([]);
      await loadDocuments();
    } catch (err) {
      setError(err.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleAnalyzeWithGemini = async (docIds = null) => {
    setError('');
    try {
      const res = await api.aceProcessDocuments(docIds, true);
      const jobObj = {
        id: res.job_id,
        status: res.status || 'queued',
        stage: res.stage || 'analyzing',
        progress: res.progress || 5,
        error_message: null,
      };
      setActiveJob(jobObj);
      localStorage.setItem('ace_active_job_id', res.job_id);
    } catch (err) {
      setError(err.message || 'Failed to start Gemini analysis.');
    }
  };

  const handleInspectChunks = async (docId) => {
    setInspectOpen(true);
    setInspectLoading(true);
    try {
      const res = await api.aceGetDocument(docId);
      setInspectedDoc(res);
    } catch (err) {
      setError(err.message || 'Failed to inspect document chunks.');
      setInspectOpen(false);
    } finally {
      setInspectLoading(false);
    }
  };

  const handleDelete = async (docId) => {
    setDeletingId(docId);
    try {
      await api.aceDeleteDocument(docId);
      await loadDocuments();
    } catch (err) {
      setError(err.message || 'Failed to delete document.');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredDocs = documents.filter((d) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch = !q || (d.file_name || '').toLowerCase().includes(q) || (d.subject || '').toLowerCase().includes(q);
    const matchesType = typeFilter === 'all' || d.file_type === typeFilter;
    return matchesSearch && matchesType;
  });

  const readyDocs = documents.filter((d) => d.extraction_status === 'completed');

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-black flex items-center gap-2">
            <FolderOpen className="h-5 w-5 text-indigo-600" />
            Document Library & Chunk Extractor
          </h2>
          <p className="text-sm text-slate-600">
            Upload PDFs, PPTX, DOCX, TXT, or images. Files are extracted, split into chunks, saved to the database, and analyzed by Gemini AI.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadDocuments}
            className="inline-flex items-center gap-1.5 rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs font-semibold text-black hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            disabled={!readyDocs.length || (activeJob && activeJob.status === 'processing')}
            onClick={() => handleAnalyzeWithGemini(null)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Analyze All with Gemini AI ({readyDocs.length})
          </button>
        </div>
      </div>

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => { e.preventDefault(); setDragActive(false); queueFiles(e.dataTransfer.files); }}
        className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${
          dragActive ? 'border-indigo-600 bg-indigo-50/60' : 'border-darkBorder bg-white'
        }`}
      >
        <UploadCloud className="mx-auto h-9 w-9 text-indigo-600 mb-2" />
        <p className="text-sm font-semibold text-black">
          Drag & drop study files here, or{' '}
          <button type="button" onClick={() => fileInputRef.current?.click()} className="text-indigo-600 underline">
            browse files
          </button>
        </p>
        <p className="text-xs text-slate-500 mt-1">Supports PDF, PPTX, DOCX, TXT, PNG, JPG (up to 50 MB)</p>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={ALLOWED_EXTS.join(',')}
          className="hidden"
          onChange={(e) => queueFiles(e.target.files)}
        />

        {queuedFiles.length > 0 && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-black">{queuedFiles.length} file(s) ready to extract & chunk</span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject (e.g. DBMS)"
                  className="rounded-lg border border-darkBorder bg-white px-2.5 py-1.5 text-xs text-black"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={handleUploadAndChunk}
                  className="rounded-lg bg-ink px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {uploading ? 'Extracting & Chunking...' : 'Upload & Extract Chunks'}
                </button>
                <button
                  type="button"
                  onClick={() => setQueuedFiles([])}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-600"
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {queuedFiles.map((f, idx) => (
                <span key={idx} className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1 text-xs text-black">
                  {f.name} ({formatBytes(f.size)})
                  <button type="button" onClick={() => setQueuedFiles((prev) => prev.filter((_, i) => i !== idx))}>
                    <X className="h-3 w-3 text-slate-400 hover:text-rose-600" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Active Processing Job Banner */}
      {activeJob && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {activeJob.status === 'completed' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : activeJob.status === 'failed' ? (
                <AlertCircle className="h-4 w-4 text-rose-600" />
              ) : (
                <RefreshCw className="h-4 w-4 animate-spin text-indigo-600" />
              )}
              <span className="text-xs font-bold text-black uppercase">
                Gemini AI Pipeline · {activeJob.status} ({activeJob.stage || 'working'})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-indigo-700">{activeJob.progress}%</span>
              {activeJob.status === 'failed' && (
                <button
                  type="button"
                  onClick={() => api.aceRetryJob(activeJob.id).then((r) => setActiveJob({ ...activeJob, ...r }))}
                  className="rounded-md bg-ink px-2.5 py-1 text-[11px] font-semibold text-white"
                >
                  Retry
                </button>
              )}
              {(activeJob.status === 'queued' || activeJob.status === 'processing') && (
                <button
                  type="button"
                  onClick={() => api.aceCancelJob(activeJob.id).then((r) => setActiveJob({ ...activeJob, ...r }))}
                  className="rounded-md border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700"
                >
                  Cancel
                </button>
              )}
              {activeJob.status === 'completed' && onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('space')}
                  className="rounded-md bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white"
                >
                  Open Learning Space →
                </button>
              )}
            </div>
          </div>
          <div className="h-2 w-full rounded-full bg-white overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${activeJob.status === 'failed' ? 'bg-rose-500' : 'bg-indigo-600'}`}
              style={{ width: `${activeJob.progress || 0}%` }}
            />
          </div>
          {activeJob.error_message && <p className="text-xs text-rose-700">{activeJob.error_message}</p>}
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search uploaded files or subjects..."
            className="w-full rounded-lg border border-darkBorder bg-white pl-9 pr-3 py-2 text-xs text-black"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs text-black"
        >
          <option value="all">All Types</option>
          <option value="pdf">PDF</option>
          <option value="pptx">PPTX</option>
          <option value="docx">DOCX</option>
          <option value="txt">TXT</option>
          <option value="image">Image</option>
        </select>
      </div>

      {/* Document Cards */}
      {filteredDocs.length === 0 ? (
        <div className="rounded-2xl border border-darkBorder bg-white p-8 text-center text-sm text-slate-500">
          {loading ? 'Loading documents...' : 'No documents uploaded yet. Upload a PDF, PPTX, DOCX, TXT, or image above.'}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filteredDocs.map((doc) => {
            const meta = doc.metadata || {};
            return (
              <div key={doc.id} className="rounded-2xl border border-darkBorder bg-white p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="rounded-xl bg-slate-100 p-2.5">
                      <FileTypeIcon fileType={doc.file_type} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-black truncate">{doc.file_name}</h3>
                      <p className="text-xs text-slate-500">
                        {doc.subject} · {formatBytes(doc.file_size)} · {meta.chunk_count ?? 0} chunks
                        {meta.page_count ? ` · ${meta.page_count} pages` : ''}
                        {meta.slide_count ? ` · ${meta.slide_count} slides` : ''}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      doc.status === 'processed'
                        ? 'bg-emerald-100 text-emerald-800'
                        : doc.status === 'failed'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {doc.status}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleInspectChunks(doc.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-darkBorder bg-white px-3 py-1.5 text-xs font-semibold text-black hover:bg-slate-50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Inspect Chunks ({meta.chunk_count ?? 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAnalyzeWithGemini([doc.id])}
                    className="inline-flex items-center gap-1 rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Analyze with Gemini
                  </button>
                  {doc.status === 'processed' && onNavigateTab && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('space')}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-800"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Study
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={deletingId === doc.id}
                    onClick={() => handleDelete(doc.id)}
                    className="ml-auto inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Chunk Inspector Modal */}
      {inspectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[85vh] w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-xl flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-black">
                  {inspectedDoc?.document?.file_name || 'Extracted Chunks'}
                </h3>
                <p className="text-xs text-slate-500">
                  {inspectedDoc?.chunks?.length || 0} extracted chunks stored in database
                </p>
              </div>
              <button type="button" onClick={() => setInspectOpen(false)} className="rounded-lg p-1.5 hover:bg-slate-100">
                <X className="h-4 w-4 text-black" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {inspectLoading ? (
                <p className="text-sm text-slate-500">Loading extracted chunks...</p>
              ) : (inspectedDoc?.chunks || []).length === 0 ? (
                <p className="text-sm text-slate-500">No chunks extracted for this document.</p>
              ) : (
                inspectedDoc.chunks.map((ch) => (
                  <div key={ch.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-indigo-700">
                      <span>
                        Chunk #{ch.chunk_index + 1}
                        {ch.source_page ? ` · Page ${ch.source_page}` : ''}
                        {ch.source_slide ? ` · Slide ${ch.source_slide}` : ''}
                      </span>
                      <span className="text-slate-500">~{ch.metadata?.token_estimate || 0} tokens</span>
                    </div>
                    <p className="whitespace-pre-wrap text-xs text-slate-800 leading-relaxed">{ch.content}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
