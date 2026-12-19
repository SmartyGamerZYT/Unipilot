import React, { useRef, useState } from 'react';
import { AtSign, Check, Download, LogOut, Save, Trash2, UploadCloud, GraduationCap, RotateCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import UserAvatar from '../components/UserAvatar';
import { Github, Linkedin } from '../components/Icons';
import { printResumePdf } from '../utils/resumePdf';
import { api } from '../services/api';

const URL_FIELDS = [
  ['github', 'GitHub URL', 'https://github.com/your-name', Github, 'text-slate-800'],
  ['instagram', 'Instagram URL', 'https://instagram.com/your-name', AtSign, 'text-pink-600'],
  ['linkedin', 'LinkedIn URL', 'https://linkedin.com/in/your-name', Linkedin, 'text-sky-600'],
];

function validUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
}

export default function ProfileSettings() {
  const navigate = useNavigate();
  const { user, setUser, activities, logoutUser } = useApp();
  const [formData, setFormData] = useState({ 
    ...user, 
    avatar: user.avatar || '', 
    instagram: user.instagram || '' 
  });
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState('');
  const fileInput = useRef(null);

  const setField = (field, value) => setFormData((current) => ({ ...current, [field]: value }));

  const choosePhoto = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Please select an image file.'); return; }
    if (file.size > 2 * 1024 * 1024) { setError('Choose an image smaller than 2 MB.'); return; }
    const reader = new FileReader();
    reader.onload = () => { setField('avatar', reader.result); setError(''); };
    reader.readAsDataURL(file);
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    const urls = ['github', 'instagram', 'linkedin'];
    if (urls.some((field) => formData[field] && !validUrl(formData[field]))) {
      setError('Use complete URLs beginning with https:// for social links.');
      return;
    }
    const updated = { 
      ...formData, 
      avatar: formData.avatar || '', 
      tagline: `${formData.course} • ${formData.college}` 
    };
    const extras = Object.fromEntries(Object.entries(updated).filter(([key]) => !['id','name','email','college','course','semester','gpa','github','linkedin','avatar','tagline','profile_extra'].includes(key)));
    const persisted = { ...updated, profile_extra: extras };
    if (localStorage.getItem('unipilot_token')) {
      try {
        const saved = await api.updateProfile({
          name: updated.name, college: updated.college, course: updated.course,
          semester: updated.semester, cgpa: Number.parseFloat(String(updated.gpa)) || null,
          github: updated.github || '', linkedin: updated.linkedin || '', avatar: updated.avatar || '',
          profile_extra: JSON.stringify(extras),
        });
        Object.assign(persisted, saved, extras);
      } catch (saveError) {
        setError(`Could not sync to your account: ${saveError.message}`);
        return;
      }
    }
    setUser(persisted);
    localStorage.setItem('unipilot_local_user', JSON.stringify(persisted));
    setSaveSuccess(true);
    setError('');
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  const exportProfile = () => printResumePdf(formData, activities);
  const choosePlan = (plan) => setField('subscriptionPlan', plan);

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-in fade-in duration-300">
      {saveSuccess && (
        <div className="fixed right-6 top-6 z-50 flex items-center gap-2 rounded-2xl bg-emerald-600 p-4 text-xs font-bold text-white shadow-2xl">
          <Check className="h-4 w-4" /> Profile saved successfully
        </div>
      )}

      <div>
        <h1 className="text-2xl font-extrabold text-black sm:text-3xl">Profile & Settings</h1>
        <p className="mt-1 text-xs text-slate-600 sm:text-sm">Manage your academic credentials and portfolio information.</p>
      </div>

  <form onSubmit={saveProfile} className="space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        {/* Profile Photo Area */}
        <div className="flex flex-col gap-5 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
          <UserAvatar user={formData} className="h-24 w-24 text-2xl" />

          <div>
            <h2 className="text-sm font-bold text-black">Profile Photo</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Upload a custom profile photo, or leave empty for your initials avatar.
            </p>
            <input ref={fileInput} type="file" accept="image/*" onChange={choosePhoto} className="hidden" />
            <div className="mt-3 flex flex-wrap gap-2">
              <button 
                type="button" 
                onClick={() => fileInput.current?.click()} 
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-black hover:bg-slate-100"
              >
                <UploadCloud className="h-4 w-4 text-indigo-600" /> Upload Photo
              </button>
              {formData.avatar && (
                <button 
                  type="button" 
                  onClick={() => setField('avatar', '')} 
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" /> Remove Custom Photo
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Form Fields */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[
            ['name', 'Full Name'], 
            ['college', 'University / College'], 
            ['course', 'Branch / Program'], 
            ['semester', 'Semester'], 
            ['age', 'Age'], 
            ['gpa', 'CGPA']
          ].map(([field, label]) => (
            <label key={field} className="block">
              <span className="mb-1 block text-xs font-semibold text-black">{label}</span>
              <input 
                value={formData[field] || ''} 
                type={field === 'age' ? 'number' : 'text'} 
                onChange={(event) => setField(field, event.target.value)} 
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-black font-medium outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600" 
              />
            </label>
          ))}
          {[
            ['previousStudies', 'Previous studies'], ['vision', 'Career vision / objective'],
            ['skills', 'Skills (comma separated)'], ['careerInterests', 'Career interests (comma separated)'],
            ['targetRole', 'Target role'], ['website', 'Website / portfolio URL'],
          ].map(([field, label]) => (
            <label key={field} className="block">
              <span className="mb-1 block text-xs font-semibold text-black">{label}</span>
              <input value={formData[field] || ''} onChange={(event) => setField(field, event.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-black font-medium outline-none focus:border-indigo-600" />
            </label>
          ))}
        </div>

        <section className="space-y-3 border-t border-slate-200 pt-5">
          <div className="flex items-center gap-2"><GraduationCap className="h-4 w-4"/><h2 className="text-sm font-bold text-black">Subscription</h2></div>
          <div className="flex flex-wrap items-center gap-3"><p className="text-xs text-slate-600">Selected plan: {formData.subscriptionPlan || 'No plan selected'}</p><button type="button" onClick={() => setError('Renewal is ready to connect. Configure a payment provider to accept payments.')} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-black hover:bg-slate-100"><RotateCw className="h-3.5 w-3.5"/> Renew plan</button></div>
          <p className="text-[11px] text-slate-600">Checkout needs a payment provider before a subscription can be activated or renewed.</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {[
              ['1 month', '₹299'], ['3 months', '₹799'], ['1 year', '₹2,999'],
            ].map(([plan, price]) => <button key={plan} type="button" onClick={() => choosePlan(plan)} className={`rounded-xl border px-3 py-3 text-left text-xs transition-all ${formData.subscriptionPlan === plan ? 'border-lime-600 bg-lime-100 font-bold text-black' : 'border-slate-300 bg-white text-slate-700 hover:border-slate-900'}`}><span className="block font-semibold">{plan}</span><span className="mt-1 block text-base font-bold">{price}</span><span className="mt-1 block text-[10px]">{formData.subscriptionPlan === plan ? 'Selected · renew after checkout is connected' : 'Choose plan'}</span></button>)}
          </div>
        </section>

        {/* Social Links */}
        <section className="space-y-3 border-t border-slate-200 pt-5">
          <div>
            <h2 className="text-sm font-bold text-black">Social Profile Links</h2>
            <p className="mt-0.5 text-xs text-slate-600">Add URLs to link on your living resume and generated portfolio.</p>
          </div>
          {URL_FIELDS.map(([field, label, placeholder, Icon, color]) => { 
            const url = validUrl(formData[field]); 
            return (
              <div key={field} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="flex items-center gap-3">
                  <Icon className={`h-5 w-5 shrink-0 ${color}`} />
                  <label className="min-w-0 flex-1">
                    <span className="mb-1 block text-xs font-semibold text-black">{label}</span>
                    <input 
                      value={formData[field] || ''} 
                      onChange={(event) => setField(field, event.target.value)} 
                      placeholder={placeholder} 
                      className="w-full bg-white rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-black font-medium outline-none placeholder:text-slate-400 focus:border-indigo-600" 
                    />
                  </label>
                  {url && (
                    <a 
                      href={url} 
                      target="_blank" 
                      rel="noreferrer" 
                      className="rounded-lg bg-indigo-50 border border-indigo-200 px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100"
                    >
                      Open
                    </a>
                  )}
                </div>
              </div>
            ); 
          })}
        </section>

        {error && (
          <p className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
            {error}
          </p>
        )}

        <div className="flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-5">
          <button 
            type="button" 
            onClick={exportProfile} 
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-black hover:bg-slate-100"
          >
            <Download className="h-4 w-4" /> Export Resume PDF
          </button>
          <button 
            type="submit" 
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-500"
          >
            <Save className="h-4 w-4" /> Save Changes
          </button>
        </div>
      </form>

      <button 
        onClick={() => { logoutUser(); navigate('/'); }} 
        className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
      >
        <LogOut className="h-4 w-4" /> Log out / Start over
      </button>
    </div>
  );
}
