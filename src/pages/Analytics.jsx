import React, { useEffect, useState } from 'react';
import { BarChart3, Flame, Trophy, Brain, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { workspaceStorage } from '../services/workspaceStorage';

export default function Analytics() {
  const { user, quizResults, attendance } = useApp();
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);

  const sm2Key = `unipilot_sm2_cards_${user.id || 'default'}`;
  const sm2Map = (() => {
    try { return JSON.parse(workspaceStorage.getItem(sm2Key) || '{}'); } catch { return {}; }
  })();
  const sm2Entries = Object.values(sm2Map);
  const dueCards = sm2Entries.filter((c) => !c.dueAt || c.dueAt <= Date.now()).length;
  const masteredCards = sm2Entries.filter((c) => c.repetitions >= 2).length;

  const avgQuiz = quizResults.length
    ? Math.round(quizResults.reduce((acc, q) => acc + (q.percentage || 0), 0) / quizResults.length)
    : 0;

  const avgAttendance = attendance.length
    ? Math.round(
        attendance.reduce((acc, s) => acc + (s.held > 0 ? (s.attended / s.held) * 100 : 0), 0) / attendance.length
      )
    : 0;

  const loadLeaderboard = async () => {
    setLoading(true);
    try {
      const data = await api.getBattleLeaderboard();
      if (Array.isArray(data)) setLeaderboard(data);
    } catch {
      setLeaderboard([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaderboard();
  }, []);

  return (
    <div className="space-y-6 up-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-black tracking-tight">Analytics & Leaderboards</h1>
          <p className="text-xs text-slate-600">Quiz mastery trends, SM-2 flashcard schedule, and Peer Battle rankings</p>
        </div>
        <button
          type="button"
          onClick={loadLeaderboard}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-900 hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <Brain className="h-5 w-5 text-indigo-600 mb-2" />
          <p className="text-2xl font-black text-black">{avgQuiz}%</p>
          <p className="text-xs text-slate-600">Avg Quiz Score ({quizResults.length})</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <Flame className="h-5 w-5 text-amber-500 mb-2" />
          <p className="text-2xl font-black text-black">{masteredCards}</p>
          <p className="text-xs text-slate-600">SM-2 Mastered Cards ({dueCards} due)</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <BarChart3 className="h-5 w-5 text-emerald-600 mb-2" />
          <p className="text-2xl font-black text-black">{avgAttendance}%</p>
          <p className="text-xs text-slate-600">Average Attendance</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <Trophy className="h-5 w-5 text-rose-500 mb-2" />
          <p className="text-2xl font-black text-black">{leaderboard.length}</p>
          <p className="text-xs text-slate-600">Active Battle Players</p>
        </div>
      </div>

      {/* Quiz Mastery Trends */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-sm font-extrabold text-black">Recent Quiz Mastery Trend</h2>
        {quizResults.length === 0 ? (
          <p className="text-xs text-slate-500">Complete a quiz in Notes &amp; Doubts to see your mastery trend here.</p>
        ) : (
          <div className="space-y-3">
            {quizResults.slice(0, 8).map((q) => (
              <div key={q.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900 truncate">{q.docTitle} ({q.subject})</span>
                  <span className="font-mono font-bold text-indigo-700">{q.score}/{q.total} ({q.percentage}%)</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${q.percentage >= 80 ? 'bg-emerald-500' : q.percentage >= 60 ? 'bg-amber-500' : 'bg-rose-500'}`}
                    style={{ width: `${q.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Peer Battle Leaderboard */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-sm font-extrabold text-black">Peer Battle Leaderboard</h2>
        {leaderboard.length === 0 ? (
          <p className="text-xs text-slate-500">No finished peer battles yet. Challenge a friend from Peer Battle Arena!</p>
        ) : (
          <div className="space-y-2">
            {leaderboard.map((entry, idx) => (
              <div key={entry.name} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-white font-black">
                    {idx + 1}
                  </span>
                  <span className="font-bold text-black">{entry.name}</span>
                </div>
                <div className="flex items-center gap-4 font-mono">
                  <span className="font-bold text-emerald-700">{entry.wins} wins</span>
                  <span className="text-slate-600">{entry.matches} matches</span>
                  <span className="font-bold text-indigo-700">{entry.total_score} pts</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
