import React, { createContext, useContext, useEffect, useState } from 'react';
import { workspaceStorage } from '../services/workspaceStorage';

const LearningModeContext = createContext(null);

export function LearningModeProvider({ children }) {
  const [mode, updateMode] = useState('learning');
  useEffect(() => {
    const restore = () => updateMode(workspaceStorage.getItem('unipilot_learning_mode') === 'revision' ? 'revision' : 'learning');
    window.addEventListener('unipilot-workspace-ready', restore);
    return () => window.removeEventListener('unipilot-workspace-ready', restore);
  }, []);
  const setMode = (next) => {
    if (next !== 'learning' && next !== 'revision') return;
    updateMode(next);
    workspaceStorage.setItem('unipilot_learning_mode', next);
  };
  return <LearningModeContext.Provider value={{ mode, setMode }}>{children}</LearningModeContext.Provider>;
}

export function useLearningMode() {
  return useContext(LearningModeContext);
}
