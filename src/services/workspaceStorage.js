import { api } from './api';

let values = new Map();
let queue = Promise.resolve();
const failed = new Map();
const legacyKeys = [
  'unipilot_notes_docs', 'unipilot_notes_flashcards', 'unipilot_study_plan',
  'unipilot_pre_panic_plan', 'unipilot_gap_projects', 'unipilot_career_advice_v2',
  'unipilot_assignments', 'unipilot_quiz_results', 'unipilot_local_timetable',
  'unipilot_learning_mode',
];
const notify = () => window.dispatchEvent(new Event('unipilot-storage-status'));
const persist = (key, value) => {
  queue = queue.catch(() => {}).then(async () => {
    try {
      if (value === null) await api.deleteWorkspaceRecord(key);
      else await api.putWorkspaceRecord(key, value);
      failed.delete(key);
    } catch {
      failed.set(key, value);
    }
    notify();
  });
};

export const workspaceStorage = {
  async load(userId) {
    await queue;
    const response = await api.getWorkspaceRecords();
    values = new Map(Object.entries(response.records || {}));
    failed.clear();
    let legacyUserId = null;
    try { legacyUserId = JSON.parse(localStorage.getItem('unipilot_local_user') || 'null')?.id; } catch {}
    const keys = [
      ...((legacyUserId === userId || userId === 'local-student') ? legacyKeys : []),
      `unipilot_timetable_${userId}`, `unipilot_learning_${userId}`,
    ];
    for (const key of keys) {
      if (values.has(key)) continue;
      let value;
      try { value = localStorage.getItem(key); } catch { continue; }
      if (value === null) continue;
      if (key === 'unipilot_notes_docs') {
        try {
          const docs = JSON.parse(value);
          if (Array.isArray(docs)) value = JSON.stringify(docs.filter((doc) => !doc.ownerId || doc.ownerId === userId));
        } catch { continue; }
      }
      await api.putWorkspaceRecord(key, value);
      values.set(key, value);
    }
  },
  getItem(key) { return values.get(key) ?? null; },
  setItem(key, value) {
    const next = String(value);
    if (values.get(key) === next) return;
    values.set(key, next);
    persist(key, next);
  },
  removeItem(key) { values.delete(key); persist(key, null); },
  hasFailures() { return failed.size > 0; },
  retry() { for (const [key, value] of failed) persist(key, value); },
};
