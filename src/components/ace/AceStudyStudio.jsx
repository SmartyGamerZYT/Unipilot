import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  HelpCircle,
  Layers,
  MessageSquare,
  RotateCw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { api } from '../../services/api';

export default function AceStudyStudio({ initialTopicId = null, initialSubTab = 'summary', onOpenTutor }) {
  const [tab, setTab] = useState(initialSubTab);
  const [studioData, setStudioData] = useState({ topics: [], flashcards: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Flashcards
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Adaptive Quiz
  const [quizTopicId, setQuizTopicId] = useState(initialTopicId || '');
  const [difficulty, setDifficulty] = useState('medium');
  const [questionCount, setQuestionCount] = useState(5);
  const [quizSession, setQuizSession] = useState(null);
  const [answers, setAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);
  const [quizBusy, setQuizBusy] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Revision Planner
  const [dailyMins, setDailyMins] = useState(60);
  const [daysLeft, setDaysLeft] = useState(7);

  useEffect(() => {
    setLoading(true);
    api.aceGetStudioData()
      .then((res) => {
        setStudioData({ topics: res.topics || [], flashcards: res.flashcards || [] });
        if (!quizTopicId && res.topics?.length) {
          setQuizTopicId(res.topics[0].id);
        }
      })
      .catch((err) => setError(err.message || 'Failed to load study studio data.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (initialTopicId) setQuizTopicId(initialTopicId);
  }, [initialTopicId]);

  useEffect(() => {
    if (!quizSession || quizResult) return;
    const t = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [quizSession, quizResult]);

  const handleGenerateQuiz = async () => {
    if (!quizTopicId) return;
    setQuizBusy(true);
    setError('');
    setQuizResult(null);
    setAnswers({});
    setElapsedSec(0);
    try {
      const session = await api.aceGenerateAssessment({
        mode: 'topic',
        topic_id: quizTopicId,
        difficulty,
        count: Number(questionCount),
      });
      setQuizSession(session);
    } catch (err) {
      setError(err.message || 'Failed to generate quiz.');
    } finally {
      setQuizBusy(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!quizSession) return;
    setQuizBusy(true);
    setError('');
    try {
      const payload = {
        session_id: quizSession.session_id,
        time_spent_seconds: elapsedSec,
        answers: quizSession.questions.map((q) => ({
          question_id: q.id,
          selected_answer: answers[q.id] || '',
          response_time_ms: 0,
        })),
      };
      const result = await api.aceSubmitAssessment(payload);
      setQuizResult(result);
    } catch (err) {
      setError(err.message || 'Failed to submit quiz.');
    } finally {
      setQuizBusy(false);
    }
  };

  const flashcards = studioData.flashcards || [];
  const card = flashcards[cardIdx] || null;
  const rankedForPlan = [...(studioData.topics || [])].sort((a, b) => (a.mastery ?? 0) - (b.mastery ?? 0));

  return (
    <div className="space-y-5">
      {/* 4 Studio Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          ['summary', 'Smart Summary', BookOpen],
          ['flashcards', `3D Flashcards (${flashcards.length})`, Layers],
          ['quiz', 'Adaptive Quiz', HelpCircle],
          ['planner', 'Revision Planner', Calendar],
        ].map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
              tab === id ? 'bg-ink text-white border-ink' : 'bg-white text-black border-darkBorder hover:bg-slate-50'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">{error}</div>
      )}

      {/* 1. Smart Summary */}
      {tab === 'summary' && (
        <div className="grid gap-4 md:grid-cols-2">
          {loading ? (
            <p className="text-sm text-slate-500">Loading summaries...</p>
          ) : studioData.topics.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-darkBorder bg-white p-8 text-center text-sm text-slate-500">
              No topic summaries yet. Upload a PDF in Document Library and analyze it with Gemini AI.
            </div>
          ) : (
            studioData.topics.map((t) => (
              <div key={t.id} className="rounded-2xl border border-darkBorder bg-white p-5 space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold text-indigo-600">
                  <span>{t.unit}</span>
                  <span className="uppercase">{t.difficulty} · {Math.round(t.mastery || 0)}% mastery</span>
                </div>
                <h3 className="text-base font-bold text-black">{t.title}</h3>
                <p className="text-xs text-slate-700 leading-relaxed">{t.summary}</p>
                {(t.important_points || []).length > 0 && (
                  <ul className="list-disc list-inside space-y-1 border-t border-slate-100 pt-2 text-xs text-slate-700">
                    {t.important_points.slice(0, 4).map((pt, i) => <li key={i}>{pt}</li>)}
                  </ul>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* 2. 3D Flashcards */}
      {tab === 'flashcards' && (
        <div className="max-w-xl mx-auto space-y-4">
          {!card ? (
            <div className="rounded-2xl border border-darkBorder bg-white p-8 text-center text-sm text-slate-500">
              No flashcards generated yet. Analyze uploaded documents with Gemini AI first.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                <span>Card {cardIdx + 1} of {flashcards.length} · {card.unit}</span>
                <span className="uppercase text-indigo-700">{card.difficulty}</span>
              </div>

              <div
                onClick={() => setFlipped((f) => !f)}
                className="cursor-pointer rounded-3xl border-2 border-darkBorder bg-white p-8 min-h-[240px] flex flex-col items-center justify-center text-center shadow-sm transition hover:border-indigo-400"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 mb-3">
                  {flipped ? 'Answer · Click to Flip Back' : 'Question · Click to Flip'}
                </span>
                <p className="text-lg font-semibold text-black leading-relaxed">
                  {flipped ? card.back : card.front}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => { setFlipped(false); setCardIdx((i) => (i - 1 + flashcards.length) % flashcards.length); }}
                  className="rounded-xl border border-darkBorder bg-white px-4 py-2 text-xs font-semibold text-black"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-800"
                >
                  <RotateCw className="h-3.5 w-3.5" /> Flip Card
                </button>
                <button
                  type="button"
                  onClick={() => { setFlipped(false); setCardIdx((i) => (i + 1) % flashcards.length); }}
                  className="rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-white"
                >
                  Next Card
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* 3. Adaptive Quiz */}
      {tab === 'quiz' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-darkBorder bg-white p-5 flex flex-wrap items-end gap-3">
            <label className="flex-1 min-w-[200px] text-xs font-semibold text-black">
              Topic
              <select
                value={quizTopicId}
                onChange={(e) => setQuizTopicId(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs text-black"
              >
                {studioData.topics.map((t) => (
                  <option key={t.id} value={t.id}>{t.title} ({t.unit})</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-black">
              Difficulty
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="mt-1 block rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs text-black"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-black">
              Questions
              <select
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="mt-1 block rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs text-black"
              >
                {[3, 5, 8, 10].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <button
              type="button"
              disabled={quizBusy || !quizTopicId}
              onClick={handleGenerateQuiz}
              className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {quizBusy && !quizSession ? 'Generating...' : 'Generate Gemini Quiz'}
            </button>
          </div>

          {quizSession && !quizResult && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                <span>{quizSession.topic_title} · {quizSession.difficulty.toUpperCase()}</span>
                <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {Math.floor(elapsedSec / 60)}:{String(elapsedSec % 60).padStart(2, '0')}</span>
              </div>
              {quizSession.questions.map((q, idx) => (
                <div key={q.id} className="rounded-2xl border border-darkBorder bg-white p-5 space-y-3">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-indigo-700">
                    <span>Q{idx + 1} · {q.type.toUpperCase()}</span>
                    <span>{q.concept_tag}</span>
                  </div>
                  <p className="text-sm font-bold text-black">{q.question}</p>
                  <div className="grid gap-2">
                    {(q.options || []).map((opt) => {
                      const selected = answers[q.id] === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAnswers({ ...answers, [q.id]: opt })}
                          className={`text-left rounded-xl border px-3.5 py-2.5 text-xs font-medium transition ${
                            selected ? 'border-indigo-600 bg-indigo-50 text-indigo-900 font-bold' : 'border-slate-200 bg-white text-black hover:bg-slate-50'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <button
                type="button"
                disabled={quizBusy}
                onClick={handleSubmitQuiz}
                className="rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {quizBusy ? 'Grading...' : 'Submit Quiz for Grading'}
              </button>
            </div>
          )}

          {quizResult && (
            <div className="rounded-2xl border border-darkBorder bg-white p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="text-xs font-semibold text-indigo-600">{quizResult.subject_name} · {quizResult.topic_title}</div>
                  <h3 className="text-2xl font-extrabold text-black">
                    Score: {quizResult.score_percent}% ({quizResult.correct_count}/{quizResult.total_questions})
                  </h3>
                  <p className="text-xs text-slate-600">
                    +{quizResult.xp_earned} XP · Mastery: {quizResult.mastery_score}% ({quizResult.mastery_status})
                  </p>
                </div>
                <div className="flex gap-2">
                  {onOpenTutor && quizResult.topic_id && (
                    <button
                      type="button"
                      onClick={() => onOpenTutor(quizResult.topic_id, quizResult.attempt_id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white"
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> Practice Weak Concepts in AI Tutor
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => { setQuizSession(null); setQuizResult(null); }}
                    className="rounded-lg border border-darkBorder px-3.5 py-2 text-xs font-semibold text-black"
                  >
                    New Quiz
                  </button>
                </div>
              </div>

              {/* Concept Breakdown */}
              {(quizResult.concept_breakdown || []).length > 0 && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {quizResult.concept_breakdown.map((cb) => (
                    <div key={cb.concept} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between text-xs">
                      <span className="font-semibold text-black">{cb.concept}</span>
                      <span className={cb.status === 'strong' ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                        {cb.accuracy}% ({cb.correct}/{cb.total})
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Graded Questions */}
              <div className="space-y-3">
                {quizResult.questions.map((gq, idx) => (
                  <div key={idx} className={`rounded-xl border p-4 space-y-1.5 ${gq.is_correct ? 'border-emerald-200 bg-emerald-50/40' : 'border-rose-200 bg-rose-50/40'}`}>
                    <div className="flex items-center gap-2 text-xs font-bold text-black">
                      {gq.is_correct ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-rose-600" />}
                      <span>{gq.question_text}</span>
                    </div>
                    <p className="text-xs text-slate-700">Your answer: <strong>{gq.user_answer || '—'}</strong> · Correct: <strong>{gq.correct_answer}</strong></p>
                    {gq.explanation && <p className="text-xs text-slate-600">{gq.explanation}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. Revision Planner */}
      {tab === 'planner' && (
        <div className="rounded-2xl border border-darkBorder bg-white p-5 space-y-4">
          <div className="flex flex-wrap gap-4">
            <label className="text-xs font-semibold text-black">
              Daily Study Minutes
              <input
                type="number"
                min="15"
                max="360"
                value={dailyMins}
                onChange={(e) => setDailyMins(Number(e.target.value) || 60)}
                className="mt-1 block w-28 rounded-lg border border-darkBorder bg-white px-3 py-1.5 text-xs text-black"
              />
            </label>
            <label className="text-xs font-semibold text-black">
              Days Until Exam
              <input
                type="number"
                min="1"
                max="90"
                value={daysLeft}
                onChange={(e) => setDaysLeft(Number(e.target.value) || 7)}
                className="mt-1 block w-28 rounded-lg border border-darkBorder bg-white px-3 py-1.5 text-xs text-black"
              />
            </label>
          </div>
          <div className="space-y-2">
            {rankedForPlan.length === 0 ? (
              <p className="text-xs text-slate-500">Upload and analyze documents to generate your personalized revision schedule.</p>
            ) : (
              rankedForPlan.map((t, idx) => (
                <div key={t.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs">
                  <div>
                    <span className="font-bold text-indigo-700 mr-2">Day {(idx % Math.max(daysLeft, 1)) + 1}</span>
                    <span className="font-semibold text-black">{t.title}</span>
                    <span className="text-slate-500 ml-2">({t.unit})</span>
                  </div>
                  <span className="font-semibold text-slate-700">
                    {Math.round(t.mastery || 0)}% mastery · {Math.max(15, Math.round(dailyMins / 2))} min
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
