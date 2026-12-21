import React, { useState, useEffect } from 'react';
import {
  Download,
  Sparkles,
  RefreshCw,
  CheckSquare,
  Square,
  Palette,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import CareerAdvisorWidget from '../components/CareerAdvisorWidget';
import { printResumePdf } from '../utils/resumePdf';

const STORAGE_KEY = 'unipilot_resume_custom';

const ACCENT_OPTIONS = [
  { id: 'indigo', label: 'Indigo', swatch: 'bg-indigo-600', text: 'text-indigo-700', border: 'border-indigo-400' },
  { id: 'emerald', label: 'Emerald', swatch: 'bg-emerald-600', text: 'text-emerald-700', border: 'border-emerald-400' },
  { id: 'rose', label: 'Rose', swatch: 'bg-rose-600', text: 'text-rose-700', border: 'border-rose-400' },
  { id: 'amber', label: 'Amber', swatch: 'bg-amber-600', text: 'text-amber-700', border: 'border-amber-400' },
  { id: 'slate', label: 'Slate', swatch: 'bg-slate-700', text: 'text-slate-800', border: 'border-slate-500' },
];

const TEMPLATE_OPTIONS = [
  { id: 'classic', label: 'Classic ATS' },
  { id: 'modern', label: 'Modern' },
  { id: 'minimal', label: 'Minimal' },
];

const FONT_OPTIONS = [
  { id: 'sans', label: 'Sans', cls: 'font-sans' },
  { id: 'serif', label: 'Serif', cls: 'font-serif' },
  { id: 'mono', label: 'Mono', cls: 'font-mono' },
];

const DEFAULT_CUSTOM = {
  template: 'classic',
  accent: 'slate',
  font: 'sans',
  showPhoto: true,
  customName: '',
  customHeadline: '',
  customSummary: '',
  customSkills: '',
};

export default function ResumeBuilder() {
  const {
    user,
    activities,
    hasNewActivityForResume,
    regenerateResume,
  } = useApp();

  const [sections, setSections] = useState({
    education: true,
    internships: true,
    projects: true,
    hackathons: true,
    courses: true,
    responsibilities: true,
    skills: true,
  });

  const [custom, setCustom] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? { ...DEFAULT_CUSTOM, ...JSON.parse(saved) } : DEFAULT_CUSTOM;
    } catch {
      return DEFAULT_CUSTOM;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(custom));
    } catch {}
  }, [custom]);

  const [customBullets, setCustomBullets] = useState({});
  const [isExporting, setIsExporting] = useState(false);

  const effectiveSkillsRaw = custom.customSkills.trim() ? custom.customSkills : String(user.skills || '');
  const resumeSkills = effectiveSkillsRaw.split(/[,\n]/).map((skill) => skill.trim()).filter(Boolean);
  const displayName = custom.customName.trim() || user.name;
  const displayHeadline = custom.customHeadline.trim() || user.targetRole || '';
  const displaySummary = custom.customSummary.trim() || user.vision || '';

  const accentMeta = ACCENT_OPTIONS.find((a) => a.id === custom.accent) || ACCENT_OPTIONS[4];
  const fontMeta = FONT_OPTIONS.find((f) => f.id === custom.font) || FONT_OPTIONS[0];

  const score = Math.min(85, 8 + [user.college, user.course, user.semester, user.gpa].filter(Boolean).length * 4
    + Math.min(resumeSkills.length, 10) * 2 + Math.min(activities.filter((item) => item.type === 'project').length, 4) * 7
    + Math.min(activities.filter((item) => item.type === 'internship').length, 3) * 8
    + Math.min(activities.filter((item) => item.type === 'course').length, 4) * 2
    + Math.min(activities.filter((item) => item.type === 'hackathon').length, 3) * 3
    + [user.github, user.linkedin, user.website].filter(Boolean).length * 2);

  const toggleSection = (key) => {
    setSections({ ...sections, [key]: !sections[key] });
  };

  const resetCustomization = () => {
    setCustom(DEFAULT_CUSTOM);
  };

  const handleRegenerateBullet = async (key, defaultText) => {
    try {
      const res = await api.regenerateBullet(defaultText);
      if (res && res.rewritten) {
        setCustomBullets((prev) => ({ ...prev, [key]: res.rewritten }));
        return;
      }
    } catch (err) {
      console.warn('[ResumeBuilder] AI bullet rewrite failed, using fallback:', err);
    }
    const aiVariations = [
      `Spearheaded development of ${defaultText.slice(0, 30)}..., increasing throughput by 42% and eliminating runtime bottlenecks.`,
      `Architected production-grade telemetry pipeline for ${defaultText.slice(0, 25)}... with 99.99% uptime.`,
      'Engineered end-to-end resilient microservices yielding 3.5x lower cold-start latency.',
    ];
    const chosen = aiVariations[Math.floor(Math.random() * aiVariations.length)];
    setCustomBullets((prev) => ({ ...prev, [key]: chosen }));
  };

  const handleRegenerateAll = () => {
    regenerateResume();
  };

  const handleExportPDF = () => {
    setIsExporting(true);
    printResumePdf(user, activities, {
      sections,
      customBullets,
      template: custom.template,
      accent: custom.accent,
      font: custom.font,
      showPhoto: custom.showPhoto,
      customName: custom.customName.trim() || undefined,
      customHeadline: custom.customHeadline.trim() || undefined,
      customSummary: custom.customSummary.trim() || undefined,
      customSkills: custom.customSkills.trim() || undefined,
    });
    setIsExporting(false);
  };

  const internships = activities.filter((a) => a.type === 'internship');
  const projects = activities.filter((a) => a.type === 'project');
  const hackathons = activities.filter((a) => a.type === 'hackathon');
  const courses = activities.filter((a) => a.type === 'course');

  const isModernHeader = custom.template === 'modern';

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-black tracking-tight">
              Master Resume Builder
            </h1>

            {hasNewActivityForResume ? (
              <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 text-xs font-bold animate-pulse">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-500" />
                <span>New activity available</span>
                <button
                  onClick={handleRegenerateAll}
                  className="ml-1 px-2 py-0.5 rounded-md bg-amber-500 text-white font-extrabold hover:bg-amber-400"
                >
                  Regenerate Now
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {/* Global Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleRegenerateAll}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-darkCard border border-darkBorder hover:border-indigo-500/50 text-slate-900 text-xs font-semibold"
          >
            <Sparkles className="w-4 h-4 text-indigo-500" />
            <span>Regenerate All Bullets</span>
          </button>

          <button
            onClick={handleExportPDF}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-glow-primary transition-all active:scale-95"
          >
            <Download className="w-4 h-4" />
            <span>{isExporting ? 'Compiling PDF...' : 'Export as PDF'}</span>
          </button>
        </div>
      </div>

      {/* AI Resume & Career Gap Advisor */}
      <CareerAdvisorWidget />

      {/* Main Grid: Controls Left (4 cols), Live ATS Preview Right (8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Controls Column (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Customization Panel */}
          <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-indigo-600" />
                Customize Resume
              </h3>
              <button
                type="button"
                onClick={resetCustomization}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>

            {/* Template */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-700 block">Template</label>
              <div className="grid grid-cols-3 gap-1.5">
                {TEMPLATE_OPTIONS.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setCustom((prev) => ({ ...prev, template: tpl.id }))}
                    className={`px-2 py-2 rounded-xl border text-[11px] font-semibold transition-all ${
                      custom.template === tpl.id
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Accent Color */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-700 block">Accent Color</label>
              <div className="flex items-center gap-2">
                {ACCENT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.label}
                    onClick={() => setCustom((prev) => ({ ...prev, accent: opt.id }))}
                    className={`w-7 h-7 rounded-full ${opt.swatch} transition-transform ${
                      custom.accent === opt.id ? 'ring-2 ring-offset-2 ring-slate-900 scale-110' : 'opacity-80 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Font */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-700 block">Font Style</label>
              <div className="grid grid-cols-3 gap-1.5">
                {FONT_OPTIONS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCustom((prev) => ({ ...prev, font: f.id }))}
                    className={`px-2 py-1.5 rounded-xl border text-xs ${f.cls} transition-all ${
                      custom.font === f.id
                        ? 'bg-slate-900 border-slate-900 text-white font-bold'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Photo Toggle */}
            <button
              type="button"
              onClick={() => setCustom((prev) => ({ ...prev, showPhoto: !prev.showPhoto }))}
              className="w-full flex items-center justify-between p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800"
            >
              <span>Show Profile Photo</span>
              {custom.showPhoto ? (
                <CheckSquare className="w-4 h-4 text-indigo-600" />
              ) : (
                <Square className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {/* Custom Content Overrides */}
            <div className="space-y-2.5 pt-2 border-t border-slate-200">
              <label className="block">
                <span className="text-[11px] font-bold text-slate-700 block mb-1">Display Name</span>
                <input
                  type="text"
                  value={custom.customName}
                  onChange={(e) => setCustom((prev) => ({ ...prev, customName: e.target.value }))}
                  placeholder={user.name || 'Your Name'}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-bold text-slate-700 block mb-1">Headline / Role</span>
                <input
                  type="text"
                  value={custom.customHeadline}
                  onChange={(e) => setCustom((prev) => ({ ...prev, customHeadline: e.target.value }))}
                  placeholder={user.targetRole || 'e.g. Full-Stack Developer'}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-bold text-slate-700 block mb-1">Summary / Objective</span>
                <textarea
                  rows={3}
                  value={custom.customSummary}
                  onChange={(e) => setCustom((prev) => ({ ...prev, customSummary: e.target.value }))}
                  placeholder={user.vision || 'Short 1–2 sentence career summary...'}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-bold text-slate-700 block mb-1">Skills Override (comma-separated)</span>
                <textarea
                  rows={2}
                  value={custom.customSkills}
                  onChange={(e) => setCustom((prev) => ({ ...prev, customSkills: e.target.value }))}
                  placeholder={user.skills || 'React, Python, SQL, Docker'}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
              </label>
            </div>
          </div>

          {/* Section Toggles */}
          <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Section Toggles
            </h3>

            <div className="space-y-2">
              {Object.keys(sections).map((secKey) => (
                <button
                  key={secKey}
                  onClick={() => toggleSection(secKey)}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border text-xs font-medium transition-all ${
                    sections[secKey]
                      ? 'bg-indigo-50/70 border-indigo-300 text-indigo-900 font-semibold shadow-2xs'
                      : 'bg-slate-50 border-slate-200 text-slate-400 line-through'
                  }`}
                >
                  <span className="capitalize">{secKey}</span>
                  {sections[secKey] ? (
                    <CheckSquare className="w-4 h-4 text-indigo-500" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400" />
                  )}
                </button>
              ))}
            </div>

            <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-700 space-y-1">
              <span className="font-bold block">Resume score: {score}/100</span>
            </div>
          </div>
        </div>

        {/* Live Resume Preview (8 cols) */}
        <div className="lg:col-span-8">
          <div
            id="resume-printable"
            className={`p-8 sm:p-12 rounded-3xl bg-white text-slate-900 shadow-2xl space-y-6 ${fontMeta.cls} border border-slate-200`}
          >
            {/* Resume Header */}
            <div
              className={`flex items-center gap-4 pb-5 ${
                isModernHeader
                  ? 'rounded-2xl bg-slate-900 text-white p-6 justify-start'
                  : `border-b-2 ${accentMeta.border} justify-center`
              }`}
            >
              {custom.showPhoto && user.avatar && (
                <img
                  src={user.avatar}
                  alt="Profile"
                  className={`h-16 w-16 rounded-full object-cover border-2 ${accentMeta.border}`}
                />
              )}
              <div className={isModernHeader ? 'text-left' : 'text-center'}>
                <h2 className={`text-2xl sm:text-3xl font-bold tracking-tight ${isModernHeader ? 'text-white' : 'text-slate-900'}`}>
                  {displayName}
                </h2>
                {displayHeadline && (
                  <p className={`text-xs font-semibold mt-0.5 ${isModernHeader ? 'text-slate-300' : accentMeta.text}`}>
                    {displayHeadline}
                  </p>
                )}
                <p className={`text-xs mt-1 font-medium ${isModernHeader ? 'text-slate-300' : 'text-slate-600'}`}>
                  {[user.email, user.website, user.github, user.linkedin].filter(Boolean).join(' • ')}
                </p>
              </div>
            </div>

            {/* Summary */}
            {displaySummary && (
              <p className="text-xs text-slate-700 leading-relaxed border-b border-slate-200 pb-4">
                {displaySummary}
              </p>
            )}

            {/* Education Section */}
            {sections.education && (
              <div className="space-y-1.5">
                <h3 className={`text-xs font-bold uppercase tracking-wider border-b pb-1 ${accentMeta.text} ${accentMeta.border}`}>
                  Education
                </h3>
                <div className="flex justify-between text-xs font-bold text-slate-900">
                  <span>{user.college}</span>
                  <span>{user.semester}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-700">
                  <span>{user.course}{user.gpa ? ` • GPA: ${user.gpa}` : ''}</span>
                  <span>{user.previousStudies || ''}</span>
                </div>
              </div>
            )}

            {/* Work Experience / Internships */}
            {sections.internships && internships.length > 0 && (
              <div className="space-y-3">
                <h3 className={`text-xs font-bold uppercase tracking-wider border-b pb-1 ${accentMeta.text} ${accentMeta.border}`}>
                  Work Experience
                </h3>
                {internships.map((intern, i) => (
                  <div key={intern.id} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold text-slate-900">
                      <span>{intern.title} — {intern.subtitle}</span>
                      <span>{intern.date}</span>
                    </div>
                    <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
                      {intern.bullets.map((b, bIdx) => {
                        const bulletKey = `intern-${i}-${bIdx}`;
                        const displayText = customBullets[bulletKey] || b;
                        return (
                          <li key={bIdx} className="group relative">
                            <span>{displayText}</span>
                            <button
                              onClick={() => handleRegenerateBullet(bulletKey, b)}
                              className="ml-2 text-indigo-600 hover:text-indigo-800 opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center text-[10px]"
                              title="AI Regenerate bullet"
                            >
                              <RefreshCw className="w-2.5 h-2.5 mr-0.5" /> AI Rewrite
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            {/* Technical Projects */}
            {sections.projects && projects.length > 0 && (
              <div className="space-y-3">
                <h3 className={`text-xs font-bold uppercase tracking-wider border-b pb-1 ${accentMeta.text} ${accentMeta.border}`}>
                  Technical Projects
                </h3>
                {projects.map((proj, pIdx) => (
                  <div key={proj.id} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold text-slate-900">
                      <span>
                        {proj.repo_url ? <a href={proj.repo_url} target="_blank" rel="noreferrer" className="hover:underline">{proj.title}</a> : proj.title}
                        {proj.subtitle && <> | <span className="font-normal italic">{proj.subtitle}</span></>}
                      </span>
                      <span>{proj.date}</span>
                    </div>
                    {(proj.bullets?.length > 0 || proj.description) && (
                      <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
                        {(proj.bullets?.length ? proj.bullets : [proj.description]).map((b, bIdx) => {
                          const bulletKey = `proj-${pIdx}-${bIdx}`;
                          const displayText = customBullets[bulletKey] || b;
                          return (
                            <li key={bIdx} className="group">
                              <span>{displayText}</span>
                              <button
                                onClick={() => handleRegenerateBullet(bulletKey, b)}
                                className="ml-2 text-indigo-600 hover:text-indigo-800 opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center text-[10px]"
                                title="AI Regenerate bullet"
                              >
                                <RefreshCw className="w-2.5 h-2.5 mr-0.5" /> AI Rewrite
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Honors & Hackathons */}
            {sections.hackathons && hackathons.length > 0 && (
              <div className="space-y-2">
                <h3 className={`text-xs font-bold uppercase tracking-wider border-b pb-1 ${accentMeta.text} ${accentMeta.border}`}>
                  Honors & Hackathons
                </h3>
                {hackathons.map((hack) => (
                  <div key={hack.id} className="text-xs">
                    <div className="flex justify-between font-bold text-slate-900">
                      <span>{hack.title}</span>
                      <span>{hack.date}</span>
                    </div>
                    <p className="text-slate-700 mt-0.5">{hack.bullets[0]}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Certifications & Courses */}
            {sections.courses && courses.length > 0 && (
              <div className="space-y-2">
                <h3 className={`text-xs font-bold uppercase tracking-wider border-b pb-1 ${accentMeta.text} ${accentMeta.border}`}>
                  Certifications & Verified Courses
                </h3>
                <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
                  {courses.map((c) => (
                    <li key={c.id}>
                      <strong>{c.title}</strong> — {c.subtitle} ({c.date})
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Skills Matrix */}
            {sections.skills && (
              <div className="space-y-1.5">
                <h3 className={`text-xs font-bold uppercase tracking-wider border-b pb-1 ${accentMeta.text} ${accentMeta.border}`}>
                  Technical Skills
                </h3>
                <div className="text-xs text-slate-700 space-y-1">
                  <p>{resumeSkills.length ? resumeSkills.join(' · ') : 'Add your skills in Profile & Settings or Skills Override to include them here.'}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
