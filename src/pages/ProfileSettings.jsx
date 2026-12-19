import React, { useRef, useState } from 'react';
import { AtSign, Check, Download, ImagePlus, LogOut, Save, Trash2, UploadCloud } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import UserAvatar from '../components/UserAvatar';
import { Github, Linkedin } from '../components/Icons';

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
  const { user, setUser, logoutUser } = useApp();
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

  const saveProfile = (event) => {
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
    setUser(updated);
    localStorage.setItem('unipilot_local_user', JSON.stringify(updated));
    setSaveSuccess(true);
    setError('');
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  const exportProfile = () => {
    const anchor = document.createElement('a');
    anchor.href = `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(formData, null, 2))}`;
    anchor.download = 'unipilot-profile.json';
    anchor.click();
  };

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
        </div>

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
            <Download className="h-4 w-4" /> Export Profile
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
