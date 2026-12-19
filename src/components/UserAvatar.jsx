import React from 'react';
import { User as UserIcon } from 'lucide-react';

export default function UserAvatar({ user, className = "w-9 h-9", textClassName = "text-xs" }) {
  const avatarUrl = user?.avatar || '';
  const isCustomImage = avatarUrl && 
    !avatarUrl.includes('default-profile') && 
    !avatarUrl.includes('photo-1534528741775-53994a69daeb');

  if (isCustomImage) {
    return (
      <img
        src={avatarUrl}
        alt={user?.name || 'Student'}
        className={`profile-avatar ${className} rounded-full object-cover ring-2 ring-indigo-500/30`}
        onError={(e) => {
          e.currentTarget.style.display = 'none';
        }}
      />
    );
  }

  const name = (user?.name || 'Student').trim();
  const parts = name.split(/\s+/).filter(Boolean);
  const initials = parts.length > 1 
    ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    : name.slice(0, 2).toUpperCase();

  return (
    <div
      className={`profile-avatar ${className} rounded-full bg-gradient-to-tr from-indigo-600 via-indigo-600 to-sky-600 text-white font-bold flex items-center justify-center ring-2 ring-indigo-200 shadow-sm shrink-0 select-none ${textClassName}`}
    >
      {initials || <UserIcon className="w-4 h-4" />}
    </div>
  );
}

