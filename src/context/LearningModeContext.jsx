import React, { createContext, useContext, useState } from 'react';

const LearningModeContext = createContext(null);

export function LearningModeProvider({ children }) {
  const [mode, updateMode] = useState(() => {
    try { return localStorage.getItem('unipilot_learning_mode') === 'revision' ? 'revision' : 'learning'; }
    catch { return 'learning'; }
  });
  const setMode = (next) => {
    if (next !== 'learning' && next !== 'revision') return;
    updateMode(next);
    try { localStorage.setItem('unipilot_learning_mode', next); } catch {}
  };
  return <LearningModeContext.Provider value={{ mode, setMode }}>{children}</LearningModeContext.Provider>;
}

export function useLearningMode() {
  return useContext(LearningModeContext);
}
