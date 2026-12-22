/**
 * UniPilot API Service Client
 * Connects the React frontend to the Python FastAPI backend.
 * Falls back gracefully to optimistic updates if the backend is temporarily offline.
 */

// During development Vite proxies this path to FastAPI. Keeping the request
// same-origin prevents browser CORS/network failures on localhost or LAN URLs.
const API_BASE = '/api';
let liveOpportunitiesCache = null;
let liveOpportunitiesCachedAt = 0;

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const token = localStorage.getItem('unipilot_token');
  const localWorkspace = localStorage.getItem('unipilot_local_mode');

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    // Local UniPilot intentionally runs without authentication. This selects
    // the stable local SQLite workspace used by backend data and AI routes.
    ...(!token && localWorkspace ? { 'X-UniPilot-Local': localWorkspace } : {}),
    ...options.headers,
  };

  try {
    const res = await fetch(url, { ...options, headers });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: `Server returned ${res.status}. Please try again shortly.` }));
      throw new Error(err.detail || `HTTP ${res.status}`);
    }
    return await res.json();
  } catch (error) {
    console.warn(`[UniPilot API] Request to ${endpoint} failed, falling back:`, error.message);
    if (error instanceof TypeError && error.message === 'Failed to fetch') {
      throw new Error('Cannot reach the UniPilot server. Please refresh and try again.');
    }
    throw error;
  }
}

export const api = {
  getWorkspaceRecords: () => request('/workspace-data'),
  putWorkspaceRecord: (key, value) => request(`/workspace-data/${encodeURIComponent(key)}`, {
    method: 'PUT', body: JSON.stringify({ value }),
  }),
  deleteWorkspaceRecord: (key) => request(`/workspace-data/${encodeURIComponent(key)}`, { method: 'DELETE' }),
  getLearningVideos: (topic) => request(`/copilot/learning/videos?topic=${encodeURIComponent(topic)}`),
  getLearningWorkspace: () => request('/copilot/learning/workspace'),
  saveLearningWorkspace: (data) => request('/copilot/learning/workspace', {
    method: 'PUT', body: JSON.stringify({ data }),
  }),
  // Health
  checkHealth: () => request('/health').catch(() => ({ status: 'offline' })),

  // Attendance
  getAttendance: () => request('/attendance'),
  createSubject: (subject) =>
    request('/attendance', {
      method: 'POST',
      body: JSON.stringify(subject),
    }),
  deleteSubject: (subjectId) =>
    request(`/attendance/${subjectId}`, {
      method: 'DELETE',
    }),
  logAttendance: (subjectId, attendedDelta, heldDelta) =>
    request(`/attendance/${subjectId}/log`, {
      method: 'POST',
      body: JSON.stringify({ attended_delta: attendedDelta, held_delta: heldDelta }),
    }),
  bulkAttendance: (subjectId, status, days) =>
    request('/attendance/bulk', {
      method: 'POST',
      body: JSON.stringify({ subject_id: subjectId, status, days }),
    }),
  calculateWhatIf: (subjectId, targetPercentage) =>
    request('/attendance/calculate-whatif', {
      method: 'POST',
      body: JSON.stringify({ subject_id: subjectId, target_percentage: targetPercentage }),
    }),

  // Activities (Unified Feed)
  getActivities: (type) => request(`/activities${type && type !== 'All' ? `?type=${type}` : ''}`),
  addActivity: (item) =>
    request('/activities', {
      method: 'POST',
      body: JSON.stringify(item),
    }),
  deleteActivity: (id) =>
    request(`/activities/${id}`, {
      method: 'DELETE',
    }),

  // Importers
  importGitHub: (username) =>
    request('/import/github', {
      method: 'POST',
      body: JSON.stringify({ username }),
    }),
  commitGitHubRepo: (repo) =>
    request('/import/github/commit', {
      method: 'POST',
      body: JSON.stringify(repo),
    }),
  parseCertificate: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const token = localStorage.getItem('unipilot_token');
    const localWorkspace = localStorage.getItem('unipilot_local_mode');
    const res = await fetch(`${API_BASE}/import/certificate`, {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(!token && localWorkspace ? { 'X-UniPilot-Local': localWorkspace } : {}),
      },
      body: formData,
    });
    if (!res.ok) throw new Error('Certificate extraction failed');
    return res.json();
  },
  commitCertificate: (cert) =>
    request('/import/certificate/commit', {
      method: 'POST',
      body: JSON.stringify(cert),
    }),

  chat: (message, history = []) =>
    request('/copilot/chat', {
      method: 'POST',
      body: JSON.stringify({ message, history }),
    }),
  extractNotesText: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const token = localStorage.getItem('unipilot_token');
    const localWorkspace = localStorage.getItem('unipilot_local_mode');
    const response = await fetch(`${API_BASE}/copilot/notes/extract`, {
      method: 'POST', headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(!token && localWorkspace ? { 'X-UniPilot-Local': localWorkspace } : {}),
      }, body: formData,
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.detail || 'Could not read this document.');
    }
    return response.json();
  },
  summarizeNotes: (docId) =>
    request(`/copilot/notes/${docId}/summarize`, {
      method: 'POST',
    }),
  getFlashcards: (docId) =>
    request(`/copilot/notes/${docId}/flashcards`),
  summarizeNotesAI: (docTitle, subject, content = '') =>
    request('/copilot/notes/summarize', {
      method: 'POST',
      body: JSON.stringify({ doc_title: docTitle, subject, content }),
    }),
  getLearningLayers: (title, subject, content) =>
    request('/copilot/notes/learning-layers', {
      method: 'POST',
      body: JSON.stringify({ title, subject, content }),
    }),
  getLearningOutline: (title, subject, content) =>
    request('/copilot/notes/learning-outline', {
      method: 'POST',
      body: JSON.stringify({ title, subject, content }),
    }),
  checkTutorAnswer: (topic, source, answer) =>
    request('/copilot/notes/tutor-check', {
      method: 'POST',
      body: JSON.stringify({ topic, source, answer }),
    }),
  getRevisionQuestion: (topic, source) =>
    request('/copilot/notes/revision-question', {
      method: 'POST',
      body: JSON.stringify({ topic, source }),
    }),
  checkExamAnswer: (topic, source, answer, question = '') =>
    request('/copilot/notes/exam-check', {
      method: 'POST',
      body: JSON.stringify({ topic, source, answer, question }),
    }),
  checkDiagram: (topic, source, image) =>
    request('/copilot/notes/diagram-check', {
      method: 'POST',
      body: JSON.stringify({ topic, source, image }),
    }),
  getFlashcardsAI: (docTitle, subject, count = 5, content = '') =>
    request('/copilot/notes/flashcards', {
      method: 'POST',
      body: JSON.stringify({ doc_title: docTitle, subject, count, content }),
    }),
  regenerateBullet: (bullet, context = '') =>
    request('/copilot/regenerate-bullet', {
      method: 'POST',
      body: JSON.stringify({ bullet, context }),
    }),

  // Resume & Portfolio
  compileResume: () => request('/resume/compile'),
  compilePortfolio: () => request('/resume/portfolio'),
  publishPortfolio: (slug, data) =>
    request('/portfolio/publish', {
      method: 'POST',
      body: JSON.stringify({ slug, data }),
    }),
  getPublicPortfolio: (slug) =>
    request(`/portfolio/public/${encodeURIComponent(slug)}`),

  // Auth & Profile
  login: (email, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (name, email, password) =>
    request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),
  getProfile: () => request('/auth/me'),
  updateProfile: (profileData) =>
    request('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    }),

  // Quiz Generation
  generateQuizAI: (docTitle, subject, count = 5, content = '') =>
    request('/copilot/notes/quiz', {
      method: 'POST',
      body: JSON.stringify({ doc_title: docTitle, subject, count, content }),
    }),

  // Subscriptions (manual admin approval)
  requestSubscription: (plan, price, paymentNote = '') =>
    request('/subscriptions/request', {
      method: 'POST',
      body: JSON.stringify({ plan, price, payment_note: paymentNote }),
    }),
  getMySubscriptions: () => request('/subscriptions/my'),
  adminGetSubscriptionRequests: () => request('/subscriptions/requests'),
  adminApproveSubscription: (id) =>
    request(`/subscriptions/requests/${id}/approve`, { method: 'POST' }),
  adminRejectSubscription: (id) =>
    request(`/subscriptions/requests/${id}/reject`, { method: 'POST' }),

  // Peer Battle Arena & Leaderboard
  createBattle: (payload) =>
    request('/battle/create', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  joinBattle: (code) =>
    request(`/battle/join/${encodeURIComponent(code)}`, { method: 'POST' }),
  getBattle: (code) => request(`/battle/${encodeURIComponent(code)}`),
  submitBattleScore: (code, score, finished = false) =>
    request(`/battle/${encodeURIComponent(code)}/submit`, {
      method: 'POST',
      body: JSON.stringify({ score, finished }),
    }),
  getBattleLeaderboard: () => request('/battle/leaderboard'),

  // Admin
  adminLogin: (secret) =>
    request('/admin/login', { method: 'POST', body: JSON.stringify({ secret }) }),
  adminGetStudents: (token) =>
    request(`/admin/students?admin_token=${encodeURIComponent(token)}`),
  adminGetStudentDetail: (id, token) =>
    request(`/admin/students/${id}?admin_token=${encodeURIComponent(token)}`),
  adminLogAttendance: (studentId, subjectId, attendedDelta, heldDelta, token) =>
    request(`/admin/students/${studentId}/attendance/log?admin_token=${encodeURIComponent(token)}`, {
      method: 'POST',
      body: JSON.stringify({ subject_id: subjectId, attended_delta: attendedDelta, held_delta: heldDelta }),
    }),
  adminBulkAttendance: (studentId, subjectId, status, days, token) =>
    request(`/admin/students/${studentId}/attendance/bulk?admin_token=${encodeURIComponent(token)}`, {
      method: 'POST',
      body: JSON.stringify({ subject_id: subjectId, status, days }),
    }),
  adminSetAttendance: (studentId, subjectId, attended, held, required, token) =>
    request(`/admin/students/${studentId}/attendance/set?admin_token=${encodeURIComponent(token)}`, {
      method: 'PUT',
      body: JSON.stringify({ subject_id: subjectId, attended, held, required }),
    }),
  adminCreateSubject: (studentId, subject, token) =>
    request(`/admin/students/${studentId}/attendance/subject?admin_token=${encodeURIComponent(token)}`, {
      method: 'POST',
      body: JSON.stringify(subject),
    }),

  // AI Career & Portfolio Growth Advisor
  getCareerRecommendations: (profile, activities) =>
    request('/copilot/career/suggest', {
      method: 'POST',
      body: JSON.stringify({ profile, activities }),
    }),
  getLiveOpportunities: async (force = false) => {
    if (!force && liveOpportunitiesCache && Date.now() - liveOpportunitiesCachedAt < 60 * 60 * 1000) return liveOpportunitiesCache;
    liveOpportunitiesCache = await request('/copilot/opportunities');
    liveOpportunitiesCachedAt = Date.now();
    return liveOpportunitiesCache;
  },
  getCareerSkillGap: (payload) => request('/copilot/career/skill-gap', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),

  // --- ACE Study Intelligence API ---
  aceListDocuments: () => request('/documents'),
  aceGetDocument: (documentId) => request(`/documents/${encodeURIComponent(documentId)}`),
  aceDeleteDocument: (documentId) => request(`/documents/${encodeURIComponent(documentId)}`, { method: 'DELETE' }),
  aceUploadDocuments: async (files, subject = 'General', instruction = '') => {
    const form = new FormData();
    form.append('subject', subject || 'General');
    if (instruction) form.append('instruction', instruction);
    files.forEach((f) => form.append('files', f));
    const token = localStorage.getItem('unipilot_token');
    const localWorkspace = localStorage.getItem('unipilot_local_mode');
    const headers = {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(!token && localWorkspace ? { 'X-UniPilot-Local': localWorkspace } : {}),
    };
    const res = await fetch(`${API_BASE}/documents/upload`, { method: 'POST', headers, body: form });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: `Upload failed (${res.status})` }));
      throw new Error(err.detail || `HTTP ${res.status}`);
    }
    return res.json();
  },
  aceProcessDocuments: (documentIds = null, runAsync = true) =>
    request('/jobs/process', {
      method: 'POST',
      body: JSON.stringify({ document_ids: documentIds, run_async: runAsync }),
    }),
  aceGetJobStatus: (jobId) => request(`/jobs/${encodeURIComponent(jobId)}`),
  aceRetryJob: (jobId) => request(`/jobs/${encodeURIComponent(jobId)}/retry`, { method: 'POST' }),
  aceCancelJob: (jobId) => request(`/jobs/${encodeURIComponent(jobId)}/cancel`, { method: 'POST' }),

  aceGetLearningSpace: () => request('/learning-space'),
  aceGetSubjectModules: (subjectId) => request(`/learning-space/subjects/${encodeURIComponent(subjectId)}`),
  aceGetModuleTopics: (moduleId) => request(`/learning-space/modules/${encodeURIComponent(moduleId)}`),
  aceGetTopicPage: (topicId) => request(`/learning-space/topics/${encodeURIComponent(topicId)}`),
  aceRegenerateTopicContent: (topicId) =>
    request(`/topics/${encodeURIComponent(topicId)}/generate-learning-content`, { method: 'POST' }),
  aceUpdateSubtopicProgress: (topicId, completedSubtopics) =>
    request(`/topics/${encodeURIComponent(topicId)}/subtopics/progress`, {
      method: 'POST',
      body: JSON.stringify({ completed_subtopics: completedSubtopics }),
    }),
  aceMarkTopicComplete: (topicId) =>
    request(`/topics/${encodeURIComponent(topicId)}/complete`, { method: 'POST' }),

  aceGetStudioData: () => request('/ace/studio-data'),
  aceGenerateAssessment: (payload) =>
    request('/assessments/generate', { method: 'POST', body: JSON.stringify(payload) }),
  aceSubmitAssessment: (payload) =>
    request('/assessments/submit', { method: 'POST', body: JSON.stringify(payload) }),
  aceGetAssessmentResult: (attemptId) => request(`/assessments/results/${encodeURIComponent(attemptId)}`),
  aceGetAdaptiveInsights: () => request('/adaptive/insights'),
  aceGetExamQuiz: () => request('/ace/exam-quiz'),
  aceSubmitExamQuiz: (payload) =>
    request('/ace/exam-quiz/submit', { method: 'POST', body: JSON.stringify(payload) }),

  aceGetTutorTopics: () => request('/tutor/topics'),
  aceGetTutorSession: (topicId, attemptId = null) => {
    const params = new URLSearchParams({ topic_id: topicId });
    if (attemptId) params.set('attempt_id', attemptId);
    return request(`/tutor/session?${params.toString()}`);
  },
  aceStartTutor: (payload) => request('/tutor/start', { method: 'POST', body: JSON.stringify(payload) }),
  aceSubmitTutorAnswer: (payload) => request('/tutor/answer', { method: 'POST', body: JSON.stringify(payload) }),
  aceAskTutor: (payload) => request('/tutor/ask', { method: 'POST', body: JSON.stringify(payload) }),
  aceGetTutorReport: (sessionId) => request(`/tutor/report/${encodeURIComponent(sessionId)}`),

  aceGetKnowledgeNetwork: () => request('/knowledge-network'),

  aceGetDiagramTopics: () => request('/diagrams/topics'),
  aceGetModuleDiagrams: (moduleId) => request(`/modules/${encodeURIComponent(moduleId)}/diagrams`),
  aceStartDiagramPractice: (payload) =>
    request('/diagrams/practice/start', { method: 'POST', body: JSON.stringify(payload) }),
  aceEvaluateDiagram: (payload) =>
    request('/diagrams/evaluate', { method: 'POST', body: JSON.stringify(payload) }),

  // --- Live VC & Credit Wallet ---
  vcGetTopics: () => request('/vc/topics'),
  vcListRequests: () => request('/vc/requests'),
  vcCreateRequest: (payload) =>
    request('/vc/requests', { method: 'POST', body: JSON.stringify(payload) }),
  vcAcceptRequest: (requestId, payload) =>
    request(`/vc/requests/${encodeURIComponent(requestId)}/accept`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  vcTipTeacher: (requestId, amount) =>
    request(`/vc/requests/${encodeURIComponent(requestId)}/tip`, {
      method: 'POST',
      body: JSON.stringify({ amount }),
    }),
  vcGetWallet: () => request('/vc/wallet'),
  vcPurchaseCredits: (amount, payoutMethod = 'UPI / Card') =>
    request('/vc/wallet/purchase', {
      method: 'POST',
      body: JSON.stringify({ amount, payout_method: payoutMethod }),
    }),
  vcWithdrawCredits: (amount, payoutMethod = 'UPI') =>
    request('/vc/wallet/withdraw', {
      method: 'POST',
      body: JSON.stringify({ amount, payout_method: payoutMethod }),
    }),
};
