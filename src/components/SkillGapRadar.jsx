import React, { useMemo, useState } from 'react';
import { ArrowRight, BriefcaseBusiness, LoaderCircle, Plus, Target } from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';

export default function SkillGapRadar({ subjects = [] }) {
  const { user, activities, timetable, attendance } = useApp();
  const [role, setRole] = useState(user.targetRole || user.careerInterests || 'Full-Stack Intern');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const noteTitles = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('unipilot_notes_docs') || '[]').map((doc) => `${doc.subject || ''} ${doc.title || ''}`); }
    catch { return []; }
  }, []);
  const noteEvidence = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('unipilot_notes_docs') || '[]').map((doc) => `${doc.subject || ''} ${doc.title || ''} ${(doc.syllabusText || '').slice(0, 6000)}`).slice(0, 10); }
    catch { return []; }
  }, []);

  const analyze = async (event) => {
    event.preventDefault();
    if (!role.trim()) return;
    setLoading(true);
    setError('');
    try {
      const response = await api.getCareerSkillGap({
        target_role: role.trim(), profile: {
          course: user.course, semester: user.semester, skills: user.skills,
          careerInterests: user.careerInterests, targetRole: user.targetRole,
        },
        timetable_subjects: (subjects.length ? subjects : (Object.values(timetable || {}).flat().length ? Object.values(timetable).flat() : attendance)).map((subject) => `${subject.code || ''} ${subject.name || ''}`),
        note_titles: noteTitles, note_evidence: noteEvidence, activities,
      });
      setResult(response);
    } catch (err) {
      setError('Could not load the skills comparison. Check the backend and try again.');
    } finally { setLoading(false); }
  };

  const addProjects = () => {
    if (!result?.projects?.length) return;
    const existing = JSON.parse(localStorage.getItem('unipilot_gap_projects') || '[]');
    const newProjects = result.projects.map((project, index) => ({
      id: `gap-${Date.now()}-${index}`, title: project.title,
      type: 'Weekend Project', subject: role, day: ['Sat', 'Sun', 'Sat'][index % 3],
      date: `${['Saturday', 'Sunday', 'Saturday'][index % 3]}, 10:00 AM - 1:00 PM`,
      priority: 'This Week', completed: false,
      reason: `Syllabus-to-market project · ${project.skills?.join(', ') || role}`,
    }));
    localStorage.setItem('unipilot_gap_projects', JSON.stringify([...existing, ...newProjects]));
    window.dispatchEvent(new Event('unipilot-planner-updated'));
    setError('Weekend projects added to Planner.');
  };

  return (
    <section className="rounded-2xl border border-darkBorder bg-darkCard p-5 space-y-4">
      <div className="flex items-start gap-3"><span className="rounded-xl border border-lime-600/30 bg-lime-100 p-2 text-emerald-950"><Target className="h-5 w-5"/></span><div><h2 className="text-sm font-bold text-black">Syllabus-to-market skill gap</h2><p className="mt-1 text-xs text-slate-600">See what your courses cover and which skills to learn next. Selected profile and course details inform AI suggestions.</p></div></div>
      <form onSubmit={analyze} className="flex flex-col gap-2 sm:flex-row"><label className="sr-only" htmlFor="gap-target-role">Target role</label><input id="gap-target-role" value={role} onChange={(event)=>setRole(event.target.value)} placeholder="Target role, e.g. ML Engineer" className="min-w-0 flex-1 rounded-lg border border-darkBorder px-3 py-2 text-sm"/><button disabled={loading} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">{loading?<LoaderCircle className="h-4 w-4 animate-spin"/>:<BriefcaseBusiness className="h-4 w-4"/>}{loading?'Comparing…':'Analyze gap'}</button></form>
      {error && <p className="text-xs text-slate-600" role="status">{error}</p>}
      {result && <div className="space-y-4 border-t border-darkBorder pt-4">
        {result.ai_configured === false && <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">Job listing coverage loaded, but AI course and project suggestions are unavailable. Check the backend OpenRouter key and free request quota.</p>}
        <div className="flex items-center justify-between gap-4"><div><p className="text-xs font-bold text-black">{result.coverage_percent === null ? 'Coverage unavailable' : `Your semester covers ${result.coverage_percent}% of the sampled role skills`}</p><p className="mt-1 text-[11px] text-slate-600">Matched {result.covered_skills?.length || 0} of {result.demand_skills?.length || 0} skills seen in {result.sample_size} recent listings.</p></div><span className="text-xl font-bold text-black">{result.coverage_percent ?? '—'}{result.coverage_percent !== null && '%'}</span></div>
        {result.demand_skills?.length > 0 && <div className="flex flex-wrap gap-1.5">{result.demand_skills.slice(0,7).map(({skill,postings})=><span key={skill} className="rounded-full border border-darkBorder bg-surface-soft px-2.5 py-1 text-[10px] text-black">{skill} · {postings} posts{result.covered_skills.includes(skill)?' · covered':' · gap'}</span>)}</div>}
        {result.courses?.length > 0 && <div className="grid gap-2 md:grid-cols-3">{result.courses.map((course,index)=><article key={`${course.skill}-${index}`} className="rounded-xl border border-darkBorder p-3"><p className="text-xs font-bold text-black">{course.title}</p><p className="mt-1 text-[11px] text-slate-600">{course.reason}</p><p className="mt-2 text-[10px] font-semibold text-emerald-900">{course.skill} · {course.demand_note}</p></article>)}</div>}
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="max-w-2xl text-[10px] text-slate-500">Demand reflects only a recent remote APAC engineering listing sample; it does not measure how many people hold each skill.</p>{result.projects?.length>0&&<button type="button" onClick={addProjects} className="inline-flex items-center gap-2 rounded-lg border border-darkBorder px-3 py-2 text-xs font-semibold text-black hover:bg-lime-50"><Plus className="h-4 w-4"/>Add {result.projects.length} weekend projects to Planner <ArrowRight className="h-3.5 w-3.5"/></button>}</div>
      </div>}
    </section>
  );
}
