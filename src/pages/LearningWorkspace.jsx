import { workspaceStorage } from '../services/workspaceStorage';
import React, { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, ClipboardCheck, FileText, GitBranch, GraduationCap, Layers, MessageSquare, Pencil, Target } from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { useLearningMode } from '../context/LearningModeContext';
import { learningTabs as tabs } from '../learningTabs';
import DiagramStudio from '../components/DiagramStudio';
import { KnowledgeExplorer, TopicVideos } from '../components/LearningExplorer';
import Flashcard from '../components/Flashcard';
import RevisionPractice, { TopicKeywords } from '../components/RevisionPractice';
import PerformanceInsights from '../components/PerformanceInsights';
import AceDocumentLibrary from '../components/ace/AceDocumentLibrary';
import AceLearningSpace from '../components/ace/AceLearningSpace';
import AceStudyStudio from '../components/ace/AceStudyStudio';
import AceKnowledgeGraph from '../components/ace/AceKnowledgeGraph';
import { AceDiagramPanel, AceTutorPanel } from '../components/ace/AceTutorAndDiagram';

const read = (key, fallback) => {
  try { return JSON.parse(workspaceStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const button = 'rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white transition hover:opacity-85 disabled:opacity-50';
const field = 'w-full rounded-lg border border-darkBorder bg-white px-3 py-2 text-sm text-black';
const panel = 'learning-surface rounded-2xl border border-darkBorder bg-darkCard p-5 space-y-4';
const layerNames = [
  ['overview', 'Overview'], ['definition', 'Definition'], ['mechanism', 'How it works'],
  ['examples', 'Examples'], ['applications', 'Applications'], ['limitations', 'Limitations'],
  ['exam_points', 'Exam points'],
];

function SavedExamQuiz({ onFinish }) {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [started, setStarted] = useState(false);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(0);

  const loadQuiz = () => {
    setLoading(true);
    setError('');
    api.aceGetExamQuiz()
      .then((res) => setQuestions(res.questions || []))
      .catch((err) => setError(err.message || 'Could not load saved quiz questions.'))
      .finally(() => setLoading(false));
  };

  React.useEffect(() => { loadQuiz(); }, []);

  React.useEffect(() => {
    if (!started || result) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [started, result]);

  const submit = async () => {
    if (busy || !questions.length) return;
    setBusy(true);
    setError('');
    try {
      const graded = await api.aceSubmitExamQuiz({
        time_spent_seconds: seconds,
        answers: questions.map((q) => ({ id: q.id, selected_answer: answers[q.id] || '' })),
      });
      setResult(graded);
      onFinish?.({ percent: graded.score_percent, matched: [], missing: [], breakdown: [] });
    } catch (err) {
      setError(err.message || 'Failed to grade quiz.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p className="text-sm text-slate-600">Loading saved quiz questions from database…</p>;
  if (error) return <p role="alert" className="text-sm text-rose-700">{error}</p>;
  if (!questions.length) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-slate-600">
          No pre-generated quiz questions in the database yet. Upload & analyze a PDF in Document Library (or generate a quiz in Study Studio) to populate this exam bank.
        </p>
        <button type="button" className={button} onClick={loadQuiz}>Refresh from database</button>
      </div>
    );
  }

  if (!started) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-darkBorder bg-white p-4">
        <div>
          <p className="font-bold text-black">Combined Database Quiz ({questions.length} questions)</p>
          <p className="text-xs text-slate-600">Uses quiz questions already generated and saved from all PDFs in your Document Library — no re-analysis needed.</p>
        </div>
        <button type="button" className={button} onClick={() => { setStarted(true); setAnswers({}); setResult(null); setSeconds(0); }}>
          Start Saved Exam Quiz
        </button>
      </div>
    );
  }

  if (result) {
    return (
      <div className="space-y-4 rounded-xl border border-darkBorder bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-lg font-extrabold text-black">Exam Score: {result.score_percent}% ({result.correct_count}/{result.total_questions})</p>
            <p className="text-xs text-slate-600">+{result.xp_earned} XP saved to Exam Performance</p>
          </div>
          <button type="button" className={button} onClick={() => { setStarted(false); setResult(null); }}>Retake Quiz</button>
        </div>
        <div className="space-y-2">
          {result.questions.map((gq, idx) => (
            <div key={gq.id || idx} className={`rounded-lg border p-3 text-xs ${gq.is_correct ? 'border-emerald-200 bg-emerald-50/40' : 'border-rose-200 bg-rose-50/40'}`}>
              <p className="font-bold text-black">{idx + 1}. {gq.question}</p>
              <p className="text-slate-700 mt-1">Your answer: <strong>{gq.user_answer || '—'}</strong> · Correct: <strong>{gq.correct_answer}</strong></p>
              {gq.explanation && <p className="text-slate-600 mt-0.5">{gq.explanation}</p>}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
        <span>{questions.length} Saved Questions (All PDFs)</span>
        <span>Time: {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
      </div>
      {questions.map((q, idx) => (
        <div key={q.id} className="rounded-xl border border-darkBorder bg-white p-4 space-y-2">
          <div className="text-[11px] font-semibold text-indigo-700">{q.subject_name} · {q.topic_title} · {q.concept_tag}</div>
          <p className="text-sm font-bold text-black">{idx + 1}. {q.question}</p>
          <div className="grid gap-1.5">
            {(q.options || []).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setAnswers({ ...answers, [q.id]: opt })}
                className={`text-left rounded-lg border px-3 py-2 text-xs ${answers[q.id] === opt ? 'border-indigo-600 bg-indigo-50 font-bold text-indigo-900' : 'border-slate-200 text-black hover:bg-slate-50'}`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      ))}
      <button type="button" className={button} disabled={busy} onClick={submit}>{busy ? 'Grading…' : 'Submit Exam Quiz'}</button>
    </div>
  );
}

function MockExam({ topics, onFinish }) {
  const [deadline, setDeadline] = useState(null);
  const [clock, setClock] = useState(Date.now());
  const [answers, setAnswers] = useState({});
  const [finished, setFinished] = useState(false);
  const [started, setStarted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [minutes, setMinutes] = useState(15);
  const questions = topics.slice(0, 5);
  const finish = async () => {
    if (busy) return;
    setDeadline(null); setBusy(true); setError('');
    try {
      const scores = await Promise.all(questions.map(async (topic) => {
        const answer = answers[topic.id] || '';
        if (!answer.trim()) return { title: topic.title, percent: 0 };
        if (!topic.text) throw new Error(`Add source notes for ${topic.title} before marking.`);
        const grade = await api.checkExamAnswer(topic.title, topic.text, answer, `Explain ${topic.title} with an example.`);
        return { title: topic.title, percent: grade.score, rubric: grade.rubric, feedback: grade.feedback };
      }));
      setFinished(true);
      onFinish({ percent: Math.round(scores.reduce((sum, item) => sum + item.percent, 0) / Math.max(scores.length, 1)), matched: [], missing: [], breakdown: scores });
    } catch (err) { setError(err.message || 'Mock marking is unavailable. Retry submission.'); }
    finally { setBusy(false); }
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
  if (finished) return <button className={button} onClick={() => { setFinished(false); setStarted(false); setAnswers({}); }}>Start another mock</button>;
  if (!started) return <div className="flex flex-wrap items-end gap-3">
    <label className="text-sm">Time limit in minutes<input type="number" min="1" max="180" value={minutes} onChange={(event) => setMinutes(event.target.value)} className="block w-24 rounded-lg border border-darkBorder bg-white p-2" /></label>
    <button className={button} onClick={() => { const current = Date.now(); setStarted(true); setClock(current); setDeadline(current + Math.min(180, Math.max(1, Number(minutes) || 15)) * 60000); }}>Start mock exam</button>
  </div>;
  const seconds = Math.max(0, Math.ceil((deadline - clock) / 1000));
  return <div className="space-y-3">
    <p className="font-semibold text-black" role="timer">Time left {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</p>
    {questions.map((topic, index) => <label key={topic.id} className="block text-sm font-semibold">{index + 1}. Explain {topic.title} with an example.
      <textarea className={`${field} mt-2`} rows={4} value={answers[topic.id] || ''} onChange={(event) => setAnswers({ ...answers, [topic.id]: event.target.value })} />
    </label>)}
    <button className={button} disabled={busy} onClick={finish}>{busy ? 'Marking…' : 'Submit mock exam'}</button>
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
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

export default function LearningWorkspace() {
  const { user } = useApp();
  const { mode, setMode } = useLearningMode();
  const storageKey = `unipilot_learning_${user.id || 'local'}`;
  const [saved, setSaved] = useState(() => read(storageKey, { attempts: [], links: [], topics: [] }));
  const [docs, setDocs] = useState(() => read('unipilot_notes_docs', [])
    .filter((doc) => !doc.ownerId || doc.ownerId === user.id)
    .map((doc) => ({ ...doc, ownerId: user.id })));
  const [librarySubject, setLibrarySubject] = useState('');
  const [librarySearch, setLibrarySearch] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const tab = tabs.some(([id]) => id === requestedTab) ? requestedTab : 'loop';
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
  const [aceTopicId, setAceTopicId] = useState(null);
  const [aceAttemptId, setAceAttemptId] = useState(null);
  const [aceStudioSubTab, setAceStudioSubTab] = useState('summary');
  const [aceTopics, setAceTopics] = useState([]);
  const [syncAttempt, setSyncAttempt] = useState(0);
  React.useEffect(() => {
    setResult(null); setAnswer(''); setStep(0); setAction('step'); setShowModel(false);
  }, [mode]);
  const writeQueue = useRef(Promise.resolve());
  React.useEffect(() => {
    let active = true;
    setSyncState('loading');
    api.aceGetStudioData().then((res) => {
      if (!active) return;
      const mapped = (res.topics || []).map((t) => {
        const c = t.content || {};
        const textParts = [
          t.summary,
          c.simple_explanation,
          c.formal_definition,
          c.working_mechanism,
          ...(c.important_points || []),
          ...(c.key_terminology || []),
        ].filter(Boolean);
        return {
          id: t.id,
          title: t.title,
          subject: t.unit || 'General',
          keyConcepts: t.key_concepts || [],
          text: textParts.join('\n\n'),
        };
      });
      setAceTopics(mapped);
    }).catch(() => {});
    api.getLearningWorkspace().then((response) => {
      if (!active) return;
      const remote = response.data;
      if (remote) {
        if (remote.saved) {
          const restored = { attempts: [], links: [], topics: [], ...remote.saved };
          setSaved(restored);
          try { workspaceStorage.setItem(storageKey, JSON.stringify(restored)); } catch {}
        }
        if (Array.isArray(remote.docs)) {
          const localNotes = read('unipilot_notes_docs', []).filter((doc) => doc.ownerId === user.id);
          const merged = [...remote.docs, ...localNotes.filter((doc) => !remote.docs.some((item) => item.id === doc.id))];
          setDocs(merged);
          try { workspaceStorage.setItem('unipilot_notes_docs', JSON.stringify(merged)); } catch {}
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
  const update = (next) => { setSaved(next); try { workspaceStorage.setItem(storageKey, JSON.stringify(next)); } catch {} };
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
      workspaceStorage.setItem('unipilot_notes_docs', JSON.stringify(next));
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
    ...aceTopics,
    ...docs.map((doc) => ({ id: doc.id, title: doc.title, subject: doc.subject, text: doc.syllabusText || '' })),
    ...saved.topics,
  ], [aceTopics, docs, saved.topics]);
  const topic = topics.find((item) => item.id === selected) || topics[0];
  const attempts = saved.attempts || [];
  const learning = attempts.filter((item) => item.mode === 'learning');
  const revision = attempts.filter((item) => item.mode === 'revision');
  const evidence = (value, kind, currentMode = mode) => {
    const record = { id: Date.now(), topicId: topic.id, title: topic.title, mode: currentMode, kind, percent: value.percent, date: new Date().toISOString(), missing: value.missing || [], breakdown: value.breakdown,
      rubric: value.rubric, question: value.question, answer: value.answer, followUp: value.followUp, followUpAnswer: value.followUpAnswer };
    update({ ...saved, attempts: [record, ...attempts] });
    setResult(value);
  };
  const changeTab = (next) => {
    const params = new URLSearchParams(searchParams);
    params.set('tab', next);
    setSearchParams(params);
    setResult(null); setAnswer(''); setError(''); setMessage('');
  };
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
      setCardIndex(0); setQuizIndex(0); setQuizChoice(null); setQuizHits(0); setQuizMisses([]);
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
    const additions = [];
    const links = [...(saved.links || [])];
    const connect = (from, to) => {
      if (from !== to && !links.some((link) => link.from === from && link.to === to)) links.push({ from, to });
    };
    for (const parent of topics) {
      const source = parent.text || '';
      const terms = [
        ...(parent.keyConcepts || []),
        ...(layers[parent.id]?.key_terms || []),
      ].filter((term) => typeof term === 'string' && term.trim());
      if (!terms.length && docs.some((doc) => doc.id === parent.id)) {
        terms.push(...source.split(/\n+/).map((line) => line.trim())
          .filter((line) => line.length >= 4 && line.length <= 65 && !/[.!?]$/.test(line))
          .slice(0, 12));
      }
      if (parent.documentId && topics.some((item) => item.id === parent.documentId)) connect(parent.documentId, parent.id);
      for (const term of [...new Set(terms)].slice(0, 12)) {
        const title = term.trim();
        const existing = [...topics, ...additions].find((item) => item.title.toLowerCase() === title.toLowerCase());
        const related = existing || {
          id: `term-${parent.id}-${additions.length}`, title, subject: parent.subject,
          text: source.split(/(?<=[.!?])\s+|\n+/).filter((line) => line.toLowerCase().includes(title.toLowerCase())).slice(0, 4).join('\n'),
        };
        if (!existing) additions.push(related);
        connect(parent.id, related.id);
      }
    }
    update({ ...saved, topics: [...(saved.topics || []), ...additions], links });
    setMessage(additions.length || links.length !== (saved.links || []).length
      ? 'Related topics added to the graph.' : 'No new connections found. Add topics or link them manually.');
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
      workspaceStorage.setItem('unipilot_study_plan', JSON.stringify([...existing, ...blocks]));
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
  return <div className="learning-workspace space-y-5">
    <h1 className="text-2xl font-extrabold text-black">{tabs.find(([id]) => id === tab)?.[1]}</h1>
    {syncState === 'offline' && <p role="alert" className="text-sm text-rose-700">Account sync is unavailable. <button className="underline" onClick={() => setSyncAttempt((value) => value + 1)}>Retry</button></p>}
    {tab === 'library' && <AceDocumentLibrary onNavigateTab={(nextTab) => changeTab(nextTab)} />}
    {tab === 'space' && (
      <AceLearningSpace
        selectedTopicId={aceTopicId}
        onSelectTopicId={setAceTopicId}
        onStartQuizForTopic={(tid) => { setAceTopicId(tid); setAceStudioSubTab('quiz'); changeTab('studio'); }}
        onOpenTutorForTopic={(tid) => { setAceTopicId(tid); setAceAttemptId(null); changeTab('tutor'); }}
      />
    )}
    {!['library', 'space', 'studio', 'tutor', 'diagram', 'graph', 'evidence', 'exam'].includes(tab) && <div className={panel}>
      <label className="block text-sm font-semibold text-black">Topic<select className={`${field} mt-2`} value={topic?.id || ''} onChange={(event) => selectTopic(event.target.value)}>{!topic && <option value="">No topics yet</option>}{topics.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
      {!topic && <Link className="text-sm underline" to="/notes">Upload notes</Link>}
    </div>}
    {tab === 'loop' && topic && mode === 'learning' && <TopicKeywords key={topic.id} topic={topic} layers={topicLayers} />}
    {tab === 'loop' && topic && mode === 'revision' && <RevisionPractice key={topic.id} topic={topic}
      onComplete={(value) => evidence(value, 'Written revision', 'revision')} />}
    {tab === 'loop' && topic && mode === 'learning' && <section className={panel}>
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
    {tab === 'studio' && (
      <AceStudyStudio
        initialTopicId={aceTopicId}
        initialSubTab={aceStudioSubTab}
        onOpenTutor={(tid, aid) => { setAceTopicId(tid); setAceAttemptId(aid); changeTab('tutor'); }}
      />
    )}
    {tab === 'tutor' && <AceTutorPanel initialTopicId={aceTopicId} initialAttemptId={aceAttemptId} />}
    {tab === 'loop' && !topic && <section className={panel}>
      <p className="text-sm text-slate-600">Add a syllabus or notes to select a topic.</p>
      <button className={button} onClick={() => changeTab('library')}>Open Document Library</button>
    </section>}
    {tab === 'diagram' && <AceDiagramPanel />}
    {tab === 'graph' && (
      <AceKnowledgeGraph
        onOpenTopic={(tid) => { setAceTopicId(tid); changeTab('space'); }}
        onStartQuiz={(tid) => { setAceTopicId(tid); setAceStudioSubTab('quiz'); changeTab('studio'); }}
        onOpenTutor={(tid) => { setAceTopicId(tid); setAceAttemptId(null); changeTab('tutor'); }}
      />
    )}
    {tab === 'exam' && <PerformanceInsights attempts={attempts} />}
    {['evidence', 'exam'].includes(tab) && <section className={panel}><h2 className="font-bold text-black">{tab === 'evidence' ? 'Learning Evidence' : 'Exam Performance'}</h2>
      {tab === 'exam' && <SavedExamQuiz onFinish={(value) => {
        const record = { id: Date.now(), topicId: 'saved-exam', title: 'Combined PDF Exam Quiz', mode: 'revision', kind: 'Saved DB Quiz', percent: value.percent, date: new Date().toISOString(), missing: [] };
        update({ ...saved, attempts: [record, ...attempts] });
      }} />}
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
