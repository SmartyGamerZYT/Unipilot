import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Layers,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';
import { api } from '../../services/api';

const SECTION_LABELS = [
  ['topic_overview', 'Topic Overview'],
  ['simple_explanation', 'Simple Explanation'],
  ['formal_definition', 'Formal Definition'],
  ['working_mechanism', 'Working Mechanism'],
  ['types_and_classifications', 'Types & Classifications'],
  ['step_by_step_explanation', 'Step-by-Step Breakdown'],
  ['examples', 'Worked Examples'],
  ['real_world_applications', 'Real-World Applications'],
  ['advantages', 'Advantages'],
  ['limitations', 'Limitations'],
  ['important_points', 'High-Yield Exam Points'],
  ['key_terminology', 'Key Terminology'],
  ['diagram_description', 'Diagram Description'],
  ['general_ai_notes', 'Supplementary AI Notes'],
];

export default function AceLearningSpace({
  selectedTopicId,
  onSelectTopicId,
  onStartQuizForTopic,
  onOpenTutorForTopic,
}) {
  const [view, setView] = useState(selectedTopicId ? 'topic' : 'subjects');
  const [subjects, setSubjects] = useState([]);
  const [activeSubject, setActiveSubject] = useState(null);
  const [modules, setModules] = useState([]);
  const [directTopics, setDirectTopics] = useState([]);
  const [activeModule, setActiveModule] = useState(null);
  const [topics, setTopics] = useState([]);
  const [topicData, setTopicData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState('');

  const loadSubjects = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.aceGetLearningSpace();
      setSubjects(res.subjects || []);
      setView('subjects');
    } catch (err) {
      setError(err.message || 'Failed to load learning space.');
    } finally {
      setLoading(false);
    }
  };

  const openSubject = async (subjectId) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.aceGetSubjectModules(subjectId);
      setActiveSubject(res.subject);
      setModules(res.modules || []);
      setDirectTopics(res.direct_topics || []);
      setView('modules');
    } catch (err) {
      setError(err.message || 'Failed to load modules.');
    } finally {
      setLoading(false);
    }
  };

  const openModule = async (moduleId) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.aceGetModuleTopics(moduleId);
      setActiveSubject(res.subject || activeSubject);
      setActiveModule(res.module);
      setTopics(res.topics || []);
      setView('topics');
    } catch (err) {
      setError(err.message || 'Failed to load topics.');
    } finally {
      setLoading(false);
    }
  };

  const openTopic = async (topicId) => {
    setLoading(true);
    setError('');
    onSelectTopicId?.(topicId);
    try {
      const res = await api.aceGetTopicPage(topicId);
      setTopicData(res);
      setView('topic');
    } catch (err) {
      setError(err.message || 'Failed to load topic page.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedTopicId) {
      openTopic(selectedTopicId);
    } else {
      loadSubjects();
    }
  }, [selectedTopicId]);

  const handleRegenerate = async () => {
    if (!topicData?.topic?.id) return;
    setRegenerating(true);
    try {
      const res = await api.aceRegenerateTopicContent(topicData.topic.id);
      setTopicData(res);
    } catch (err) {
      setError(err.message || 'Failed to regenerate topic content.');
    } finally {
      setRegenerating(false);
    }
  };

  const handleToggleSubtopic = async (sub) => {
    if (!topicData?.topic?.id) return;
    const current = topicData.topic.completed_subtopics || [];
    const next = current.includes(sub) ? current.filter((s) => s !== sub) : [...current, sub];
    setTopicData({ ...topicData, topic: { ...topicData.topic, completed_subtopics: next } });
    try {
      await api.aceUpdateSubtopicProgress(topicData.topic.id, next);
    } catch {
      // ignore
    }
  };

  const handleMarkComplete = async () => {
    if (!topicData?.topic?.id) return;
    try {
      await api.aceMarkTopicComplete(topicData.topic.id);
      setTopicData({ ...topicData, completed: true, topic: { ...topicData.topic, is_completed: true } });
    } catch (err) {
      setError(err.message || 'Failed to mark complete.');
    }
  };

  if (loading && !topicData && subjects.length === 0) {
    return <div className="rounded-2xl border border-darkBorder bg-white p-6 text-sm text-slate-600">Loading Learning Space...</div>;
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">{error}</div>
      )}

      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
          <button type="button" onClick={() => { onSelectTopicId?.(null); loadSubjects(); }} className="hover:text-black underline">
            All Subjects
          </button>
          {activeSubject && view !== 'subjects' && (
            <>
              <span>/</span>
              <button type="button" onClick={() => openSubject(activeSubject.id)} className="hover:text-black underline">
                {activeSubject.name}
              </button>
            </>
          )}
          {activeModule && (view === 'topics' || view === 'topic') && (
            <>
              <span>/</span>
              <button type="button" onClick={() => openModule(activeModule.id)} className="hover:text-black underline">
                {activeModule.title}
              </button>
            </>
          )}
          {topicData?.topic && view === 'topic' && (
            <>
              <span>/</span>
              <span className="text-black font-bold">{topicData.topic.title}</span>
            </>
          )}
        </div>
        {view !== 'subjects' && (
          <button
            type="button"
            onClick={() => {
              if (view === 'topic' && activeModule) openModule(activeModule.id);
              else if (view === 'topics' && activeSubject) openSubject(activeSubject.id);
              else loadSubjects();
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-darkBorder bg-white px-3 py-1.5 text-xs font-semibold text-black"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>
        )}
      </div>

      {/* Subjects View */}
      {view === 'subjects' && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {subjects.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-darkBorder bg-white p-8 text-center text-sm text-slate-500">
              No subjects generated yet. Upload documents in Document Library and click "Analyze All with Gemini AI".
            </div>
          ) : (
            subjects.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => openSubject(s.id)}
                className="text-left rounded-2xl border border-darkBorder bg-white p-5 hover:border-indigo-400 transition space-y-2"
              >
                <div className="flex items-center justify-between">
                  <BookOpen className="h-5 w-5 text-indigo-600" />
                  <span className="text-xs font-semibold text-slate-500">{s.module_count} modules · {s.topic_count} topics</span>
                </div>
                <h3 className="text-base font-bold text-black">{s.name}</h3>
                <p className="text-xs text-slate-600 line-clamp-2">{s.description || 'AI-organized curriculum subject'}</p>
              </button>
            ))
          )}
        </div>
      )}

      {/* Modules View */}
      {view === 'modules' && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {modules.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => openModule(m.id)}
                className="text-left rounded-2xl border border-darkBorder bg-white p-5 hover:border-indigo-400 transition space-y-2"
              >
                <div className="flex items-center justify-between">
                  <Layers className="h-5 w-5 text-indigo-600" />
                  <span className="text-xs font-semibold text-slate-500">{m.topic_count} topics</span>
                </div>
                <h3 className="text-base font-bold text-black">{m.title}</h3>
                <p className="text-xs text-slate-600">{m.description}</p>
              </button>
            ))}
          </div>
          {directTopics.length > 0 && (
            <div className="grid gap-3 md:grid-cols-2">
              {directTopics.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => openTopic(t.id)}
                  className="text-left rounded-xl border border-darkBorder bg-white p-4 hover:border-indigo-400"
                >
                  <h4 className="font-bold text-sm text-black">{t.title}</h4>
                  <p className="text-xs text-slate-600 mt-1">{t.description}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Topics View */}
      {view === 'topics' && (
        <div className="grid gap-4 md:grid-cols-2">
          {topics.map((t) => (
            <div key={t.id} className="rounded-2xl border border-darkBorder bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                  {t.difficulty}
                </span>
                {t.is_completed && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Mastered
                  </span>
                )}
              </div>
              <h3 className="text-base font-bold text-black">{t.title}</h3>
              <p className="text-xs text-slate-600">{t.description}</p>
              <div className="flex flex-wrap gap-1.5">
                {(t.key_concepts || []).slice(0, 4).map((c, idx) => (
                  <span key={idx} className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                    {c}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => openTopic(t.id)}
                  className="rounded-lg bg-ink px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  Open Learning Page
                </button>
                <button
                  type="button"
                  onClick={() => onStartQuizForTopic?.(t.id)}
                  className="rounded-lg border border-darkBorder bg-white px-3 py-1.5 text-xs font-semibold text-black"
                >
                  Quiz
                </button>
                <button
                  type="button"
                  onClick={() => onOpenTutorForTopic?.(t.id)}
                  className="rounded-lg border border-darkBorder bg-white px-3 py-1.5 text-xs font-semibold text-black"
                >
                  AI Tutor
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Full Topic Learning Page */}
      {view === 'topic' && topicData && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-darkBorder bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600">
                  <span>{topicData.subject?.name}</span>
                  {topicData.module && <span>· {topicData.module.title}</span>}
                  <span>· {topicData.topic.difficulty}</span>
                </div>
                <h2 className="text-2xl font-extrabold text-black mt-1">{topicData.topic.title}</h2>
                <p className="text-sm text-slate-600 mt-1">{topicData.topic.description}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={regenerating}
                  onClick={handleRegenerate}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs font-semibold text-black disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? 'animate-spin' : ''}`} />
                  {regenerating ? 'Regenerating...' : 'Regenerate'}
                </button>
                <button
                  type="button"
                  onClick={handleMarkComplete}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
                    topicData.completed || topicData.topic.is_completed
                      ? 'bg-emerald-600 text-white'
                      : 'bg-ink text-white'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {topicData.completed || topicData.topic.is_completed ? 'Completed' : 'Mark Complete'}
                </button>
                <button
                  type="button"
                  onClick={() => onStartQuizForTopic?.(topicData.topic.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800"
                >
                  <ClipboardCheck className="h-3.5 w-3.5" /> Take Topic Quiz
                </button>
                <button
                  type="button"
                  onClick={() => onOpenTutorForTopic?.(topicData.topic.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800"
                >
                  <MessageSquare className="h-3.5 w-3.5" /> Practice in AI Tutor
                </button>
              </div>
            </div>

            {/* Subtopics Checklist */}
            {(topicData.topic.subtopics || []).length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <div className="text-xs font-bold text-black">
                  Subtopics Checklist ({(topicData.topic.completed_subtopics || []).length}/{topicData.topic.subtopics.length})
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {topicData.topic.subtopics.map((sub) => {
                    const checked = (topicData.topic.completed_subtopics || []).includes(sub);
                    return (
                      <label key={sub} className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
                        <input type="checkbox" checked={checked} onChange={() => handleToggleSubtopic(sub)} />
                        <span className={checked ? 'line-through text-slate-400' : ''}>{sub}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 13-Section Rich Content */}
            <div className="grid gap-4">
              {SECTION_LABELS.map(([key, label]) => {
                const val = topicData.summary?.content?.[key];
                if (!val || (Array.isArray(val) && val.length === 0)) return null;
                return (
                  <div key={key} className="rounded-xl border border-slate-200 p-4 space-y-2">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">{label}</h4>
                    {Array.isArray(val) ? (
                      <ul className="list-disc list-inside space-y-1 text-sm text-slate-800">
                        {val.map((item, i) => <li key={i}>{item}</li>)}
                      </ul>
                    ) : (
                      <p className="whitespace-pre-wrap text-sm text-slate-800 leading-relaxed">{val}</p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Source Citations */}
            {(topicData.sources || []).length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <h4 className="text-xs font-bold uppercase text-slate-600 flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5" /> Source Citations
                </h4>
                <div className="flex flex-wrap gap-2">
                  {topicData.sources.map((src, i) => (
                    <span key={i} className="rounded-lg bg-white border border-slate-200 px-3 py-1 text-xs text-slate-700">
                      {src.document_name}
                      {src.source_page ? ` · Page ${src.source_page}` : ''}
                      {src.source_slide ? ` · Slide ${src.source_slide}` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Prev / Next Navigation */}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={!topicData.prev_topic_id}
                onClick={() => openTopic(topicData.prev_topic_id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-darkBorder bg-white px-4 py-2 text-xs font-semibold text-black disabled:opacity-40"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Previous Topic
              </button>
              <button
                type="button"
                disabled={!topicData.next_topic_id}
                onClick={() => openTopic(topicData.next_topic_id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
              >
                Next Topic <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
