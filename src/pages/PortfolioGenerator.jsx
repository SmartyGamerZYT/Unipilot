import React, { useState, useEffect } from 'react';
import {
  Globe2,
  ExternalLink,
  Copy,
  Check,
  RefreshCw,
  ArrowUpRight,
  Mail,
  Trophy,
  Award,
  Code2,
  FolderGit2,
  Printer,
  GraduationCap,
  Palette,
  Eye,
  EyeOff,
  RotateCcw,
} from 'lucide-react';
import { Github, Linkedin } from '../components/Icons';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import CareerAdvisorWidget from '../components/CareerAdvisorWidget';
import UserAvatar from '../components/UserAvatar';

const STORAGE_KEY = 'unipilot_portfolio_custom';

const DEFAULT_SECTIONS = [
  { id: 'about', label: 'About & Bio', enabled: true },
  { id: 'projects', label: 'Featured Projects', enabled: true },
  { id: 'achievements', label: 'Hackathons & Honors', enabled: true },
  { id: 'skills', label: 'Core Technical Skills', enabled: true },
  { id: 'certifications', label: 'Certifications & MOOCs', enabled: true },
  { id: 'education', label: 'Education', enabled: true },
];

const THEME_OPTIONS = [
  { id: 'light', label: 'Light', bg: 'bg-white', text: 'text-slate-900', sub: 'text-slate-600', card: 'bg-slate-50 border-slate-200', border: 'border-slate-200' },
  { id: 'cream', label: 'Warm', bg: 'bg-[#f8f5ee]', text: 'text-[#1c1917]', sub: 'text-[#57534e]', card: 'bg-[#efeae0] border-[#d6d0c4]', border: 'border-[#d6d0c4]' },
  { id: 'dark', label: 'Dark', bg: 'bg-slate-950', text: 'text-slate-100', sub: 'text-slate-400', card: 'bg-slate-900 border-slate-800', border: 'border-slate-800' },
];

const ACCENT_OPTIONS = [
  { id: 'indigo', label: 'Indigo', swatch: 'bg-indigo-600', text: 'text-indigo-600' },
  { id: 'emerald', label: 'Emerald', swatch: 'bg-emerald-600', text: 'text-emerald-600' },
  { id: 'rose', label: 'Rose', swatch: 'bg-rose-600', text: 'text-rose-600' },
  { id: 'amber', label: 'Amber', swatch: 'bg-amber-600', text: 'text-amber-600' },
  { id: 'slate', label: 'Slate', swatch: 'bg-slate-700', text: 'text-slate-700' },
];

const DEFAULT_CUSTOM = {
  theme: 'light',
  accent: 'indigo',
  customSlug: '',
  customTagline: '',
  customBio: '',
};

export default function PortfolioGenerator() {
  const { user, activities, hasNewActivityForResume, regenerateResume } = useApp();

  const defaultSlug = (
    user?.github
      ? user.github.replace(/https?:\/\/(?:www\.)?github\.com\/?/i, '').replace(/\/$/, '')
      : (user?.name || 'student').toLowerCase().replace(/[^a-z0-9]/g, '')
  ) || 'student';

  const [custom, setCustom] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? { ...DEFAULT_CUSTOM, ...JSON.parse(saved) } : DEFAULT_CUSTOM;
    } catch {
      return DEFAULT_CUSTOM;
    }
  });

  const [sectionsOrder, setSectionsOrder] = useState(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_sections`);
      return saved ? JSON.parse(saved) : DEFAULT_SECTIONS;
    } catch {
      return DEFAULT_SECTIONS;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(custom));
    } catch {}
  }, [custom]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_sections`, JSON.stringify(sectionsOrder));
    } catch {}
  }, [sectionsOrder]);

  const slug = (custom.customSlug || defaultSlug).toLowerCase().replace(/[^a-z0-9-]/g, '') || 'student';
  const publishedUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/u/${slug}`;

  const [isCopied, setIsCopied] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishNotice, setPublishNotice] = useState('');
  const [publishError, setPublishError] = useState('');

  const themeMeta = THEME_OPTIONS.find((t) => t.id === custom.theme) || THEME_OPTIONS[0];
  const accentMeta = ACCENT_OPTIONS.find((a) => a.id === custom.accent) || ACCENT_OPTIONS[0];

  const displayTagline = custom.customTagline.trim() || user.tagline || `${user.course || 'Computer Science'} • ${user.college || ''}`;
  const displayBio = custom.customBio.trim() || user.vision || 'Building fault-tolerant distributed systems and fine-tuning lightweight LLMs for real-time edge workloads.';
  const skillsList = String(user.skills || '').split(/[,\n]/).map((s) => s.trim()).filter(Boolean);

  const handleCopy = () => {
    navigator.clipboard.writeText(publishedUrl);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handlePublish = async () => {
    setIsPublishing(true);
    setPublishNotice('');
    setPublishError('');
    try {
      const res = await api.publishPortfolio(slug, {
        user,
        activities,
        custom,
        sectionsOrder,
      });
      setPublishNotice(`Published live at ${window.location.origin}${res.url}`);
      regenerateResume();
    } catch (err) {
      setPublishError(err?.message || 'Could not publish portfolio. Please sign in and try again.');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleExportPDF = () => {
    document.body.classList.add('printing-portfolio');
    const cleanup = () => {
      document.body.classList.remove('printing-portfolio');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 2500);
  };

  const moveSection = (idx, direction) => {
    const newOrder = [...sectionsOrder];
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= newOrder.length) return;
    const temp = newOrder[idx];
    newOrder[idx] = newOrder[targetIdx];
    newOrder[targetIdx] = temp;
    setSectionsOrder(newOrder);
  };

  const toggleSectionEnable = (id) => {
    setSectionsOrder(sectionsOrder.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)));
  };

  const resetCustomization = () => {
    setCustom(DEFAULT_CUSTOM);
    setSectionsOrder(DEFAULT_SECTIONS);
  };

  const projects = activities.filter((a) => a.type === 'project');
  const hackathons = activities.filter((a) => a.type === 'hackathon');
  const courses = activities.filter((a) => a.type === 'course');

  const renderSection = (id) => {
    switch (id) {
      case 'about':
        return (
          <div key="about" className="text-center space-y-4 pt-4">
            <UserAvatar user={user} className="w-20 h-20 mx-auto" textClassName="text-2xl font-black" />
            <div>
              <h2 className={`text-2xl sm:text-4xl font-extrabold tracking-tight ${themeMeta.text}`}>{user.name}</h2>
              <p className={`text-xs sm:text-sm font-bold mt-1 ${accentMeta.text}`}>{displayTagline}</p>
            </div>
            <p className={`text-xs sm:text-sm font-medium max-w-lg mx-auto leading-relaxed ${themeMeta.sub}`}>
              {displayBio}
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <span className={`p-2 rounded-xl border shadow-xs ${themeMeta.card} ${themeMeta.text}`}>
                <Github className="w-4 h-4" />
              </span>
              <span className={`p-2 rounded-xl border shadow-xs ${themeMeta.card} ${themeMeta.text}`}>
                <Linkedin className="w-4 h-4" />
              </span>
              <span className={`p-2 rounded-xl border shadow-xs ${themeMeta.card} ${themeMeta.text}`}>
                <Mail className="w-4 h-4" />
              </span>
            </div>
          </div>
        );

      case 'projects':
        return (
          <div key="projects" className="space-y-4">
            <div className={`flex items-center gap-2 pb-2 border-b ${themeMeta.border}`}>
              <FolderGit2 className={`w-4 h-4 ${accentMeta.text}`} />
              <h3 className={`text-sm font-bold uppercase tracking-wider ${themeMeta.text}`}>Featured Projects</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {projects.length > 0 ? projects.map((p) => (
                <div key={p.id} className={`p-4 rounded-2xl border space-y-2 transition-all ${themeMeta.card}`}>
                  <div className="flex items-center justify-between">
                    <h4 className={`text-xs font-bold truncate ${themeMeta.text}`}>{p.title}</h4>
                    <ArrowUpRight className={`w-3.5 h-3.5 ${themeMeta.sub}`} />
                  </div>
                  <p className={`text-[11px] font-medium line-clamp-2 leading-relaxed ${themeMeta.sub}`}>{p.description}</p>
                  <div className={`pt-2 flex items-center justify-between text-[10px] font-bold font-mono ${accentMeta.text}`}>
                    <span>{p.subtitle}</span>
                    <span className={themeMeta.sub}>{p.date}</span>
                  </div>
                </div>
              )) : (
                <p className={`text-xs ${themeMeta.sub}`}>Add projects from Activity Feed to display them here.</p>
              )}
            </div>
          </div>
        );

      case 'achievements':
        return (
          <div key="achievements" className="space-y-4">
            <div className={`flex items-center gap-2 pb-2 border-b ${themeMeta.border}`}>
              <Trophy className={`w-4 h-4 ${accentMeta.text}`} />
              <h3 className={`text-sm font-bold uppercase tracking-wider ${themeMeta.text}`}>Hackathons & Accolades</h3>
            </div>
            <div className="space-y-2.5">
              {hackathons.length > 0 ? hackathons.map((h) => (
                <div key={h.id} className={`p-3.5 rounded-2xl border flex items-center justify-between ${themeMeta.card}`}>
                  <div>
                    <h4 className={`text-xs font-bold ${themeMeta.text}`}>{h.title}</h4>
                    <p className={`text-[11px] font-medium ${themeMeta.sub}`}>{h.subtitle}</p>
                  </div>
                  <span className={`text-[10px] font-mono font-semibold ${themeMeta.sub}`}>{h.date}</span>
                </div>
              )) : (
                <p className={`text-xs ${themeMeta.sub}`}>Add hackathons or honors to showcase them here.</p>
              )}
            </div>
          </div>
        );

      case 'skills':
        return (
          <div key="skills" className="space-y-4">
            <div className={`flex items-center gap-2 pb-2 border-b ${themeMeta.border}`}>
              <Code2 className={`w-4 h-4 ${accentMeta.text}`} />
              <h3 className={`text-sm font-bold uppercase tracking-wider ${themeMeta.text}`}>Core Technical Skills</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {skillsList.length > 0 ? skillsList.map((skill) => (
                <span key={skill} className={`px-3 py-1 rounded-full border text-xs font-semibold ${themeMeta.card} ${themeMeta.text}`}>
                  {skill}
                </span>
              )) : (
                <p className={`text-xs ${themeMeta.sub}`}>Add your skills in Profile & Settings.</p>
              )}
            </div>
          </div>
        );

      case 'certifications':
        return (
          <div key="certifications" className="space-y-4">
            <div className={`flex items-center gap-2 pb-2 border-b ${themeMeta.border}`}>
              <Award className={`w-4 h-4 ${accentMeta.text}`} />
              <h3 className={`text-sm font-bold uppercase tracking-wider ${themeMeta.text}`}>Verified Certifications</h3>
            </div>
            <div className="space-y-2">
              {courses.length > 0 ? courses.map((c) => (
                <div key={c.id} className={`p-3 rounded-xl border flex items-center justify-between text-xs ${themeMeta.card}`}>
                  <div>
                    <span className={`font-bold ${themeMeta.text}`}>{c.title}</span>
                    <span className={`font-medium ml-2 ${themeMeta.sub}`}>({c.subtitle})</span>
                  </div>
                  <span className="text-emerald-600 text-[10px] font-bold">Verified</span>
                </div>
              )) : (
                <p className={`text-xs ${themeMeta.sub}`}>Add certifications to list them here.</p>
              )}
            </div>
          </div>
        );

      case 'education':
        return (
          <div key="education" className="space-y-4">
            <div className={`flex items-center gap-2 pb-2 border-b ${themeMeta.border}`}>
              <GraduationCap className={`w-4 h-4 ${accentMeta.text}`} />
              <h3 className={`text-sm font-bold uppercase tracking-wider ${themeMeta.text}`}>Education</h3>
            </div>
            <div className={`p-4 rounded-2xl border ${themeMeta.card}`}>
              <div className={`flex items-center justify-between text-xs font-bold ${themeMeta.text}`}>
                <span>{user.college}</span>
                <span className={themeMeta.sub}>{user.semester}</span>
              </div>
              <p className={`text-xs mt-1 ${themeMeta.sub}`}>
                {user.course}{user.gpa ? ` • ${user.gpa}` : ''}
              </p>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-black tracking-tight">
              One-Click Portfolio Website
            </h1>

            {hasNewActivityForResume ? (
              <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 text-xs font-bold animate-pulse">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-600" />
                <span>New activity available</span>
                <button
                  onClick={() => regenerateResume()}
                  className="ml-1 px-2 py-0.5 rounded-md bg-amber-500 text-white font-extrabold"
                >
                  Update Now
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {/* Global Action CTAs */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 hover:border-slate-400 text-black text-xs font-bold transition-all shadow-xs"
          >
            {isCopied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-700" />}
            <span>{isCopied ? 'Copied URL!' : 'Copy Portfolio Link'}</span>
          </button>

          <button
            onClick={handleExportPDF}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold transition-all shadow-sm active:scale-95"
            title="Export only your portfolio page as a clean printable PDF"
          >
            <Printer className="w-4 h-4 text-white" />
            <span>Export Portfolio PDF</span>
          </button>

          <button
            onClick={handlePublish}
            disabled={isPublishing}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-sky-500 hover:opacity-95 text-white font-bold text-xs shadow-glow-primary transition-all active:scale-95"
          >
            {isPublishing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Globe2 className="w-4 h-4" />}
            <span>{isPublishing ? 'Publishing Site...' : 'Publish & Sync'}</span>
          </button>
        </div>
      </div>

      {/* AI Portfolio & Career Gap Advisor */}
      <CareerAdvisorWidget />

      {publishNotice && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          <span>{publishNotice}</span>
          <a href={`/u/${slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline font-bold">
            Open Live Site <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}
      {publishError && (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          {publishError}
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Controls (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-black flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-indigo-600" />
                Customize Website
              </h3>
              <button
                type="button"
                onClick={resetCustomization}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>

            {/* Domain Slug */}
            <label className="block">
              <span className="text-[11px] font-bold text-slate-700 block mb-1">Custom Subdomain</span>
              <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
                <input
                  type="text"
                  value={custom.customSlug}
                  onChange={(e) => setCustom((prev) => ({ ...prev, customSlug: e.target.value }))}
                  placeholder={defaultSlug}
                  className="w-full bg-transparent px-3 py-2 text-xs font-mono font-bold text-indigo-700 focus:outline-none"
                />
                <span className="pr-3 text-[11px] font-mono text-slate-500">.unipilot.me</span>
              </div>
            </label>

            {/* Theme */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-slate-700 block">Site Theme</span>
              <div className="grid grid-cols-3 gap-1.5">
                {THEME_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCustom((prev) => ({ ...prev, theme: t.id }))}
                    className={`px-2 py-2 rounded-xl border text-[11px] font-semibold transition-all ${
                      custom.theme === t.id
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Accent */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-slate-700 block">Accent Color</span>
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

            {/* Tagline & Bio */}
            <label className="block">
              <span className="text-[11px] font-bold text-slate-700 block mb-1">Hero Tagline</span>
              <input
                type="text"
                value={custom.customTagline}
                onChange={(e) => setCustom((prev) => ({ ...prev, customTagline: e.target.value }))}
                placeholder={user.tagline || 'Student • Developer'}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-[11px] font-bold text-slate-700 block mb-1">About Bio</span>
              <textarea
                rows={3}
                value={custom.customBio}
                onChange={(e) => setCustom((prev) => ({ ...prev, customBio: e.target.value }))}
                placeholder="Write a short introduction for your website..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
              />
            </label>

            {/* Reorder / Toggle Sections */}
            <div className="pt-2 border-t border-slate-200 space-y-2">
              <span className="text-xs font-bold text-black block">Reorder & Toggle Sections</span>

              <div className="space-y-1.5">
                {sectionsOrder.map((sec, idx) => (
                  <div
                    key={sec.id}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSectionEnable(sec.id)}
                      className={`flex items-center gap-1.5 text-left ${sec.enabled ? 'text-black font-semibold' : 'text-slate-400 line-through'}`}
                    >
                      {sec.enabled ? <Eye className="w-3.5 h-3.5 text-indigo-600" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>{sec.label}</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveSection(idx, -1)}
                        disabled={idx === 0}
                        className="px-2 py-0.5 rounded bg-slate-200 hover:bg-slate-300 text-black font-bold disabled:opacity-30"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, 1)}
                        disabled={idx === sectionsOrder.length - 1}
                        className="px-2 py-0.5 rounded bg-slate-200 hover:bg-slate-300 text-black font-bold disabled:opacity-30"
                      >
                        ↓
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Live Portfolio Preview (8 cols) */}
        <div className="lg:col-span-8">
          <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-md">
            <div className="px-4 py-3 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-rose-500/80" />
                <span className="w-3 h-3 rounded-full bg-amber-500/80" />
                <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
              </div>

              <div className="px-4 py-1 rounded-full bg-white text-[11px] font-mono text-slate-800 font-medium border border-slate-200 shadow-2xs max-w-sm truncate flex items-center gap-1.5">
                <span>{publishedUrl}</span>
                <ExternalLink className="w-3 h-3 text-slate-400" />
              </div>

              <div className="text-[10px] text-emerald-800 font-bold px-2 py-0.5 rounded bg-emerald-100 border border-emerald-300">
                PREVIEW
              </div>
            </div>

            <div
              id="portfolio-printable"
              className={`p-6 sm:p-10 space-y-12 max-h-[680px] overflow-y-auto transition-colors ${themeMeta.bg}`}
            >
              {sectionsOrder.filter((s) => s.enabled).map((s) => renderSection(s.id))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
