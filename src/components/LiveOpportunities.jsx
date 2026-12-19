import React, { useEffect, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { api } from '../services/api';

export default function LiveOpportunities() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = async (force = false) => {
    setLoading(true);
    try {
      const result = await api.getLiveOpportunities(force);
      setData(result);
      setError('');
    } catch (err) {
      setError('Live catalog is unavailable.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refresh(); }, []);

  return (
    <section className="rounded-2xl border border-darkBorder bg-darkCard p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div><h3 className="text-sm font-bold text-black">Courses & hackathons</h3><p className="mt-1 text-xs text-slate-600">Live catalog listings</p></div>
        <button type="button" onClick={() => refresh(true)} disabled={loading} aria-label="Refresh live opportunities" className="rounded-lg border border-darkBorder p-2 text-black hover:bg-slate-100"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /></button>
      </div>
      {error && <p className="text-xs text-slate-600">{error}</p>}
      {loading && !data && <p className="text-xs text-slate-600">Loading listings…</p>}
      {data && <>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-black">Courses</h4>
            {data.courses?.length ? data.courses.slice(0, 4).map((course) => <a key={course.url || course.title} href={course.url} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 rounded-xl border border-darkBorder p-3 hover:border-lime-600 hover:bg-lime-50/60">
              <span className="min-w-0"><span className="block truncate text-xs font-semibold text-black">{course.title}</span><span className="mt-1 block truncate text-[11px] text-slate-600">{course.technologies?.slice(0, 4).join(' · ') || course.focus}</span></span><ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-600" />
            </a>) : <p className="text-xs text-slate-600">{data.course_source_available ? 'No course listings are available.' : 'Course provider is currently unavailable.'}</p>}
          </div>
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-black">Hackathons</h4>
            {data.hackathons?.length ? data.hackathons.slice(0, 4).map((event) => <a key={event.url || event.name} href={event.url} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 rounded-xl border border-darkBorder p-3 hover:border-lime-600 hover:bg-lime-50/60">
              <span className="min-w-0"><span className="block truncate text-xs font-semibold text-black">{event.name}</span><span className="mt-1 block truncate text-[11px] text-slate-600">{event.organizer} · {event.timeline}</span></span><ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-600" />
            </a>) : <p className="text-xs text-slate-600">{!data.hackathon_source_configured ? 'Add BRABBLE_API_KEY to the backend environment to load current hackathons.' : data.hackathon_source_available ? 'No current event listings.' : 'Hackathon provider is currently unavailable.'}</p>}
          </div>
        </div>
        {!!data.skills?.length && <div className="border-t border-darkBorder pt-3"><h4 className="mb-2 text-xs font-semibold text-black">Skills in the course catalog</h4><div className="flex flex-wrap gap-1.5">{data.skills.slice(0, 12).map((skill) => <span key={skill} className="rounded-full border border-darkBorder bg-surface-soft px-2.5 py-1 text-[10px] font-medium text-black">{skill}</span>)}</div></div>}
        <p className="text-[10px] text-slate-500">Courses from <a className="underline" href="https://itdrills.com" target="_blank" rel="noreferrer">ITDrills</a>. Hackathons from <a className="underline" href="https://brabble.ai" target="_blank" rel="noreferrer">Brabble.ai</a>. Event data refreshed {data.refreshed_at ? new Date(data.refreshed_at).toLocaleDateString() : 'on request'}.</p>
      </>}
    </section>
  );
}
