import React from 'react';
import { useTheme } from '../context/ThemeContext';

export default function HealthMonitor() {
  const { theme } = useTheme();
  return <div className="space-y-4">
    <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Health Monitor</h1>
    <iframe
      key={theme}
      title="Health Monitor"
      src={`/health-monitor/index.html?theme=${theme}`}
      allow="camera"
      className="block min-h-[720px] w-full rounded-2xl border border-darkBorder"
      style={{ height: 'calc(100vh - 170px)' }}
    />
  </div>;
}
