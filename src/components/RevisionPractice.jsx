import React, { useState } from 'react';
import { BookOpen, ClipboardCheck } from 'lucide-react';
import { api } from '../services/api';

const button = 'rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white transition hover:opacity-85 disabled:opacity-50';
const field = 'w-full rounded-xl border border-darkBorder bg-darkCard p-3 text-sm text-black';
const panel = 'learning-surface space-y-4 rounded-2xl border border-darkBorder bg-darkCard p-5';
const weights = { accuracy: 40, reasoning: 30, application: 20, clarity: 10 };

export function TopicKeywords({ topic, layers }) {
  const [selected, setSelected] = useState('');
  const stop = new Set('about after also been being could from have into more most only other over some such than that their them then there these they this those through using very what when where which while with would'.split(' '));
  const sentences = (topic.text || '').split(/\n+|(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
  const counts = new Map();
  for (const word of (topic.text || '').toLowerCase().match(/[a-z]{5,}/g) || []) {
    if (!stop.has(word)) counts.set(word, (counts.get(word) || 0) + 1);
  }
  const terms = [...new Set([...(topic.keyConcepts || []), ...(layers?.key_terms || []),
    ...[...counts].sort((a, b) => b[1] - a[1]).map(([word]) => word)])].filter((term) => typeof term === 'string').slice(0, 12);
  const current = terms.includes(selected) ? selected : '';
  return <section className={panel}>
    <h2 className="flex items-center gap-2 font-bold text-black"><BookOpen size={18} /> Topic keywords</h2>
    {terms.length ? <div className="flex flex-wrap gap-2">{terms.map((term) => <button key={term} aria-pressed={current === term}
      className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${current === term ? 'border-lime-600 bg-lime-100 text-slate-900' : 'border-darkBorder text-black hover:border-lime-600'}`}
      onClick={() => setSelected(current === term ? '' : term)}>{term}</button>)}</div> : <p className="text-sm text-slate-600">Add source notes to see keywords.</p>}
    {current && <p className="rounded-lg border border-darkBorder p-3 text-sm">{sentences.filter((s) => s.toLowerCase().includes(current.toLowerCase())).slice(0, 2).join(' ') || 'No matching passage in the source.'}</p>}
  </section>;
}

export default function RevisionPractice({ topic, onComplete }) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [first, setFirst] = useState(null);
  const [followAnswer, setFollowAnswer] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const start = async () => {
    setBusy(true); setError('');
    try {
      const response = await api.getRevisionQuestion(topic.title, topic.text);
      setQuestion(response.question); setAnswer(''); setFirst(null); setFollowAnswer(''); setResult(null);
    } catch (err) { setError(err.message || 'Question generation is unavailable.'); }
    finally { setBusy(false); }
  };
  const submitFirst = async () => {
    setBusy(true); setError('');
    try { setFirst(await api.checkExamAnswer(topic.title, topic.text, answer, question)); }
    catch (err) { setError(err.message || 'Marking is unavailable.'); }
    finally { setBusy(false); }
  };
  const submitFollow = async () => {
    setBusy(true); setError('');
    try {
      const second = await api.checkExamAnswer(topic.title, topic.text, followAnswer, first.follow_up);
      const percent = Math.round(first.score * .7 + second.score * .3);
      setResult({ first, second, percent });
      onComplete({ percent, missing: [...(first.missing_points || []), ...(second.missing_points || [])],
        rubric: first.rubric, question, answer, followUp: first.follow_up, followUpAnswer: followAnswer });
    } catch (err) { setError(err.message || 'Marking is unavailable.'); }
    finally { setBusy(false); }
  };
  return <section className={panel}>
    <h2 className="flex items-center gap-2 font-bold text-black"><ClipboardCheck size={18} /> Written revision</h2>
    {!question || result ? <button className={button} disabled={busy || !topic.text} onClick={start}>{busy ? 'Generating…' : result ? 'Next question' : 'Generate question'}</button> :
      <p className="font-semibold text-black">{question}</p>}
    {question && !first && !result && <>
      <textarea className={field} rows={6} maxLength={4000} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Write your answer in your own words" />
      <button className={button} disabled={busy || !answer.trim()} onClick={submitFirst}>{busy ? 'Checking…' : 'Submit answer'}</button>
    </>}
    {first && !result && <>
      <p className="text-sm font-semibold text-black">Follow-up · {first.follow_up}</p>
      <textarea className={field} rows={4} maxLength={4000} value={followAnswer} onChange={(e) => setFollowAnswer(e.target.value)} placeholder="Answer the follow-up" />
      <button className={button} disabled={busy || !followAnswer.trim()} onClick={submitFollow}>{busy ? 'Checking…' : 'Finish and score'}</button>
    </>}
    {result && <div className="space-y-3 rounded-xl border border-darkBorder p-4 text-sm">
      <strong className="text-lg text-black">Score {result.percent}%</strong>
      <p>{result.first.feedback}</p><p>Follow-up · {result.second.feedback}</p>
      <div className="grid gap-2 sm:grid-cols-2">{Object.entries(weights).map(([key, weight]) => <div key={key} className="rounded-lg border border-darkBorder p-2">
        <span className="capitalize">{key}</span> · {result.first.rubric?.[key] ?? 0}/4 ({weight}%)
      </div>)}</div>
      {!!result.first.missing_points?.length && <p>Review {result.first.missing_points.join(', ')}</p>}
      {result.first.model_answer && <details><summary>Model answer</summary><p className="mt-2">{result.first.model_answer}</p></details>}
    </div>}
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
  </section>;
}
