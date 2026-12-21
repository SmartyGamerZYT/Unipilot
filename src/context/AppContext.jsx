import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';
import { authClient, getNeonAuthToken, isGoogleAdminSession } from '../lib/authClient';
import defaultProfile from '../assets/default-profile.webp';

const AppContext = createContext();

export const DEFAULT_ATTENDANCE = [
  { id: 'cs301', name: 'Distributed Systems', code: 'CS 301', attended: 34, held: 40, required: 75, faculty: 'Prof. Chen' },
  { id: 'cs305', name: 'Database Management', code: 'CS 305', attended: 25, held: 35, required: 75, faculty: 'Prof. Miller' },
  { id: 'cs312', name: 'AI & Neural Nets', code: 'CS 312', attended: 36, held: 38, required: 75, faculty: 'Dr. Vaswani' },
  { id: 'cs318', name: 'Computer Networks', code: 'CS 318', attended: 29, held: 32, required: 75, faculty: 'Dr. Tanenbaum' },
];

export const DEFAULT_ASSIGNMENTS = [
  { id: 1, title: 'Raft Consensus Protocol Implementation', subject: 'CS 301 - Distributed Systems', dueDate: 'Tomorrow, 11:59 PM', priority: 'Urgent', status: 'In progress' },
  { id: 2, title: 'B-Tree Indexing Optimization Benchmark', subject: 'CS 305 - Database Systems', dueDate: 'In 3 days', priority: 'Medium', status: 'In progress' },
  { id: 3, title: 'Backprop Neural Net from Scratch', subject: 'CS 312 - AI & Neural Nets', dueDate: 'In 5 days', priority: 'Medium', status: 'Submitted' },
];

const EMPTY_TIMETABLE = { Monday: [], Tuesday: [], Wednesday: [], Thursday: [], Friday: [] };
const userStorageKey = (id) => `unipilot_user_${id}`;
const timetableStorageKey = (id) => `unipilot_timetable_${id}`;
const normalizeGpa = (value) => {
  const cleaned = String(value ?? '').replace(/â€”|—/g, '').trim();
  if (!cleaned) return '';
  return /^\d+(\.\d+)?$/.test(cleaned) ? `${cleaned} CGPA` : cleaned;
};

function toClientUser(profile) {
  let profileExtra = {};
  try { profileExtra = typeof profile.profile_extra === 'string' ? JSON.parse(profile.profile_extra || '{}') : (profile.profile_extra || {}); } catch { profileExtra = {}; }
  let cleanName = (profile.name || '').trim();
  if (cleanName === 'Local UniPilot Student' || !cleanName) {
    try {
      const saved = JSON.parse(localStorage.getItem('unipilot_local_user') || '{}');
      if (saved.name && saved.name !== 'Local UniPilot Student') {
        cleanName = saved.name;
      } else {
        cleanName = 'Student';
      }
    } catch (e) {
      cleanName = 'Student';
    }
  }

  const isRealAvatar = (value) => typeof value === 'string' && value.length > 0
    && !value.includes('default-profile')
    && !value.includes('photo-1534528741775-53994a69daeb');
  let cachedAvatar = '';
  try {
    const cachedUser = JSON.parse(localStorage.getItem('unipilot_local_user') || '{}');
    const sameAccount = (!profile.id || !cachedUser.id || profile.id === cachedUser.id)
      || (profile.email && profile.email === cachedUser.email);
    if (sameAccount && isRealAvatar(cachedUser.avatar)) cachedAvatar = cachedUser.avatar;
  } catch {}
  const cleanAvatar = [profile.avatar, profileExtra.avatar, cachedAvatar].find(isRealAvatar) || '';

  return {
    id: profile.id,
    name: cleanName,
    email: profile.email,
    college: profile.college || 'SIWS College',
    course: profile.course || 'Computer Science & Engineering',
    semester: profile.semester || 'Semester 1',
    gpa: normalizeGpa(profileExtra.gpa ?? profile.cgpa),
    github: profile.github || '',
    linkedin: profile.linkedin || '',
    ...profileExtra,
    tagline: `${profile.course || 'Computer Science'} • ${profile.college || 'SIWS College'}`,
    avatar: cleanAvatar
  };
}

export function AppProvider({ children }) {
  const [activities, setActivities] = useState([]);
  const [attendance, setAttendance] = useState(() => {
    try {
      const saved = localStorage.getItem('unipilot_attendance');
      return saved ? JSON.parse(saved) : DEFAULT_ATTENDANCE;
    } catch (e) {
      return DEFAULT_ATTENDANCE;
    }
  });
  const [assignments, setAssignments] = useState(() => {
    try {
      const saved = localStorage.getItem('unipilot_assignments');
      return saved ? JSON.parse(saved) : DEFAULT_ASSIGNMENTS;
    } catch (e) {
      return DEFAULT_ASSIGNMENTS;
    }
  });

  const [adminViewingStudent, setAdminViewingStudentState] = useState(() => {
    try {
      const saved = sessionStorage.getItem('unipilot_admin_viewing_student');
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  });

  const [isAdmin, setIsAdmin] = useState(false);

  const setAdminViewingStudent = (student) => {
    setAdminViewingStudentState(student);
    if (student) {
      try {
        sessionStorage.setItem('unipilot_admin_viewing_student', JSON.stringify(student));
        if (Array.isArray(student.subjects) && student.subjects.length > 0) {
          setAttendance(student.subjects);
        }
      } catch (e) {}
    } else {
      sessionStorage.removeItem('unipilot_admin_viewing_student');
    }
  };

  const clearAdminViewingStudent = () => {
    setAdminViewingStudentState(null);
    try {
      sessionStorage.removeItem('unipilot_admin_viewing_student');
      const saved = localStorage.getItem('unipilot_attendance');
      setAttendance(saved ? JSON.parse(saved) : DEFAULT_ATTENDANCE);
    } catch (e) {}
  };
  const [hasNewActivityForResume, setHasNewActivityForResume] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddDefaultType, setQuickAddDefaultType] = useState('hackathon');
  const [compiledResume, setCompiledResume] = useState(null);
  const [compiledPortfolio, setCompiledPortfolio] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(() => !!localStorage.getItem('unipilot_local_mode'));

  // Quiz results tracking
  const [quizResults, setQuizResults] = useState(() => {
    try {
      const saved = localStorage.getItem('unipilot_quiz_results');
      return saved ? JSON.parse(saved) : [];
    } catch (e) { return []; }
  });

  const [notifications, setNotifications] = useState([
    { id: 1, title: 'DBMS Attendance Alert', desc: 'Current: 71.4%. Below 75% cutoff â€” attend class today.', type: 'warning', time: '10m ago', read: false },
    { id: 2, title: 'Upcoming Deadline', desc: 'Raft Log Compaction is due tomorrow at 11:59 PM.', type: 'urgent', time: '1h ago', read: false },
    { id: 3, title: 'GitHub Sync Complete', desc: 'Repositories synced and verified with ATS bullet points.', type: 'info', time: '3h ago', read: true }
  ]);

  // Stored active user or fallback template
  const [user, setUser] = useState(() => {
    const localUser = localStorage.getItem('unipilot_local_user');
    if (localUser) {
      try {
        const savedUser = JSON.parse(localUser);
        return { ...savedUser, gpa: normalizeGpa(savedUser.gpa) };
      } catch (e) {}
    }
    const activeUserId = localStorage.getItem('unipilot_active_user_id');
    const saved = activeUserId && localStorage.getItem(userStorageKey(activeUserId));
    if (saved) {
      try {
        const savedUser = JSON.parse(saved);
        return { ...savedUser, gpa: normalizeGpa(savedUser.gpa) };
      } catch (e) {}
    }
    return {
      name: 'Student',
      tagline: 'Undergrad â€¢ Engineering & Applied Science',
      college: 'University Campus',
      course: 'Computer Science & Engineering',
      semester: 'Semester 1',
      gpa: '8.00 / 10.0',
      github: '',
      linkedin: '',
      email: 'student@university.edu',
      avatar: ''
    };
  });

  // Timetable state stored dynamically per user
  const [timetable, setTimetable] = useState(() => {
    const localTimetable = localStorage.getItem('unipilot_local_timetable');
    if (localTimetable) {
      try { return JSON.parse(localTimetable); } catch (e) {}
    }
    const activeUserId = localStorage.getItem('unipilot_active_user_id');
    const saved = activeUserId && localStorage.getItem(timetableStorageKey(activeUserId));
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return {
      Monday: [],
      Tuesday: [],
      Wednesday: [],
      Thursday: [],
      Friday: []
    };
  });

  const loadUserData = async () => setIsLoading(false);

  const loadStudentData = async () => {
    try {
      const [backendAtt, backendAct] = await Promise.all([
        api.getAttendance().catch(() => null),
        api.getActivities().catch(() => null),
      ]);
      if (backendAtt && Array.isArray(backendAtt) && backendAtt.length > 0) {
        setAttendance(backendAtt);
      }
      if (backendAct && Array.isArray(backendAct) && backendAct.length > 0) {
        setActivities(backendAct);
      }
    } catch (e) {}
  };

  const syncFromNeonSession = async () => {
    try {
      const sessionRes = await authClient.getSession();
      const sessionUser = sessionRes?.data?.user;
      if (!sessionUser) return null;

      const token = await getNeonAuthToken();
      if (!token) return null;

      localStorage.setItem('unipilot_token', token);
      localStorage.setItem('unipilot_local_mode', 'student');

      const profile = await api.getProfile();
      if (!profile) return null;

      const clientUser = toClientUser({
        ...profile,
        name: profile.name || sessionUser.name,
        email: profile.email || sessionUser.email,
        avatar: profile.avatar || sessionUser.image || '',
      });
      const verifiedGoogleAdmin = Boolean(profile.is_admin) && await isGoogleAdminSession(sessionUser);
      setIsAdmin(verifiedGoogleAdmin);
      if (verifiedGoogleAdmin) {
        sessionStorage.setItem('admin_token', token);
      } else {
        sessionStorage.removeItem('admin_token');
      }

      setUser(clientUser);
      localStorage.setItem('unipilot_local_user', JSON.stringify(clientUser));
      setIsAuthenticated(true);
      await loadStudentData();
      return { user: clientUser, isAdmin: verifiedGoogleAdmin };
    } catch (e) {
      console.warn('Neon Auth session sync failed:', e?.message || e);
      return null;
    }
  };

  useEffect(() => {
    const initAuth = async () => {
      // 1. Prefer active Neon Auth (Better Auth) session, including Google OAuth callbacks
      const synced = await syncFromNeonSession();
      if (synced) {
        setIsLoading(false);
        return;
      }

      // 2. Fall back to existing backend JWT if present
      const token = localStorage.getItem('unipilot_token');
      if (token) {
        try {
          const profile = await api.getProfile();
          if (profile) {
            const clientUser = toClientUser(profile);
            setUser(clientUser);
            setIsAdmin(false);
            sessionStorage.removeItem('admin_token');
            localStorage.setItem('unipilot_local_user', JSON.stringify(clientUser));
            setIsAuthenticated(true);
            await loadStudentData();
          }
        } catch (e) {
          console.warn('Session check failed or offline:', e.message);
        }
      }
      setIsLoading(false);
    };
    initAuth();
  }, []);

  const registerUser = async (name, email, password, extraProfile = {}, schedule = EMPTY_TIMETABLE) => {
    let clientUser = null;
    const signUpRes = await authClient.signUp.email({ name, email, password });
    if (signUpRes?.error) {
      throw new Error(signUpRes.error.message || 'Registration failed.');
    }

    const token = await getNeonAuthToken();
    if (token) {
      localStorage.setItem('unipilot_token', token);
    }
    localStorage.setItem('unipilot_local_mode', 'student');

    const profile = await api.getProfile().catch(() => signUpRes?.data?.user || { name, email });
    clientUser = toClientUser(profile);
    setIsAdmin(false);
    sessionStorage.removeItem('admin_token');

    if (extraProfile.college || extraProfile.course || extraProfile.semester || extraProfile.profile_extra) {
      try {
        const updated = await api.updateProfile({
          college: extraProfile.college || clientUser.college,
          course: extraProfile.course || clientUser.course,
          semester: extraProfile.semester || clientUser.semester,
          cgpa: Number.parseFloat(String(extraProfile.gpa || clientUser.gpa)) || undefined,
          github: extraProfile.github || clientUser.github,
          linkedin: extraProfile.linkedin || clientUser.linkedin,
          avatar: extraProfile.avatar || clientUser.avatar,
          profile_extra: JSON.stringify(extraProfile.profile_extra || {}),
        });
        clientUser = toClientUser(updated);
      } catch (err) {
        console.warn('Could not update extra profile fields:', err);
      }
    }

    localStorage.setItem('unipilot_local_user', JSON.stringify(clientUser));
    if (schedule && Object.values(schedule).flat().length > 0) {
      localStorage.setItem('unipilot_local_timetable', JSON.stringify(schedule));
      setTimetable(schedule);
    }
    setUser(clientUser);
    setIsAuthenticated(true);
    await loadStudentData();
    return clientUser;
  };

  const loginUser = async (email, password) => {
    const signInRes = await authClient.signIn.email({ email, password });
    if (signInRes?.error) {
      throw new Error(signInRes.error.message || 'Invalid email or password.');
    }

    const synced = await syncFromNeonSession();
    if (synced?.user) {
      return synced.user;
    }

    // Fallback if Neon Auth token exchange is temporarily unavailable
    const fallbackUser = toClientUser(signInRes?.data?.user || { email, name: email.split('@')[0] });
    setUser(fallbackUser);
    setIsAdmin(false);
    sessionStorage.removeItem('admin_token');
    localStorage.setItem('unipilot_local_mode', 'student');
    localStorage.setItem('unipilot_local_user', JSON.stringify(fallbackUser));
    setIsAuthenticated(true);
    return fallbackUser;
  };

  const signInWithGoogle = async (callbackPath = '/dashboard') => {
    const callbackURL = `${window.location.origin}${callbackPath}`;
    const res = await authClient.signIn.social({
      provider: 'google',
      callbackURL,
    });
    if (res?.error) {
      throw new Error(res.error.message || 'Could not start Google sign-in.');
    }
    return res;
  };

  const requestPasswordReset = async (email) => {
    const redirectTo = `${window.location.origin}/reset-password`;
    const res = await authClient.requestPasswordReset({
      email,
      redirectTo,
    });
    if (res?.error) {
      throw new Error(res.error.message || 'Could not send password reset email.');
    }
    return res;
  };

  const resetPassword = async (newPassword, token) => {
    const res = await authClient.resetPassword({
      newPassword,
      token,
    });
    if (res?.error) {
      throw new Error(res.error.message || 'Could not reset password.');
    }
    return res;
  };

  const startStudent = (profile, schedule = EMPTY_TIMETABLE) => {
    const localUser = {
      id: 'local-student',
      name: profile.name || 'Student',
      email: '',
      college: profile.college,
      course: profile.course,
      age: profile.age,
      semester: profile.semester,
      gpa: '',
      github: '',
      linkedin: '',
      tagline: `${profile.course} â€¢ ${profile.college}`,
      avatar: ''
    };
    localStorage.setItem('unipilot_local_mode', 'student');
    localStorage.setItem('unipilot_local_user', JSON.stringify(localUser));
    localStorage.setItem('unipilot_local_timetable', JSON.stringify(schedule));
    setUser(localUser);
    setTimetable(schedule);
    setIsAuthenticated(true);
  };

  const startAdmin = () => {
    if (!isAdmin) return false;
    return true;
  };

  const logoutUser = async () => {
    try {
      await authClient.signOut();
    } catch (e) {}
    localStorage.removeItem('unipilot_token');
    localStorage.removeItem('unipilot_local_mode');
    localStorage.removeItem('unipilot_local_user');
    localStorage.removeItem('unipilot_local_timetable');
    sessionStorage.removeItem('admin_token');
    sessionStorage.removeItem('unipilot_admin_viewing_student');
    setIsAdmin(false);
    setIsAuthenticated(false);
    setUser({
      name: 'Student',
      tagline: 'Undergrad â€¢ Engineering & Applied Science',
      college: 'University Campus',
      course: 'Computer Science & Engineering',
      semester: 'Semester 1',
      gpa: '8.00 / 10.0',
      github: '',
      linkedin: '',
      instagram: '',
      email: 'student@university.edu',
      avatar: ''
    });
    setAttendance([]);
    setActivities([]);
    setTimetable({ Monday: [], Tuesday: [], Wednesday: [], Thursday: [], Friday: [] });
  };

  const addActivity = async (item) => {
    // Optimistic UI update
    const tempId = `act-${Date.now()}`;
    const newEntry = { ...item, id: tempId, verified: true };
    setActivities(prev => [newEntry, ...prev]);
    setHasNewActivityForResume(true);

    try {
      const saved = await api.addActivity(item);
      if (saved && saved.id) {
        setActivities(prev => prev.map(a => a.id === tempId ? saved : a));
      }
    } catch (e) {
      console.warn('Could not persist activity to backend:', e);
    }
  };

  const deleteActivity = async (id) => {
    setActivities(prev => prev.filter(a => a.id !== id));
    setHasNewActivityForResume(true);
    try {
      await api.deleteActivity(id);
    } catch (e) {
      console.warn('Could not delete activity on backend:', e);
    }
  };

  const regenerateResume = async () => {
    setHasNewActivityForResume(false);
    try {
      const [res, port] = await Promise.all([
        api.compileResume(),
        api.compilePortfolio()
      ]);
      if (res) setCompiledResume(res);
      if (port) setCompiledPortfolio(port);
    } catch (e) {
      console.warn('Could not recompile resume via API:', e);
    }
  };

  const updateAttendance = async (id, attendedChange, heldChange) => {
    // Only administrators can add or modify attendance records
    if (!isAdmin) {
      console.warn('Students have view-only access to attendance.');
      return;
    }

    setAttendance(prev => {
      const updated = prev.map(sub => {
        if (sub.id === id) {
          const a = Math.max(0, sub.attended + attendedChange);
          const h = Math.max(1, sub.held + heldChange);
          return { ...sub, attended: a, held: h, percentage: Math.round((a / h) * 100) };
        }
        return sub;
      });
      try { localStorage.setItem('unipilot_attendance', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });

    if (adminViewingStudent) {
      await adminUpdateAttendance(adminViewingStudent.id, id, attendedChange, heldChange);
    }
  };

  const adminUpdateAttendance = async (studentId, subjectId, attendedDelta, heldDelta) => {
    const adminToken = (await getNeonAuthToken()) || localStorage.getItem('unipilot_token') || '';
    
    // Update active attendance view
    setAttendance(prev => {
      const updated = prev.map(sub => {
        if (sub.id === subjectId) {
          const a = Math.max(0, sub.attended + attendedDelta);
          const h = Math.max(1, sub.held + heldDelta);
          return { ...sub, attended: a, held: h, percentage: Math.round((a / h) * 100) };
        }
        return sub;
      });
      try { localStorage.setItem('unipilot_attendance', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });

    // Update viewing student cache if applicable
    if (adminViewingStudent && adminViewingStudent.id === studentId) {
      const updatedSubjects = (adminViewingStudent.subjects || []).map(s => {
        if (s.id === subjectId) {
          const a = Math.max(0, s.attended + attendedDelta);
          const h = Math.max(1, s.held + heldDelta);
          return { ...s, attended: a, held: h, percentage: Math.round((a / h) * 100) };
        }
        return s;
      });
      const updatedStudent = { ...adminViewingStudent, subjects: updatedSubjects };
      setAdminViewingStudentState(updatedStudent);
      try { sessionStorage.setItem('unipilot_admin_viewing_student', JSON.stringify(updatedStudent)); } catch (e) {}
    }

    try {
      await api.adminLogAttendance(studentId, subjectId, attendedDelta, heldDelta, adminToken);
    } catch (e) {
      console.warn('Backend admin log attendance failed:', e);
    }
  };

  const adminSetAttendance = async (studentId, subjectId, attended, held, required = 75) => {
    const adminToken = (await getNeonAuthToken()) || localStorage.getItem('unipilot_token') || '';

    setAttendance(prev => {
      const updated = prev.map(sub => {
        if (sub.id === subjectId) {
          const a = Math.max(0, attended);
          const h = Math.max(1, held);
          return { ...sub, attended: a, held: h, required, percentage: Math.round((a / h) * 100) };
        }
        return sub;
      });
      try { localStorage.setItem('unipilot_attendance', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });

    if (adminViewingStudent && adminViewingStudent.id === studentId) {
      const updatedSubjects = (adminViewingStudent.subjects || []).map(s => {
        if (s.id === subjectId) {
          const a = Math.max(0, attended);
          const h = Math.max(1, held);
          return { ...s, attended: a, held: h, required, percentage: Math.round((a / h) * 100) };
        }
        return s;
      });
      const updatedStudent = { ...adminViewingStudent, subjects: updatedSubjects };
      setAdminViewingStudentState(updatedStudent);
      try { sessionStorage.setItem('unipilot_admin_viewing_student', JSON.stringify(updatedStudent)); } catch (e) {}
    }

    try {
      await api.adminSetAttendance(studentId, subjectId, attended, held, required, adminToken);
    } catch (e) {
      console.warn('Backend admin set attendance failed:', e);
    }
  };

  const adminAddStudentSubject = async (studentId, subjectData) => {
    const adminToken = (await getNeonAuthToken()) || localStorage.getItem('unipilot_token') || '';
    const newSub = {
      id: subjectData.id || `sub-${Date.now()}`,
      name: subjectData.name,
      code: subjectData.code,
      attended: Number(subjectData.attended) || 0,
      held: Number(subjectData.held) || 1,
      required: Number(subjectData.required) || 75,
      faculty: subjectData.faculty || '',
      percentage: Math.round(((Number(subjectData.attended) || 0) / (Number(subjectData.held) || 1)) * 100)
    };

    setAttendance(prev => {
      const updated = [...prev, newSub];
      try { localStorage.setItem('unipilot_attendance', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });

    if (adminViewingStudent && adminViewingStudent.id === studentId) {
      const updatedSubjects = [...(adminViewingStudent.subjects || []), newSub];
      const updatedStudent = { ...adminViewingStudent, subjects: updatedSubjects };
      setAdminViewingStudentState(updatedStudent);
      try { sessionStorage.setItem('unipilot_admin_viewing_student', JSON.stringify(updatedStudent)); } catch (e) {}
    }

    try {
      await api.adminCreateSubject(studentId, subjectData, adminToken);
    } catch (e) {
      console.warn('Backend admin create subject failed:', e);
    }
  };

  const toggleAssignmentStatus = (id) => {
    setAssignments(prev => prev.map(a => {
      if (a.id === id) {
        const nextStatus = a.status === 'Submitted' ? 'In progress' : 'Submitted';
        return { ...a, status: nextStatus };
      }
      return a;
    }));
  };

  const markAllNotificationsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const addQuizResult = (result) => {
    setQuizResults(prev => {
      const updated = [result, ...prev].slice(0, 20);
      try { localStorage.setItem('unipilot_quiz_results', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });
  };

  return (
    <AppContext.Provider value={{
      activities,
      addActivity,
      deleteActivity,
      attendance,
      updateAttendance,
      assignments,
      setAssignments,
      toggleAssignmentStatus,
      hasNewActivityForResume,
      regenerateResume,
      quickAddOpen,
      setQuickAddOpen,
      quickAddDefaultType,
      setQuickAddDefaultType,
      notifications,
      markAllNotificationsRead,
      user,
      setUser,
      registerUser,
      loginUser,
      signInWithGoogle,
      requestPasswordReset,
      resetPassword,
      syncFromNeonSession,
      startStudent,
      startAdmin,
      logoutUser,
      timetable,
      setTimetable,
      loadUserData,
      compiledResume,
      compiledPortfolio,
      isLoading,
      isAuthenticated,
      setIsAuthenticated,
      quizResults,
      setQuizResults,
      addQuizResult,
      isAdmin,
      adminViewingStudent,
      setAdminViewingStudent,
      clearAdminViewingStudent,
      adminUpdateAttendance,
      adminSetAttendance,
      adminAddStudentSubject
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
}


