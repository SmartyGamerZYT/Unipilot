import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { workspaceStorage } from '../services/workspaceStorage';

const parse = (key, fallback) => {
  try { return JSON.parse(workspaceStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};

export default function WorkspaceDataGate({ children }) {
  const { user, timetable, setTimetable, assignments, setAssignments, quizResults, setQuizResults } = useApp();
  const [state, setState] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const timetableKey = user.id === 'local-student' ? 'unipilot_local_timetable' : `unipilot_timetable_${user.id}`;
  useEffect(() => {
    let active = true;
    setState('loading');
    workspaceStorage.load(user.id).then(() => {
      if (!active) return;
      setTimetable(parse(timetableKey, timetable));
      setAssignments(parse('unipilot_assignments', assignments));
      setQuizResults(parse('unipilot_quiz_results', quizResults));
      window.dispatchEvent(new Event('unipilot-workspace-ready'));
      setState('ready');
    }).catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, [user.id, attempt]);
  useEffect(() => {
    if (state !== 'ready') return;
    workspaceStorage.setItem(timetableKey, JSON.stringify(timetable || {}));
    workspaceStorage.setItem('unipilot_assignments', JSON.stringify(assignments || []));
    workspaceStorage.setItem('unipilot_quiz_results', JSON.stringify(quizResults || []));
  }, [state, timetableKey, timetable, assignments, quizResults]);
  useEffect(() => {
    const update = () => setFailed(workspaceStorage.hasFailures());
    window.addEventListener('unipilot-storage-status', update);
    return () => window.removeEventListener('unipilot-storage-status', update);
  }, []);
  if (state === 'loading') return <div className="p-8 text-sm">Loading workspace from the database…</div>;
  if (state === 'error') return <div className="p-8 text-sm" role="alert">Could not load workspace data. <button className="underline" onClick={() => setAttempt((n) => n + 1)}>Retry</button></div>;
  return <>
    {failed && <div role="alert" className="fixed bottom-4 left-4 z-50 rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">
      Some changes could not be saved. <button className="font-semibold underline" onClick={() => workspaceStorage.retry()}>Retry</button>
    </div>}
    {children}
  </>;
}
