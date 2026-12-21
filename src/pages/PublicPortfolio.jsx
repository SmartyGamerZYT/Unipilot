import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowUpRight, Award, Code2, Download, FolderGit2, GraduationCap, Mail, QrCode, Trophy } from 'lucide-react';
import { Github, Linkedin } from '../components/Icons';
import { api } from '../services/api';
import { printResumePdf } from '../utils/resumePdf';
import UserAvatar from '../components/UserAvatar';

const THEME_MAP = {
  light: { bg: 'bg-white', text: 'text-slate-900', sub: 'text-slate-600', card: 'bg-slate-50 border-slate-200', border: 'border-slate-200' },
  cream: { bg: 'bg-[#f8f5ee]', text: 'text-[#1c1917]', sub: 'text-[#57534e]', card: 'bg-[#efeae0] border-[#d6d0c4]', border: 'border-[#d6d0c4]' },
  dark: { bg: 'bg-slate-950', text: 'text-slate-100', sub: 'text-slate-400', card: 'bg-slate-900 border-slate-800', border: 'border-slate-800' },
};

const ACCENT_MAP = {
  indigo: 'text-indigo-600',
  emerald: 'text-emerald-600',
  rose: 'text-rose-600',
  amber: 'text-amber-600',
  slate: 'text-slate-700',
};

export default function PublicPortfolio() {
  const { slug } = useParams();
  const [state, setState] = useState({ loading: true, error: '', data: null });
  const [showQr, setShowQr] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await api.getPublicPortfolio(slug);
        if (active) setState({ loading: false, error: '', data: res?.data || null });
      } catch (err) {
        if (active) setState({ loading: false, error: err?.message || 'Portfolio not found.', data: null });
      }
    };
    load();
    return () => { active = false; };
  }, [slug]);

  if (state.loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-white text-slate-600">
        <p className="text-sm font-semibold">Loading portfolio...</p>
      </main>
    );
  }

  if (state.error || !state.data) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white px-4 text-center text-slate-800">
        <h1 className="text-2xl font-extrabold">Portfolio not found</h1>
        <p className="text-sm text-slate-600">No published portfolio exists at <code>/u/{slug}</code> yet.</p>
        <Link to="/" className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white">Go to UniPilot</Link>
      </main>
    );
  }

  const { user = {}, activities = [], custom = {}, sectionsOrder = [] } = state.data;
  const themeMeta = THEME_MAP[custom.theme] || THEME_MAP.light;
  const accentText = ACCENT_MAP[custom.accent] || ACCENT_MAP.indigo;
  const tagline = custom.customTagline || user.tagline || `${user.course || ''} ${user.college ? `• ${user.college}` : ''}`.trim();
  const bio = custom.customBio || user.vision || '';
  const skillsList = String(user.skills || '').split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
  const projects = activities.filter((a) => a.type === 'project');
  const hackathons = activities.filter((a) => a.type === 'hackathon');
  const courses = activities.filter((a) => a.type === 'course');

  const sections = sectionsOrder.length
    ? sectionsOrder.filter((s) => s.enabled !== false)
    : [{ id: 'about' }, { id: 'projects' }, { id: 'achievements' }, { id: 'skills' }, { id: 'certifications' }, { id: 'education' }];

  const renderSection = (id) => {
    switch (id) {
      case 'about':
        return (
          <section key="about" className="text-center space-y-4 pt-6">
            <UserAvatar user={user} className="w-24 h-24 mx-auto" textClassName="text-3xl font-black" />
            <div>
              <h1 className={`text-3xl sm:text-5xl font-extrabold tracking-tight ${themeMeta.text}`}>{user.name || 'Student'}</h1>
              {tagline && <p className={`text-sm font-bold mt-2 ${accentText}`}>{tagline}</p>}
            </div>
            {bio && <p className={`text-sm max-w-xl mx-auto leading-relaxed ${themeMeta.sub}`}>{bio}</p>}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {user.github && <a href={user.github} target="_blank" rel="noreferrer" className={`p-2.5 rounded-xl border ${themeMeta.card} ${themeMeta.text}`}><Github className="w-4 h-4" /></a>}
              {user.linkedin && <a href={user.linkedin} target="_blank" rel="noreferrer" className={`p-2.5 rounded-xl border ${themeMeta.card} ${themeMeta.text}`}><Linkedin className="w-4 h-4" /></a>}
              {user.email && <a href={`mailto:${user.email}`} className={`p-2.5 rounded-xl border ${themeMeta.card} ${themeMeta.text}`}><Mail className="w-4 h-4" /></a>}
              <button
                type="button"
                onClick={() => printResumePdf(user, activities, { accent: custom.accent })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-black"
              >
                <Download className="w-3.5 h-3.5" /> Download Resume PDF
              </button>
              <button
                type="button"
                onClick={() => setShowQr((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold ${themeMeta.card} ${themeMeta.text}`}
              >
                <QrCode className="w-3.5 h-3.5" /> {showQr ? 'Hide QR' : 'QR Code'}
              </button>
            </div>
            {showQr && (
              <div className="mx-auto mt-3 inline-flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(window.location.href)}`}
                  alt="Portfolio QR Code"
                  className="h-36 w-36 rounded-lg"
                />
                <span className="text-[11px] font-mono text-slate-600">{window.location.href}</span>
              </div>
            )}
          </section>
        );
      case 'projects':
        if (!projects.length) return null;
        return (
          <section key="projects" className="space-y-4">
            <div className={`flex items-center gap-2 pb-2 border-b ${themeMeta.border}`}>
              <FolderGit2 className={`w-4 h-4 ${accentText}`} />
              <h2 className={`text-sm font-bold uppercase tracking-wider ${themeMeta.text}`}>Featured Projects</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {projects.map((p, i) => (
                <article key={p.id || i} className={`p-5 rounded-2xl border space-y-2 ${themeMeta.card}`}>
                  <div className="flex items-center justify-between">
                    <h3 className={`text-sm font-bold ${themeMeta.text}`}>{p.title}</h3>
                    <ArrowUpRight className={`w-4 h-4 ${themeMeta.sub}`} />
                  </div>
                  {p.description && <p className={`text-xs leading-relaxed ${themeMeta.sub}`}>{p.description}</p>}
                  <div className={`pt-2 flex items-center justify-between text-[11px] font-mono font-bold ${accentText}`}>
                    <span>{p.subtitle}</span>
                    <span className={themeMeta.sub}>{p.date}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      case 'achievements':
        if (!hackathons.length) return null;
        return (
          <section key="achievements" className="space-y-4">
            <div className={`flex items-center gap-2 pb-2 border-b ${themeMeta.border}`}>
              <Trophy className={`w-4 h-4 ${accentText}`} />
              <h2 className={`text-sm font-bold uppercase tracking-wider ${themeMeta.text}`}>Hackathons & Honors</h2>
            </div>
            <div className="space-y-2.5">
              {hackathons.map((h, i) => (
                <div key={h.id || i} className={`p-4 rounded-2xl border flex items-center justify-between ${themeMeta.card}`}>
                  <div>
                    <h3 className={`text-sm font-bold ${themeMeta.text}`}>{h.title}</h3>
                    <p className={`text-xs ${themeMeta.sub}`}>{h.subtitle}</p>
                  </div>
                  <span className={`text-xs font-mono ${themeMeta.sub}`}>{h.date}</span>
                </div>
              ))}
            </div>
          </section>
        );
      case 'skills':
        if (!skillsList.length) return null;
        return (
          <section key="skills" className="space-y-4">
            <div className={`flex items-center gap-2 pb-2 border-b ${themeMeta.border}`}>
              <Code2 className={`w-4 h-4 ${accentText}`} />
              <h2 className={`text-sm font-bold uppercase tracking-wider ${themeMeta.text}`}>Core Technical Skills</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {skillsList.map((skill) => (
                <span key={skill} className={`px-3 py-1 rounded-full border text-xs font-semibold ${themeMeta.card} ${themeMeta.text}`}>{skill}</span>
              ))}
            </div>
          </section>
        );
      case 'certifications':
        if (!courses.length) return null;
        return (
          <section key="certifications" className="space-y-4">
            <div className={`flex items-center gap-2 pb-2 border-b ${themeMeta.border}`}>
              <Award className={`w-4 h-4 ${accentText}`} />
              <h2 className={`text-sm font-bold uppercase tracking-wider ${themeMeta.text}`}>Certifications</h2>
            </div>
            <div className="space-y-2">
              {courses.map((c, i) => (
                <div key={c.id || i} className={`p-3.5 rounded-xl border flex items-center justify-between text-xs ${themeMeta.card}`}>
                  <div>
                    <span className={`font-bold ${themeMeta.text}`}>{c.title}</span>
                    {c.subtitle && <span className={`ml-2 ${themeMeta.sub}`}>({c.subtitle})</span>}
                  </div>
                  <span className="text-emerald-600 font-bold">Verified</span>
                </div>
              ))}
            </div>
          </section>
        );
      case 'education':
        if (!user.college && !user.course) return null;
        return (
          <section key="education" className="space-y-4">
            <div className={`flex items-center gap-2 pb-2 border-b ${themeMeta.border}`}>
              <GraduationCap className={`w-4 h-4 ${accentText}`} />
              <h2 className={`text-sm font-bold uppercase tracking-wider ${themeMeta.text}`}>Education</h2>
            </div>
            <div className={`p-4 rounded-2xl border ${themeMeta.card}`}>
              <div className={`flex items-center justify-between text-sm font-bold ${themeMeta.text}`}>
                <span>{user.college}</span>
                <span className={themeMeta.sub}>{user.semester}</span>
              </div>
              <p className={`text-xs mt-1 ${themeMeta.sub}`}>{user.course}{user.gpa ? ` • ${user.gpa}` : ''}</p>
            </div>
          </section>
        );
      default:
        return null;
    }
  };

  return (
    <main className={`min-h-screen px-6 py-12 ${themeMeta.bg}`}>
      <div className="mx-auto max-w-4xl space-y-12">
        {sections.map((s) => renderSection(s.id))}
        <footer className={`pt-8 border-t text-center text-xs ${themeMeta.border} ${themeMeta.sub}`}>
          Built with <Link to="/" className="font-bold underline">UniPilot</Link>
        </footer>
      </div>
    </main>
  );
}
