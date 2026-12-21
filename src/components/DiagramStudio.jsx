import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Circle, Download, Eraser, Minus, MousePointer2, Pencil, Redo2, RotateCcw, Square, Type, Undo2 } from 'lucide-react';
import { api } from '../services/api';

const kinds = [
  { name: 'Flowchart', terms: /algorithm|process|workflow|steps|flow|procedure/i, hint: 'Connect start, decisions and end with arrows.' },
  { name: 'Architecture', terms: /system|network|architecture|component|layer|distributed/i, hint: 'Draw components and show how they communicate.' },
  { name: 'Entity relationship', terms: /database|entity|sql|schema|relation|table/i, hint: 'Draw entities, attributes and relationships.' },
  { name: 'Sequence', terms: /sequence|protocol|request|message|communication/i, hint: 'Show participants and messages in time order.' },
  { name: 'Hierarchy', terms: /tree|hierarchy|classification|types|structure/i, hint: 'Connect the main concept to its branches.' },
  { name: 'Cycle', terms: /cycle|feedback|loop|lifecycle/i, hint: 'Connect stages in a repeating loop.' },
];
const tools = [
  ['pen', 'Brush', Pencil], ['line', 'Line', Minus], ['arrow', 'Arrow', ArrowRight],
  ['rect', 'Rectangle', Square], ['circle', 'Ellipse', Circle], ['text', 'Text', Type],
  ['erase', 'Eraser', Eraser],
];
const panel = 'learning-surface rounded-2xl border border-darkBorder bg-darkCard p-5';
const control = 'rounded-lg border border-darkBorder px-3 py-2 text-sm font-semibold text-black transition hover:border-lime-600 hover:shadow-sm';
const primary = 'rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white transition hover:opacity-85 disabled:opacity-50';
const width = 1000;
const height = 520;

function paint(ctx, object) {
  const { type, color, size, points, text } = object;
  const first = points[0], last = points[points.length - 1];
  if (!first || !last) return;
  const [x, y] = first, [endX, endY] = last;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = size;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  if (type === 'text') {
    ctx.font = `${Math.max(18, size * 6)}px sans-serif`;
    ctx.fillText(text, x, y);
  } else if (type === 'rect') {
    ctx.strokeRect(x, y, endX - x, endY - y);
  } else if (type === 'circle') {
    ctx.ellipse((x + endX) / 2, (y + endY) / 2, Math.max(.1, Math.abs(endX - x) / 2), Math.max(.1, Math.abs(endY - y) / 2), 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.moveTo(x, y);
    if (type === 'pen' || type === 'erase') {
      if (type === 'erase') ctx.globalCompositeOperation = 'destination-out';
      if (points.length === 1) ctx.lineTo(x + .1, y + .1);
      points.slice(1).forEach(([px, py]) => ctx.lineTo(px, py));
    } else {
      ctx.lineTo(endX, endY);
      if (type === 'arrow') {
        const angle = Math.atan2(endY - y, endX - x), length = Math.max(13, size * 3);
        ctx.moveTo(endX - length * Math.cos(angle - Math.PI / 6), endY - length * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(endX, endY);
        ctx.lineTo(endX - length * Math.cos(angle + Math.PI / 6), endY - length * Math.sin(angle + Math.PI / 6));
      }
    }
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  }
}

export default function DiagramStudio({ topics, selectedId, onSelect, onSave }) {
  const [kind, setKind] = useState('');
  const [started, setStarted] = useState(false);
  const [tool, setTool] = useState('pen');
  const [color, setColor] = useState('#1c1917');
  const [size, setSize] = useState(4);
  const [text, setText] = useState('');
  const [objects, setObjects] = useState([]);
  const [redo, setRedo] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const canvas = useRef(null), draft = useRef(null);
  const topic = topics.find((item) => item.id === selectedId) || topics[0];
  const recommendations = [...kinds].sort((a, b) => Number(b.terms.test(`${topic?.title} ${topic?.text}`)) - Number(a.terms.test(`${topic?.title} ${topic?.text}`)));
  const redraw = (items, current) => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    items.forEach((item) => paint(ctx, item));
    if (current) paint(ctx, current);
  };
  useEffect(() => { redraw(objects); }, [objects, started]);
  const point = (event) => {
    const rect = canvas.current.getBoundingClientRect();
    return [Math.max(0, Math.min(width, (event.clientX - rect.left) * width / rect.width)), Math.max(0, Math.min(height, (event.clientY - rect.top) * height / rect.height))];
  };
  const commit = (item) => { setObjects((previous) => [...previous, item]); setRedo([]); setFeedback(null); };
  const down = (event) => {
    const p = point(event);
    if (tool === 'text') {
      if (!text.trim()) { setError('Enter text before placing a label.'); return; }
      setError(''); commit({ type: tool, color, size, points: [p], text: text.trim() }); return;
    }
    canvas.current.setPointerCapture(event.pointerId);
    draft.current = { type: tool, color, size: tool === 'erase' ? Math.max(18, size * 4) : size, points: [p] };
    redraw(objects, draft.current);
  };
  const move = (event) => {
    if (!draft.current) return;
    const item = draft.current, p = point(event);
    if (['pen', 'erase'].includes(item.type)) item.points.push(p);
    else item.points = [item.points[0], p];
    redraw(objects, item);
  };
  const up = () => { if (draft.current) { commit(draft.current); draft.current = null; } };
  const reset = () => { setStarted(false); setObjects([]); setRedo([]); setFeedback(null); setError(''); draft.current = null; };
  const image = () => {
    const output = document.createElement('canvas'); output.width = width; output.height = height;
    const ctx = output.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height);
    ctx.drawImage(canvas.current, 0, 0); return output;
  };
  const evaluate = async () => {
    setBusy(true); setError('');
    try {
      const result = await api.checkDiagram(`${topic.title} (${kind})`, topic.text || topic.title, image().toDataURL('image/png'));
      setFeedback(result); onSave({ percent: result.score, missing: result.missing_labels || [] }, topic);
    } catch (err) { setError(err.message || 'Diagram evaluation is unavailable.'); }
    finally { setBusy(false); }
  };
  const download = () => {
    const link = document.createElement('a'); link.download = 'diagram.png'; link.href = image().toDataURL('image/png'); link.click();
  };
  return <section className={panel}>
    <h2 className="text-xl font-bold text-black">Diagram Practice</h2>
    {!topics.length ? <p className="mt-3 text-sm text-slate-600">Add a topic or upload a syllabus in Document Library first.</p> :
      !started ? <div className="mt-4 space-y-4">
        <label className="block text-sm font-semibold text-black">Topic or syllabus
          <select className="mt-2 w-full rounded-lg border border-darkBorder bg-darkCard p-3 text-black" value={topic?.id || ''} onChange={(event) => { onSelect(event.target.value); setKind(''); }}>
            {topics.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </label>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {recommendations.map((item) => <button key={item.name} onClick={() => setKind(item.name)} aria-pressed={kind === item.name}
            className={`rounded-xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md ${kind === item.name ? 'border-lime-600 bg-lime-100 text-slate-900' : 'border-darkBorder text-black'}`}>
            <strong>{item.name}</strong><span className="mt-1 block text-xs opacity-75">{item.hint}</span>
            {item.terms.test(`${topic?.title} ${topic?.text}`) && <span className="mt-2 block text-xs font-semibold">Suggested for this topic</span>}
          </button>)}
        </div>
        <button className={primary} disabled={!kind} onClick={() => setStarted(true)}>Open drawing board</button>
      </div> : <div className="mt-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-black">{topic.title} · {kind}</strong><button className={control} onClick={reset}><RotateCcw size={15} className="mr-1 inline" /> Change diagram</button></div>
        <p className="text-sm text-slate-600">{kinds.find((item) => item.name === kind)?.hint}</p>
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-darkBorder p-3" aria-label="Drawing tools">
          {tools.map(([id, label, Icon]) => <button key={id} title={label} aria-label={label} aria-pressed={tool === id} onClick={() => { setTool(id); setError(''); }}
            className={`${control} ${tool === id ? 'border-lime-600 bg-lime-100 text-slate-900' : ''}`}><Icon size={17} /></button>)}
          <label className="flex items-center gap-2 text-xs font-semibold text-black">Color<input aria-label="Brush color" type="color" value={color} onChange={(event) => setColor(event.target.value)} /></label>
          <label className="flex items-center gap-2 text-xs font-semibold text-black">Size {size}<input type="range" min="1" max="20" value={size} onChange={(event) => setSize(Number(event.target.value))} className="w-20 accent-lime-600" /></label>
          <button className={control} disabled={!objects.length} aria-label="Undo" onClick={() => { setRedo((r) => [...r, objects.at(-1)]); setObjects(objects.slice(0, -1)); }}><Undo2 size={16} /></button>
          <button className={control} disabled={!redo.length} aria-label="Redo" onClick={() => { setObjects([...objects, redo.at(-1)]); setRedo(redo.slice(0, -1)); }}><Redo2 size={16} /></button>
        </div>
        {tool === 'text' && <input className="w-full rounded-lg border border-darkBorder bg-darkCard p-2 text-black" value={text} onChange={(event) => setText(event.target.value)} placeholder="Enter label, then click the board" />}
        <canvas ref={canvas} width={width} height={height} className="block w-full touch-none rounded-xl border border-darkBorder"
          style={{ backgroundColor: '#fff', cursor: tool === 'text' ? 'text' : 'crosshair' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
        <div className="flex flex-wrap gap-2">
          <button className={primary} disabled={busy || !objects.length} onClick={evaluate}>{busy ? 'Evaluating…' : 'Evaluate diagram'}</button>
          <button className={control} disabled={!objects.length} onClick={download}><Download size={16} className="mr-1 inline" /> Export PNG</button>
          <button className={control} disabled={!objects.length} onClick={() => { setRedo([]); setObjects([]); setFeedback(null); }}>Clear board</button>
        </div>
        {feedback && <div className="rounded-lg border border-darkBorder p-3 text-sm"><strong>{feedback.score}%</strong><p>{feedback.feedback}</p><p>Missing labels {feedback.missing_labels?.join(', ') || 'None'}</p>{feedback.corrections?.map((item, i) => <p key={i}>{String(item)}</p>)}</div>}
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      </div>}
  </section>;
}
