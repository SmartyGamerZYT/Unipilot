import { workspaceStorage } from '../services/workspaceStorage';
import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { useNavigate } from 'react-router-dom';
import { 
  Calendar as CalendarIcon, 
  List, 
  Sparkles, 
  CheckCircle2, 
  Clock, 
  BookOpen, 
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Plus,
  Pencil,
  Trash2,
  X
} from 'lucide-react';
import { StudyDistributionChart } from '../components/VisualCharts';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const startOfWeek = (date) => {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  result.setDate(result.getDate() - ((result.getDay() + 6) % 7));
  return result;
};
const addDays = (date, count) => {
  const result = new Date(date);
  result.setDate(result.getDate() + count);
  return result;
};
const formatCalendarDate = (date, options) => new Intl.DateTimeFormat(undefined, options).format(date);
const localDateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const parseLocalDate = (value) => {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
};
const matchesDate = (item, date) => {
  if (item.dateKey) return item.dateKey === localDateKey(date);
  const currentWeek = startOfWeek(new Date());
  return localDateKey(startOfWeek(date)) === localDateKey(currentWeek) && item.day === WEEKDAYS[(date.getDay() + 6) % 7];
};

export default function Planner() {
  const { quizResults } = useApp();
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState('calendar'); // 'calendar' | 'list'
  const [calendarSpan, setCalendarSpan] = useState('week'); // 'week' | 'month'
  const [calendarDate, setCalendarDate] = useState(() => new Date());
  const [topics, setTopics] = useState('');
  const [planningMode, setPlanningMode] = useState('days');
  const [startDate, setStartDate] = useState(() => localDateKey(new Date()));
  const [duration, setDuration] = useState(7);
  const [endDate, setEndDate] = useState(() => localDateKey(addDays(new Date(), 6)));
  const [planMessage, setPlanMessage] = useState('');
  const [panicMode, setPanicMode] = useState(false);
  const [examSubject, setExamSubject] = useState('');
  const [hoursToExam, setHoursToExam] = useState(48);
  const [panicMessage, setPanicMessage] = useState('');
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [taskForm, setTaskForm] = useState({ title: '', subject: '', type: 'Study Block', day: 'Mon', time: '4:00 PM - 5:00 PM', priority: 'This Week', reason: '' });

  const [studyPlan, setStudyPlan] = useState([
    {
      id: 'plan-1',
      title: 'Distributed Systems: Raft Leader Election State Machine',
      type: 'Study Block',
      subject: 'CS 301',
      date: 'Today, 4:00 PM - 5:30 PM',
      day: 'Mon',
      priority: 'Urgent',
      completed: false,
      reason: 'Midterm scheduled in 6 days'
    },
    {
      id: 'plan-2',
      title: 'DBMS: B+ Tree Range Queries & Page Splitting implementation',
      type: 'Assignment',
      subject: 'CS 305',
      date: 'Tomorrow, 2:00 PM - 4:00 PM',
      day: 'Tue',
      priority: 'Urgent',
      completed: false,
      reason: 'Homework 3 due Thursday'
    },
    {
      id: 'plan-3',
      title: 'AI: Review Attention Mechanism & Multi-Head Projections',
      type: 'Flashcards',
      subject: 'CS 312',
      date: 'Wednesday, 6:00 PM - 7:00 PM',
      day: 'Wed',
      priority: 'This Week',
      completed: true,
      reason: 'Spaced repetition cadence'
    },
    {
      id: 'plan-4',
      title: 'Computer Networks: TCP Tahoe vs Reno Congestion Window analysis',
      type: 'Study Block',
      subject: 'CS 318',
      date: 'Thursday, 3:00 PM - 5:00 PM',
      day: 'Thu',
      priority: 'This Week',
      completed: false,
      reason: 'Lab evaluation'
    },
    {
      id: 'plan-5',
      title: 'Midterm II: Distributed Operating Systems',
      type: 'Exam',
      subject: 'CS 301',
      date: 'Friday, 10:00 AM - 12:00 PM',
      day: 'Fri',
      priority: 'Urgent',
      completed: false,
      reason: 'Official Examination'
    },
    {
      id: 'plan-6',
      title: 'Hackathon Submission Polish & Demo recording',
      type: 'Extracurricular',
      subject: 'HackMIT',
      date: 'Saturday, 11:00 AM',
      day: 'Sat',
      priority: 'Later',
      completed: false,
      reason: 'Resume sync milestone'
    }
  ]);

  useEffect(() => {
    try {
      const savedPlan = JSON.parse(workspaceStorage.getItem('unipilot_study_plan') || 'null');
      const projects = JSON.parse(workspaceStorage.getItem('unipilot_gap_projects') || '[]');
      if (savedPlan) setStudyPlan([...savedPlan, ...projects.filter((project) => !savedPlan.some((item) => item.id === project.id))]);
      else if (projects.length) setStudyPlan((prev) => [...prev, ...projects.filter((project) => !prev.some((item) => item.id === project.id))]);
    } catch {}
    const syncProjects = () => {
      try {
        const projects = JSON.parse(workspaceStorage.getItem('unipilot_gap_projects') || '[]');
        setStudyPlan((prev) => [...prev, ...projects.filter((project) => !prev.some((item) => item.id === project.id))]);
      } catch {}
    };
    window.addEventListener('unipilot-planner-updated', syncProjects);
    return () => window.removeEventListener('unipilot-planner-updated', syncProjects);
  }, []);

  useEffect(() => {
    if (!panicMode) try { workspaceStorage.setItem('unipilot_study_plan', JSON.stringify(studyPlan)); } catch {}
  }, [studyPlan, panicMode]);

  const activatePanicMode = () => {
    let docs = [];
    let savedCards = null;
    try {
      docs = JSON.parse(workspaceStorage.getItem('unipilot_notes_docs') || '[]');
      savedCards = JSON.parse(workspaceStorage.getItem('unipilot_notes_flashcards') || 'null');
    } catch {}
    const subject = examSubject.trim() || docs[0]?.subject || '';
    try { workspaceStorage.setItem('unipilot_pre_panic_plan', JSON.stringify(studyPlan)); } catch {}
    setExamSubject(subject);
    const matchingDocs = docs.filter((doc) => doc.syllabusText && (!subject || `${doc.subject} ${doc.title}`.toLowerCase().includes(subject.toLowerCase())));
    const cardsMatch = Array.isArray(savedCards) || (savedCards?.cards?.length && (!subject || `${savedCards.subject} ${savedCards.docTitle}`.toLowerCase().includes(subject.toLowerCase())));
    const cards = Array.isArray(savedCards) ? savedCards : (cardsMatch ? savedCards.cards : []);
    const missed = quizResults.flatMap((result) => result.missedQuestions || []).filter((item) => !subject || `${item.subject} ${item.docTitle}`.toLowerCase().includes(subject.toLowerCase()));
    if (!matchingDocs.length && !missed.length) {
      setPanicMessage('Add a syllabus in Notes or finish a quiz first. Panic Mode needs your course material and missed questions to make a focused plan.');
      setPanicMode(false);
      return;
    }
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const topic = matchingDocs[0]?.title || subject || 'Exam review';
    const focusBlocks = [];
    if (cards.length) focusBlocks.push({ title: `High-yield flashcards: ${topic}`, reason: `${Math.min(cards.length, 12)} saved cards from your notes`, type: 'Flashcards' });
    if (missed.length) focusBlocks.push({ title: `Weak-spot drill: ${missed.slice(0, 2).map((item) => item.question).join(' · ')}`, reason: `${missed.length} missed quiz question${missed.length === 1 ? '' : 's'} to revisit`, type: 'Study Block' });
    else focusBlocks.push({ title: `80/20 syllabus review: ${topic}`, reason: 'Review extracted syllabus headings and test recall', type: 'Study Block' });
    if (focusBlocks.length < 3 && matchingDocs[0]?.syllabusText) {
      const sections = matchingDocs[0].syllabusText.split(/[\n.!?]/).map((line) => line.trim()).filter((line) => line.length > 15).slice(0, 2);
      if (sections.length) focusBlocks.push({ title: `Rapid recall: ${sections[0].slice(0, 90)}`, reason: 'High-yield material pulled from your uploaded syllabus', type: 'Study Block' });
    }
    const count = Math.max(1, Math.min(3, focusBlocks.length));
    const blocks = focusBlocks.slice(0, count).map((block, index) => ({
      id: `panic-${Date.now()}-${index}`, ...block, subject: subject || topic,
      date: `${['Today', 'Tomorrow', 'Day 2'][index]}, ${index === 0 ? 'Now' : `${Math.max(1, Math.round(hoursToExam / 3))}h sprint`}`,
      day: days[(new Date().getDay() + 6 + index) % 7], priority: 'Urgent', completed: false,
      dateKey: localDateKey(addDays(new Date(), index)),
    }));
    setStudyPlan(blocks);
    setPanicMode(true);
    setPanicMessage(`Plan narrowed to ${blocks.length} high-yield sessions for ${hoursToExam} hours. Unrelated tasks are temporarily hidden; your saved plan remains available after you leave Panic Mode.`);
  };

  const exitPanicMode = () => {
    setPanicMode(false);
    try {
      const saved = JSON.parse(workspaceStorage.getItem('unipilot_pre_panic_plan') || 'null');
      if (saved) setStudyPlan(saved);
    } catch {}
    setPanicMessage('Panic Mode ended. Restored your saved planner.');
  };

  const toggleTask = (id) => {
    setStudyPlan(prev => prev.map(p => p.id === id ? { ...p, completed: !p.completed } : p));
  };

  const openTaskForm = (task = null) => {
    setEditingTaskId(task?.id || null);
    setTaskForm(task ? {
      title: task.title || '', subject: task.subject || '', type: task.type || 'Study Block',
      day: task.day || 'Mon',
      time: task.date?.includes(',') ? task.date.split(',').slice(1).join(',').trim() : (task.date || ''),
      priority: task.priority || 'This Week', reason: task.reason || '',
      dateKey: task.dateKey || localDateKey(addDays(startOfWeek(calendarDate), WEEKDAYS.indexOf(task.day))),
    } : { title: '', subject: '', type: 'Study Block', day: 'Mon', dateKey: localDateKey(startOfWeek(calendarDate)), time: '4:00 PM - 5:00 PM', priority: 'This Week', reason: '' });
    setTaskDialogOpen(true);
  };

  const saveTask = (event) => {
    event.preventDefault();
    const date = parseLocalDate(taskForm.dateKey);
    const day = WEEKDAYS[(date.getDay() + 6) % 7];
    const task = { ...taskForm, day, title: taskForm.title.trim(), subject: taskForm.subject.trim(), reason: taskForm.reason.trim(), date: `${formatCalendarDate(date, { weekday: 'long' })}, ${taskForm.time.trim() || 'No time set'}` };
    if (editingTaskId) setStudyPlan((prev) => prev.map((item) => item.id === editingTaskId ? { ...item, ...task } : item));
    else setStudyPlan((prev) => [...prev, { ...task, id: `task-${Date.now()}`, completed: false }]);
    setTaskDialogOpen(false);
  };

  const deleteTask = () => {
    if (!editingTaskId) return;
    setStudyPlan((prev) => prev.filter((item) => item.id !== editingTaskId));
    setTaskDialogOpen(false);
  };

  const handleGeneratePlan = (event) => {
    event.preventDefault();
    const entries = topics.split(/[\n,]+/).map((topic) => topic.trim()).filter(Boolean);
    const first = parseLocalDate(startDate);
    const last = parseLocalDate(endDate);
    const dayCount = planningMode === 'days' ? Number(duration) : Math.round((Date.UTC(last.getFullYear(), last.getMonth(), last.getDate()) - Date.UTC(first.getFullYear(), first.getMonth(), first.getDate())) / 86400000) + 1;
    if (!entries.length || !startDate || !Number.isInteger(dayCount) || dayCount < 1 || dayCount > 365) {
      setPlanMessage('Enter topics and a valid period of 1 to 365 days.');
      return;
    }
    const stamp = Date.now();
    const blocks = Array.from({ length: dayCount }, (_, index) => {
      const date = addDays(first, index);
      const from = Math.floor(index * entries.length / dayCount);
      const to = Math.floor((index + 1) * entries.length / dayCount);
      const assigned = entries.slice(from, to);
      const review = !assigned.length;
      const topic = review ? entries[Math.min(from, entries.length - 1)] : assigned.join(', ');
      return {
        id: `study-${stamp}-${index}`, title: `${review ? 'Review and practice' : 'Study'}: ${topic}`,
        subject: topic, type: 'Study Block', dateKey: localDateKey(date),
        date: formatCalendarDate(date, { weekday: 'long', month: 'short', day: 'numeric' }),
        day: WEEKDAYS[(date.getDay() + 6) % 7], priority: 'This Week', completed: false,
        reason: review ? 'Practice and recall' : 'Scheduled study',
      };
    });
    setStudyPlan((previous) => [...previous, ...blocks]);
    setCalendarDate(first);
    setViewMode('calendar');
    setPlanMessage(`Added ${blocks.length} study sessions to your calendar.`);
  };

  const weekStart = startOfWeek(calendarDate);
  const weekDays = WEEKDAYS.map((day, index) => ({ day, date: addDays(weekStart, index) }));
  const monthStart = new Date(calendarDate.getFullYear(), calendarDate.getMonth(), 1);
  const monthEnd = new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 0);
  const monthGridStart = addDays(monthStart, -monthStart.getDay());
  const monthGridEnd = addDays(monthEnd, 6 - monthEnd.getDay());
  const monthDays = Array.from({ length: Math.round((monthGridEnd - monthGridStart) / 86400000) + 1 }, (_, index) => addDays(monthGridStart, index));
  const changeCalendar = (direction) => setCalendarDate((date) => calendarSpan === 'week'
    ? addDays(date, direction * 7)
    : new Date(date.getFullYear(), date.getMonth() + direction, 1));
  const calendarHeading = calendarSpan === 'week'
    ? `${formatCalendarDate(weekDays[0].date, { month: 'long', day: 'numeric' })} – ${formatCalendarDate(weekDays[6].date, { month: 'long', day: 'numeric', year: 'numeric' })}`
    : formatCalendarDate(calendarDate, { month: 'long', year: 'numeric' });
  const taskCard = (item, compact = false) => (
    <div key={item.id} className={`rounded-xl border p-2.5 transition-all ${item.completed ? 'bg-darkBg/40 border-darkBorder opacity-60' : item.type === 'Exam' ? 'bg-rose-950/10 border-rose-300' : 'bg-darkBg border-darkBorder/80 hover:border-lime-600'}`}>
      <div className="mb-1 flex items-center justify-between gap-1">
        <span className={`truncate text-[9px] font-bold uppercase ${item.type === 'Exam' ? 'text-rose-700' : 'text-slate-700'}`}>{item.type}</span>
        <button type="button" aria-label={`Edit ${item.title}`} onClick={() => openTaskForm(item)} className="rounded p-1 text-slate-500 transition hover:bg-lime-100 hover:text-black"><Pencil className="h-3 w-3" /></button>
      </div>
      <button type="button" onClick={() => toggleTask(item.id)} className="w-full text-left">
        <h4 className={`text-xs font-semibold line-clamp-2 ${item.completed ? 'line-through text-slate-500' : 'text-black'}`}>{item.title}</h4>
        {!compact && <span className="text-[10px] text-slate-600 block mt-1">{item.date.includes(',') ? item.date.split(',').slice(1).join(',').trim() : item.date}</span>}
      </button>
    </div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-black tracking-tight">Smart Academic Planner</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={() => openTaskForm()} className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-ink/85">
            <Plus className="h-4 w-4" /> Add task
          </button>
          {/* Calendar vs List toggle */}
          <div className="flex rounded-xl bg-darkCard border border-darkBorder p-1">
            <button
              onClick={() => setViewMode('calendar')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'calendar' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>Calendar</span>
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'list' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>List View</span>
            </button>
          </div>

          <button
            onClick={() => document.getElementById('study-plan-form')?.scrollIntoView({ behavior: 'smooth' })}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-ink text-white font-semibold text-xs transition-all"
          >
            <Sparkles className="w-4 h-4" /> Create study plan
          </button>
        </div>
      </div>

      <form id="study-plan-form" onSubmit={handleGeneratePlan} className="rounded-2xl border border-darkBorder bg-darkCard p-4 sm:p-5 space-y-4">
        <h2 className="text-base font-bold text-black">Create study plan</h2>
        <label className="block text-sm font-semibold text-black">Topics
          <textarea required rows={3} value={topics} onChange={(event) => setTopics(event.target.value)} placeholder="Enter one topic per line" className="mt-1 w-full rounded-lg border border-darkBorder bg-white p-3 text-sm text-black" />
        </label>
        <div className="flex flex-wrap items-end gap-3 text-sm text-black">
          <label className="space-y-1">Plan by<select value={planningMode} onChange={(event) => setPlanningMode(event.target.value)} className="block rounded-lg border border-darkBorder bg-white px-3 py-2"><option value="days">Number of days</option><option value="range">Date range</option></select></label>
          <label className="space-y-1">Start date<input required type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="block rounded-lg border border-darkBorder bg-white px-3 py-2" /></label>
          {planningMode === 'days' ? <label className="space-y-1">Days<input required type="number" min="1" max="365" value={duration} onChange={(event) => setDuration(event.target.value)} className="block w-24 rounded-lg border border-darkBorder bg-white px-3 py-2" /></label> : <label className="space-y-1">End date<input required type="date" min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} className="block rounded-lg border border-darkBorder bg-white px-3 py-2" /></label>}
          <button type="submit" className="rounded-lg bg-ink px-4 py-2.5 font-semibold text-white">Add to calendar</button>
        </div>
        {planMessage && <p role="status" className="text-sm text-slate-700">{planMessage}</p>}
      </form>

      <section className="rounded-2xl border border-lime-700/20 bg-lime-50 p-4 sm:p-5 space-y-3" aria-labelledby="panic-mode-title">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 id="panic-mode-title" className="text-sm font-bold text-black">48-hour Exam Panic Mode</h2></div>
          {panicMode ? <button onClick={exitPanicMode} className="rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs font-semibold text-black">Restore saved plan</button> : <button onClick={activatePanicMode} className="rounded-lg bg-ink px-3 py-2 text-xs font-semibold text-white hover:bg-ink/90 transition-colors">Build exam sprint</button>}
        </div>
        {!panicMode && <div className="flex flex-wrap gap-2"><input value={examSubject} onChange={(event) => setExamSubject(event.target.value)} placeholder="Course or subject" aria-label="Exam subject" className="min-w-40 rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs"/><label className="flex items-center gap-2 rounded-lg border border-darkBorder bg-white px-3 py-2 text-xs text-slate-700">Hours to exam<input type="number" min="1" max="48" value={hoursToExam} onChange={(event) => setHoursToExam(Math.max(1, Math.min(48, Number(event.target.value) || 48)))} className="w-12 bg-transparent text-right font-semibold text-black"/></label><button type="button" onClick={() => navigate('/notes')} className="rounded-lg px-3 py-2 text-xs font-semibold text-emerald-900 underline">Open Notes</button></div>}
        {panicMessage && <p role="status" className="text-xs text-slate-700">{panicMessage}</p>}
      </section>

      {/* Visual Diagram: Study Focus & Task Completion Distribution */}
      <StudyDistributionChart studyPlan={studyPlan} />

      {/* Week / Month Toggle if in Calendar mode */}
      {viewMode === 'calendar' && (
        <div className="flex items-center justify-between bg-darkCard/60 border border-darkBorder p-3 rounded-2xl">
          <div className="flex items-center gap-2">
            <button type="button" aria-label={calendarSpan === 'week' ? 'Previous week' : 'Previous month'} onClick={() => changeCalendar(-1)} className="p-1.5 rounded-lg bg-darkBg text-slate-600 hover:text-black">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs sm:text-sm font-bold text-black" aria-live="polite">{calendarHeading}</span>
            <button type="button" aria-label={calendarSpan === 'week' ? 'Next week' : 'Next month'} onClick={() => changeCalendar(1)} className="p-1.5 rounded-lg bg-darkBg text-slate-600 hover:text-black">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={() => setCalendarSpan('week')}
              className={`px-3 py-1 rounded-lg font-semibold ${
                calendarSpan === 'week' ? 'bg-lime-100 text-black' : 'text-slate-600'
              }`}
            >
              Week View
            </button>
            <button
              onClick={() => setCalendarSpan('month')}
              className={`px-3 py-1 rounded-lg font-semibold ${
                calendarSpan === 'month' ? 'bg-lime-100 text-black' : 'text-slate-600'
              }`}
            >
              Month View
            </button>
          </div>
        </div>
      )}

      {/* Calendar View (Desktop grid / Day lanes) */}
      {viewMode === 'calendar' ? calendarSpan === 'week' ? (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map(({ day, date }) => {
            const dayItems = studyPlan.filter((item) => matchesDate(item, date));
            return <section key={day} className="min-h-[280px] p-3 rounded-2xl bg-darkCard/70 border border-darkBorder flex flex-col gap-2">
              <div className="pb-2 border-b border-darkBorder flex items-center justify-between"><span className="text-xs font-extrabold text-black">{day}, {formatCalendarDate(date, { day: 'numeric', month: 'short' })}</span><span className="text-[10px] text-slate-600">{dayItems.length} blocks</span></div>
              <div className="space-y-2 flex-1 overflow-y-auto">{dayItems.length ? dayItems.map((item) => taskCard(item)) : <div className="h-full flex items-center justify-center text-[11px] text-slate-600">No study blocks</div>}</div>
            </section>;
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-darkBorder bg-darkCard/60 p-2 sm:p-3">
          <div className="min-w-[680px] grid grid-cols-7 gap-1.5">
            {MONTH_WEEKDAYS.map((day) => <div key={day} className="p-2 text-center text-xs font-bold text-slate-600">{day}</div>)}
            {monthDays.map((date) => {
              const inMonth = date.getMonth() === calendarDate.getMonth();
              const dayItems = inMonth ? studyPlan.filter((item) => matchesDate(item, date)) : [];
              return <div key={date.toISOString()} className={`min-h-28 rounded-xl border p-2 ${inMonth ? 'border-darkBorder bg-white/60' : 'border-transparent bg-transparent opacity-40'}`}>
                <div className="mb-1 flex items-center justify-between"><span className={`text-xs font-semibold ${inMonth ? 'text-black' : 'text-slate-500'}`}>{date.getDate()}</span>{dayItems.length > 0 && <span className="text-[9px] text-slate-500">{dayItems.length}</span>}</div>
                <div className="space-y-1">{dayItems.map((item) => taskCard(item, true))}</div>
              </div>;
            })}
          </div>
        </div>
      ) : (
        /* List View (Ideal for mobile or consolidated task checklist) */
        <div className="p-5 rounded-3xl bg-darkCard/80 border border-darkBorder space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-darkBorder text-xs text-slate-400">
            <span>Click any block to mark complete or review reason</span>
            <span>{studyPlan.filter(p => p.completed).length} of {studyPlan.length} completed</span>
          </div>

          <div className="space-y-2.5">
            {studyPlan.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl bg-darkBg/60 border border-darkBorder flex items-center justify-between gap-3 hover:border-slate-700 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    onClick={() => toggleTask(item.id)}
                    className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-colors shrink-0 ${
                      item.completed 
                        ? 'bg-emerald-500 border-emerald-500 text-white' 
                        : 'border-slate-600 hover:border-indigo-400'
                    }`}
                  >
                    {item.completed && <CheckCircle2 className="w-4 h-4" />}
                  </button>

                  <div className="min-w-0">
                    <h4 className={`text-xs sm:text-sm font-semibold truncate ${item.completed ? 'line-through text-slate-500' : 'text-slate-200'}`}>
                      {item.title}
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      {item.subject} • {item.date} • <span className="text-indigo-400">Reason: {item.reason}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    item.priority === 'Urgent'
                      ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                      : item.priority === 'This Week'
                        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                        : 'bg-slate-800 text-slate-300'
                  }`}>
                    {item.priority}
                  </span>
                  <button type="button" onClick={() => openTaskForm(item)} aria-label={`Edit ${item.title}`} className="rounded-lg p-2 text-slate-600 transition hover:bg-lime-100 hover:text-black"><Pencil className="h-4 w-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {taskDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setTaskDialogOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="planner-task-dialog-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-darkBorder bg-white p-5 shadow-2xl sm:p-6">
            <div className="mb-5 flex items-center justify-between"><h2 id="planner-task-dialog-title" className="text-lg font-bold text-black">{editingTaskId ? 'Edit task' : 'Add task'}</h2><button type="button" onClick={() => setTaskDialogOpen(false)} aria-label="Close" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"><X className="h-4 w-4" /></button></div>
            <form onSubmit={saveTask} className="space-y-4">
              <label className="block text-xs font-semibold text-slate-700">Task title<input required maxLength={140} value={taskForm.title} onChange={(event) => setTaskForm({ ...taskForm, title: event.target.value })} className="mt-1.5 w-full rounded-lg border border-darkBorder bg-white px-3 py-2.5 text-sm font-normal text-black" placeholder="e.g. Review database indexes" /></label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-slate-700">Subject<input value={taskForm.subject} onChange={(event) => setTaskForm({ ...taskForm, subject: event.target.value })} className="mt-1.5 w-full rounded-lg border border-darkBorder bg-white px-3 py-2.5 text-sm font-normal text-black" placeholder="Course or project" /></label>
                <label className="block text-xs font-semibold text-slate-700">Task type<select value={taskForm.type} onChange={(event) => setTaskForm({ ...taskForm, type: event.target.value })} className="mt-1.5 w-full rounded-lg border border-darkBorder bg-white px-3 py-2.5 text-sm font-normal text-black">{['Study Block', 'Assignment', 'Flashcards', 'Exam', 'Extracurricular', 'Project'].map((type) => <option key={type}>{type}</option>)}</select></label>
                <label className="block text-xs font-semibold text-slate-700">Date<input required type="date" value={taskForm.dateKey} onChange={(event) => setTaskForm({ ...taskForm, dateKey: event.target.value })} className="mt-1.5 w-full rounded-lg border border-darkBorder bg-white px-3 py-2.5 text-sm font-normal text-black" /></label>
                <label className="block text-xs font-semibold text-slate-700">Time<input value={taskForm.time} onChange={(event) => setTaskForm({ ...taskForm, time: event.target.value })} className="mt-1.5 w-full rounded-lg border border-darkBorder bg-white px-3 py-2.5 text-sm font-normal text-black" placeholder="4:00 PM - 5:00 PM" /></label>
                <label className="block text-xs font-semibold text-slate-700">Priority<select value={taskForm.priority} onChange={(event) => setTaskForm({ ...taskForm, priority: event.target.value })} className="mt-1.5 w-full rounded-lg border border-darkBorder bg-white px-3 py-2.5 text-sm font-normal text-black">{['Urgent', 'This Week', 'Later'].map((priority) => <option key={priority}>{priority}</option>)}</select></label>
                <label className="block text-xs font-semibold text-slate-700">Reason<input value={taskForm.reason} onChange={(event) => setTaskForm({ ...taskForm, reason: event.target.value })} className="mt-1.5 w-full rounded-lg border border-darkBorder bg-white px-3 py-2.5 text-sm font-normal text-black" placeholder="Optional note" /></label>
              </div>
              <div className="flex items-center justify-between border-t border-darkBorder pt-4">
                {editingTaskId ? <button type="button" onClick={deleteTask} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" />Delete</button> : <span />}
                <div className="flex gap-2"><button type="button" onClick={() => setTaskDialogOpen(false)} className="rounded-lg border border-darkBorder px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Cancel</button><button type="submit" className="rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-white hover:bg-ink/85">{editingTaskId ? 'Save changes' : 'Add task'}</button></div>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
