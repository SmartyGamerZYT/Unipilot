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
  const [hoveredNodeId, setHoveredNodeId] = useState(null);
  const [zoom, setZoom] = useState(0.85);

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

  const { nodePositions, subjectHubs, svgWidth, svgHeight } = useMemo(() => {
    const pos = {};
    const hubs = [];
    const bySubject = {};
    filteredNodes.forEach((n) => {
      const key = n.subject_title || 'General';
      if (!bySubject[key]) bySubject[key] = [];
      bySubject[key].push(n);
    });

    const subjectEntries = Object.entries(bySubject);
    const numSubj = Math.max(subjectEntries.length, 1);
    const width = Math.max(1500, numSubj <= 2 ? 1500 : 1850);
    const height = Math.max(960, Math.ceil(numSubj / 2) * 520 + 180);
    const cols = numSubj === 1 ? 1 : 2;
    const cellW = width / cols;
    const cellH = height / Math.ceil(numSubj / cols);

    subjectEntries.forEach(([subjTitle, nodes], sIdx) => {
      const col = sIdx % cols;
      const row = Math.floor(sIdx / cols);
      const cx = cellW * col + cellW / 2;
      const cy = cellH * row + cellH / 2;
      const ringRadius = Math.min(cellW, cellH) * (nodes.length > 6 ? 0.36 : 0.28);

      hubs.push({ title: subjTitle, cx, cy, radius: ringRadius + 115, count: nodes.length });

      nodes.forEach((n, idx) => {
        if (nodes.length === 1) {
          pos[n.id] = { x: cx, y: cy };
          return;
        }
        const ring = idx < 6 ? 1 : 2;
        const ringNodes = ring === 1 ? Math.min(nodes.length, 6) : nodes.length - 6;
        const idxInRing = ring === 1 ? idx : idx - 6;
        const r = ring === 1 ? ringRadius * 0.72 : ringRadius * 1.25;
        const angle = (idxInRing / Math.max(ringNodes, 1)) * Math.PI * 2 - Math.PI / 2 + sIdx * 0.4;
        pos[n.id] = {
          x: Math.round(cx + Math.cos(angle) * r),
          y: Math.round(cy + Math.sin(angle) * r),
        };
      });
    });

    return { nodePositions: pos, subjectHubs: hubs, svgWidth: width, svgHeight: height };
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
  const focusId = hoveredNodeId || selectedNodeId;
  const connectedIds = useMemo(() => {
    if (!focusId) return null;
    const set = new Set([focusId]);
    filteredEdges.forEach((e) => {
      if (e.source === focusId) set.add(e.target);
      if (e.target === focusId) set.add(e.source);
    });
    return set;
  }, [focusId, filteredEdges]);

  if (loading) return <div className="rounded-2xl border border-darkBorder bg-white p-6 text-sm text-slate-500">Building Knowledge Network...</div>;
  if (error) return <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-800">{error}</div>;

  const stats = data?.stats || {};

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
                className="h-[620px] overflow-auto cursor-grab active:cursor-grabbing bg-slate-950"
              >
                <svg width={svgWidth * zoom} height={svgHeight * zoom} viewBox={`0 0 ${svgWidth} ${svgHeight}`}>
                  <defs>
                    <radialGradient id="constellation-glow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#6366f1" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
                    </radialGradient>
                    <pattern id="vast-grid" width="48" height="48" patternUnits="userSpaceOnUse">
                      <path d="M 48 0 L 0 0 0 48" fill="none" stroke="rgba(148,163,184,0.08)" strokeWidth="1" />
                    </pattern>
                    <marker id="arrow-prereq" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#818cf8" />
                    </marker>
                  </defs>
                  <rect width={svgWidth} height={svgHeight} fill="url(#vast-grid)" />

                  {/* Subject Constellation Clusters */}
                  {subjectHubs.map((hub) => (
                    <g key={hub.title}>
                      <circle cx={hub.cx} cy={hub.cy} r={hub.radius} fill="url(#constellation-glow)" stroke="rgba(99,102,241,0.22)" strokeDasharray="6 6" strokeWidth="1.5" />
                      <text x={hub.cx} y={hub.cy - hub.radius + 24} textAnchor="middle" fontSize="13" fontWeight="800" fill="#a5b4fc" letterSpacing="1.2">
                        {hub.title.toUpperCase()} ({hub.count})
                      </text>
                    </g>
                  ))}

                  {/* Curved Bezier Knowledge Edges */}
                  {filteredEdges.map((edge) => {
                    const p1 = nodePositions[edge.source];
                    const p2 = nodePositions[edge.target];
                    if (!p1 || !p2) return null;
                    const isPrereq = edge.type === 'prerequisite';
                    const isHighlighted = !connectedIds || (connectedIds.has(edge.source) && connectedIds.has(edge.target));
                    const mx = (p1.x + p2.x) / 2;
                    const my = (p1.y + p2.y) / 2 - 28;
                    return (
                      <path
                        key={edge.id}
                        d={`M ${p1.x} ${p1.y} Q ${mx} ${my} ${p2.x} ${p2.y}`}
                        fill="none"
                        stroke={isPrereq ? '#818cf8' : '#38bdf8'}
                        strokeWidth={isHighlighted ? (isPrereq ? 2.4 : 1.8) : 1}
                        strokeOpacity={isHighlighted ? 0.85 : 0.16}
                        strokeDasharray={isPrereq ? undefined : '6 4'}
                        markerEnd={isPrereq ? 'url(#arrow-prereq)' : undefined}
                      />
                    );
                  })}

                  {/* Topic Nodes */}
                  {filteredNodes.map((node) => {
                    const p = nodePositions[node.id];
                    if (!p) return null;
                    const st = STATUS_COLORS[node.status] || STATUS_COLORS.available;
                    const isSel = selectedNode?.id === node.id;
                    const isDimmed = connectedIds && !connectedIds.has(node.id);
                    return (
                      <g
                        key={node.id}
                        transform={`translate(${p.x - 100}, ${p.y - 36})`}
                        onClick={() => setSelectedNodeId(node.id)}
                        onMouseEnter={() => setHoveredNodeId(node.id)}
                        onMouseLeave={() => setHoveredNodeId(null)}
                        opacity={isDimmed ? 0.25 : 1}
                        className="cursor-pointer transition-opacity"
                      >
                        <rect
                          width="200"
                          height="72"
                          rx="14"
                          fill="#0f172a"
                          stroke={isSel ? '#38bdf8' : st.ring}
                          strokeWidth={isSel ? 3 : 1.8}
                        />
                        <text x="14" y="25" fontSize="12.5" fontWeight="700" fill="#f8fafc">
                          {node.title.length > 23 ? `${node.title.slice(0, 22)}…` : node.title}
                        </text>
                        <text x="14" y="43" fontSize="10" fill="#94a3b8">
                          {node.module_title}
                        </text>
                        <text x="14" y="59" fontSize="10.5" fontWeight="700" fill={st.ring}>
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
