import React, { useEffect, useState } from 'react';
import { Activity, BookHeart, Download, HeartPulse, Play, Square, Trash2, Wind } from 'lucide-react';
import { useApp } from '../context/AppContext';

const phases = [
  { label: 'Breathe in', seconds: 4 },
  { label: 'Hold gently', seconds: 7 },
  { label: 'Breathe out', seconds: 8 },
];
const prompts = ['Stress', 'Energy', 'Sleep quality'];
const card = 'rounded-2xl border border-darkBorder bg-darkCard p-5 sm:p-6';
const button = 'inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-85';
const secondary = 'inline-flex items-center justify-center gap-2 rounded-xl border border-darkBorder px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-lime-100';

function readEntries(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function BreathingGuide() {
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState(0);
  const [remaining, setRemaining] = useState(phases[0].seconds);
  const [cycles, setCycles] = useState(0);

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => {
      if (remaining > 1) {
        setRemaining(remaining - 1);
      } else {
        const next = (phase + 1) % phases.length;
        if (next === 0) setCycles((count) => count + 1);
        setPhase(next);
        setRemaining(phases[next].seconds);
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [running, phase, remaining]);

  const stop = () => {
    setRunning(false);
    setPhase(0);
    setRemaining(phases[0].seconds);
    setCycles(0);
  };

  return <section className={card}>
    <h2 className="flex items-center gap-2 text-lg font-bold text-black"><Wind size={20} /> Breathing guide</h2>
    <div className="flex min-h-48 flex-col items-center justify-center gap-3 py-5">
      <div className="flex h-28 w-28 items-center justify-center rounded-full border border-lime-600 bg-lime-100 text-center font-semibold text-slate-900">
        {running ? <span>{phases[phase].label}<br />{remaining}s</span> : 'Ready'}
      </div>
      <span className="text-sm text-slate-600">Cycles completed {cycles}</span>
    </div>
    <div className="flex flex-wrap gap-2">
      <button className={button} onClick={() => setRunning(!running)}><Play size={16} />{running ? 'Pause' : 'Start'}</button>
      <button className={secondary} onClick={stop}><Square size={15} /> Reset</button>
    </div>
    <p className="mt-3 text-xs text-slate-600">Breathe comfortably. Stop if you feel dizzy or uncomfortable.</p>
  </section>;
}

export default function HealthMonitor() {
  const { user } = useApp();
  const storageKey = `unipilot_health_checkins_${user?.id || 'local'}`;
  const [entries, setEntries] = useState(() => readEntries(storageKey));
  const [ratings, setRatings] = useState([3, 3, 3]);
  const [journal, setJournal] = useState('');
  const [notice, setNotice] = useState('');
  const [grounded, setGrounded] = useState({});

  useEffect(() => {
    setEntries(readEntries(storageKey));
    setJournal('');
    setRatings([3, 3, 3]);
    setNotice('');
  }, [storageKey]);

  const persist = (next) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setEntries(next);
      return true;
    } catch {
      setNotice('Browser storage is unavailable. Your changes were not saved.');
      return false;
    }
  };
  const save = (event) => {
    event.preventDefault();
    const entry = { id: crypto.randomUUID(), date: new Date().toISOString(), ratings, journal: journal.trim() };
    if (persist([entry, ...entries].slice(0, 100))) {
      setJournal('');
      setNotice('Check-in saved on this device.');
    }
  };
  const exportEntries = () => {
    const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'unipilot-health-checkins.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  return <div className="space-y-6">
    <header className="flex items-center gap-3">
      <div className="rounded-xl bg-lime-100 p-3 text-slate-900"><HeartPulse size={24} /></div>
      <h1 className="text-2xl font-bold tracking-tight text-black sm:text-3xl">Health Monitor</h1>
    </header>
    <div className="grid gap-5 xl:grid-cols-2">
      <section className={card}>
        <h2 className="flex items-center gap-2 text-lg font-bold text-black"><Activity size={20} /> Wellness check-in</h2>
        <p className="mt-2 text-sm text-slate-600">Rate how you feel today from 1 to 5. Check-ins and journal entries stay in this browser when saved.</p>
        <form onSubmit={save} className="mt-5 space-y-5">
          {prompts.map((label, index) => <label key={label} className="block space-y-2 text-sm font-semibold text-black">
            <span className="flex justify-between"><span>{label}</span><span>{ratings[index]}/5</span></span>
            <input type="range" min="1" max="5" value={ratings[index]} className="w-full accent-lime-600"
              onChange={(event) => setRatings((current) => current.map((value, i) => i === index ? Number(event.target.value) : value))} />
            <span className="flex justify-between text-xs font-normal text-slate-600"><span>Low</span><span>High</span></span>
          </label>)}
          <label className="block space-y-2 text-sm font-semibold text-black">Journal
            <textarea value={journal} onChange={(event) => setJournal(event.target.value)} maxLength={4000} rows={4}
              placeholder="Optional notes" className="mt-2 w-full rounded-xl border border-darkBorder bg-darkCard p-3 text-sm text-black" />
          </label>
          <button className={button} type="submit"><BookHeart size={16} /> Save check-in</button>
          {notice && <p role="status" className="text-sm text-slate-600">{notice}</p>}
        </form>
      </section>
      <div className="space-y-5">
        <BreathingGuide />
        <section className={card}>
          <h2 className="text-lg font-bold text-black">5-4-3-2-1 grounding</h2>
          <div className="mt-3 space-y-3">
            {['5 things you can see', '4 things you can feel', '3 things you can hear', '2 things you can smell', '1 thing you can taste'].map((label, index) =>
              <label key={label} className="flex items-center gap-3 text-sm text-black">
                <input type="checkbox" className="h-4 w-4 accent-lime-600" checked={!!grounded[index]}
                  onChange={(event) => setGrounded({ ...grounded, [index]: event.target.checked })} />
                {label}
              </label>)}
            <button className="text-sm font-semibold text-black underline" onClick={() => setGrounded({})}>Reset checklist</button>
          </div>
        </section>
      </div>
    </div>
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-black">Check-in history</h2>
        {entries.length > 0 && <button className={secondary} onClick={exportEntries}><Download size={16} /> Export</button>}
      </div>
      {entries.length === 0 ? <p className="mt-3 text-sm text-slate-600">No saved check-ins.</p> :
        <div className="mt-4 space-y-3">{entries.map((entry) => <article key={entry.id} className="rounded-xl border border-darkBorder p-4">
          <div className="flex items-center justify-between gap-3">
            <strong className="text-sm text-black">{new Date(entry.date).toLocaleString()}</strong>
            <button aria-label="Delete check-in" className="rounded-lg p-2 text-slate-600 hover:bg-lime-100" onClick={() => persist(entries.filter((item) => item.id !== entry.id))}><Trash2 size={16} /></button>
          </div>
          <p className="mt-1 text-sm text-slate-600">{prompts.map((label, index) => `${label} ${entry.ratings[index]}/5`).join(' · ')}</p>
          {entry.journal && <p className="mt-2 whitespace-pre-wrap text-sm text-black">{entry.journal}</p>}
        </article>)}</div>}
    </section>
    <p className="text-xs text-slate-600">This is a personal wellness log. It does not diagnose health conditions. Contact a qualified professional for medical advice.</p>
  </div>;
}
