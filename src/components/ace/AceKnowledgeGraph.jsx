import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ClipboardCheck,
  Compass,
  FileText,
  GitBranch,
  List,
  MessageSquare,
  Network,
  RotateCcw,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { api } from '../../services/api';

const STATUS_COLORS = {
  mastered: { label: 'Mastered', ring: '#10b981', bg: '#ecfdf5', text: '#065f46' },
  learning: { label: 'Learning', ring: '#f59e0b', bg: '#fffbeb', text: '#92400e' },
  weak: { label: 'Weak Area', ring: '#f43f5e', bg: '#fff1f2', text: '#9f1239' },
  available: { label: 'Ready', ring: '#6366f1', bg: '#eef2ff', text: '#3730a3' },
  locked: { label: 'Locked', ring: '#94a3b8', bg: '#f8fafc', text: '#475569' },
};

export default function AceKnowledgeGraph({ onOpenTopic, onStartQuiz, onOpenTutor }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState('graph');
  const [selectedSubject, setSelectedSubject] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showPrereq, setShowPrereq] = useState(true);
  const [showRelated, setShowRelated] = useState(true);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [zoom, setZoom] = useState(1);

  const containerRef = useRef(null);
  const dragRef = useRef({ dragging: false, startX: 0, startY: 0, sl: 0, st: 0 });

  useEffect(() => {
    setLoading(true);
    api.aceGetKnowledgeNetwork()
      .then((res) => {
        setData(res);
        if (res.nodes?.length) setSelectedNodeId(res.nodes[0].id);
      })
      .catch((err) => setError(err.message || 'Failed to load knowledge network.'))
      .finally(() => setLoading(false));
  }, []);

  const filteredNodes = useMemo(() => {
    const nodes = data?.nodes || [];
    const q = searchQuery.trim().toLowerCase();
    return nodes.filter((n) => {
      const matchSubj = selectedSubject === 'all' || n.subject_id === selectedSubject;
      const matchSearch = !q || n.title.toLowerCase().includes(q) || n.subject_title.toLowerCase().includes(q);
      return matchSubj && matchSearch;
    });
  }, [data, selectedSubject, searchQuery]);

  const nodePositions = useMemo(() => {
    const pos = {};
    const cols = 3;
    const xGap = 250;
    const yGap = 130;
    filteredNodes.forEach((n, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      pos[n.id] = { x: 140 + col * xGap, y: 90 + row * yGap };
    });
    return pos;
  }, [filteredNodes]);

  const filteredEdges = useMemo(() => {
    const ids = new Set(filteredNodes.map((n) => n.id));
    return (data?.edges || []).filter((e) => {
      if (!ids.has(e.source) || !ids.has(e.target)) return false;
      if (e.type === 'prerequisite' && !showPrereq) return false;
      if (e.type !== 'prerequisite' && !showRelated) return false;
      return true;
    });
  }, [data, filteredNodes, showPrereq, showRelated]);

  const selectedNode = filteredNodes.find((n) => n.id === selectedNodeId) || filteredNodes[0] || null;

  if (loading) return <div className="rounded-2xl border border-darkBorder bg-white p-6 text-sm text-slate-500">Building Knowledge Network...</div>;
  if (error) return <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-800">{error}</div>;

  const stats = data?.stats || {};
  const svgWidth = Math.max(820, 3 * 250 + 120);
  const svgHeight = Math.max(420, Math.ceil(filteredNodes.length / 3) * 130 + 120);

  return (
    <div className="space-y-5">
      {/* Stats Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          ['Topics Mapped', stats.total_topics ?? 0],
          ['Topic Connections', stats.total_connections ?? 0],
          ['Mastered', stats.mastered_count ?? 0],
          ['Docs Connected', stats.documents_connected ?? 0],
        ].map(([label, val]) => (
          <div key={label} className="rounded-xl border border-darkBorder bg-white p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">{label}</div>
            <div className="text-xl font-extrabold text-black">{val}</div>
          </div>
        ))}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-darkBorder bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topics..."
              className="rounded-lg border border-darkBorder bg-white pl-8 pr-3 py-1.5 text-xs text-black"
            />
          </div>
          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="rounded-lg border border-darkBorder bg-white px-2.5 py-1.5 text-xs text-black"
          >
            <option value="all">All Subjects</option>
            {(data?.subjects || []).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
          <label className="inline-flex items-center gap-1.5 text-xs text-black cursor-pointer">
            <input type="checkbox" checked={showPrereq} onChange={(e) => setShowPrereq(e.target.checked)} />
            Prerequisites
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs text-black cursor-pointer">
            <input type="checkbox" checked={showRelated} onChange={(e) => setShowRelated(e.target.checked)} />
            Related
          </label>
        </div>

        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))} className="rounded-lg border border-darkBorder p-1.5 hover:bg-slate-50"><ZoomOut className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => setZoom(1)} className="rounded-lg border border-darkBorder p-1.5 hover:bg-slate-50"><RotateCcw className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => setZoom((z) => Math.min(1.8, +(z + 0.15).toFixed(2)))} className="rounded-lg border border-darkBorder p-1.5 hover:bg-slate-50"><ZoomIn className="h-3.5 w-3.5" /></button>
          <button
            type="button"
            onClick={() => setViewMode((v) => (v === 'graph' ? 'list' : 'graph'))}
            className="ml-2 inline-flex items-center gap-1 rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white"
          >
            {viewMode === 'graph' ? <><List className="h-3.5 w-3.5" /> List</> : <><Network className="h-3.5 w-3.5" /> Graph</>}
          </button>
        </div>
      </div>

      {/* Main Graph + Inspector */}
      {filteredNodes.length === 0 ? (
        <div className="rounded-2xl border border-darkBorder bg-white p-8 text-center text-sm text-slate-500">
          No topics in your Knowledge Network yet. Upload and analyze documents first.
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-2xl border border-darkBorder bg-white overflow-hidden">
            {viewMode === 'graph' ? (
              <div
                ref={containerRef}
                onMouseDown={(e) => {
                  dragRef.current = {
                    dragging: true,
                    startX: e.pageX,
                    startY: e.pageY,
                    sl: containerRef.current.scrollLeft,
                    st: containerRef.current.scrollTop,
                  };
                }}
                onMouseMove={(e) => {
                  if (!dragRef.current.dragging) return;
                  containerRef.current.scrollLeft = dragRef.current.sl - (e.pageX - dragRef.current.startX);
                  containerRef.current.scrollTop = dragRef.current.st - (e.pageY - dragRef.current.startY);
                }}
                onMouseUp={() => { dragRef.current.dragging = false; }}
                className="h-[460px] overflow-auto cursor-grab active:cursor-grabbing bg-slate-50"
              >
                <svg width={svgWidth * zoom} height={svgHeight * zoom} viewBox={`0 0 ${svgWidth} ${svgHeight}`}>
                  <defs>
                    <marker id="arrow-prereq" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#6366f1" />
                    </marker>
                  </defs>
                  {filteredEdges.map((edge) => {
                    const p1 = nodePositions[edge.source];
                    const p2 = nodePositions[edge.target];
                    if (!p1 || !p2) return null;
                    const isPrereq = edge.type === 'prerequisite';
                    return (
                      <line
                        key={edge.id}
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke={isPrereq ? '#6366f1' : '#94a3b8'}
                        strokeWidth={isPrereq ? 2 : 1.5}
                        strokeDasharray={isPrereq ? undefined : '5 4'}
                        markerEnd={isPrereq ? 'url(#arrow-prereq)' : undefined}
                      />
                    );
                  })}
                  {filteredNodes.map((node) => {
                    const p = nodePositions[node.id];
                    if (!p) return null;
                    const st = STATUS_COLORS[node.status] || STATUS_COLORS.available;
                    const isSel = selectedNode?.id === node.id;
                    return (
                      <g key={node.id} transform={`translate(${p.x - 95}, ${p.y - 34})`} onClick={() => setSelectedNodeId(node.id)} className="cursor-pointer">
                        <rect
                          width="190"
                          height="68"
                          rx="12"
                          fill={st.bg}
                          stroke={st.ring}
                          strokeWidth={isSel ? 3 : 1.5}
                        />
                        <text x="12" y="24" fontSize="12" fontWeight="700" fill="#0f172a">
                          {node.title.length > 22 ? `${node.title.slice(0, 21)}…` : node.title}
                        </text>
                        <text x="12" y="42" fontSize="10" fill="#475569">
                          {node.subject_title}
                        </text>
                        <text x="12" y="56" fontSize="10" fontWeight="700" fill={st.text}>
                          {st.label} · {Math.round(node.mastery_score)}%
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
                {filteredNodes.map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedNodeId(node.id)}
                    className={`w-full text-left p-4 hover:bg-slate-50 flex items-center justify-between ${selectedNode?.id === node.id ? 'bg-indigo-50/50' : ''}`}
                  >
                    <div>
                      <div className="font-bold text-sm text-black">{node.title}</div>
                      <div className="text-xs text-slate-500">{node.subject_title} · {node.module_title}</div>
                    </div>
                    <span className="text-xs font-bold text-indigo-700">{Math.round(node.mastery_score)}%</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Node Inspector */}
          <div className="rounded-2xl border border-darkBorder bg-white p-5 space-y-4">
            {selectedNode ? (
              <>
                <div>
                  <span className="text-[11px] font-bold uppercase text-indigo-600">{selectedNode.subject_title} · {selectedNode.module_title}</span>
                  <h3 className="text-lg font-extrabold text-black mt-1">{selectedNode.title}</h3>
                  <p className="text-xs text-slate-600 mt-1">{selectedNode.description}</p>
                </div>

                {(selectedNode.source_documents || []).length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1"><FileText className="h-3 w-3" /> Sources</div>
                    {selectedNode.source_documents.slice(0, 3).map((s, i) => (
                      <div key={i} className="text-xs text-slate-700">
                        {s.name}{s.page ? ` (p.${s.page})` : ''}
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1">
                  <div className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1"><GitBranch className="h-3 w-3" /> Connections</div>
                  {filteredEdges.filter((e) => e.source === selectedNode.id || e.target === selectedNode.id).slice(0, 4).map((e) => (
                    <div key={e.id} className="text-xs text-slate-700 rounded-lg bg-slate-50 p-2">
                      {e.reason || e.relation_type}
                    </div>
                  ))}
                </div>

                <div className="grid gap-2 pt-2">
                  <button type="button" onClick={() => onOpenTopic?.(selectedNode.id)} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-ink px-3 py-2 text-xs font-semibold text-white">
                    <BookOpen className="h-3.5 w-3.5" /> Open Learning Page
                  </button>
                  <button type="button" onClick={() => onStartQuiz?.(selectedNode.id)} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs font-semibold text-black">
                    <ClipboardCheck className="h-3.5 w-3.5" /> Start Topic Quiz
                  </button>
                  <button type="button" onClick={() => onOpenTutor?.(selectedNode.id)} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs font-semibold text-black">
                    <MessageSquare className="h-3.5 w-3.5" /> Ask AI Tutor
                  </button>
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-500">Select a topic node to inspect connections.</p>
            )}
          </div>
        </div>
      )}

      {/* Next-Step Recommendations & Gaps */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-darkBorder bg-white p-5 space-y-3">
          <h3 className="text-sm font-bold text-black flex items-center gap-1.5"><Compass className="h-4 w-4 text-indigo-600" /> Recommended Next Topics</h3>
          {(data?.recommendations || []).map((r) => (
            <button key={r.topic_id} type="button" onClick={() => onOpenTopic?.(r.topic_id)} className="w-full text-left rounded-xl border border-slate-200 p-3 hover:bg-slate-50">
              <div className="text-xs font-bold text-black">{r.title}</div>
              <div className="text-[11px] text-slate-600">{r.reason}</div>
            </button>
          ))}
        </div>
        <div className="rounded-2xl border border-darkBorder bg-white p-5 space-y-3">
          <h3 className="text-sm font-bold text-black flex items-center gap-1.5"><AlertTriangle className="h-4 w-4 text-rose-600" /> Knowledge Gaps</h3>
          {(data?.knowledge_gaps || []).length === 0 ? (
            <p className="text-xs text-slate-500">No weak gaps detected yet.</p>
          ) : (
            data.knowledge_gaps.map((g) => (
              <button key={g.topic_id} type="button" onClick={() => onOpenTutor?.(g.topic_id)} className="w-full text-left rounded-xl border border-rose-200 bg-rose-50/40 p-3">
                <div className="text-xs font-bold text-black">{g.title}</div>
                <div className="text-[11px] text-rose-800">{g.message}</div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
