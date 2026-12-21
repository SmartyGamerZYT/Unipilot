import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, ClipboardCheck, FileText, GitBranch, GraduationCap, Layers, MessageSquare, Pencil, Target } from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';

const tabs = [
  ['hub', 'Command Hub', GraduationCap], ['loop', 'ProofLoop', Target],
  ['library', 'Document Library', FileText], ['space', 'Learning Space', BookOpen], ['studio', 'Study Studio', Layers],
  ['graph', 'Knowledge Graph', GitBranch], ['tutor', 'AI Tutor', MessageSquare],
  ['diagram', 'Diagram Practice', Pencil], ['evidence', 'Learning Evidence', BookOpen],
  ['exam', 'Exam Performance', ClipboardCheck],
];
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const words = (text) => [...new Set((text.toLowerCase().match(/[a-z0-9]+/g) || []).filter((word) => word.length > 3))];
const scoreAnswer = (answer, expected) => {
  const terms = words(expected).slice(0, 12);
  const matched = terms.filter((term) => words(answer).includes(term));
  return { matched, missing: terms.filter((term) => !matched.includes(term)), percent: terms.length ? Math.round(matched.length / terms.length * 100) : 0 };
};
const button = 'rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white transition hover:opacity-85 disabled:opacity-50';
const field = 'w-full rounded-lg border border-darkBorder bg-white px-3 py-2 text-sm text-black';
const panel = 'rounded-2xl border border-darkBorder bg-darkCard p-5 space-y-4';
const layerNames = [
  ['overview', 'Overview'], ['definition', 'Definition'], ['mechanism', 'How it works'],
  ['examples', 'Examples'], ['applications', 'Applications'], ['limitations', 'Limitations'],
  ['exam_points', 'Exam points'],
];

function Drawing({ topic, onSave }) {
  const canvas = useRef(null);
  const drawing = useRef(false);
  const [label, setLabel] = useState('');
  const [labels, setLabels] = useState([]);
  const [pendingLabel, setPendingLabel] = useState('');
  const [guided, setGuided] = useState(false);
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [error, setError] = useState('');
  const suggested = words(topic.text || topic.title).slice(0, 8);
  const point = (event) => {
    const rect = canvas.current.getBoundingClientRect();
    return [(event.clientX - rect.left) * 800 / rect.width, (event.clientY - rect.top) * 400 / rect.height];
  };
  const checkDrawing = async () => {
    setChecking(true); setError('');
    try {
      const image = document.createElement('canvas'); image.width = 800; image.height = 400;
      const ctx = image.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 800, 400); ctx.drawImage(canvas.current, 0, 0);
      ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      labels.forEach((item) => {
        const x = item.x * 8, y = item.y * 4;
        const width = ctx.measureText(item.text).width + 10;
        ctx.fillStyle = '#fff'; ctx.fillRect(x - width / 2, y - 11, width, 22);
        ctx.fillStyle = '#222'; ctx.fillText(item.text, x, y);
      });
      const result = await api.checkDiagram(topic.title, topic.text, image.toDataURL('image/png'));
      setFeedback(result);
      onSave({ percent: result.score, matched: [], missing: result.missing_labels });
    } catch (err) { setError(err.message || 'Diagram evaluation is unavailable.'); } finally { setChecking(false); }
  };
  return <div className={panel}>
    <h2 className="font-bold text-black">Draw {topic.title}</h2>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={guided} onChange={(event) => setGuided(event.target.checked)} /> Guided mode</label>
    {guided && <div className="flex flex-wrap gap-2">{suggested.map((term) => <button key={term} className="rounded-lg border border-darkBorder px-2 py-1 text-xs" onClick={() => setPendingLabel(term)}>{term}</button>)}</div>}
    <div className="relative">
    <canvas ref={canvas} width={800} height={400} className="w-full touch-none rounded-lg border border-darkBorder bg-white"
      onPointerDown={(event) => { const ctx = canvas.current.getContext('2d'); const [x, y] = point(event); if (pendingLabel) { setLabels((previous) => [...previous, { text: pendingLabel, x: x / 8, y: y / 4 }]); setPendingLabel(''); return; } canvas.current.setPointerCapture(event.pointerId); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.strokeStyle = '#222'; drawing.current = true; }}
      onPointerMove={(event) => { if (!drawing.current) return; const ctx = canvas.current.getContext('2d'); ctx.lineTo(...point(event)); ctx.stroke(); }}
      onPointerUp={() => { drawing.current = false; }} onPointerCancel={() => { drawing.current = false; }} />
      {labels.map((item, index) => <span key={index} className="pointer-events-none absolute rounded border border-slate-400 bg-white px-1 text-xs text-black" style={{ left: `${item.x}%`, top: `${item.y}%`, transform: 'translate(-50%, -50%)' }}>{item.text}</span>)}
    </div>
    {pendingLabel && <p className="text-xs text-slate-600">Click the drawing to place {pendingLabel}. <button className="underline" onClick={() => setPendingLabel('')}>Cancel</button></p>}
    <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); if (label.trim()) { setPendingLabel(label.trim()); setLabel(''); } }}>
      <input className={field} value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Add a diagram label" />
      <button className={button}>Add label</button>
    </form>
    <div className="flex flex-wrap gap-2">{labels.map((item, index) => <button key={index} onClick={() => setLabels(labels.filter((_, i) => i !== index))} className="rounded-full border border-darkBorder px-3 py-1 text-sm">{item.text} ×</button>)}</div>
    <div className="flex gap-2"><button className={button} disabled={checking || !topic.text} onClick={checkDrawing}>{checking ? 'Evaluating…' : 'Evaluate diagram'}</button>
      <button className="rounded-lg border border-darkBorder px-4 py-2 text-sm" onClick={() => { canvas.current.getContext('2d').clearRect(0, 0, 800, 400); setLabels([]); setPendingLabel(''); setFeedback(null); setError(''); }}>Clear</button></div>
    {feedback && <div className="space-y-2 rounded-lg border border-darkBorder p-3 text-sm"><strong>{feedback.score}%</strong><p>{feedback.feedback}</p><p>Missing labels {feedback.missing_labels.join(', ') || 'None'}</p><ul className="list-disc pl-5">{feedback.corrections.map((item, index) => <li key={index}>{String(item)}</li>)}</ul></div>}
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
  </div>;
}

function KnowledgeMap({ topics, links, selected, onSelect }) {
  const height = Math.max(220, Math.ceil(topics.length / 3) * 90 + 30);
  const positions = Object.fromEntries(topics.map((topic, index) => [topic.id, {
    x: 105 + (index % 3) * 205, y: 50 + Math.floor(index / 3) * 90,
  }]));
  return <div className="overflow-x-auto rounded-xl border border-darkBorder bg-white">
    <svg viewBox={`0 0 620 ${height}`} className="min-w-[480px] w-full" aria-label="Topic relationships">
      {links.map((link, index) => positions[link.from] && positions[link.to] && <line key={index}
        x1={positions[link.from].x} y1={positions[link.from].y} x2={positions[link.to].x} y2={positions[link.to].y} stroke="#779748" strokeWidth="2" />)}
      {topics.map((topic) => <g key={topic.id} role="button" tabIndex={0} aria-label={topic.title}
        onClick={() => onSelect(topic.id)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(topic.id); } }}>
        <rect x={positions[topic.id].x - 93} y={positions[topic.id].y - 23} width="186" height="46" rx="10"
          fill={selected === topic.id ? '#e0efba' : '#f6f5ef'} stroke={selected === topic.id ? '#719333' : '#c9c8bd'} />
        <text x={positions[topic.id].x} y={positions[topic.id].y + 4} textAnchor="middle" fontSize="12" fill="#222">
          {topic.title.length > 25 ? `${topic.title.slice(0, 24)}…` : topic.title}
        </text>
      </g>)}
    </svg>
  </div>;
}

function MockExam({ topics, onFinish }) {
  const [deadline, setDeadline] = useState(null);
  const [clock, setClock] = useState(Date.now());
  const [answers, setAnswers] = useState({});
  const [finished, setFinished] = useState(false);
  const [minutes, setMinutes] = useState(15);
  const questions = topics.slice(0, 5);
  const finish = () => {
    const scores = questions.map((topic) => ({ title: topic.title, ...scoreAnswer(answers[topic.id] || '', topic.text || topic.title) }));
    setFinished(true); setDeadline(null);
    onFinish({ percent: Math.round(scores.reduce((sum, item) => sum + item.percent, 0) / Math.max(scores.length, 1)), matched: [], missing: [], breakdown: scores });
  };
  React.useEffect(() => {
    if (!deadline) return;
    const interval = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [deadline]);
  React.useEffect(() => {
    if (deadline && clock >= deadline) finish();
  }, [clock, deadline]);
  if (!questions.length) return <p className="text-sm text-slate-600">Upload notes to create a mock exam.</p>;
  if (finished) return <button className={button} onClick={() => { setFinished(false); setAnswers({}); }}>Start another mock</button>;
  if (!deadline) return <div className="flex flex-wrap items-end gap-3">
    <label className="text-sm">Time limit in minutes<input type="number" min="1" max="180" value={minutes} onChange={(event) => setMinutes(event.target.value)} className="block w-24 rounded-lg border border-darkBorder bg-white p-2" /></label>
    <button className={button} onClick={() => { const current = Date.now(); setClock(current); setDeadline(current + Math.min(180, Math.max(1, Number(minutes) || 15)) * 60000); }}>Start mock exam</button>
  </div>;
  const seconds = Math.max(0, Math.ceil((deadline - clock) / 1000));
  return <div className="space-y-3">
    <p className="font-semibold text-black" role="timer">Time left {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</p>
    {questions.map((topic, index) => <label key={topic.id} className="block text-sm font-semibold">{index + 1}. Explain {topic.title} with an example.
      <textarea className={`${field} mt-2`} rows={4} value={answers[topic.id] || ''} onChange={(event) => setAnswers({ ...answers, [topic.id]: event.target.value })} />
    </label>)}
    <button className={button} onClick={finish}>Submit mock exam</button>
  </div>;
}

function GuidedTutor({ topic, progress, onProgress }) {
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const parts = (topic.text || '').split(/\n+|(?<=[.!?])\s+/).map((part) => part.trim()).filter((part) => part.length > 18).slice(0, 8);
  const state = progress || { index: 0, consecutive: 0, attempts: 0, scores: [] };
  const current = parts[state.index];
  const submit = async (event) => {
    event.preventDefault();
    if (!answer.trim() || !current) return;
    setBusy(true); setError('');
    try {
      const evaluation = await api.checkTutorAnswer(topic.title, current, answer);
      const consecutive = evaluation.score >= 70 ? state.consecutive + 1 : 0;
      const advance = consecutive >= 2;
      const next = { index: advance ? state.index + 1 : state.index, consecutive: advance ? 0 : consecutive, attempts: state.attempts + 1, scores: [...state.scores, evaluation.score] };
      onProgress(next, evaluation);
      setFeedback({ ...evaluation, advanced: advance }); setAnswer('');
    } catch (err) { setError(err.message || 'Tutor evaluation is unavailable.'); } finally { setBusy(false); }
  };
  if (!parts.length) return <p className="text-sm text-slate-600">Add source notes for guided tutoring.</p>;
  return <section className={panel}>
    <h2 className="font-bold text-black">Guided tutor</h2>
    <p className="text-sm text-slate-600">{Math.min(state.index + 1, parts.length)} of {parts.length} steps · {state.attempts} attempts</p>
    {current ? <>
      <p className="whitespace-pre-wrap text-sm text-black">{current}</p>
      <p className="text-sm">Explain this step twice with a score of at least 70% to continue.</p>
      <form onSubmit={submit} className="space-y-3"><textarea required rows={4} className={field} value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Explain in your own words" /><button className={button} disabled={busy}>{busy ? 'Checking…' : 'Check understanding'}</button></form>
    </> : <><p className="font-semibold text-black">All steps mastered.</p><button className={button} onClick={() => { onProgress({ index: 0, consecutive: 0, attempts: 0, scores: [] }); setFeedback(null); }}>Restart</button></>}
    {feedback && <div className="rounded-lg border border-darkBorder p-3 text-sm"><strong>{feedback.score}% · {feedback.advanced ? 'Step mastered' : 'Keep practicing'}</strong><p>{feedback.feedback}</p>{feedback.misconception && <p>Review {feedback.misconception}</p>}{feedback.question && <p>{feedback.question}</p>}</div>}
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
  </section>;
}

function TopicVideos({ topic }) {
  const [videos, setVideos] = useState([]);
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const search = async () => {
    setBusy(true); setError('');
    try {
      const response = await api.getLearningVideos(topic.title);
      setVideos(response.videos || []); setSelected(response.videos?.[0]?.id || '');
    } catch (err) { setError(err.message || 'Video search is unavailable.'); } finally { setBusy(false); }
  };
  return <section className={panel}>
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold text-black">Topic videos</h2><button className={button} disabled={busy} onClick={search}>{busy ? 'Searching…' : 'Find videos'}</button></div>
    {selected && <iframe title="Topic video" className="aspect-video w-full rounded-xl" src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(selected)}`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />}
    {videos.map((video) => <button key={video.id} onClick={() => setSelected(video.id)} className={`block w-full rounded-lg border p-3 text-left text-sm ${selected === video.id ? 'border-lime-600 bg-lime-50' : 'border-darkBorder'}`}><strong>{video.title}</strong><span className="block text-slate-600">{video.channel}</span></button>)}
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    <a className="text-sm underline" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(topic.title + ' tutorial')}`} target="_blank" rel="noreferrer">Search on YouTube</a>
  </section>;
}

export default function LearningWorkspace() {
  const { user } = useApp();
  const navigate = useNavigate();
  const storageKey = `unipilot_learning_${user.id || 'local'}`;
  const [saved, setSaved] = useState(() => read(storageKey, { attempts: [], links: [], topics: [] }));
  const [docs, setDocs] = useState(() => read('unipilot_notes_docs', [])
    .filter((doc) => !doc.ownerId || doc.ownerId === user.id)
    .map((doc) => ({ ...doc, ownerId: user.id })));
  const [librarySubject, setLibrarySubject] = useState('');
  const [librarySearch, setLibrarySearch] = useState('');
  const [tab, setTab] = useState('hub');
  const [mode, setMode] = useState('learning');
  const [selected, setSelected] = useState('');
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState(null);
  const [showModel, setShowModel] = useState(false);
  const [action, setAction] = useState('step');
  const [step, setStep] = useState(0);
  const [newTopic, setNewTopic] = useState('');
  const [newTopicText, setNewTopicText] = useState('');
  const [linkTarget, setLinkTarget] = useState('');
  const [studioTab, setStudioTab] = useState('summary');
  const [dailyMinutes, setDailyMinutes] = useState(60);
  const [reviewDays, setReviewDays] = useState(7);
  const [outputs, setOutputs] = useState({});
  const [layers, setLayers] = useState({});
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizChoice, setQuizChoice] = useState(null);
  const [quizHits, setQuizHits] = useState(0);
  const [quizMisses, setQuizMisses] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [conversation, setConversation] = useState([]);
  const [tutorMode, setTutorMode] = useState('guided');
  const [syncState, setSyncState] = useState('loading');
  const [syncAttempt, setSyncAttempt] = useState(0);
  const writeQueue = useRef(Promise.resolve());
  React.useEffect(() => {
    let active = true;
    setSyncState('loading');
    api.getLearningWorkspace().then((response) => {
      if (!active) return;
      const remote = response.data;
      if (remote) {
        if (remote.saved) {
          const restored = { attempts: [], links: [], topics: [], ...remote.saved };
          setSaved(restored);
          try { localStorage.setItem(storageKey, JSON.stringify(restored)); } catch {}
        }
        if (Array.isArray(remote.docs)) {
          const localNotes = read('unipilot_notes_docs', []).filter((doc) => doc.ownerId === user.id);
          const merged = [...remote.docs, ...localNotes.filter((doc) => !remote.docs.some((item) => item.id === doc.id))];
          setDocs(merged);
          try { localStorage.setItem('unipilot_notes_docs', JSON.stringify(merged)); } catch {}
        }
        setLayers(remote.layers || {}); setOutputs(remote.outputs || {});
      }
      setSyncState('ready');
    }).catch(() => { if (active) setSyncState('offline'); });
    return () => { active = false; };
  }, [storageKey, syncAttempt]);
  React.useEffect(() => {
    if (syncState !== 'ready') return;
    const data = { saved, docs, layers, outputs };
    writeQueue.current = writeQueue.current.catch(() => {}).then(() => api.saveLearningWorkspace(data)).catch(() => {
      setSyncState('offline');
    });
  }, [saved, docs, layers, outputs, syncState]);
  const update = (next) => { setSaved(next); try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch {} };
  const uploadDocument = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const extracted = await api.extractNotesText(file);
      const doc = { id: `doc-${Date.now()}`, ownerId: user.id, title: file.name.replace(/\.[^/.]+$/, ''), subject: librarySubject.trim() || 'Uploaded Document',
        syllabusText: extracted.text || '', sourcePages: extracted.pages || [], textTruncated: !!extracted.truncated, size: `${(file.size / 1024).toFixed(1)} KB`, pages: extracted.pages?.length || '—', status: 'Ready', uploadedAt: 'Just now' };
      const next = [doc, ...docs];
      localStorage.setItem('unipilot_notes_docs', JSON.stringify(next));
      setDocs(next); setMessage('Document added to the library and Notes.');
    } catch (err) { setError(err.message || 'Could not add this document.'); } finally { setBusy(false); }
  };
  const createOutline = async (doc) => {
    setBusy(true); setError(''); setMessage('');
    try {
      const outline = await api.getLearningOutline(doc.title, doc.subject, doc.syllabusText);
      const additions = outline.modules.flatMap((module, m) => module.topics.map((item, i) => ({
        id: `${doc.id}-topic-${m}-${i}`, title: item.title, subject: doc.subject,
        module: module.title, documentId: doc.id, keyConcepts: item.key_concepts,
        prerequisites: item.prerequisites,
        sourcePages: (doc.sourcePages || []).filter((page) => page.text.toLowerCase().includes(item.title.toLowerCase())).map((page) => page.page),
        text: [item.description, ...doc.syllabusText.split(/\n+|(?<=[.!?])\s+/).filter((line) => line.toLowerCase().includes(item.title.toLowerCase())).slice(0, 8)].filter(Boolean).join('\n'),
      })));
      const links = additions.flatMap((item) => (item.prerequisites || [])
        .map((name) => additions.find((other) => other.title.toLowerCase() === name.toLowerCase()))
        .filter((other) => other && other.id !== item.id)
        .map((other) => ({ from: other.id, to: item.id })));
      update({ ...saved, topics: [...saved.topics, ...additions], links: [...saved.links, ...links] });
      setMessage(`Added ${additions.length} topics to Learning Space.`);
    } catch (err) { setError(err.message || 'Could not create the learning outline.'); } finally { setBusy(false); }
  };
  const topics = useMemo(() => [
    ...docs.map((doc) => ({ id: doc.id, title: doc.title, subject: doc.subject, text: doc.syllabusText || '' })),
    ...saved.topics,
  ], [docs, saved.topics]);
  const topic = topics.find((item) => item.id === selected) || topics[0];
  const attempts = saved.attempts || [];
  const learning = attempts.filter((item) => item.mode === 'learning');
  const revision = attempts.filter((item) => item.mode === 'revision');
  const evidence = (value, kind, currentMode = mode) => {
    const record = { id: Date.now(), topicId: topic.id, title: topic.title, mode: currentMode, kind, percent: value.percent, date: new Date().toISOString(), missing: value.missing || [], breakdown: value.breakdown };
    update({ ...saved, attempts: [record, ...attempts] });
    setResult(value);
  };
  const changeTab = (next) => { setTab(next); setResult(null); setAnswer(''); setError(''); setMessage(''); };
  const selectTopic = (id) => { setSelected(id); setResult(null); setShowModel(false); setAnswer(''); setStep(0); setAction('step'); setCardIndex(0); setQuizIndex(0); setQuizChoice(null); setQuizHits(0); setQuizMisses([]); setConversation([]); };
  const topicLayers = layers[topic?.id];
  const sections = topicLayers ? layerNames.map(([key]) => topicLayers[key]) : (topic?.text || '').split(/\n+|(?<=[.!?])\s+/).map((line) => line.trim()).filter((line) => line.length > 18).slice(0, 8);
  const steps = sections.length ? sections : [topic?.title || ''];
  const prompt = mode === 'learning' ? `Explain this step in your own words: ${steps[step] || steps[0]}` : `Write an exam answer about ${topic?.title || 'the topic'}, including its definition, working and an example.`;
  const evaluate = async () => {
    if (!answer.trim() || !topic) return;
    setBusy(true); setError('');
    try {
      const evaluation = mode === 'learning'
        ? await api.checkTutorAnswer(topic.title, steps[step], answer)
        : await api.checkExamAnswer(topic.title, topic.text || topic.title, answer);
      evidence({ percent: evaluation.score, matched: [], missing: evaluation.missing_points || [], ...evaluation }, mode === 'learning' ? 'Explain back' : 'Written answer');
      setShowModel(false);
    } catch (err) { setError(err.message || 'Could not evaluate the answer.'); } finally { setBusy(false); }
  };
  const generate = async () => {
    if (!topic) return;
    setBusy(true); setError('');
    try {
      const res = studioTab === 'summary' ? await api.summarizeNotesAI(topic.title, topic.subject, topic.text)
        : studioTab === 'cards' ? await api.getFlashcardsAI(topic.title, topic.subject, 8, topic.text)
        : await api.generateQuizAI(topic.title, topic.subject, 8, topic.text + (quizMisses.length ? `\nPrior missed questions to revisit: ${quizMisses.join('; ')}` : ''));
      if (!(res.summary || res.flashcards?.length || res.questions?.length)) throw new Error('No usable study material was returned.');
      setOutputs((previous) => ({ ...previous, [`${topic.id}-${studioTab}`]: res }));
      setCardIndex(0); setFlipped(false); setQuizIndex(0); setQuizChoice(null); setQuizHits(0); setQuizMisses([]);
    } catch (err) { setError(err.message || 'Could not generate study material.'); } finally { setBusy(false); }
  };
  const generateLayers = async () => {
    if (!topic?.text) { setError('Add topic notes before generating learning layers.'); return; }
    setBusy(true); setError('');
    try {
      const data = await api.getLearningLayers(topic.title, topic.subject, topic.text);
      setLayers((previous) => ({ ...previous, [topic.id]: data }));
      setStep(0); setResult(null);
    } catch (err) { setError(err.message || 'Could not generate learning layers.'); } finally { setBusy(false); }
  };
  const expandGraph = () => {
    if (!topic || !topicLayers?.key_terms?.length) return;
    const additions = [];
    const links = [];
    for (const term of topicLayers.key_terms) {
      const existing = [...topics, ...additions].find((item) => item.title.toLowerCase() === term.toLowerCase());
      const related = existing || { id: `term-${Date.now()}-${additions.length}`, title: term, subject: topic.subject, text: topic.text.split(/(?<=[.!?])\s+|\n+/).filter((line) => line.toLowerCase().includes(term.toLowerCase())).join('\n') || topic.text };
      if (!existing) additions.push(related);
      if (related.id !== topic.id && !saved.links.some((link) => link.from === topic.id && link.to === related.id)) links.push({ from: topic.id, to: related.id });
    }
    update({ ...saved, topics: [...saved.topics, ...additions], links: [...saved.links, ...links] });
    setMessage('Related terms added to the graph.');
  };
  const output = outputs[`${topic?.id}-${studioTab}`];
  const orderedTopics = [...topics].sort((a, b) => (learning.find((r) => r.topicId === a.id)?.percent || 0) - (learning.find((r) => r.topicId === b.id)?.percent || 0));
  const reviewSchedule = Array.from({ length: Math.min(60, Math.max(1, Number(reviewDays) || 1)) }, (_, day) => {
    const minutes = Math.min(480, Math.max(1, Math.floor(Number(dailyMinutes) || 1)));
    const weights = orderedTopics.map((item) => Math.max(10, 100 - (learning.find((r) => r.topicId === item.id)?.percent ?? 0)));
    const total = weights.reduce((sum, weight) => sum + weight, 0) || 1;
    const allocation = weights.map((weight) => Math.floor(minutes * weight / total));
    let remaining = minutes - allocation.reduce((sum, value) => sum + value, 0);
    for (let index = 0; remaining > 0 && allocation.length; index++, remaining--) allocation[index % allocation.length]++;
    return orderedTopics.map((item, index) => ({ item, minutes: allocation[index], day })).filter((entry) => entry.minutes > 0);
  }).flat();
  const addRevisionPlan = () => {
    const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const blocks = reviewSchedule.map(({ item, minutes, day }, index) => {
      const date = new Date(); date.setDate(date.getDate() + day);
      return { id: `revision-${Date.now()}-${index}`, title: `Review: ${item.title} (${minutes} min)`, subject: item.subject, type: 'Study Block', dateKey: dateKey(date), date: date.toLocaleDateString(), day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()], priority: 'This Week', completed: false, reason: 'Review based on learning evidence' };
    });
    try {
      const existing = read('unipilot_study_plan', []);
      localStorage.setItem('unipilot_study_plan', JSON.stringify([...existing, ...blocks]));
      window.dispatchEvent(new Event('unipilot-planner-updated'));
      setMessage(`Added ${blocks.length} review sessions to Smart Planner.`);
    } catch { setError('Could not save the revision plan.'); }
  };
  const askTutor = async (event) => {
    event.preventDefault();
    if (!answer.trim() || !topic || busy) return;
    const question = answer.trim();
    setAnswer(''); setConversation((prev) => [...prev, { role: 'You', text: question }]); setBusy(true); setError('');
    try {
      const response = await api.chat(`Tutor me on ${topic.title}. Use this source material where relevant: ${topic.text.slice(0, 9000)}\nQuestion: ${question}`, conversation.map((item) => ({ role: item.role === 'You' ? 'user' : 'assistant', content: item.text })));
      const reply = response.response || response.reply || response.message;
      if (!reply || typeof reply !== 'string') throw new Error('The tutor returned no answer.');
      setConversation((prev) => [...prev, { role: 'Tutor', text: reply }]);
    } catch (err) { setError(err.message || 'Tutor unavailable.'); } finally { setBusy(false); }
  };

  if (syncState === 'loading') return <p className="text-sm text-slate-600">Loading learning workspace…</p>;
  return <div className="space-y-5">
    <h1 className="text-2xl font-extrabold text-black">LearnRevision</h1>
    {syncState === 'offline' && <p role="alert" className="text-sm text-rose-700">Account sync is unavailable. <button className="underline" onClick={() => setSyncAttempt((value) => value + 1)}>Retry</button></p>}
    <nav className="flex flex-wrap gap-2" aria-label="Learning workspace">
      {tabs.map(([id, label, Icon]) => <button key={id} onClick={() => changeTab(id)} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${tab === id ? 'border-ink bg-ink text-white' : 'border-darkBorder bg-darkCard text-black hover:border-lime-600'}`}><Icon className="h-4 w-4" />{label}</button>)}
    </nav>
    {tab === 'hub' && <section className={panel}>
      <h2 className="text-lg font-bold text-black">Command Hub</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {[[topics.length, 'Topics'], [learning.length, 'Learning checks'], [revision.length, 'Exam answers']].map(([count, label]) => <div key={label} className="rounded-xl border border-darkBorder p-4"><div className="text-2xl font-bold text-black">{count}</div><div className="text-sm text-slate-600">{label}</div></div>)}
      </div>
      <div className="flex flex-wrap gap-2"><button className={button} onClick={() => { setMode('learning'); changeTab('loop'); }}>Learning mode</button><button className={button} onClick={() => { setMode('revision'); changeTab('loop'); }}>Revision mode</button></div>
    </section>}
    {tab === 'library' && <section className={panel}>
      <h2 className="font-bold text-black">Document Library</h2>
      <div className="grid gap-2 sm:grid-cols-2">
        <input className={field} value={librarySubject} onChange={(event) => setLibrarySubject(event.target.value)} placeholder="Subject for upload" />
        <label className="rounded-lg border border-darkBorder bg-white px-3 py-2 text-sm">Upload document<input type="file" disabled={busy} accept=".pdf,.docx,.pptx,.txt,.png,.jpg,.jpeg" onChange={uploadDocument} className="mt-1 block w-full text-xs" /></label>
      </div>
      <input className={field} value={librarySearch} onChange={(event) => setLibrarySearch(event.target.value)} placeholder="Search documents" />
      {docs.length ? docs.filter((doc) => `${doc.title} ${doc.subject}`.toLowerCase().includes(librarySearch.toLowerCase())).map((doc) => <article key={doc.id} className="rounded-lg border border-darkBorder p-3"><h3 className="font-semibold text-black">{doc.title}</h3><p className="text-sm text-slate-600">{doc.subject} · {doc.size}</p><details className="mt-2 text-sm"><summary>Preview text</summary><p className="max-h-64 overflow-auto whitespace-pre-wrap">{doc.syllabusText || 'No extracted text.'}</p></details><button className="mt-2 text-sm text-rose-700 underline" onClick={() => {
        const next = docs.filter((item) => item.id !== doc.id);
        try { localStorage.setItem('unipilot_notes_docs', JSON.stringify(next)); setDocs(next); } catch { setError('Could not update the library.'); }
      }}>Remove</button>
        <button className={`${button} ml-3`} disabled={busy || saved.topics.some((item) => item.documentId === doc.id)} onClick={() => createOutline(doc)}>Create learning outline</button>
      </article>) : <p className="text-sm text-slate-600">No documents yet.</p>}
    </section>}
    {tab === 'space' && <section className={panel}>
      <h2 className="font-bold text-black">Learning Space</h2>
      {docs.map((doc) => {
        const related = saved.topics.filter((item) => item.documentId === doc.id);
        const modules = [...new Set(related.map((item) => item.module))];
        return <article key={doc.id} className="space-y-3 rounded-xl border border-darkBorder p-4">
          <h3 className="font-semibold text-black">{doc.subject} · {doc.title}</h3>
          {!related.length && <button className={button} disabled={busy} onClick={() => createOutline(doc)}>Create learning outline</button>}
          {modules.map((module) => <div key={module} className="space-y-2"><h4 className="text-sm font-semibold">{module}</h4>
            {related.filter((item) => item.module === module).map((item) => {
              const latest = learning.find((record) => record.topicId === item.id);
              return <button key={item.id} className="flex w-full items-center justify-between rounded-lg border border-darkBorder p-3 text-left text-sm hover:bg-lime-50" onClick={() => { selectTopic(item.id); setMode('learning'); changeTab('loop'); }}>
                <span>{item.title}</span><span className="text-xs text-slate-600">{latest ? `${latest.percent}%` : 'Not started'}</span>
              </button>;
            })}
          </div>)}
        </article>;
      })}
      {!docs.length && <button className={button} onClick={() => changeTab('library')}>Add documents</button>}
    </section>}
    {!['hub', 'library', 'space', 'evidence', 'exam'].includes(tab) && <div className={panel}>
      <label className="block text-sm font-semibold text-black">Topic<select className={`${field} mt-2`} value={topic?.id || ''} onChange={(event) => selectTopic(event.target.value)}>{!topic && <option value="">No topics yet</option>}{topics.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
      {!topic && <Link className="text-sm underline" to="/notes">Upload notes</Link>}
    </div>}
    {tab === 'loop' && topic && <section className={panel}>
      <div className="flex gap-2">{['learning', 'revision'].map((value) => <button key={value} className={mode === value ? button : 'rounded-lg border border-darkBorder px-4 py-2 text-sm'} onClick={() => { setMode(value); setResult(null); setAnswer(''); setStep(0); }}>{value === 'learning' ? 'Learning mode' : 'Revision mode'}</button>)}</div>
      <h2 className="font-bold text-black">{mode === 'learning' ? `Step ${step + 1} of ${steps.length}` : 'Exam answer practice'}</h2>
      {!!topic.sourcePages?.length && <p className="text-xs text-slate-600">Source pages {topic.sourcePages.join(', ')}</p>}
      {mode === 'learning' && <button className={button} disabled={busy} onClick={generateLayers}>{busy ? 'Generating…' : 'Generate seven learning layers'}</button>}
      {mode === 'learning' && topicLayers && <p className="text-sm font-semibold text-slate-600">{layerNames[step]?.[1]}</p>}
      <p className="text-sm text-slate-700">{prompt}</p>
      {mode === 'learning' && <div className="flex flex-wrap gap-2">{['step', 'explain'].map((value) => <button key={value} className={action === value ? button : 'rounded-lg border border-darkBorder px-3 py-2 text-sm'} onClick={() => { setAction(value); setResult(null); setAnswer(''); }}>{value === 'step' ? 'Read step' : 'Explain back'}</button>)}<button className="rounded-lg border border-darkBorder px-3 py-2 text-sm" onClick={() => { setStudioTab('quiz'); changeTab('studio'); }}>Quick quiz</button></div>}
      {mode === 'learning' && action === 'step' ? <div className="space-y-3"><p className="whitespace-pre-wrap text-sm">{steps[step]}</p><button className={button} onClick={() => { if (step < steps.length - 1) setStep(step + 1); else setAction('explain'); }}>{step < steps.length - 1 ? 'Next step' : 'Explain back'}</button></div>
        : <><textarea className={field} rows={5} value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Write your answer" /><button className={button} disabled={!answer.trim() || busy} onClick={evaluate}>{busy ? 'Checking…' : 'Check answer'}</button></>}
      {result && <div className="space-y-2 rounded-lg border border-darkBorder p-3 text-sm"><strong>Score {result.percent}%</strong><p>{result.feedback}</p>{result.missing?.length > 0 && <p>Review {result.missing.join(', ')}</p>}{result.structure && <p>Structure {result.structure}</p>}{result.model_answer && <><button className="underline" onClick={() => setShowModel(!showModel)}>{showModel ? 'Hide model answer' : 'Show model answer'}</button>{showModel && <p className="whitespace-pre-wrap">{result.model_answer}</p>}</>}</div>}
      <button className="rounded-lg border border-darkBorder px-3 py-2 text-sm" onClick={() => { const index = topics.findIndex((item) => item.id === topic.id); selectTopic(topics[(index + 1) % topics.length].id); }}>Next topic</button>
    </section>}
    {tab === 'studio' && topic && <section className={panel}>
      <div className="flex flex-wrap gap-2">{[['summary', 'Summary'], ['cards', 'Flashcards'], ['quiz', 'Quiz'], ['planner', 'Revision planner']].map(([id, label]) => <button key={id} className={studioTab === id ? button : 'rounded-lg border border-darkBorder px-3 py-2 text-sm'} onClick={() => { setStudioTab(id); setError(''); }}>{label}</button>)}</div>
      {studioTab === 'planner' ? <><div className="flex flex-wrap gap-3">
        <label className="text-sm">Minutes per day<input type="number" min="1" max="480" className={field} value={dailyMinutes} onChange={(event) => setDailyMinutes(event.target.value)} /></label>
        <label className="text-sm">Days<input type="number" min="1" max="60" className={field} value={reviewDays} onChange={(event) => setReviewDays(event.target.value)} /></label>
      </div><p className="text-sm">Time is allocated using your latest learning scores.</p>
        {Array.from({ length: Math.min(60, Math.max(1, Number(reviewDays) || 1)) }, (_, day) => <details key={day} className="rounded-lg border border-darkBorder p-3"><summary className="text-sm font-semibold">Day {day + 1}</summary>
          {reviewSchedule.filter((entry) => entry.day === day).map(({ item, minutes }) => <p key={item.id} className="mt-2 text-sm">{item.title} · {minutes} min</p>)}
        </details>)}
        <div className="flex flex-wrap gap-3"><button className={button} disabled={!reviewSchedule.length} onClick={addRevisionPlan}>Add review sessions</button><Link className={button} to="/planner">Open Smart Planner</Link></div></> : <>
        <button className={button} disabled={busy} onClick={generate}>{busy ? 'Generating…' : 'Generate'}</button>
        {studioTab === 'summary' && output && <div className="text-sm"><p className="whitespace-pre-wrap">{output.summary}</p><ul className="list-disc pl-5">{(output.key_takeaways || []).map((point, i) => <li key={i}>{point}</li>)}</ul></div>}
        {studioTab === 'cards' && output?.flashcards?.[cardIndex] && <div className="space-y-3"><button className="min-h-32 w-full rounded-xl border border-darkBorder bg-white p-5 text-black" onClick={() => setFlipped(!flipped)}>{flipped ? output.flashcards[cardIndex].back : output.flashcards[cardIndex].front}</button><button className={button} onClick={() => { setCardIndex((cardIndex + 1) % output.flashcards.length); setFlipped(false); }}>Next card</button></div>}
        {studioTab === 'quiz' && output?.questions?.[quizIndex] && <div className="space-y-3"><p className="font-semibold">{output.questions[quizIndex].question}</p>{output.questions[quizIndex].options.map((option, index) => <button key={index} className={`block w-full rounded-lg border p-2 text-left text-sm ${quizChoice === index ? 'border-lime-600 bg-lime-50' : 'border-darkBorder'}`} disabled={quizChoice !== null} onClick={() => { setQuizChoice(index); if (index === output.questions[quizIndex].correct) setQuizHits(quizHits + 1); else setQuizMisses((previous) => [...previous, output.questions[quizIndex].question]); }}>{option}</button>)}
          {quizChoice !== null && <><p className="text-sm">{quizChoice === output.questions[quizIndex].correct ? 'Correct' : 'Incorrect'} · {output.questions[quizIndex].explanation}</p><button className={button} onClick={() => { if (quizIndex + 1 < output.questions.length) { setQuizIndex(quizIndex + 1); setQuizChoice(null); } else { evidence({ percent: Math.round(quizHits / output.questions.length * 100), missing: quizMisses, matched: [] }, 'Quiz', 'learning'); setQuizIndex(output.questions.length); } }}>Next</button></>}</div>}
      </>}
    </section>}
    {tab === 'tutor' && topic && <>
      <div className="flex gap-2">{['guided', 'chat'].map((value) => <button key={value} className={tutorMode === value ? button : 'rounded-lg border border-darkBorder px-4 py-2 text-sm'} onClick={() => setTutorMode(value)}>{value === 'guided' ? 'Guided learning' : 'Ask a question'}</button>)}</div>
      {tutorMode === 'guided' ? <GuidedTutor key={topic.id} topic={topic} progress={saved.tutorProgress?.[topic.id]} onProgress={(progress, evaluation) => {
        const record = evaluation && { id: Date.now(), topicId: topic.id, title: topic.title, mode: 'learning', kind: 'Tutor check', percent: evaluation.score, date: new Date().toISOString(), missing: [] };
        update({ ...saved, tutorProgress: { ...saved.tutorProgress, [topic.id]: progress }, attempts: record ? [record, ...attempts] : attempts });
      }} /> : <section className={panel}><h2 className="font-bold text-black">AI Tutor</h2>{conversation.map((item, i) => <div key={i} className="rounded-lg border border-darkBorder p-3 text-sm"><strong>{item.role}</strong><p className="whitespace-pre-wrap">{item.text}</p></div>)}<form onSubmit={askTutor} className="flex gap-2"><input className={field} value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Ask about this topic" /><button className={button} disabled={busy}>Send</button></form></section>}
      <TopicVideos key={topic.id} topic={topic} />
    </>}
    {tab === 'diagram' && topic && <Drawing key={topic.id} topic={topic} onSave={(value) => evidence(value, 'Diagram evaluation', 'learning')} />}
    {tab === 'graph' && <section className={panel}><h2 className="font-bold text-black">Knowledge Graph</h2>
      {topics.length > 0 && <KnowledgeMap topics={topics} links={saved.links} selected={topic?.id} onSelect={selectTopic} />}
      {!!topicLayers?.key_terms?.length && <button className={button} onClick={expandGraph}>Add terms from learning layers</button>}
      <form onSubmit={(event) => { event.preventDefault(); if (newTopic.trim()) { update({ ...saved, topics: [...saved.topics, { id: `topic-${Date.now()}`, title: newTopic.trim(), text: newTopicText.trim(), subject: 'Manual' }] }); setNewTopic(''); setNewTopicText(''); } }} className="space-y-2"><input className={field} value={newTopic} onChange={(event) => setNewTopic(event.target.value)} placeholder="New topic" required /><textarea className={field} value={newTopicText} onChange={(event) => setNewTopicText(event.target.value)} placeholder="Topic notes" rows={2} /><button className={button}>Add topic</button></form>
      {topic && <div className="flex flex-wrap gap-2"><span className="rounded-lg border border-lime-600 bg-lime-50 p-2 text-sm">{topic.title}</span><select className="rounded-lg border border-darkBorder bg-white p-2 text-sm" value={linkTarget} onChange={(event) => setLinkTarget(event.target.value)}><option value="">Choose related topic</option>{topics.filter((item) => item.id !== topic.id).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select><button className={button} disabled={!linkTarget || linkTarget === topic.id} onClick={() => { update({ ...saved, links: [...saved.links, { from: topic.id, to: linkTarget }] }); setLinkTarget(''); }}>Link topics</button></div>}
      <div className="space-y-2">{saved.links.map((link, index) => <div key={index} className="flex items-center justify-between rounded-lg border border-darkBorder p-3 text-sm">{topics.find((item) => item.id === link.from)?.title || 'Unknown'} → {topics.find((item) => item.id === link.to)?.title || 'Unknown'}<button onClick={() => update({ ...saved, links: saved.links.filter((_, i) => i !== index) })} className="underline">Remove</button></div>)}</div>
    </section>}
    {['evidence', 'exam'].includes(tab) && <section className={panel}><h2 className="font-bold text-black">{tab === 'evidence' ? 'Learning Evidence' : 'Exam Performance'}</h2>
      {tab === 'exam' && <MockExam topics={topics} onFinish={(value) => {
        const record = { id: Date.now(), topicId: 'mock', title: 'Mock exam', mode: 'revision', kind: 'Timed mock', percent: value.percent, date: new Date().toISOString(), missing: [], breakdown: value.breakdown };
        update({ ...saved, attempts: [record, ...attempts] });
      }} />}
      {(tab === 'evidence' ? learning : revision).length ? (tab === 'evidence' ? learning : revision).map((item) => <article key={item.id} className="rounded-lg border border-darkBorder p-3 text-sm"><strong>{item.title}</strong> · {item.kind} · {item.percent}%<p className="text-slate-600">{new Date(item.date).toLocaleString()}</p></article>) : <p className="text-sm text-slate-600">No {tab === 'evidence' ? 'learning checks' : 'exam answers'} recorded yet.</p>}
      <button className={button} onClick={() => { setMode(tab === 'evidence' ? 'learning' : 'revision'); changeTab('loop'); }}>Start practice</button>
    </section>}
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    {message && <p role="status" className="text-sm">{message}</p>}
  </div>;
}
