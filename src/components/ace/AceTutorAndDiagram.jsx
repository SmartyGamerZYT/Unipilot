import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Eraser,
  MessageSquare,
  PenTool,
  PlayCircle,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '../../services/api';

export function AceTutorPanel({ initialTopicId = null, initialAttemptId = null }) {
  const [overview, setOverview] = useState({ topics: [], shared_document_count: 0, shared_chunk_count: 0 });
  const [selectedTopicId, setSelectedTopicId] = useState(initialTopicId || '');
  const [session, setSession] = useState(null);
  const [report, setReport] = useState(null);
  const [answerText, setAnswerText] = useState('');
  const [clarifyText, setClarifyText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadOverview = async () => {
    try {
      const res = await api.aceGetTutorTopics();
      setOverview(res);
      if (!selectedTopicId && res.topics?.length) {
        setSelectedTopicId(res.topics[0].topic_id);
      }
    } catch (err) {
      setError(err.message || 'Failed to load tutor topics.');
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  useEffect(() => {
    if (initialTopicId) setSelectedTopicId(initialTopicId);
  }, [initialTopicId]);

  useEffect(() => {
    if (!selectedTopicId) return;
    setReport(null);
    api.aceGetTutorSession(selectedTopicId, initialAttemptId)
      .then((res) => setSession(res))
      .catch((err) => setError(err.message || 'Failed to load tutor session.'));
  }, [selectedTopicId, initialAttemptId]);

  const handleStart = async (forceNew = false, practiceAll = false) => {
    if (!selectedTopicId) return;
    setBusy(true);
    setError('');
    setReport(null);
    try {
      const res = await api.aceStartTutor({
        topic_id: selectedTopicId,
        attempt_id: initialAttemptId,
        force_new: forceNew,
        practice_all_concepts: practiceAll,
      });
      setSession(res);
    } catch (err) {
      setError(err.message || 'Failed to start AI Tutor.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitAnswer = async (e) => {
    e.preventDefault();
    if (!session?.session_id || !answerText.trim()) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.aceSubmitTutorAnswer({
        session_id: session.session_id,
        student_answer: answerText.trim(),
      });
      setSession(res);
      setAnswerText('');
    } catch (err) {
      setError(err.message || 'Failed to evaluate answer.');
    } finally {
      setBusy(false);
    }
  };

  const handleClarify = async (e) => {
    e.preventDefault();
    if (!clarifyText.trim()) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.aceAskTutor({
        topic_id: selectedTopicId || null,
        session_id: session?.session_id || null,
        message: clarifyText.trim(),
        history: [],
      });
      setClarifyText('');
      if (session?.session_id) {
        const refreshed = await api.aceGetTutorSession(selectedTopicId, initialAttemptId);
        setSession(refreshed);
      } else {
        setSession((prev) => ({
          ...(prev || {}),
          history: [
            ...((prev?.history) || []),
            { type: 'clarify_user', content: clarifyText.trim() },
            { type: 'clarify_tutor', content: res.reply, from_uploaded_material: res.from_uploaded_material },
          ],
        }));
      }
    } catch (err) {
      setError(err.message || 'Failed to ask tutor.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoadReport = async () => {
    if (!session?.session_id) return;
    setBusy(true);
    try {
      const res = await api.aceGetTutorReport(session.session_id);
      setReport(res);
    } catch (err) {
      setError(err.message || 'Failed to load report.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-darkBorder bg-white p-5 flex flex-wrap items-end justify-between gap-3">
        <div className="flex-1 min-w-[220px]">
          <div className="text-xs font-semibold text-indigo-600 mb-1">
            Grounded in {overview.shared_document_count} uploaded doc(s) · {overview.shared_chunk_count} chunks
          </div>
          <select
            value={selectedTopicId}
            onChange={(e) => setSelectedTopicId(e.target.value)}
            className="w-full rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs font-semibold text-black"
          >
            {overview.topics.map((t) => (
              <option key={t.topic_id} value={t.topic_id}>
                {t.topic_name} ({t.subject_name}){t.latest_quiz_score != null ? ` · Last Quiz: ${t.latest_quiz_score}%` : ''}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy || !selectedTopicId}
            onClick={() => handleStart(false, false)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            <PlayCircle className="h-3.5 w-3.5" />
            {session?.session_id ? 'Resume Tutor' : 'Start Socratic Tutor'}
          </button>
          <button
            type="button"
            disabled={busy || !selectedTopicId}
            onClick={() => handleStart(true, true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs font-semibold text-black disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Practice All Concepts
          </button>
          {session?.session_id && (
            <button
              type="button"
              onClick={handleLoadReport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800"
            >
              <Award className="h-3.5 w-3.5" /> Mastery Report
            </button>
          )}
        </div>
      </div>

      {error && <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800">{error}</div>}

      {/* Concept Progress Bars */}
      {session?.concept_progress && Object.keys(session.concept_progress).length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {Object.values(session.concept_progress).map((cp) => (
            <div key={cp.concept} className="rounded-xl border border-darkBorder bg-white p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-black">
                <span className="truncate">{cp.concept}</span>
                <span className={cp.status === 'mastered' ? 'text-emerald-700' : 'text-indigo-700'}>
                  {cp.mastery_score}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full ${cp.status === 'mastered' ? 'bg-emerald-500' : 'bg-indigo-600'}`}
                  style={{ width: `${cp.mastery_score}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Conversation History */}
      <div className="rounded-2xl border border-darkBorder bg-white p-5 space-y-3 max-h-[420px] overflow-y-auto">
        {(!session?.history || session.history.length === 0) ? (
          <p className="text-sm text-slate-500">
            Click "Start Socratic Tutor" for guided concept mastery, or ask a direct doubt below.
          </p>
        ) : (
          session.history.map((item, idx) => {
            if (item.type === 'tutor_turn') {
              return (
                <div key={idx} className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-2">
                  <div className="text-[11px] font-bold uppercase text-indigo-700">AI Tutor · {item.concept}</div>
                  <p className="text-sm text-black whitespace-pre-wrap">{item.tutor_message}</p>
                  {item.question && (
                    <p className="text-sm font-bold text-indigo-950 border-t border-indigo-200/70 pt-2">
                      Question: {item.question}
                    </p>
                  )}
                </div>
              );
            }
            if (item.type === 'student_answer') {
              return (
                <div key={idx} className="space-y-2">
                  <div className="ml-auto max-w-xl rounded-xl bg-ink p-3 text-xs text-white">
                    {item.student_answer}
                  </div>
                  {item.evaluation && (
                    <div className={`rounded-xl border p-3 text-xs ${item.evaluation.is_correct ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
                      <strong>Score: {item.evaluation.understanding_score}%</strong> · {item.evaluation.feedback}
                      {item.evaluation.misconception && <p className="mt-1 text-rose-800">Misconception: {item.evaluation.misconception}</p>}
                    </div>
                  )}
                </div>
              );
            }
            if (item.type === 'clarify_user') {
              return <div key={idx} className="ml-auto max-w-xl rounded-xl bg-slate-800 p-3 text-xs text-white">{item.content}</div>;
            }
            if (item.type === 'clarify_tutor') {
              return <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-black whitespace-pre-wrap">{item.content}</div>;
            }
            if (item.type === 'session_completed') {
              return (
                <div key={idx} className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-bold text-emerald-900 flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5" /> All concepts in this topic mastered!
                </div>
              );
            }
            return null;
          })
        )}
      </div>

      {/* Answer & Doubt Forms */}
      <div className="grid gap-3 md:grid-cols-2">
        {session?.session_id && session.status !== 'completed' && (
          <form onSubmit={handleSubmitAnswer} className="rounded-2xl border border-darkBorder bg-white p-4 space-y-2">
            <label className="text-xs font-bold text-black">Answer Tutor's Question</label>
            <textarea
              rows={3}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="Explain your answer in your own words..."
              className="w-full rounded-lg border border-darkBorder bg-white p-2.5 text-xs text-black"
            />
            <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
              <Send className="h-3.5 w-3.5" /> {busy ? 'Evaluating...' : 'Submit Answer'}
            </button>
          </form>
        )}
        <form onSubmit={handleClarify} className="rounded-2xl border border-darkBorder bg-white p-4 space-y-2">
          <label className="text-xs font-bold text-black">Ask a Doubt (Grounded in Uploaded Notes)</label>
          <textarea
            rows={3}
            value={clarifyText}
            onChange={(e) => setClarifyText(e.target.value)}
            placeholder="Ask any question about this topic or your PDFs..."
            className="w-full rounded-lg border border-darkBorder bg-white p-2.5 text-xs text-black"
          />
          <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg border border-darkBorder bg-white px-4 py-2 text-xs font-semibold text-black disabled:opacity-50">
            <MessageSquare className="h-3.5 w-3.5" /> {busy ? 'Thinking...' : 'Ask AI Tutor'}
          </button>
        </form>
      </div>

      {/* Mastery Report */}
      {report && (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50/40 p-5 space-y-3">
          <h3 className="text-base font-bold text-black">Session Mastery Report · {report.topic_name}</h3>
          <p className="text-xs text-slate-700">
            Initial Accuracy: <strong>{report.average_initial_accuracy}%</strong> → Final Mastery: <strong>{report.average_mastery}%</strong> ({report.mastered_count}/{report.total_concepts} concepts mastered)
          </p>
        </div>
      )}
    </div>
  );
}

export function AceDiagramPanel() {
  const [subjects, setSubjects] = useState([]);
  const [subjectId, setSubjectId] = useState('');
  const [moduleId, setModuleId] = useState('');
  const [diagrams, setDiagrams] = useState([]);
  const [activeDiagram, setActiveDiagram] = useState(null);
  const [loading, setLoading] = useState(false);
  const [evalResult, setEvalResult] = useState(null);
  const [tool, setTool] = useState('pen');
  const [error, setError] = useState('');

  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const strokesRef = useRef([]);

  useEffect(() => {
    api.aceGetDiagramTopics()
      .then((res) => {
        const list = res.subjects || [];
        setSubjects(list);
        if (list.length) {
          setSubjectId(list[0].id);
          if (list[0].modules?.length) setModuleId(list[0].modules[0].id);
        }
      })
      .catch((err) => setError(err.message || 'Failed to load diagram topics.'));
  }, []);

  useEffect(() => {
    if (!moduleId) return;
    setLoading(true);
    setEvalResult(null);
    api.aceGetModuleDiagrams(moduleId)
      .then((res) => {
        const list = res.diagrams || [];
        setDiagrams(list);
        setActiveDiagram(list[0] || null);
      })
      .catch((err) => setError(err.message || 'Failed to load module diagrams.'))
      .finally(() => setLoading(false));
  }, [moduleId]);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    strokesRef.current = [];
  };

  useEffect(() => {
    clearCanvas();
  }, [activeDiagram]);

  const getPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = canvasRef.current.width / rect.width;
    const scaleY = canvasRef.current.height / rect.height;
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };

  const startDraw = (e) => {
    drawingRef.current = true;
    const ctx = canvasRef.current.getContext('2d');
    const p = getPos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.strokeStyle = tool === 'eraser' ? '#ffffff' : '#0f172a';
    ctx.lineWidth = tool === 'eraser' ? 18 : 3;
    ctx.lineCap = 'round';
    strokesRef.current.push({ tool, points: [p] });
  };

  const moveDraw = (e) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    const p = getPos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    strokesRef.current[strokesRef.current.length - 1]?.points.push(p);
  };

  const endDraw = () => { drawingRef.current = false; };

  const handleEvaluate = async () => {
    if (!activeDiagram || !canvasRef.current) return;
    setLoading(true);
    setError('');
    try {
      const image_base64 = canvasRef.current.toDataURL('image/png');
      const res = await api.aceEvaluateDiagram({
        topic_id: activeDiagram.topic_id,
        reference_diagram: activeDiagram,
        image_base64,
        strokes: strokesRef.current,
      });
      setEvalResult(res);
    } catch (err) {
      setError(err.message || 'Diagram evaluation failed.');
    } finally {
      setLoading(false);
    }
  };

  const currentSubject = subjects.find((s) => s.id === subjectId);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-darkBorder bg-white p-4 flex flex-wrap items-end gap-3">
        <label className="text-xs font-semibold text-black">
          Subject
          <select
            value={subjectId}
            onChange={(e) => {
              setSubjectId(e.target.value);
              const s = subjects.find((x) => x.id === e.target.value);
              setModuleId(s?.modules?.[0]?.id || '');
            }}
            className="mt-1 block rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs text-black"
          >
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-black">
          Module
          <select
            value={moduleId}
            onChange={(e) => setModuleId(e.target.value)}
            className="mt-1 block rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs text-black"
          >
            {(currentSubject?.modules || []).map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
          </select>
        </label>
        <label className="flex-1 min-w-[200px] text-xs font-semibold text-black">
          Topic Diagram
          <select
            value={activeDiagram?.id || ''}
            onChange={(e) => setActiveDiagram(diagrams.find((d) => d.id === e.target.value) || null)}
            className="mt-1 block w-full rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs text-black"
          >
            {diagrams.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
          </select>
        </label>
      </div>

      {error && <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800">{error}</div>}

      {activeDiagram ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-darkBorder bg-white p-5 space-y-3">
            <h3 className="text-base font-bold text-black">{activeDiagram.title}</h3>
            <p className="text-xs text-slate-600">{activeDiagram.description}</p>
            <div>
              <div className="text-[11px] font-bold uppercase text-indigo-700 mb-1">Expected Components</div>
              <div className="flex flex-wrap gap-1.5">
                {(activeDiagram.components || []).map((c, i) => (
                  <span key={i} className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-800">{c}</span>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase text-slate-500 mb-1">Required Labels</div>
              <div className="flex flex-wrap gap-1.5">
                {(activeDiagram.labels || []).map((l, i) => (
                  <span key={i} className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">{l}</span>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 rounded-2xl border border-darkBorder bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <button type="button" onClick={() => setTool('pen')} className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold border ${tool === 'pen' ? 'bg-ink text-white border-ink' : 'bg-white text-black border-darkBorder'}`}>
                  <PenTool className="h-3.5 w-3.5" /> Pen
                </button>
                <button type="button" onClick={() => setTool('eraser')} className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold border ${tool === 'eraser' ? 'bg-ink text-white border-ink' : 'bg-white text-black border-darkBorder'}`}>
                  <Eraser className="h-3.5 w-3.5" /> Eraser
                </button>
                <button type="button" onClick={clearCanvas} className="inline-flex items-center gap-1 rounded-lg border border-darkBorder bg-white px-3 py-1.5 text-xs font-semibold text-black">
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </button>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={handleEvaluate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" /> {loading ? 'Evaluating...' : 'Evaluate with Gemini Vision'}
              </button>
            </div>
            <canvas
              ref={canvasRef}
              width={720}
              height={380}
              onMouseDown={startDraw}
              onMouseMove={moveDraw}
              onMouseUp={endDraw}
              onMouseLeave={endDraw}
              className="w-full rounded-xl border border-slate-200 bg-white cursor-crosshair"
            />
            {evalResult && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-2 text-xs">
                <div className="font-extrabold text-base text-black">Score: {evalResult.score}% (+{evalResult.xp_earned} XP)</div>
                <p className="text-slate-800">{evalResult.summary}</p>
                {evalResult.missing_components?.length > 0 && (
                  <p className="text-rose-800"><strong>Missing:</strong> {evalResult.missing_components.join(', ')}</p>
                )}
                {evalResult.suggestions?.length > 0 && (
                  <p className="text-indigo-900"><strong>Suggestions:</strong> {evalResult.suggestions.join(' · ')}</p>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-darkBorder bg-white p-8 text-center text-sm text-slate-500">
          {loading ? 'Loading diagram blueprints...' : 'Upload and analyze documents first to practice topic diagrams.'}
        </div>
      )}
    </div>
  );
}
