import React, { useEffect, useState, useRef } from 'react';
import { Swords, Copy, Check, Timer, Trophy, Users, Play, Loader2, RotateCcw } from 'lucide-react';
import confetti from 'canvas-confetti';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { workspaceStorage } from '../services/workspaceStorage';

const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const QUESTION_SECONDS = 15;

export default function PeerBattle() {
  const { user } = useApp();

  const [docs, setDocs] = useState(() => {
    try { return JSON.parse(workspaceStorage.getItem('unipilot_notes_docs') || '[]'); } catch { return []; }
  });

  useEffect(() => {
    api.aceGetStudioData().then((res) => {
      const dbDocs = (res.topics || []).map((t) => ({
        id: t.id,
        title: `${t.title} (DB Saved Quiz)`,
        subject: t.unit || 'General',
        content: t.summary || '',
      }));
      if (dbDocs.length) {
        setDocs((prev) => {
          const ids = new Set(prev.map((d) => String(d.id)));
          return [...dbDocs.filter((d) => !ids.has(String(d.id))), ...prev];
        });
      }
    }).catch(() => {});
  }, []);

  // Lobby form state
  const [selectedDocId, setSelectedDocId] = useState('');
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState('Medium');
  const [joinCode, setJoinCode] = useState('');

  // Room & battle state
  const [room, setRoom] = useState(null);
  const [phase, setPhase] = useState('lobby'); // lobby | waiting | playing | done
  const [qIndex, setQIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(QUESTION_SECONDS);
  const [selectedOpt, setSelectedOpt] = useState(null);
  const [myScore, setMyScore] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const pollRef = useRef(null);

  const selectedDoc = docs.find((d) => String(d.id) === String(selectedDocId));

  useEffect(() => {
    if (selectedDoc) {
      setSubject(selectedDoc.subject || 'General');
      setTopic(selectedDoc.title || 'Notes Review');
    }
  }, [selectedDocId]);

  // Poll room while waiting or after finishing so both players stay synced
  useEffect(() => {
    if (!room?.code || (phase !== 'waiting' && phase !== 'done')) return;
    pollRef.current = setInterval(async () => {
      try {
        const updated = await api.getBattle(room.code);
        setRoom(updated);
        if (phase === 'waiting' && updated.status === 'active') {
          setPhase('playing');
          setQIndex(0);
          setTimeLeft(QUESTION_SECONDS);
          setSelectedOpt(null);
          setMyScore(0);
        }
        if (updated.status === 'finished' && updated.winner && updated.winner === user?.name) {
          confetti({ particleCount: 100, spread: 75, origin: { y: 0.6 } });
        }
      } catch {}
    }, 2000);
    return () => clearInterval(pollRef.current);
  }, [room?.code, phase, user?.name]);

  // 15-second countdown timer per question
  useEffect(() => {
    if (phase !== 'playing' || !room?.questions?.length) return;
    if (timeLeft <= 0) {
      advanceQuestion(myScore);
      return;
    }
    const timer = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(timer);
  }, [phase, timeLeft, qIndex, room?.questions?.length]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const created = await api.createBattle({
        subject: subject.trim() || 'Computer Science',
        topic: topic.trim() || 'Mixed Topics',
        difficulty,
        content: selectedDoc?.content || selectedDoc?.text || '',
      });
      setRoom(created);
      setPhase('waiting');
    } catch (err) {
      setError(err.message || 'Could not create battle room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setBusy(true);
    setError('');
    try {
      const joined = await api.joinBattle(joinCode.trim().toUpperCase());
      setRoom(joined);
      setQIndex(0);
      setTimeLeft(QUESTION_SECONDS);
      setSelectedOpt(null);
      setMyScore(0);
      setPhase(joined.status === 'active' ? 'playing' : 'waiting');
    } catch (err) {
      setError(err.message || 'Could not join battle room.');
    } finally {
      setBusy(false);
    }
  };

  const advanceQuestion = async (latestScore) => {
    const questions = room?.questions || [];
    if (qIndex < questions.length - 1) {
      setQIndex((i) => i + 1);
      setSelectedOpt(null);
      setTimeLeft(QUESTION_SECONDS);
    } else {
      setPhase('done');
      try {
        const updated = await api.submitBattleScore(room.code, latestScore, true);
        setRoom(updated);
        if (updated.status === 'finished' && updated.winner === user?.name) {
          confetti({ particleCount: 110, spread: 80, origin: { y: 0.6 } });
        }
      } catch (err) {
        setError(err.message || 'Could not submit final score.');
      }
    }
  };

  const handlePickOption = async (idx) => {
    if (selectedOpt !== null || !room?.questions?.[qIndex]) return;
    setSelectedOpt(idx);
    const isCorrect = idx === room.questions[qIndex].correct;
    const nextScore = isCorrect ? myScore + 1 : myScore;
    setMyScore(nextScore);
    try {
      await api.submitBattleScore(room.code, nextScore, false);
    } catch {}
    setTimeout(() => advanceQuestion(nextScore), 650);
  };

  const handleCopyCode = () => {
    if (!room?.code) return;
    navigator.clipboard?.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const resetArena = () => {
    setRoom(null);
    setPhase('lobby');
    setQIndex(0);
    setTimeLeft(QUESTION_SECONDS);
    setSelectedOpt(null);
    setMyScore(0);
    setError('');
  };

  const currentQuestion = room?.questions?.[qIndex];

  return (
    <div className="mx-auto max-w-5xl space-y-6 up-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
            <Swords className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-black tracking-tight">Peer Battle Arena</h1>
            <p className="text-xs text-slate-600">15 questions · 15 seconds each · Challenge a friend using your notes</p>
          </div>
        </div>
        {phase !== 'lobby' && (
          <button
            type="button"
            onClick={resetArena}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-900 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" /> New Battle
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}

      {/* LOBBY */}
      {phase === 'lobby' && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Create Room */}
          <form onSubmit={handleCreate} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-base font-extrabold text-black flex items-center gap-2">
              <Play className="h-4 w-4 text-indigo-600" /> Create Battle Room
            </h2>

            {docs.length > 0 && (
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">Pick from Document Library (optional)</span>
                <select
                  value={selectedDocId}
                  onChange={(e) => setSelectedDocId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="">-- Enter subject & topic manually --</option>
                  {docs.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.title} ({doc.subject || 'General'})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700">Subject *</span>
              <input
                required
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Data Structures"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700">Topic *</span>
              <input
                required
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Binary Trees & Graphs"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs"
              />
            </label>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700">Difficulty Level</span>
              <div className="grid grid-cols-3 gap-2">
                {DIFFICULTIES.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficulty(lvl)}
                    className={`rounded-xl border py-2 text-xs font-bold transition-all ${
                      difficulty === lvl
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Swords className="h-4 w-4" />}
              <span>{busy ? 'Generating 15 Questions...' : 'Create Room'}</span>
            </button>
          </form>

          {/* Join Room */}
          <form onSubmit={handleJoin} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <h2 className="text-base font-extrabold text-black flex items-center gap-2">
                <Users className="h-4 w-4 text-emerald-600" /> Join Friend's Room
              </h2>
              <p className="text-xs text-slate-600">
                Enter the 6-character room ID shared by your friend to connect straight into the battle arena.
              </p>

              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">Room ID</span>
                <input
                  required
                  type="text"
                  maxLength={8}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="e.g. A7K9M2"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-center font-mono text-xl font-extrabold tracking-[0.25em] uppercase"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={busy || !joinCode.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              <span>Join Arena</span>
            </button>
          </form>
        </div>
      )}

      {/* WAITING FOR FRIEND */}
      {phase === 'waiting' && room && (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-5">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-indigo-600" />
          <div>
            <h2 className="text-xl font-extrabold text-black">Waiting for your opponent to join...</h2>
            <p className="mt-1 text-xs text-slate-600">
              {room.subject} · {room.topic} · {room.difficulty} · 15 Questions (15s each)
            </p>
          </div>
          <div className="mx-auto inline-flex items-center gap-3 rounded-2xl border-2 border-dashed border-indigo-300 bg-indigo-50 px-6 py-4">
            <span className="font-mono text-3xl font-black tracking-[0.3em] text-indigo-900">{room.code}</span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="rounded-xl bg-white border border-indigo-200 p-2 text-indigo-700 hover:bg-indigo-100"
              title="Copy Room ID"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
          <p className="text-xs text-slate-500">Share this ID with your friend. The battle starts automatically when they join.</p>
        </div>
      )}

      {/* ACTIVE BATTLE ARENA */}
      {phase === 'playing' && room && currentQuestion && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5 up-card-pop">
          {/* Live Scoreboard */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3 text-xs font-bold">
              <span className="rounded-full bg-indigo-50 border border-indigo-200 px-3 py-1 text-indigo-900">
                {room.host_name}: {room.host_id === user?.id ? myScore : room.host_score}
              </span>
              <span className="text-slate-400">vs</span>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-emerald-900">
                {room.guest_name || 'Friend'}: {room.guest_id === user?.id ? myScore : room.guest_score}
              </span>
            </div>

            <div className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-sm font-black font-mono ${
              timeLeft <= 5 ? 'bg-rose-100 text-rose-700 animate-pulse' : 'bg-slate-100 text-slate-900'
            }`}>
              <Timer className="h-4 w-4" /> {timeLeft}s
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className={`h-full transition-all duration-1000 ${timeLeft <= 5 ? 'bg-rose-500' : 'bg-indigo-600'}`}
              style={{ width: `${(timeLeft / QUESTION_SECONDS) * 100}%` }}
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Question {qIndex + 1} of {room.questions.length}
            </p>
            <h2 className="text-base sm:text-lg font-extrabold text-black">{currentQuestion.question}</h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {currentQuestion.options.map((opt, idx) => {
              const chosen = selectedOpt === idx;
              const isCorrect = idx === currentQuestion.correct;
              let cls = 'bg-slate-50 border-slate-200 text-slate-900 hover:border-indigo-500';
              if (selectedOpt !== null) {
                if (isCorrect) cls = 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold';
                else if (chosen) cls = 'up-wrong-shake bg-rose-50 border-rose-500 text-rose-950 font-bold';
              }
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={selectedOpt !== null}
                  onClick={() => handlePickOption(idx)}
                  className={`rounded-2xl border p-4 text-left text-xs sm:text-sm font-semibold transition-all ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* RESULTS */}
      {phase === 'done' && room && (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-6 up-card-pop">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-amber-100 text-amber-600">
            <Trophy className="h-10 w-10" />
          </div>

          {room.status !== 'finished' ? (
            <>
              <h2 className="text-2xl font-extrabold text-black">Your Score: {myScore} / 15</h2>
              <p className="text-xs text-slate-600">Waiting for your opponent to finish their remaining questions...</p>
              <Loader2 className="mx-auto h-5 w-5 animate-spin text-indigo-600" />
            </>
          ) : (
            <>
              <div>
                <h2 className="text-3xl font-extrabold text-black">
                  {room.winner === 'Tie' ? "It's a Tie!" : `${room.winner} Won!`}
                </h2>
                <p className="mt-1 text-xs text-slate-600">{room.subject} · {room.topic} · {room.difficulty}</p>
              </div>
              <div className="mx-auto grid max-w-md grid-cols-2 gap-4">
                <div className={`rounded-2xl border p-4 ${room.host_score >= room.guest_score ? 'border-emerald-400 bg-emerald-50' : 'border-slate-200 bg-slate-50'}`}>
                  <p className="text-xs font-semibold text-slate-600">{room.host_name}</p>
                  <p className="mt-1 text-3xl font-black text-black">{room.host_score}/15</p>
                </div>
                <div className={`rounded-2xl border p-4 ${room.guest_score >= room.host_score ? 'border-emerald-400 bg-emerald-50' : 'border-slate-200 bg-slate-50'}`}>
                  <p className="text-xs font-semibold text-slate-600">{room.guest_name || 'Friend'}</p>
                  <p className="mt-1 text-3xl font-black text-black">{room.guest_score}/15</p>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
