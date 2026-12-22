import React from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  BookOpenCheck, 
  CalendarRange, 
  Sparkles, 
  FileText, 
  Globe2, 
  Bell, 
  UserCircle2, 
  ArrowUpRight,
  RefreshCw,
  HeartPulse,
  ShieldCheck,
  Swords,
  BarChart3,
  Video
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import UserAvatar from './UserAvatar';
import { learningTabs } from '../learningTabs';

export default function Sidebar() {
  const { user, hasNewActivityForResume, isAdmin } = useApp();

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/notes', label: 'Notes & Doubts', icon: BookOpenCheck },
    { to: '/planner', label: 'Smart Planner', icon: CalendarRange },
    { to: '/health-monitor', label: 'Health Monitor', icon: HeartPulse },
    { to: '/feed', label: 'Activity Feed', icon: Sparkles, highlight: true },
    { 
      to: '/resume', 
      label: 'Resume Builder', 
      icon: FileText, 
      syncAlert: hasNewActivityForResume 
    },
    { 
      to: '/portfolio', 
      label: 'Portfolio Website', 
      icon: Globe2, 
      syncAlert: hasNewActivityForResume 
    },
    { to: '/reminders', label: 'Reminders & Alerts', icon: Bell },
    { to: '/profile', label: 'Profile & Settings', icon: UserCircle2 },
  ];

  return (
    <aside className="app-sidebar hidden lg:flex flex-col w-64 bg-white border-r border-slate-200 h-screen sticky top-0 z-40 select-none">
      {/* Brand Header */}
      <div className="p-5 flex items-center justify-between border-b border-slate-100">
        <NavLink to="/dashboard" className="flex items-center gap-3 group">
          <img src="/unipilot-logo.jpg" alt="" className="h-10 w-10 rounded-full object-cover transition-transform group-hover:scale-105" />
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-lg text-black tracking-tight">UniPilot</span>
            </div>
          </div>
        </NavLink>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <div className="px-3 pb-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
          Core Academic
        </div>
        {navItems.slice(0, 4).map((item) => (
          <NavLinkItem key={item.to} item={item} />
        ))}
        <NavLinkItem item={{ to: '/battle', label: 'Peer Battle', icon: Swords, highlight: true }} />
        <NavLinkItem item={{ to: '/live-vc', label: 'Live VC', icon: Video, highlight: true }} />
        <NavLinkItem item={{ to: '/analytics', label: 'Analytics & Ranks', icon: BarChart3 }} />
        {learningTabs.map(([tab, label, icon]) => (
          <NavLinkItem key={tab} item={{ to: `/learn?tab=${tab}`, tab, label, icon }} />
        ))}

        <div className="pt-4 px-3 pb-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center justify-between">
          <span>Career & Profile</span>
          {hasNewActivityForResume && (
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
            </span>
          )}
        </div>
        {navItems.slice(4, 7).map((item) => (
          <NavLinkItem key={item.to} item={item} />
        ))}

        <div className="pt-4 px-3 pb-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
          Preferences
        </div>
        {navItems.slice(7).map((item) => (
          <NavLinkItem key={item.to} item={item} />
        ))}
        {isAdmin && (
          <NavLinkItem item={{ to: '/admin', label: 'Admin Portal', icon: ShieldCheck, highlight: true }} />
        )}
      </nav>

      {/* Sync Status Banner */}
      {hasNewActivityForResume && (
        <div className="mx-3 mb-3 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between animate-pulse font-medium">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-600" />
            <span className="text-[11px] font-bold">New activity logged</span>
          </div>
          <NavLink to="/resume" className="text-[11px] underline font-bold hover:text-amber-950">
            Regenerate
          </NavLink>
        </div>
      )}

      {/* Profile Footer */}
      <div className="profile-footer p-3 border-t border-slate-200 bg-slate-50/80">
        <NavLink 
          to="/profile" 
          className="flex items-center gap-3 p-2 rounded-xl hover:bg-white transition-colors group border border-transparent hover:border-slate-200 shadow-2xs"
        >
          <UserAvatar user={user} className="profile-avatar w-9 h-9" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-black truncate group-hover:text-indigo-600">{user.name}</p>
            <p className="text-[11px] text-slate-600 truncate">{user.college}</p>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition-colors" />
        </NavLink>
      </div>
    </aside>
  );
}

function NavLinkItem({ item }) {
  const Icon = item.icon;
  const location = useLocation();
  const active = item.tab
    ? location.pathname === '/learn' && (new URLSearchParams(location.search).get('tab') || 'loop') === item.tab
    : location.pathname === item.to;
  return (
    <Link
      to={item.to}
      aria-current={active ? 'page' : undefined}
      className={`
        group flex items-center justify-between px-3 py-2.5 rounded-none text-xs font-semibold transition-all duration-200
        ${active
          ? 'sidebar-active text-white font-bold' 
          : 'text-slate-700 hover:text-black hover:bg-slate-100'
        }
      `}
    >
      <div className="flex items-center gap-3 min-w-0">
        <Icon className={`w-4 h-4 shrink-0 transition-colors ${item.highlight ? 'text-indigo-600' : ''}`} />
        <span className="truncate">{item.label}</span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {item.badge && (
          <span className="ticket-tag px-1.5 py-0.2 text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
            {item.badge}
          </span>
        )}
        {item.syncAlert && (
          <span className="ticket-tag px-1.5 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200 flex items-center gap-1">
            <RefreshCw className="w-2.5 h-2.5 animate-spin text-amber-600" />
            Sync
          </span>
        )}
      </div>
    </Link>
  );
}
