import React from 'react';
import { Activity, BarChart3, CalendarDays, ChartNoAxesCombined, Target } from 'lucide-react';

const card = 'learning-surface space-y-4 rounded-2xl border border-darkBorder bg-darkCard p-5';
const rubricKeys = ['accuracy', 'reasoning', 'application', 'clarity'];
const dayKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const average = (items) => items.length ? Math.round(items.reduce((sum, item) => sum + item.percent, 0) / items.length) : 0;

export default function PerformanceInsights({ attempts = [] }) {
  const records = attempts.filter((item) => Number.isFinite(Number(item.percent)) && item.date && !Number.isNaN(new Date(item.date).getTime()))
    .map((item) => ({ ...item, percent: Math.max(0, Math.min(100, Number(item.percent))) }))
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  if (!records.length) return <section className={card}><h2 className="font-bold text-black">Performance analysis</h2>
    <p className="text-sm text-slate-600">Complete a learning check or written revision to see your charts.</p></section>;
  const recent = records.slice(-20);
  const points = recent.map((item, i) => [42 + i * 340 / Math.max(1, recent.length - 1), 155 - item.percent * 1.35]);
  const groups = new Map();
  records.forEach((item) => {
    const key = item.title || 'Untitled';
    groups.set(key, [...(groups.get(key) || []), item]);
  });
  const topics = [...groups].map(([title, items]) => ({ title, score: average(items), count: items.length })).sort((a, b) => b.count - a.count).slice(0, 8);
  const learning = records.filter((item) => item.mode === 'learning').length;
  const revision = records.filter((item) => item.mode === 'revision').length;
  const circumference = 2 * Math.PI * 44;
  const rubricRecords = records.filter((item) => rubricKeys.every((key) => Number.isFinite(item.rubric?.[key])));
  const rubric = rubricKeys.map((key) => rubricRecords.length ? rubricRecords.reduce((sum, item) => sum + Math.max(0, Math.min(4, item.rubric[key])), 0) / rubricRecords.length : 0);
  const days = Array.from({ length: 28 }, (_, i) => {
    const date = new Date(); date.setDate(date.getDate() - 27 + i);
    return { date, count: records.filter((item) => dayKey(new Date(item.date)) === dayKey(date)).length };
  });
  const radarPoint = (index, scale) => {
    const angle = -Math.PI / 2 + index * Math.PI / 2;
    return [100 + Math.cos(angle) * 63 * scale, 91 + Math.sin(angle) * 63 * scale];
  };
  return <div className="space-y-4">
    <section className={card}>
      <h2 className="flex items-center gap-2 text-lg font-bold text-black"><Activity size={19} /> Performance analysis</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[['Average score', `${average(records)}%`], ['Checks completed', records.length], ['Latest score', `${records.at(-1).percent}%`]].map(([label, value]) =>
          <div key={label} className="learning-tile rounded-xl border border-darkBorder p-3"><p className="text-xs text-slate-600">{label}</p><strong className="text-xl text-black">{value}</strong></div>)}
      </div>
    </section>
    <div className="grid gap-4 xl:grid-cols-2">
      <section className={card}>
        <h3 className="flex items-center gap-2 font-bold text-black"><ChartNoAxesCombined size={18} /> Score trend</h3>
        <svg viewBox="0 0 400 180" className="w-full" role="img" aria-label="Scores in chronological order, most recent twenty checks">
          {[0, 25, 50, 75, 100].map((n) => <g key={n}><line x1="42" x2="382" y1={155 - n * 1.35} y2={155 - n * 1.35} stroke="var(--line)" />
            <text x="35" y={159 - n * 1.35} textAnchor="end" fontSize="10" fill="var(--muted)">{n}</text></g>)}
          <polyline points={points.map((p) => p.join(',')).join(' ')} fill="none" stroke="#84a91d" strokeWidth="3" strokeLinejoin="round" />
          {points.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill="#84a91d"><title>{recent[i].title}: {recent[i].percent}%</title></circle>)}
          <text x="42" y="174" fontSize="10" fill="var(--muted)">Earlier</text><text x="382" y="174" textAnchor="end" fontSize="10" fill="var(--muted)">Latest</text>
        </svg>
      </section>
      <section className={card}>
        <h3 className="flex items-center gap-2 font-bold text-black"><BarChart3 size={18} /> Topic averages</h3>
        {topics.map((item) => <div key={item.title} className="space-y-1">
          <div className="flex justify-between gap-2 text-xs"><span>{item.title}</span><strong>{item.score}%</strong></div>
          <div className="h-2 overflow-hidden rounded-full bg-darkBorder"><div className="h-full rounded-full bg-lime-600" style={{ width: `${item.score}%` }} /></div>
        </div>)}
      </section>
      <section className={card}>
        <h3 className="font-bold text-black">Study mode split</h3>
        <div className="flex items-center gap-5">
          <svg viewBox="0 0 120 120" className="w-28 shrink-0" role="img" aria-label={`${learning} learning checks and ${revision} revision checks`}>
            <circle cx="60" cy="60" r="44" fill="none" stroke="var(--line)" strokeWidth="15" />
            <circle cx="60" cy="60" r="44" fill="none" stroke="#84a91d" strokeWidth="15" strokeDasharray={`${circumference * learning / records.length} ${circumference}`} transform="rotate(-90 60 60)" />
            <circle cx="60" cy="60" r="44" fill="none" stroke="#77746c" strokeWidth="15" strokeDasharray={`${circumference * revision / records.length} ${circumference}`} strokeDashoffset={-circumference * learning / records.length} transform="rotate(-90 60 60)" />
            <text x="60" y="65" textAnchor="middle" fontSize="20" fontWeight="700" fill="var(--ink)">{records.length}</text>
          </svg>
          <div className="space-y-2 text-sm"><p>Learning · {learning}</p><p>Revision · {revision}</p></div>
        </div>
      </section>
      <section className={card}>
        <h3 className="flex items-center gap-2 font-bold text-black"><Target size={18} /> Written answer rubric</h3>
        {rubricRecords.length ? <div className="flex flex-wrap items-center gap-3">
          <svg viewBox="0 0 200 182" className="w-40" role="img" aria-label="Average rubric scores">
            {[.25, .5, .75, 1].map((scale) => <polygon key={scale} points={rubricKeys.map((_, i) => radarPoint(i, scale).join(',')).join(' ')} fill="none" stroke="var(--line)" />)}
            <polygon points={rubric.map((value, i) => radarPoint(i, value / 4).join(',')).join(' ')} fill="#84a91d" fillOpacity=".35" stroke="#84a91d" strokeWidth="2" />
            {rubricKeys.map((key, i) => { const [x, y] = radarPoint(i, 1.25); return <text key={key} x={x} y={y + 4} textAnchor="middle" fontSize="9" fill="var(--muted)">{key}</text>; })}
          </svg>
          <div className="space-y-1 text-xs">{rubricKeys.map((key, i) => <p key={key} className="capitalize">{key} · {rubric[i].toFixed(1)}/4</p>)}</div>
        </div> : <p className="text-sm text-slate-600">Complete written revision to see rubric scores.</p>}
      </section>
    </div>
    <section className={card}>
      <h3 className="flex items-center gap-2 font-bold text-black"><CalendarDays size={18} /> Last 28 days</h3>
      <div className="grid grid-cols-7 gap-2 sm:grid-cols-[repeat(14,minmax(0,1fr))]">{days.map(({ date, count }) =>
        <div key={dayKey(date)} title={`${date.toLocaleDateString()}: ${count} checks`} className={`rounded-lg border border-darkBorder p-2 text-center text-xs ${count ? 'bg-lime-200 text-slate-900' : 'text-slate-600'}`}>
          {date.getDate()}<strong className="block">{count}</strong>
        </div>)}</div>
    </section>
  </div>;
}
