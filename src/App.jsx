import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { ThemeProvider } from './context/ThemeContext';
import MainLayout from './layouts/MainLayout';
import LandingPage from './pages/LandingPage';
import MarketingLanding from './pages/MarketingLanding';
import Onboarding from './pages/Onboarding';
import Dashboard from './pages/Dashboard';
import CopilotChat from './pages/CopilotChat';
import NotesSolver from './pages/NotesSolver';
import Attendance from './pages/Attendance';
import Planner from './pages/Planner';
import Timetable from './pages/Timetable';
import ActivityFeed from './pages/ActivityFeed';
import AddAchievement from './pages/AddAchievement';
import ImportData from './pages/ImportData';
import ResumeBuilder from './pages/ResumeBuilder';
import PortfolioGenerator from './pages/PortfolioGenerator';
import Reminders from './pages/Reminders';
import ProfileSettings from './pages/ProfileSettings';
import AdminPanel from './pages/AdminPanel';
import PublicPortfolio from './pages/PublicPortfolio';
import PeerBattle from './pages/PeerBattle';
import LiveVC from './pages/LiveVC';
import Analytics from './pages/Analytics';
import LearningWorkspace from './pages/LearningWorkspace';
import HealthMonitor from './pages/HealthMonitor';
import { LearningModeProvider } from './context/LearningModeContext';

function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useApp();
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-darkBg text-slate-700">
        <p className="text-sm font-semibold">Checking session...</p>
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }
  return children;
}

function AdminRoute({ children }) {
  const { isAuthenticated, isAdmin, isLoading } = useApp();
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-darkBg text-slate-700">
        <p className="text-sm font-semibold">Verifying admin access...</p>
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }
  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public & Onboarding Routes */}
      <Route path="/" element={<MarketingLanding />} />
      <Route path="/auth" element={<LandingPage />} />
      <Route path="/reset-password" element={<LandingPage />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/u/:slug" element={<PublicPortfolio />} />
      <Route path="/admin" element={<AdminRoute><AdminPanel /></AdminRoute>} />

      {/* Authenticated Workspace with MainLayout */}
      <Route element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/chat" element={<CopilotChat />} />
        <Route path="/notes" element={<NotesSolver />} />
        <Route path="/attendance" element={<Attendance />} />
        <Route path="/planner" element={<Planner />} />
        <Route path="/learn" element={<LearningWorkspace />} />
        <Route path="/health-monitor" element={<HealthMonitor />} />
        <Route path="/battle" element={<PeerBattle />} />
        <Route path="/live-vc" element={<LiveVC />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/timetable" element={<Timetable />} />
        <Route path="/feed" element={<ActivityFeed />} />
        <Route path="/add-achievement" element={<AddAchievement />} />
        <Route path="/import" element={<ImportData />} />
        <Route path="/resume" element={<ResumeBuilder />} />
        <Route path="/portfolio" element={<PortfolioGenerator />} />
        <Route path="/reminders" element={<Reminders />} />
        <Route path="/profile" element={<ProfileSettings />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LearningModeProvider>
      <AppProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AppProvider>
      </LearningModeProvider>
    </ThemeProvider>
  );
}
