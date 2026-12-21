import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { 
  ArrowRight, 
  CalendarDays, 
  Compass, 
  GraduationCap, 
  KeyRound, 
  Lock, 
  Mail, 
  ShieldCheck, 
  Sparkles, 
  UserPlus, 
  Zap, 
  AlertCircle,
  Loader2,
  Eye,
  EyeOff
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import ThemeToggle from '../components/ThemeToggle';

const EMPTY_TIMETABLE = { Monday: [], Tuesday: [], Wednesday: [], Thursday: [], Friday: [] };

function GoogleMark() {
  return <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
    <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2.1H12v4h5.4a4.7 4.7 0 0 1-2 3.1v2.6h3.3c1.9-1.8 2.9-4.4 2.9-7.6z" />
    <path fill="#34A853" d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.6c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.2H3v2.7A10 10 0 0 0 12 22z" />
    <path fill="#FBBC05" d="M6.4 13.8a6 6 0 0 1 0-3.6V7.5H3a10 10 0 0 0 0 9l3.4-2.7z" />
    <path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.9 1.5l2.9-2.9A9.7 9.7 0 0 0 12 2a10 10 0 0 0-9 5.5l3.4 2.7C7.2 7.8 9.4 6 12 6z" />
  </svg>;
}

export default function LandingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    registerUser,
    loginUser,
    signInWithGoogle,
    requestPasswordReset,
    resetPassword,
    startStudent,
    startAdmin,
  } = useApp();

  // Modes: 'register' | 'login' | 'forgot' | 'reset' | 'guest' | 'admin'
  const [mode, setMode] = useState('register');

  // Form states
  const [profile, setProfile] = useState({ 
    name: '', 
    email: '', 
    password: '', 
    college: '', 
    course: '', 
    age: '', 
    semester: '',
    previousStudies: '',
    vision: '',
    skills: '',
    careerInterests: '',
    targetRole: '',
    subscriptionPlan: '1 month',
  });
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [loginNotice, setLoginNotice] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetForm, setResetForm] = useState({ newPassword: '', confirmPassword: '' });
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [classInfo, setClassInfo] = useState({ day: 'Monday', subject: '', time: '', room: '' });
  const [timetable, setTimetable] = useState(EMPTY_TIMETABLE);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const token = params.get('token');
    const urlError = params.get('error');
    if (location.pathname === '/reset-password' || token) {
      setMode('reset');
      setResetToken(token || '');
      if (urlError) {
        setErrorMessage('This password reset link is invalid or has expired.');
      }
    }
  }, [location.pathname, location.search]);

  const addClass = () => {
    if (!classInfo.subject.trim() || !classInfo.time.trim()) return;
    setTimetable((current) => ({
      ...current,
      [classInfo.day]: [...current[classInfo.day], { ...classInfo, id: Date.now(), name: classInfo.subject, code: '' }]
    }));
    setClassInfo((current) => ({ ...current, subject: '', time: '', room: '' }));
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setLoading(true);
    try {
      if (registerUser) {
        await registerUser(
          profile.name,
          profile.email,
          profile.password,
          {
            college: profile.college,
            course: profile.course,
            semester: profile.semester,
            age: profile.age,
            profile_extra: {
              previousStudies: profile.previousStudies,
              vision: profile.vision,
              skills: profile.skills,
              careerInterests: profile.careerInterests,
              targetRole: profile.targetRole,
              subscriptionPlan: profile.subscriptionPlan,
            }
          },
          timetable
        );
      } else {
        startStudent(profile, timetable);
      }
      navigate('/dashboard');
    } catch (err) {
      console.error('Registration failed:', err);
      setErrorMessage(err.message || 'Registration failed. Please check your details and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setLoading(true);
    try {
      if (loginUser) {
        await loginUser(loginForm.email, loginForm.password);
      } else {
        startStudent({ name: loginForm.email.split('@')[0], email: loginForm.email }, timetable);
      }
      navigate('/dashboard');
    } catch (err) {
      console.error('Login failed:', err);
      setErrorMessage(err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestStart = (e) => {
    e.preventDefault();
    startStudent(profile, timetable);
    navigate('/dashboard');
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage('');
    setLoginNotice('');
    setLoading(true);
    try {
      await signInWithGoogle('/dashboard');
    } catch (err) {
      console.error('Google sign-in failed:', err);
      setErrorMessage(err.message || 'Could not start Google sign-in.');
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setLoginNotice('');
    setLoading(true);
    try {
      await requestPasswordReset(forgotEmail.trim());
      setLoginNotice('Password reset instructions have been sent if an account exists for that email.');
    } catch (err) {
      console.error('Password reset request failed:', err);
      setErrorMessage(err.message || 'Could not send password reset email.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setLoginNotice('');
    if (!resetToken) {
      setErrorMessage('Missing reset token. Please open the link from your email.');
      return;
    }
    if (resetForm.newPassword.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }
    if (resetForm.newPassword !== resetForm.confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await resetPassword(resetForm.newPassword, resetToken);
      setLoginNotice('Your password has been updated. Please sign in with your new password.');
      setResetForm({ newPassword: '', confirmPassword: '' });
      setMode('login');
      navigate('/auth', { replace: true });
    } catch (err) {
      console.error('Password reset failed:', err);
      setErrorMessage(err.message || 'Could not reset password. The link may have expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page relative min-h-screen overflow-hidden bg-darkBg px-4 py-6 text-slate-900 sm:px-6">
      {/* Header */}
      <header className="auth-brand relative z-10 mx-auto flex max-w-5xl items-center justify-between py-3">
        <div className="flex items-center gap-3">
          <img src="/unipilot-logo.jpg" alt="" className="h-11 w-11 rounded-full object-cover" />
          <div>
            <p className="text-xl font-extrabold tracking-tight text-slate-900">UniPilot</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
        </div>
      </header>

      {/* Main Container */}
      <section className="relative z-10 mx-auto flex min-h-[calc(100vh-100px)] max-w-5xl items-center justify-center py-8">
        <div className="auth-card shape-chamfer w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 sm:p-9">
          
          {/* Navigation Mode Selector Tabs */}
          <div className="mx-auto mb-7 flex flex-wrap items-center justify-center gap-1.5 rounded-2xl bg-slate-100 p-1.5 border border-slate-200">
            <button
              type="button"
              onClick={() => { setMode('register'); setErrorMessage(''); }}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                mode === 'register' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Create Account</span>
            </button>
            <button
              type="button"
              onClick={() => { setMode('login'); setErrorMessage(''); }}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                mode === 'login' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </button>


          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700 animate-in fade-in">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* TAB 1: REGISTRATION */}
          {mode === 'register' && (
            <form onSubmit={handleRegister}>
              <div className="text-center">
                <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 shadow-sm">
                  <UserPlus className="h-5 w-5" />
                </div>
                <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">Register for UniPilot</h1>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="sm:col-span-2">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Full Name *</span>
                  <input
                    required
                    type="text"
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                    placeholder="e.g. Swaraj Shah"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  />
                </label>

                <label>
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Email Address *</span>
                  <input
                    required
                    type="email"
                    value={profile.email}
                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                    placeholder="student@example.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  />
                </label>

                <label>
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Password *</span>
                  <div className="relative">
                    <input
                      required
                      type={showRegisterPassword ? 'text' : 'password'}
                      minLength={4}
                      value={profile.password}
                      onChange={(e) => setProfile({ ...profile, password: e.target.value })}
                      placeholder="••••••••"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 pr-11 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-100"
                    />
                    <button type="button" onClick={() => setShowRegisterPassword((visible) => !visible)} aria-label={showRegisterPassword ? 'Hide password' : 'Show password'} className="absolute right-3 top-2.5 text-slate-500 hover:text-rose-600">
                      {showRegisterPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>

                <label>
                  <span className="mb-1 block text-xs font-semibold text-slate-700">University / College</span>
                  <input
                    type="text"
                    value={profile.college}
                    onChange={(e) => setProfile({ ...profile, college: e.target.value })}
                    placeholder="e.g. SIWS College"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  />
                </label>

                <label>
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Branch / Program</span>
                  <input
                    type="text"
                    value={profile.course}
                    onChange={(e) => setProfile({ ...profile, course: e.target.value })}
                    placeholder="e.g. Computer Science"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  />
                </label>

                <label>
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Semester</span>
                  <input
                    type="text"
                    value={profile.semester}
                    onChange={(e) => setProfile({ ...profile, semester: e.target.value })}
                    placeholder="e.g. Semester 5"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  />
                </label>

                <label>
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Age</span>
                  <input
                    type="number"
                    min="1"
                    value={profile.age}
                    onChange={(e) => setProfile({ ...profile, age: e.target.value })}
                    placeholder="e.g. 19"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  />
                </label>
                <label>
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Previous studies</span>
                  <input value={profile.previousStudies} onChange={(e) => setProfile({ ...profile, previousStudies: e.target.value })} placeholder="School, diploma, or prior degree" className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs" />
                </label>
                <label>
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Skills</span>
                  <input value={profile.skills} onChange={(e) => setProfile({ ...profile, skills: e.target.value })} placeholder="Python, design, communication" className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs" />
                </label>
                <label className="sm:col-span-2">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Career vision</span>
                  <input value={profile.vision} onChange={(e) => setProfile({ ...profile, vision: e.target.value })} placeholder="What kind of work do you want to do?" className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs" />
                </label>
                <label>
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Career interests</span>
                  <input value={profile.careerInterests} onChange={(e) => setProfile({ ...profile, careerInterests: e.target.value })} placeholder="AI, backend, product design" className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs" />
                </label>
                <label>
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Target role</span>
                  <input value={profile.targetRole} onChange={(e) => setProfile({ ...profile, targetRole: e.target.value })} placeholder="e.g. ML Engineer intern" className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs" />
                </label>
              </div>

              <fieldset className="mt-5 rounded-2xl border border-slate-200 p-4">
                <legend className="px-1 text-sm font-bold text-black">Choose a plan</legend>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {[
                    ['1 month', '₹299'], ['3 months', '₹799'], ['1 year', '₹2,999'],
                  ].map(([plan, price]) => (
                    <label key={plan} className={`cursor-pointer rounded-xl border p-3 text-xs transition-all ${profile.subscriptionPlan === plan ? 'border-lime-600 bg-lime-100 text-black' : 'border-slate-300 bg-white text-slate-700'}`}>
                      <input type="radio" name="subscriptionPlan" value={plan} checked={profile.subscriptionPlan === plan} onChange={() => setProfile({ ...profile, subscriptionPlan: plan })} className="mr-2 accent-lime-600" />
                      <span className="font-semibold">{plan}</span><span className="ml-2 font-bold">{price}</span>
                    </label>
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-slate-600">Plan selection is saved with your profile. Online payment activates after checkout is connected.</p>
              </fieldset>

              {/* Optional Timetable Initializer */}
              <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="mb-2.5 flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-indigo-600" />
                  <h2 className="text-xs font-bold text-slate-800">Add initial classes (Optional)</h2>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <select
                    value={classInfo.day}
                    onChange={(e) => setClassInfo({ ...classInfo, day: e.target.value })}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none"
                  >
                    {Object.keys(EMPTY_TIMETABLE).map((day) => <option key={day}>{day}</option>)}
                  </select>
                  <input
                    value={classInfo.subject}
                    onChange={(e) => setClassInfo({ ...classInfo, subject: e.target.value })}
                    placeholder="Subject Name"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none placeholder:text-slate-400"
                  />
                  <input
                    value={classInfo.time}
                    onChange={(e) => setClassInfo({ ...classInfo, time: e.target.value })}
                    placeholder="10:00 - 11:00 AM"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none placeholder:text-slate-400"
                  />
                  <button
                    type="button"
                    onClick={addClass}
                    className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 transition-colors"
                  >
                    + Add Class
                  </button>
                </div>
                {Object.values(timetable).flat().length > 0 && (
                  <p className="mt-2.5 text-xs text-indigo-700 font-medium">
                     {Object.values(timetable).flat().length} class{Object.values(timetable).flat().length !== 1 ? 'es' : ''} added to your initial timetable.
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-5 py-3.5 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                <span>{loading ? 'Creating Account...' : 'Create Account & Open Dashboard'}</span>
                {!loading && <ArrowRight className="h-4 w-4" />}
              </button>

              <p className="mt-4 text-center text-xs text-slate-500">
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => { setMode('login'); setErrorMessage(''); }}
                  className="font-bold text-indigo-600 hover:underline"
                >
                  Sign In here
                </button>
              </p>

              <div className="mt-4">
                <button
                  type="button"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-darkBorder bg-darkCard px-4 py-3 text-sm font-semibold text-black transition hover:shadow-md disabled:opacity-50"
                  onClick={handleGoogleSignIn}
                >
                  <GoogleMark /> Continue with Google
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: SIGN IN / LOGIN */}
          {mode === 'login' && (
            <form onSubmit={handleLogin}>
              <div className="text-center">
                <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 shadow-sm">
                  <KeyRound className="h-5 w-5" />
                </div>
                <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">Sign In to UniPilot</h1>
              </div>

              <div className="mt-6 space-y-4 max-w-md mx-auto">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Email Address</span>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      required
                      type="email"
                      value={loginForm.email}
                      onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                      placeholder="student@example.com"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Password</span>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      required
                      type={showLoginPassword ? 'text' : 'password'}
                      value={loginForm.password}
                      onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                      placeholder="••••••••"
                      className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-11 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-100"
                    />
                    <button type="button" onClick={() => setShowLoginPassword((visible) => !visible)} aria-label={showLoginPassword ? 'Hide password' : 'Show password'} className="absolute right-3 top-2.5 text-slate-500 hover:text-rose-600">
                      {showLoginPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>

                <div className="flex justify-end">
                  <button
                    type="button"
                    className="text-xs font-semibold text-black underline"
                    onClick={() => {
                      setForgotEmail(loginForm.email || '');
                      setErrorMessage('');
                      setLoginNotice('');
                      setMode('forgot');
                    }}
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-5 py-3.5 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  <span>{loading ? 'Authenticating...' : 'Sign In'}</span>
                  {!loading && <ArrowRight className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-darkBorder bg-darkCard px-4 py-3 text-sm font-semibold text-black transition hover:shadow-md disabled:opacity-50"
                  onClick={handleGoogleSignIn}
                >
                  <GoogleMark /> Sign in with Google
                </button>
                {loginNotice && <p role="status" className="text-sm text-emerald-700 font-medium">{loginNotice}</p>}

                <p className="mt-4 text-center text-xs text-slate-500">
                  Don't have an account yet?{' '}
                  <button
                    type="button"
                    onClick={() => { setMode('register'); setErrorMessage(''); }}
                    className="font-bold text-indigo-600 hover:underline"
                  >
                    Register here
                  </button>
                </p>
              </div>
            </form>
          )}

          {/* TAB 3: FORGOT PASSWORD */}
          {mode === 'forgot' && (
            <form onSubmit={handleForgotPassword}>
              <div className="text-center">
                <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 shadow-sm">
                  <Mail className="h-5 w-5" />
                </div>
                <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">Reset your password</h1>
                <p className="mt-1 text-xs text-slate-600">Enter your email address and we will send you a password reset link.</p>
              </div>

              <div className="mt-6 space-y-4 max-w-md mx-auto">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Email Address</span>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      required
                      type="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="student@example.com"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                    />
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-5 py-3.5 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  <span>{loading ? 'Sending Link...' : 'Send Reset Link'}</span>
                </button>

                {loginNotice && <p role="status" className="text-sm text-emerald-700 font-medium">{loginNotice}</p>}

                <p className="mt-4 text-center text-xs text-slate-500">
                  Remembered your password?{' '}
                  <button
                    type="button"
                    onClick={() => { setMode('login'); setErrorMessage(''); setLoginNotice(''); }}
                    className="font-bold text-indigo-600 hover:underline"
                  >
                    Back to Sign In
                  </button>
                </p>
              </div>
            </form>
          )}

          {/* TAB 4: RESET PASSWORD */}
          {mode === 'reset' && (
            <form onSubmit={handleResetPassword}>
              <div className="text-center">
                <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 shadow-sm">
                  <Lock className="h-5 w-5" />
                </div>
                <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">Choose a new password</h1>
                <p className="mt-1 text-xs text-slate-600">Enter a new password of at least 8 characters.</p>
              </div>

              <div className="mt-6 space-y-4 max-w-md mx-auto">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">New Password</span>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      required
                      minLength={8}
                      type={showResetPassword ? 'text' : 'password'}
                      value={resetForm.newPassword}
                      onChange={(e) => setResetForm({ ...resetForm, newPassword: e.target.value })}
                      placeholder="At least 8 characters"
                      className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-11 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-100"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword((visible) => !visible)}
                      aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-2.5 text-slate-500 hover:text-rose-600"
                    >
                      {showResetPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Confirm New Password</span>
                  <input
                    required
                    minLength={8}
                    type={showResetPassword ? 'text' : 'password'}
                    value={resetForm.confirmPassword}
                    onChange={(e) => setResetForm({ ...resetForm, confirmPassword: e.target.value })}
                    placeholder="Re-enter your new password"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-100"
                  />
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-5 py-3.5 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  <span>{loading ? 'Updating Password...' : 'Update Password'}</span>
                </button>

                <p className="mt-4 text-center text-xs text-slate-500">
                  <button
                    type="button"
                    onClick={() => { setMode('login'); setErrorMessage(''); setLoginNotice(''); navigate('/auth', { replace: true }); }}
                    className="font-bold text-indigo-600 hover:underline"
                  >
                    Back to Sign In
                  </button>
                </p>
              </div>
            </form>
          )}

          {/* TAB 4: ADMIN PORTAL */}
          {mode === 'admin' && (
            <div className="py-6 text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-200 bg-violet-50 text-violet-700 shadow-sm">
                <ShieldCheck className="h-7 w-7" />
              </div>
              <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">Institutional Admin Portal</h1>
              <button
                type="button"
                onClick={() => { startAdmin(); navigate('/admin'); }}
                className="mt-7 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-6 py-3.5 text-sm font-bold text-white shadow-md shadow-violet-600/20 transition hover:brightness-105 active:scale-[0.99]"
              >
                <span>Enter Admin Portal</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

        </div>
      </section>
    </main>
  );
}
