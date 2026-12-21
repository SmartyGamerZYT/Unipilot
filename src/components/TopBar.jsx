import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Bell, 
  Plus, 
  Search, 
  Sparkles, 
  RefreshCw, 
  ExternalLink,
  ChevronDown
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import ThemeToggle from './ThemeToggle';
import { useLearningMode } from '../context/LearningModeContext';

export default function TopBar() {
  const navigate = useNavigate();
  const { mode, setMode } = useLearningMode();
  const { 
    user, 
    notifications, 
    markAllNotificationsRead, 
    hasNewActivityForResume, 
    regenerateResume, 
    setQuickAddOpen 
  } = useApp();

  const [showNotifications, setShowNotifications] = useState(false);
  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <header className="app-topbar sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-3 lg:px-8 flex items-center justify-between gap-2">
      {/* Search / Copilot Input trigger */}
      <div className="hidden md:flex items-center gap-3 flex-1 max-w-md">
        <div 
          onClick={() => navigate('/chat')}
          className="global-search w-full flex items-center gap-2.5 px-3.5 py-2 rounded-none bg-slate-800 border border-slate-700 text-xs text-slate-400 cursor-pointer transition-all group"
        >
          <Sparkles className="w-4 h-4 text-indigo-600 group-hover:text-indigo-500 transition-colors" />
          <span className="truncate">Ask UniPilot anything... (e.g. &ldquo;Can I bunk today?&rdquo;)</span>
          <kbd className="ticket-tag hidden sm:inline-block ml-auto px-1.5 py-0.5 bg-white text-slate-500 font-mono border border-slate-200">
            Ctrl K
          </kbd>
        </div>
      </div>

      {/* Right Controls */}
      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        {/* Living Sync Badge (Cross-Cutting Feature #15) */}
        {hasNewActivityForResume ? (
          <button
            onClick={() => {
              regenerateResume();
              navigate('/resume');
            }}
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold hover:bg-amber-100 transition-all animate-pulse"
            title="New Activity Feed entries are ready to incorporate"
          >
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-600" />
            <span className="hidden md:inline">New activity available —</span>
            <span>Regenerate</span>
          </button>
        ) : null}

        <div role="group" aria-label="Study mode" className="flex items-center rounded-xl border border-darkBorder p-0.5">
          {['learning', 'revision'].map((value) => <button key={value} type="button" aria-pressed={mode === value}
            onClick={() => setMode(value)}
            className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition sm:px-3 ${mode === value ? 'bg-ink text-white' : 'text-black hover:bg-lime-100'}`}>
            {value === 'learning' ? 'Learning' : 'Revision'}
          </button>)}
        </div>

        {/* Notifications Popover */}
        <div className="relative">
          <button
            onClick={() => {
              setShowNotifications(!showNotifications);
              if (!showNotifications) markAllNotificationsRead();
            }}
            className="topbar-control p-2 rounded-none bg-slate-800 border border-slate-700 text-slate-300 hover:text-white font-extrabold transition-colors relative"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center animate-bounce">
                {unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-slate-200 shadow-xl p-4 z-50 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="font-bold text-sm text-black font-extrabold">Notifications & Alerts</span>
                <span className="text-[11px] text-indigo-600 hover:underline cursor-pointer" onClick={() => navigate('/reminders')}>
                  View all in Reminders
                </span>
              </div>
              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto pt-1">
                {notifications.map((n) => (
                  <div key={n.id} className="py-3 flex items-start gap-3">
                    <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                      n.type === 'warning' ? 'bg-amber-400' : n.type === 'urgent' ? 'bg-rose-500' : 'bg-sky-500'
                    }`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-black font-bold">{n.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{n.desc}</p>
                      <span className="text-[10px] text-slate-400 mt-1 block">{n.time}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Quick Add Button */}
        <button
          onClick={() => setQuickAddOpen(true)}
          aria-label="Quick add"
          className="quick-add flex items-center gap-1.5 px-3.5 py-2 rounded-none bg-rose-500 text-white font-semibold text-xs transition-all active:scale-95"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span className="hidden sm:inline">Quick Add</span>
        </button>
        <ThemeToggle />
      </div>
    </header>
  );
}
