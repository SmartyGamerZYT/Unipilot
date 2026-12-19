import React from 'react';
import { ArrowRight, ArrowUpRight, BookOpenCheck, CalendarDays, CheckCircle2, Compass, GraduationCap, Sparkles, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import ThemeToggle from '../components/ThemeToggle';

const features = [
  { icon: CalendarDays, title: 'A plan that adapts', text: 'Turn classes, deadlines, and exam dates into a realistic weekly plan.' },
  { icon: BookOpenCheck, title: 'Study from your own notes', text: 'Build summaries, flashcards, and quizzes around your course material.' },
  { icon: Target, title: 'Make your next move clear', text: 'See where your skills meet real roles and what to learn next.' },
];

export default function MarketingLanding() {
  return (
    <main className="marketing-page min-h-screen">
      <header className="marketing-header mx-auto flex max-w-7xl items-center justify-between gap-6 px-6 py-4 lg:px-10">
        <Link to="/" className="flex items-center gap-3" aria-label="UniPilot home">
          <img src="/unipilot-logo.jpg" alt="" className="h-12 w-12 rounded-full object-cover" />
          <span className="text-lg font-bold tracking-tight">UniPilot</span>
        </Link>
        <nav className="hidden items-center gap-8 text-sm md:flex">
          <a href="#features">How it works</a><a href="#features">Study tools</a><a href="#career">Career map</a>
        </nav>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link to="/auth" className="marketing-button hidden sm:inline-flex">Sign in <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </header>

      <section className="marketing-hero mx-auto grid max-w-7xl items-center gap-10 px-6 py-14 lg:grid-cols-2 lg:px-10 lg:py-20">
        <div className="max-w-2xl">
          <p className="mb-6 flex items-center gap-2 text-sm font-semibold tracking-wide text-emerald-900"><span className="h-2 w-2 rounded-full bg-lime-600"/> A clearer route through college</p>
          <h1 className="marketing-title">Your next step,<br/> <em>in focus.</em></h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600">UniPilot brings your timetable, notes, attendance, and career goals into one calm place—so you can see what matters today and what to build next.</p>
          <div className="mt-8 flex flex-wrap items-center gap-5">
            <Link to="/auth" className="marketing-button px-6 py-4">Start your journey <ArrowRight className="h-4 w-4"/></Link>
            <a href="#features" className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-900">Explore the tools <ArrowUpRight className="h-4 w-4"/></a>
          </div>
          <div className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-xs font-medium text-slate-600">
            {['Plan around your real week','Learn from your own notes','Grow a skills-based resume'].map((item)=><span key={item} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-800"/>{item}</span>)}
          </div>
        </div>

        <div className="marketing-visual relative mx-auto flex min-h-[390px] w-full max-w-[560px] items-center justify-center">
          <div className="marketing-orbit marketing-orbit-one"/><div className="marketing-orbit marketing-orbit-two"/>
          <div className="marketing-halo"/>
          <div className="marketing-preview-card">
            <div className="flex items-center justify-between"><span className="rounded-lg bg-lime-100 p-2 text-emerald-950"><GraduationCap className="h-5 w-5"/></span><span className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-500">Your week, simplified</span></div>
            <h2 className="mt-8 text-3xl font-semibold leading-tight">A good plan<br/>starts here.</h2>
            <div className="mt-8 flex items-center justify-between border-t border-stone-200 pt-5 text-sm text-slate-500"><span>One step at a time</span><span className="rounded-full bg-emerald-900 p-2 text-white"><ArrowRight className="h-4 w-4"/></span></div>
          </div>
          <div className="marketing-note marketing-note-top"><span className="rounded-xl bg-lime-100 p-2 text-emerald-900"><Sparkles className="h-4 w-4"/></span><span><strong>48-hour sprint</strong><small>Focus on what counts</small></span></div>
          <div className="marketing-note marketing-note-bottom"><span className="rounded-xl bg-stone-100 p-2 text-emerald-900"><Compass className="h-4 w-4"/></span><span><strong>Skills in focus</strong><small>See your next opportunity</small></span></div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-7xl px-6 py-12 lg:px-10">
        <div className="mb-7 max-w-xl"><p className="text-xs font-bold uppercase tracking-[.16em] text-emerald-900">One place to move forward</p><h2 className="mt-3 text-3xl font-semibold tracking-tight">Built for the week you actually have.</h2></div>
        <div className="grid gap-4 md:grid-cols-3">{features.map(({icon:Icon,title,text})=><article key={title} className="marketing-feature"><span><Icon className="h-5 w-5"/></span><h3>{title}</h3><p>{text}</p></article>)}</div>
      </section>

      <section id="career" className="mx-auto max-w-7xl px-6 pb-14 pt-4 lg:px-10">
        <div className="marketing-career-card"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-emerald-900">Your syllabus to your next role</p><h2 className="mt-3 text-2xl font-semibold">Connect what you learn with what teams need.</h2></div><Link to="/auth" className="marketing-button">Create your account <ArrowRight className="h-4 w-4"/></Link></div>
      </section>
      <footer className="mx-auto max-w-7xl border-t border-stone-200 px-6 py-6 text-xs text-slate-500 lg:px-10">UniPilot · A calmer way to plan, learn, and grow.</footer>
    </main>
  );
}
