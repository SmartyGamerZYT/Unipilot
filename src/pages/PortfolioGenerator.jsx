import React, { useState, useEffect } from 'react';
import { 
  Globe2, 
  Sparkles, 
  ExternalLink, 
  Copy, 
  Check, 
  RefreshCw, 
  ArrowUpRight, 
  SlidersHorizontal, 
  Layers, 
  Mail, 
  Trophy, 
  Award, 
  Code2, 
  FolderGit2,
  Printer,
  Download
} from 'lucide-react';
import { Github, Linkedin } from '../components/Icons';
import { useApp } from '../context/AppContext';
import CareerAdvisorWidget from '../components/CareerAdvisorWidget';
import UserAvatar from '../components/UserAvatar';

export default function PortfolioGenerator() {
  const { user, activities, hasNewActivityForResume, regenerateResume, lastResumeSync } = useApp();

  const userSlug = (user?.name || 'student').toLowerCase().replace(/[^a-z0-9]/g, '') || 'student';
  const [publishedUrl, setPublishedUrl] = useState(`https://${user?.github ? user.github.replace(/https?:\/\/(?:www\.)?github\.com\/?/i, '').replace(/\/$/, '') : userSlug}.unipilot.me`);
  const [isCopied, setIsCopied] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isPublished, setIsPublished] = useState(false);

  useEffect(() => {
    const slug = (user?.name || 'student').toLowerCase().replace(/[^a-z0-9]/g, '') || 'student';
    const handle = user?.github ? user.github.replace(/https?:\/\/(?:www\.)?github\.com\/?/i, '').replace(/\/$/, '') : slug;
    setPublishedUrl(`https://${handle || slug}.unipilot.me`);
  }, [user?.name, user?.github]);

  // Section visibility and order
  const [sectionsOrder, setSectionsOrder] = useState([
    { id: 'about', label: 'About & Bio', enabled: true },
    { id: 'projects', label: 'Featured Projects', enabled: true },
    { id: 'achievements', label: 'Hackathons & Honors', enabled: true },
    { id: 'skills', label: 'Core Technical Skills', enabled: true },
    { id: 'certifications', label: 'Certifications & MOOCs', enabled: true },
    { id: 'education', label: 'Education', enabled: true },
  ]);

  const handleCopy = () => {
    navigator.clipboard.writeText(publishedUrl);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handlePublish = () => {
    setIsPublishing(true);
    setTimeout(() => {
      setIsPublishing(false);
      setIsPublished(true);
      regenerateResume();
    }, 800);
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
    setSectionsOrder(sectionsOrder.map(s => s.id === id ? { ...s, enabled: !s.enabled } : s));
  };

  const projects = activities.filter(a => a.type === 'project');
  const hackathons = activities.filter(a => a.type === 'hackathon');
  const courses = activities.filter(a => a.type === 'course');

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-black tracking-tight">
              One-Click Portfolio Website
            </h1>

            {/* Living Sync Badge */}
            {hasNewActivityForResume ? (
              <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 text-xs font-bold animate-pulse">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-600" />
                <span> New activity available</span>
                <button
                  onClick={() => regenerateResume()}
                  className="ml-1 px-2 py-0.5 rounded-md bg-amber-500 text-white font-extrabold"
                >
                  Update Now
                </button>
              </div>
            ) : (
              <span className="text-xs text-emerald-700 font-bold flex items-center gap-1 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-300">
                <Check className="w-3.5 h-3.5 text-emerald-600" /> Live Synced ({lastResumeSync})
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-700 font-medium mt-1">
            Auto-generated responsive developer portfolio hosted on a unique personalized domain.
          </p>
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

      {/* Main Grid: Controls Left (4 cols), Live Mobile/Desktop View Right (8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Controls (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-black">
              Hosted Domain & Controls
            </h3>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-indigo-700 truncate">{publishedUrl}</span>
              <span
                className="p-1 text-slate-400 cursor-not-allowed"
                title="Preview only — portfolio is not yet deployed to an external domain"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </span>
            </div>

            <div className="pt-2 border-t border-slate-200 space-y-2">
              <span className="text-xs font-bold text-black block">Reorder / Customize Sections</span>
              <p className="text-[11px] text-slate-600 font-medium">
                Arrange the visual hierarchy of your public portfolio:
              </p>

              <div className="space-y-1.5">
                {sectionsOrder.map((sec, idx) => (
                  <div
                    key={sec.id}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                  >
                    <span className={sec.enabled ? 'text-black font-semibold' : 'text-slate-400 line-through'}>
                      {sec.label}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => moveSection(idx, -1)}
                        disabled={idx === 0}
                        className="px-2 py-0.5 rounded bg-slate-200 hover:bg-slate-300 text-black font-bold disabled:opacity-30"
                      >
                        ↑
                      </button>
                      <button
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
          {/* Simulated Browser Frame */}
          <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-md">
            {/* Browser Top Bar */}
            <div className="px-4 py-3 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-rose-500/80" />
                <span className="w-3 h-3 rounded-full bg-amber-500/80" />
                <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
              </div>

              <div className="px-4 py-1 rounded-full bg-white text-[11px] font-mono text-slate-800 font-medium border border-slate-200 shadow-2xs max-w-sm truncate">
                {publishedUrl}
              </div>

              <div className="text-[10px] text-emerald-800 font-bold px-2 py-0.5 rounded bg-emerald-100 border border-emerald-300">
                LIVE
              </div>
            </div>

            {/* Generated Portfolio Content inside iframe mockup - TARGET PRINT CONTAINER */}
            <div id="portfolio-printable" className="p-6 sm:p-10 space-y-12 bg-white text-slate-900 max-h-[600px] overflow-y-auto">
              {/* Hero / About */}
              <div className="text-center space-y-4 pt-4">
                <UserAvatar user={user} className="w-20 h-20 mx-auto" textClassName="text-2xl font-black" />
                <div>
                  <h2 className="text-2xl sm:text-4xl font-extrabold text-black tracking-tight">{user.name}</h2>
                  <p className="text-xs sm:text-sm text-indigo-700 font-bold mt-1">{user.tagline}</p>
                </div>
                <p className="text-xs sm:text-sm text-slate-700 font-medium max-w-lg mx-auto leading-relaxed">
                  Building fault-tolerant distributed systems and fine-tuning lightweight LLMs for real-time edge workloads.
                </p>

                <div className="flex items-center justify-center gap-3 pt-2">
                  <span className="p-2 rounded-xl bg-slate-100 border border-slate-300 text-slate-800 hover:text-black shadow-xs">
                    <Github className="w-4 h-4" />
                  </span>
                  <span className="p-2 rounded-xl bg-slate-100 border border-slate-300 text-slate-800 hover:text-black shadow-xs">
                    <Linkedin className="w-4 h-4" />
                  </span>
                  <span className="p-2 rounded-xl bg-slate-100 border border-slate-300 text-slate-800 hover:text-black shadow-xs">
                    <Mail className="w-4 h-4" />
                  </span>
                </div>
              </div>

              {/* Projects Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                  <FolderGit2 className="w-4 h-4 text-indigo-600" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-black">Featured Projects</h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {projects.map((p) => (
                    <div key={p.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 hover:border-indigo-500/50 transition-all">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-black truncate">{p.title}</h4>
                        <ArrowUpRight className="w-3.5 h-3.5 text-slate-600" />
                      </div>
                      <p className="text-[11px] text-slate-700 font-medium line-clamp-2 leading-relaxed">{p.description}</p>
                      <div className="pt-2 flex items-center justify-between text-[10px] text-indigo-800 font-bold font-mono">
                        <span>{p.subtitle}</span>
                        <span className="text-slate-600">{p.date}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Hackathons & Achievements */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                  <Trophy className="w-4 h-4 text-amber-600" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-black">Hackathons & Accolades</h3>
                </div>

                <div className="space-y-2.5">
                  {hackathons.map((h) => (
                    <div key={h.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                      <div>
                        <h4 className="text-xs font-bold text-black">{h.title}</h4>
                        <p className="text-[11px] text-slate-700 font-medium">{h.subtitle}</p>
                      </div>
                      <span className="text-[10px] text-slate-600 font-mono font-semibold">{h.date}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Certifications */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                  <Award className="w-4 h-4 text-sky-600" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-black">Verified Certifications</h3>
                </div>

                <div className="space-y-2">
                  {courses.map((c) => (
                    <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-black">{c.title}</span>
                        <span className="text-slate-600 font-medium ml-2">({c.subtitle})</span>
                      </div>
                      <span className="text-emerald-700 text-[10px] font-bold"> Verified</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Footer */}
              <div className="text-center pt-8 border-t border-slate-200 text-[11px] text-slate-600 font-medium">
                Generated autonomously via <strong className="text-indigo-700 font-bold">UniPilot</strong> • Last published {lastResumeSync}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
