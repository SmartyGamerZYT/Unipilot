import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Network, RefreshCw, Video, ZoomIn, ZoomOut } from 'lucide-react';
import { api } from '../services/api';

const panel = 'learning-surface rounded-2xl border border-darkBorder bg-darkCard p-5 space-y-4';
const control = 'rounded-lg border border-darkBorder px-3 py-2 text-sm font-semibold text-black transition hover:border-lime-600 hover:shadow-sm disabled:opacity-50';

export function TopicVideos({ topic, topics }) {
  const [query, setQuery] = useState(topic.title);
  const [videos, setVideos] = useState([]);
  const [selected, setSelected] = useState('');
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [input, setInput] = useState(topic.title);
  useEffect(() => {
    let active = true;
    setState('loading'); setVideos([]); setSelected(''); setError('');
    api.getLearningVideos(query).then((response) => {
      if (!active) return;
      const results = Array.isArray(response.videos) ? response.videos : [];
      setVideos(results);
      setSelected(results[0]?.id || '');
      if (results.length) {
        setState('ready');
      } else {
        setError(response.notice || '');
        setState('empty');
      }
    }).catch((err) => { if (active) { setState('unavailable'); setError(err.message || 'Video search is unavailable.'); } });
    return () => { active = false; };
  }, [query, retry]);
  const search = (value) => { const next = value.trim(); if (!next) return; setInput(next); setQuery(next); };
  const related = topics.filter((item) => item.id !== topic.id && (item.subject === topic.subject || item.documentId === topic.documentId && item.documentId)).slice(0, 5);
  return <section className={panel}>
    <h2 className="flex items-center gap-2 text-lg font-bold text-black"><Video size={20} /> Topic videos</h2>
    <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); search(input); }}>
      <input className="min-w-0 flex-1 rounded-lg border border-darkBorder bg-darkCard p-2 text-sm text-black" value={input} onChange={(event) => setInput(event.target.value)} aria-label="Video search topic" />
      <button className={control}>Search</button>
    </form>
    {related.length > 0 && <div className="flex flex-wrap gap-2">{related.map((item) => <button key={item.id} className={control} onClick={() => search(item.title)}>{item.title}</button>)}</div>}
    {state === 'loading' && <p role="status" className="text-sm text-slate-600">Finding videos for {query}…</p>}
    {selected && <iframe title={videos.find((video) => video.id === selected)?.title || 'Topic video'} className="aspect-video w-full rounded-xl" src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(selected)}`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />}
    {videos.map((video) => <button key={video.id} className={`${control} block w-full text-left ${selected === video.id ? 'border-lime-600' : ''}`} onClick={() => setSelected(video.id)}>
      <strong className="block">{video.title}</strong><span className="text-xs text-slate-600">{video.channel}</span>
    </button>)}
    {['empty', 'unavailable'].includes(state) && <div className="space-y-2 text-sm text-slate-600">
      <p>{error || 'No matching videos were returned.'}</p>
      <button className={control} onClick={() => setRetry((n) => n + 1)}><RefreshCw size={14} className="mr-1 inline" /> Retry</button>
    </div>}
    <a className="inline-flex items-center gap-1 text-sm font-semibold underline" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(query + ' educational tutorial')}`} target="_blank" rel="noreferrer">Search YouTube for {query} <ExternalLink size={14} /></a>
  </section>;
}

export function KnowledgeExplorer({ topics, links, selectedId, onSelect, onLink, onRemove }) {
  const [zoom, setZoom] = useState(1);
  const [filter, setFilter] = useState('');
  const [target, setTarget] = useState('');
  const [showAll, setShowAll] = useState(false);
  const edges = useMemo(() => {
    const result = [];
    const add = (from, to, label) => {
      if (!from || !to || from === to || result.some((edge) => edge.from === from && edge.to === to)) return;
      if (topics.some((topic) => topic.id === from) && topics.some((topic) => topic.id === to)) result.push({ from, to, label });
    };
    links.forEach((link) => add(link.from, link.to, 'Linked'));
    topics.forEach((item) => {
      add(item.documentId, item.id, 'Syllabus topic');
      (item.prerequisites || []).forEach((name) => {
        const parent = topics.find((candidate) => candidate.title.toLowerCase() === String(name).toLowerCase());
        if (parent) add(parent.id, item.id, 'Prerequisite');
      });
    });
    return result;
  }, [topics, links]);
  const matching = topics.filter((item) => item.title.toLowerCase().includes(filter.toLowerCase()));
  const visible = showAll || filter ? matching : matching.slice(0, 30);
  const columns = Math.min(3, Math.max(1, visible.length));
  const graphHeight = Math.max(150, Math.ceil(visible.length / columns) * 100 + 30);
  const positions = Object.fromEntries(visible.map((item, index) => [item.id, { x: 110 + index % columns * 220, y: 60 + Math.floor(index / columns) * 100 }]));
  const selected = topics.find((item) => item.id === selectedId);
  const connected = edges.filter((edge) => edge.from === selectedId || edge.to === selectedId);
  return <section className={panel}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-lg font-bold text-black"><Network size={20} /> Knowledge Graph</h2>
      <span className="text-xs text-slate-600">{topics.length} topics · {edges.length} connections</span>
    </div>
    <div className="flex flex-wrap gap-2">
      <input className="min-w-0 flex-1 rounded-lg border border-darkBorder bg-darkCard p-2 text-sm text-black" placeholder="Find a topic" value={filter} onChange={(event) => setFilter(event.target.value)} />
      <button className={control} aria-label="Zoom out" disabled={zoom <= .7} onClick={() => setZoom((z) => Math.max(.7, z - .15))}><ZoomOut size={16} /></button>
      <button className={control} onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
      <button className={control} aria-label="Zoom in" disabled={zoom >= 1.6} onClick={() => setZoom((z) => Math.min(1.6, z + .15))}><ZoomIn size={16} /></button>
    </div>
    {!visible.length ? <p className="text-sm text-slate-600">No matching topics. Add a topic or upload a syllabus.</p> :
      <div className="overflow-auto rounded-xl border border-darkBorder bg-darkCard">
        <svg viewBox={`0 0 ${columns * 220} ${graphHeight}`} style={{ width: `${zoom * 100}%`, minWidth: `${Math.min(columns * 180, 540) * zoom}px` }} aria-label="Interactive topic graph">
          {edges.map((edge, index) => positions[edge.from] && positions[edge.to] && <line key={index}
            x1={positions[edge.from].x} y1={positions[edge.from].y} x2={positions[edge.to].x} y2={positions[edge.to].y}
            stroke={edge.from === selectedId || edge.to === selectedId ? '#84cc16' : '#929187'} strokeWidth="2.5" />)}
          {visible.map((item) => <g key={item.id} role="button" tabIndex={0} aria-label={item.title}
            onClick={() => onSelect(item.id)} onKeyDown={(event) => { if (['Enter', ' '].includes(event.key)) { event.preventDefault(); onSelect(item.id); } }} style={{ cursor: 'pointer' }}>
            <rect x={positions[item.id].x - 98} y={positions[item.id].y - 25} width="196" height="50" rx="12"
              fill={item.id === selectedId ? '#d9f0a6' : '#f4f1ea'} stroke={item.id === selectedId ? '#658b16' : '#aaa69e'} strokeWidth="1.5" />
            <text x={positions[item.id].x} y={positions[item.id].y + 4} textAnchor="middle" fontSize="12" fill="#1c1917">{item.title.length > 27 ? item.title.slice(0, 26) + '…' : item.title}</text>
          </g>)}
        </svg>
      </div>}
    {!showAll && !filter && topics.length > 30 && <button className={control} onClick={() => setShowAll(true)}>Show all topics</button>}
    {selected && <div className="space-y-3 rounded-xl border border-darkBorder p-4">
      <h3 className="font-bold text-black">{selected.title}</h3>
      {selected.text && <p className="text-sm text-slate-600">{selected.text.slice(0, 250)}{selected.text.length > 250 ? '…' : ''}</p>}
      {connected.map((edge, i) => <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
        <button className="font-semibold underline" onClick={() => onSelect(edge.from === selectedId ? edge.to : edge.from)}>{topics.find((item) => item.id === (edge.from === selectedId ? edge.to : edge.from))?.title}</button>
        <span className="text-xs text-slate-600">{edge.label}</span>
        {edge.label === 'Linked' && <button className="text-xs underline" onClick={() => onRemove(edge)}>Remove</button>}
      </div>)}
      <div className="flex flex-wrap gap-2">
        <select className="min-w-0 flex-1 rounded-lg border border-darkBorder bg-darkCard p-2 text-sm text-black" value={target} onChange={(event) => setTarget(event.target.value)}>
          <option value="">Choose related topic</option>{topics.filter((item) => item.id !== selectedId).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
        <button className={control} disabled={!target || target === selectedId || edges.some((edge) => edge.from === selectedId && edge.to === target)} onClick={() => { onLink({ from: selectedId, to: target }); setTarget(''); }}>Link topics</button>
      </div>
    </div>}
  </section>;
}
