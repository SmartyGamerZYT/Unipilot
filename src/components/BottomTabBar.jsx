import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  MessageSquareCode, 
  CheckCircle2, 
  Sparkles, 
  Menu, 
  X,
  BookOpenCheck,
  CalendarRange,
  FileText,
  Globe2,
  Bell,
  UserCircle2,
  Plus,
  GraduationCap
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { learningTabs } from '../learningTabs';

export default function BottomTabBar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const { setQuickAddOpen, hasNewActivityForResume } = useApp();

  const primaryTabs = [
    { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
    { to: '/chat', label: 'Chat', icon: MessageSquareCode },
    { to: '/attendance', label: 'Attendance', icon: CheckCircle2 },
    { to: '/feed', label: 'Feed', icon: Sparkles },
  ];

  const drawerTabs = [
    { to: '/notes', label: 'Notes & Doubts', icon: BookOpenCheck },
    { to: '/planner', label: 'Smart Planner', icon: CalendarRange },
    ...learningTabs.map(([id, label, icon]) => ({ to: `/learn?tab=${id}`, label, icon })),
    { to: '/resume', label: 'Resume Builder', icon: FileText, alert: hasNewActivityForResume },
    { to: '/portfolio', label: 'Portfolio Generator', icon: Globe2, alert: hasNewActivityForResume },
    { to: '/reminders', label: 'Reminders & Alerts', icon: Bell },
    { to: '/profile', label: 'Profile & Settings', icon: UserCircle2 },
  ];

  return (
    <>
      {/* Drawer Overlay for Mobile */}
      {menuOpen && (
        <div 
          className="lg:hidden fixed inset-0 bg-black/40 backdrop-blur-xs z-50 transition-opacity"
          onClick={() => setMenuOpen(false)}
        >
          <div 
            className="mobile-drawer absolute bottom-16 inset-x-0 bg-white border-t border-slate-200 rounded-none p-6 max-h-[75vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <span className="font-bold text-base text-slate-900">More Modules</span>
              <button 
                onClick={() => setMenuOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-4">
              {drawerTabs.map((tab) => {
                const Icon = tab.icon;
                const [path, search] = tab.to.split('?');
                const active = location.pathname === path && (!search || new URLSearchParams(location.search).get('tab') === new URLSearchParams(search).get('tab'));
                return (
                  <Link
                    key={tab.to}
                    to={tab.to}
                    onClick={() => setMenuOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`
                      flex items-center gap-3 p-3 rounded-xl border text-xs font-medium transition-all
                      ${active
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-700 font-semibold' 
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }
                    `}
                  >
                    <Icon className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                    {tab.alert && (
                      <span className="w-2 h-2 rounded-full bg-amber-500 ml-auto animate-pulse"></span>
                    )}
                  </Link>
                );
              })}
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 flex gap-2">
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setQuickAddOpen(true);
                }}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-500 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-sm"
              >
                <Plus className="w-4 h-4" /> Quick Add Activity
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Bottom Bar */}
      <nav className="mobile-nav lg:hidden fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 z-40 px-3 py-2 flex items-center justify-around">
        {primaryTabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) => `
                flex flex-col items-center gap-1 py-1 px-3 rounded-lg text-[10px] font-medium transition-colors
                ${isActive ? 'text-indigo-600 font-bold' : 'text-slate-500 hover:text-slate-800'}
              `}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </NavLink>
          );
        })}

        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-lg text-[10px] font-medium transition-colors relative ${
            menuOpen ? 'text-indigo-600 font-bold' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Menu className="w-5 h-5" />
          <span>More</span>
          {hasNewActivityForResume && (
            <span className="absolute top-1 right-3 w-2 h-2 bg-amber-500 rounded-full"></span>
          )}
        </button>
      </nav>
    </>
  );
}
