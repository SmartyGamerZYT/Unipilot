/**
 * AURA Wellness: Multi-Profile Clinical Mental Health Screeners System
 * Supports Role-Based Profile Types (Student, Teacher, Doctor, Counselor, Parent, Administrator, Other)
 * Standardized Screeners: PHQ-9 (Depression), GAD-7 (Anxiety), PSS-10 (Perceived Stress)
 * Role-Tailored Screeners: Role-specific clinical strain inventories
 */

const ACCOUNT_PROFILES = {
  student: {
    id: 'student',
    label: 'Student',
    subtitle: 'Academic, Exams & Campus Life',
    description: 'Tailored for undergraduate & graduate students managing coursework, exams, sleep, and peer dynamics.',
    icon: '🎓',
    color: '#06b6d4', // Cyan
    gradient: 'linear-gradient(135deg, rgba(6, 182, 212, 0.2), rgba(139, 92, 246, 0.2))',
    screenerTitle: 'Student Academic & Exam Stress Index',
    screenerSubtitle: 'Over the past 2 weeks, rate how frequently you experienced these academic and campus life stresses:',
    questions: [
      '1. Feeling overwhelmed by academic deadlines, assignments, or upcoming exam preparation?',
      '2. Experiencing sleep disruption or exhaustion due to study schedules or all-nighters?',
      '3. Feeling imposter syndrome, academic insecurity, or fear of disappointing family or professors?',
      '4. Struggling to balance coursework with extracurriculars, social relationships, or self-care?',
      '5. Experiencing physical symptoms of exam anxiety (racing heart, nausea, difficulty concentrating)?',
      '6. Feeling isolated from peers or reluctant to ask for academic/mental health help on campus?'
    ]
  },
  teacher: {
    id: 'teacher',
    label: 'Teacher / Educator',
    subtitle: 'Classroom, Grading & Educator Burnout',
    description: 'Designed for primary, secondary, and higher-ed educators handling classroom management and administrative burdens.',
    icon: '👩‍🏫',
    color: '#8b5cf6', // Purple
    gradient: 'linear-gradient(135deg, rgba(139, 92, 246, 0.2), rgba(236, 72, 153, 0.2))',
    screenerTitle: 'Educator Burnout & Secondary Trauma Screener',
    screenerSubtitle: 'Over the past 2 weeks, rate how frequently you experienced these teaching and administrative stresses:',
    questions: [
      '1. Feeling emotionally drained or completely exhausted at the end of your teaching day?',
      '2. Overwhelmed by grading burdens, lesson preparation, or administrative reporting requirements?',
      '3. Struggling with challenging classroom behavior, student crisis management, or lack of institutional support?',
      '4. Finding it difficult to disconnect from teaching responsibilities during personal or evening hours?',
      '5. Experiencing reduced sense of personal accomplishment or frustration with educational resources?',
      '6. Carrying secondary emotional stress from supporting students experiencing trauma or hardship?'
    ]
  },
  doctor: {
    id: 'doctor',
    label: 'Doctor / Healthcare Provider',
    subtitle: 'Medical Shifts, Patient Care & Critical Decisions',
    description: 'Built for physicians, nurses, and clinicians managing high-stakes patient care and intense shifts.',
    icon: '🩺',
    color: '#ef4444', // Red/Rose
    gradient: 'linear-gradient(135deg, rgba(239, 68, 68, 0.2), rgba(249, 115, 22, 0.2))',
    screenerTitle: 'Medical Shift & Compassion Strain Index',
    screenerSubtitle: 'Over the past 2 weeks, rate how frequently you experienced these healthcare and clinical stresses:',
    questions: [
      '1. Feeling physical and mental exhaustion from prolonged clinical shifts or high patient volume?',
      '2. Experiencing high anxiety regarding critical medical decisions or potential patient clinical outcomes?',
      '3. Noticing signs of compassion fatigue, emotional numbness, or detachment from patient care?',
      '4. Struggling with sleep disruption, night-shift recovery, or chronic physical fatigue?',
      '5. Feeling overwhelmed by electronic health records (EHR) documentation and administrative reporting?',
      '6. Reluctant to seek mental health support due to professional stigma or time constraints?'
    ]
  },
  counselor: {
    id: 'counselor',
    label: 'Counselor / Therapist',
    subtitle: 'Caseload Overwhelm & Vicarious Trauma',
    description: 'Tailored for psychological counselors, social workers, and therapists handling client emotional loads.',
    icon: '🧠',
    color: '#ec4899', // Pink
    gradient: 'linear-gradient(135deg, rgba(236, 72, 153, 0.2), rgba(139, 92, 246, 0.2))',
    screenerTitle: 'Vicarious Trauma & Caseload Overwhelm Assessment',
    screenerSubtitle: 'Over the past 2 weeks, rate how frequently you experienced these mental health practice stresses:',
    questions: [
      '1. Feeling overwhelmed by the cumulative emotional intensity or trauma of your client caseload?',
      '2. Experiencing intrusive thoughts or emotional distress related to client crises after hours?',
      '3. Struggling to maintain professional emotional boundaries without taking client stress home?',
      '4. Feeling empathy fatigue or depletion in your ability to hold compassionate space for others?',
      '5. Experiencing administrative overwhelm from clinical notes, compliance, or session scheduling?',
      '6. Feeling inadequate peer supervision or institutional support for processing difficult client cases?'
    ]
  },
  parent: {
    id: 'parent',
    label: 'Parent / Caregiver',
    subtitle: 'Family Caregiving, Child Behavior & Home Balance',
    description: 'Designed for parents and guardians managing child development, family logistics, and caregiver strain.',
    icon: '👨‍👩‍👧',
    color: '#f59e0b', // Amber
    gradient: 'linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(16, 185, 129, 0.2))',
    screenerTitle: 'Parental Caregiver & Family Balance Scale',
    screenerSubtitle: 'Over the past 2 weeks, rate how frequently you experienced these family caregiving stresses:',
    questions: [
      '1. Feeling constantly exhausted or overwhelmed by parenting and household caregiving responsibilities?',
      '2. Struggling to balance work obligations with your child\'s academic, emotional, or physical needs?',
      '3. Experiencing guilt or anxiety regarding your effectiveness as a parent or caregiver?',
      '4. Finding very little time for personal self-care, rest, or social connection outside family duties?',
      '5. Struggling to navigate child behavioral challenges, academic struggles, or health concerns?',
      '6. Feeling disconnected from your partner, support network, or family coping resources?'
    ]
  },
  administrator: {
    id: 'administrator',
    label: 'Administrator / Executive',
    subtitle: 'Leadership, Institutional Crisis & Resource Allocation',
    description: 'For academic principals, university deans, clinical directors, and organizational leaders.',
    icon: '🏛️',
    color: '#3b82f6', // Blue
    gradient: 'linear-gradient(135deg, rgba(59, 130, 246, 0.2), rgba(6, 182, 212, 0.2))',
    screenerTitle: 'Executive Strain & Leadership Load Screener',
    screenerSubtitle: 'Over the past 2 weeks, rate how frequently you experienced these leadership and governance stresses:',
    questions: [
      '1. Feeling intense stress regarding high-level organizational decision-making and policy enforcement?',
      '2. Experiencing burnout from crisis management, institutional conflict, or stakeholder expectations?',
      '3. Overwhelmed by resource allocation constraints, budgeting pressures, or compliance mandates?',
      '4. Feeling isolated in your leadership role with limited confidential outlets to express personal stress?',
      '5. Struggling to maintain work-life boundaries due to constant institutional availability and emergencies?',
      '6. Noticing physical fatigue or sleep disruption linked to organizational responsibility and accountability?'
    ]
  },
  other: {
    id: 'other',
    label: 'Other / General Public',
    subtitle: 'General Life Balance, Mood & Daily Stress',
    description: 'General screening for individuals seeking a comprehensive check-in on stress, mood, and daily well-being.',
    icon: '🌐',
    color: '#10b981', // Emerald
    gradient: 'linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(6, 182, 212, 0.2))',
    screenerTitle: 'General Life Stress & Well-Being Inventory',
    screenerSubtitle: 'Over the past 2 weeks, rate how frequently you experienced these general life stresses:',
    questions: [
      '1. Feeling generally overwhelmed by day-to-day responsibilities and life commitments?',
      '2. Experiencing persistent fatigue, low energy, or sluggishness during daily activities?',
      '3. Finding it difficult to maintain a healthy balance between work/studies and personal life?',
      '4. Feeling irritable, easily frustrated, or tense in daily personal interactions?',
      '5. Struggling to enjoy hobbies, relaxation, or leisure time due to nagging worries?',
      '6. Wishing you had more effective coping strategies or a stronger emotional support network?'
    ]
  }
};

const STANDARD_SCREENERS_DATA = {
  phq9: {
    title: 'PHQ-9 (Patient Health Questionnaire)',
    subtitle: 'Over the last 2 weeks, how often have you been bothered by any of the following problems?',
    options: [
      { label: 'Not at all', score: 0 },
      { label: 'Several days', score: 1 },
      { label: 'More than half the days', score: 2 },
      { label: 'Nearly every day', score: 3 }
    ],
    questions: [
      '1. Little interest or pleasure in doing things?',
      '2. Feeling down, depressed, or hopeless?',
      '3. Trouble falling or staying asleep, or sleeping too much?',
      '4. Feeling tired or having little energy?',
      '5. Poor appetite or overeating?',
      '6. Feeling bad about yourself — or that you are a failure or have let yourself or your family down?',
      '7. Trouble concentrating on things, such as reading school material, work, or books?',
      '8. Moving or speaking so slowly that other people could have noticed? Or being fidgety/restless?',
      '9. Thoughts that you would be better off dead, or of hurting yourself in some way?'
    ]
  },
  gad7: {
    title: 'GAD-7 (Generalized Anxiety Disorder)',
    subtitle: 'Over the last 2 weeks, how often have you been bothered by the following problems?',
    options: [
      { label: 'Not at all', score: 0 },
      { label: 'Several days', score: 1 },
      { label: 'More than half the days', score: 2 },
      { label: 'Nearly every day', score: 3 }
    ],
    questions: [
      '1. Feeling nervous, anxious, or on edge?',
      '2. Not being able to stop or control worrying?',
      '3. Worrying too much about different things (e.g. responsibilities, relationships)?',
      '4. Trouble relaxing?',
      '5. Being so restless that it is hard to sit still?',
      '6. Becoming easily annoyed or irritable?',
      '7. Feeling afraid, as if something awful might happen?'
    ]
  },
  pss10: {
    title: 'PSS-10 (Perceived Stress Scale)',
    subtitle: 'In the last month, how often have you felt or thought in the following ways?',
    options: [
      { label: 'Never', score: 0 },
      { label: 'Almost Never', score: 1 },
      { label: 'Sometimes', score: 2 },
      { label: 'Fairly Often', score: 3 },
      { label: 'Very Often', score: 4 }
    ],
    reverseIndices: [3, 4, 6, 7],
    questions: [
      '1. Been upset because of something that happened unexpectedly?',
      '2. Felt that you were unable to control the important things in your life?',
      '3. Felt nervous and stressed?',
      '4. Felt confident about your ability to handle your personal problems? (Positively Worded)',
      '5. Felt that things were going your way? (Positively Worded)',
      '6. Found that you could not cope with all the things that you had to do?',
      '7. Been able to control irritations in your life? (Positively Worded)',
      '8. Felt that you were on top of things? (Positively Worded)',
      '9. Been angered because of things that happened that were outside of your control?',
      '10. Felt difficulties were piling up so high that you could not overcome them?'
    ]
  }
};

const ROLE_OPTIONS = [
  { label: 'Not at all', score: 0 },
  { label: 'Several days', score: 1 },
  { label: 'More than half the days', score: 2 },
  { label: 'Nearly every day', score: 3 }
];

class ScreenersManager {
  constructor() {
    this.selectedRole = 'student';
    
    // Answers storage per screener
    this.answers = {
      phq9: new Array(9).fill(0),
      gad7: new Array(7).fill(0),
      pss10: new Array(10).fill(1),
      role_screener: {
        student: new Array(6).fill(0),
        teacher: new Array(6).fill(0),
        doctor: new Array(6).fill(0),
        counselor: new Array(6).fill(0),
        parent: new Array(6).fill(0),
        administrator: new Array(6).fill(0),
        other: new Array(6).fill(0)
      }
    };
    
    this.activeScreenerTab = 'role_screener';
    this.init();
  }

  init() {
    const start = () => {
      this.renderProfileSelector();
      this.setupSubTabs();
      this.bindActionButtons();
      this.renderActiveScreener();
      this.updateSummaryPills();
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start);
    } else {
      start();
    }
  }

  selectRole(roleKey) {
    if (!ACCOUNT_PROFILES[roleKey]) return;
    this.selectedRole = roleKey;
    
    // Update Profile Cards UI
    const cards = document.querySelectorAll('.profile-card');
    cards.forEach(card => {
      card.classList.toggle('active', card.dataset.role === roleKey);
    });

    // Update active profile status banner
    const activeProfile = ACCOUNT_PROFILES[roleKey];
    const bannerRoleLabel = document.getElementById('active-role-label');
    const bannerRoleDesc = document.getElementById('active-role-desc');
    const bannerRoleIcon = document.getElementById('active-role-icon');
    const roleSubtabLabel = document.getElementById('role-subtab-title');

    if (bannerRoleLabel) bannerRoleLabel.innerText = activeProfile.label;
    if (bannerRoleDesc) bannerRoleDesc.innerText = activeProfile.subtitle;
    if (bannerRoleIcon) bannerRoleIcon.innerText = activeProfile.icon;
    if (roleSubtabLabel) roleSubtabLabel.innerText = `${activeProfile.label} Screener`;

    // Switch to role screener tab to view role questions immediately
    this.activeScreenerTab = 'role_screener';
    document.querySelectorAll('.screener-subtab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.screener === 'role_screener');
    });

    this.renderActiveScreener();
    this.updateSummaryPills();
    if (window.showToast) {
      window.showToast(`Selected Profile: ${activeProfile.label}`, 'info');
    }
  }

  renderProfileSelector() {
    const grid = document.getElementById('profile-selector-grid');
    if (!grid) return;

    let html = '';
    Object.values(ACCOUNT_PROFILES).forEach(profile => {
      const isActive = (profile.id === this.selectedRole);
      html += `
        <button type="button" 
                class="profile-card ${isActive ? 'active' : ''}" 
                data-role="${profile.id}"
                style="--profile-color: ${profile.color}; --profile-gradient: ${profile.gradient};"
                onclick="window.screenersManager.selectRole('${profile.id}')">
          <div class="profile-card-header">
            <span class="profile-icon">${profile.icon}</span>
            <span class="profile-badge">${profile.id.toUpperCase()}</span>
          </div>
          <h4 class="profile-title">${profile.label}</h4>
          <p class="profile-subtitle">${profile.subtitle}</p>
          <div class="profile-check-indicator">
            <span>${isActive ? '✓ Selected' : 'Select Profile'}</span>
          </div>
        </button>
      `;
    });

    grid.innerHTML = html;
  }

  setupSubTabs() {
    const tabs = document.querySelectorAll('.screener-subtab-btn');
    tabs.forEach(btn => {
      btn.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        btn.classList.add('active');
        this.activeScreenerTab = btn.dataset.screener;
        this.renderActiveScreener();
      });
    });
  }

  bindActionButtons() {
    const form = document.getElementById('screener-questions-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this.submitScreeners();
      });
    }

    const resetBtn = document.getElementById('btn-reset-screeners');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        this.resetActiveScreener();
      });
    }
  }

  resetActiveScreener() {
    const key = this.activeScreenerTab;
    if (key === 'role_screener') {
      this.answers.role_screener[this.selectedRole] = new Array(6).fill(0);
    } else if (key === 'phq9') {
      this.answers.phq9 = new Array(9).fill(0);
    } else if (key === 'gad7') {
      this.answers.gad7 = new Array(7).fill(0);
    } else if (key === 'pss10') {
      this.answers.pss10 = new Array(10).fill(1);
    }

    this.renderActiveScreener();
    this.updateSummaryPills();

    // Check crisis safety alert
    if (this.answers.phq9[8] === 0) {
      document.getElementById('crisis-safety-alert')?.classList.add('hidden');
    }

    if (window.showToast) {
      window.showToast('Reset current assessment answers to baseline.', 'info');
    }
  }

  async submitScreeners() {
    if (window.showToast) {
      window.showToast('Processing clinical assessment answers...', 'info');
    }

    // 1. Update screener analytics charts
    if (window.screenerChartsManager) {
      await window.screenerChartsManager.fetchAndRenderData();
    }

    // 2. Run multimodal triangulation synthesis
    if (window.triangulationManager) {
      await window.triangulationManager.runTriangulation();
    }

    // 3. Switch to analytics tab
    if (window.appController) {
      window.appController.switchTab('analytics');
    }

    if (window.showToast) {
      window.showToast('Clinical risk computed! Viewing analytics & radar synthesis.', 'success');
    }
  }

  renderActiveScreener() {
    const container = document.getElementById('screener-questions-container');
    if (!container) return;

    const screenerKey = this.activeScreenerTab;
    let title = '';
    let subtitle = '';
    let options = [];
    let questions = [];
    let answersArray = [];

    if (screenerKey === 'role_screener') {
      const profile = ACCOUNT_PROFILES[this.selectedRole];
      title = `${profile.icon} ${profile.screenerTitle}`;
      subtitle = profile.screenerSubtitle;
      options = ROLE_OPTIONS;
      questions = profile.questions;
      answersArray = this.answers.role_screener[this.selectedRole];
    } else {
      const def = STANDARD_SCREENERS_DATA[screenerKey];
      title = def.title;
      subtitle = def.subtitle;
      options = def.options;
      questions = def.questions;
      answersArray = this.answers[screenerKey];
    }

    let html = `
      <div class="screener-header-info">
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap;">
          <div>
            <h3>${title}</h3>
            <p>${subtitle}</p>
          </div>
          <div class="role-pill-context">
            <span style="font-size: 0.75rem; color: var(--text-muted);">Active Context:</span>
            <span class="status-pill active">
              ${ACCOUNT_PROFILES[this.selectedRole].icon} ${ACCOUNT_PROFILES[this.selectedRole].label}
            </span>
          </div>
        </div>
      </div>
    `;

    questions.forEach((qText, qIdx) => {
      const selectedScore = answersArray[qIdx] !== undefined ? answersArray[qIdx] : 0;
      const isReverse = (screenerKey === 'pss10' && STANDARD_SCREENERS_DATA.pss10.reverseIndices.includes(qIdx));
      const isItem9 = (screenerKey === 'phq9' && qIdx === 8);

      html += `
        <div class="question-item ${isItem9 ? 'item9-safety' : ''}">
          <div class="question-header">
            <span class="q-number">${qIdx + 1}</span>
            <div class="q-text">
              ${qText}
              ${isItem9 ? '<span class="q-badge danger">⚠️ Safety Monitored</span>' : ''}
              ${isReverse ? '<span class="q-badge reverse">🔄 Reverse-Scored Positive Item</span>' : ''}
            </div>
          </div>
          <div class="options-grid">
      `;

      options.forEach((opt) => {
        const isSelected = (selectedScore === opt.score);
        html += `
          <button type="button" 
                  class="option-btn ${isSelected ? 'selected' : ''}" 
                  data-score="${opt.score}"
                  onclick="window.screenersManager.setAnswer('${screenerKey}', ${qIdx}, ${opt.score})">
            <span class="option-score-pill">${opt.score}</span>
            <span class="option-label">${opt.label}</span>
          </button>
        `;
      });

      html += `
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
    this.updateSummaryPills();
  }

  setAnswer(screenerKey, qIdx, score) {
    if (screenerKey === 'role_screener') {
      this.answers.role_screener[this.selectedRole][qIdx] = score;
    } else {
      this.answers[screenerKey][qIdx] = score;
    }

    // Update active question buttons directly for immediate visual feedback
    const questionItems = document.querySelectorAll('.question-item');
    if (questionItems[qIdx]) {
      const btns = questionItems[qIdx].querySelectorAll('.option-btn');
      btns.forEach(btn => {
        const btnScore = parseInt(btn.dataset.score, 10);
        btn.classList.toggle('selected', btnScore === score);
      });
    }

    this.updateSummaryPills();

    // Trigger crisis safety alert if PHQ-9 item 9 > 0
    const alertEl = document.getElementById('crisis-safety-alert');
    if (alertEl) {
      if (this.answers.phq9[8] > 0) {
        alertEl.classList.remove('hidden');
      } else {
        alertEl.classList.add('hidden');
      }
    }
  }

  updateSummaryPills() {
    // Role Screener Pill
    const roleAnswers = this.answers.role_screener[this.selectedRole] || [0, 0, 0, 0, 0, 0];
    const roleTotal = roleAnswers.reduce((a, b) => a + b, 0);
    const roleBadge = document.getElementById('pill-role-score');
    if (roleBadge) roleBadge.innerText = `${roleTotal} / 18`;
    const subtabRoleBadge = document.getElementById('pill-subtab-role');
    if (subtabRoleBadge) subtabRoleBadge.innerText = `${roleTotal}/18`;

    // PHQ-9
    const phqTotal = this.answers.phq9.reduce((a, b) => a + b, 0);
    const phqBadge = document.getElementById('pill-phq9-score');
    if (phqBadge) phqBadge.innerText = `${phqTotal}/27`;

    // GAD-7
    const gadTotal = this.answers.gad7.reduce((a, b) => a + b, 0);
    const gadBadge = document.getElementById('pill-gad7-score');
    if (gadBadge) gadBadge.innerText = `${gadTotal}/21`;

    // PSS-10
    let pssTotal = 0;
    const rev = new Set([3, 4, 6, 7]);
    this.answers.pss10.forEach((val, idx) => {
      pssTotal += rev.has(idx) ? (4 - val) : val;
    });
    const pssBadge = document.getElementById('pill-pss10-score');
    if (pssBadge) pssBadge.innerText = `${pssTotal}/40`;
  }

  getPayload() {
    return {
      profile_role: this.selectedRole,
      phq9: this.answers.phq9,
      gad7: this.answers.gad7,
      pss10: this.answers.pss10,
      role_screener: this.answers.role_screener[this.selectedRole] || [0, 0, 0, 0, 0, 0]
    };
  }

  loadSampleAnswers(type = 'moderate', role = null) {
    if (role) {
      this.selectRole(role);
    }
    const currentRole = this.selectedRole;

    if (type === 'thriving') {
      this.answers.phq9 = [0, 0, 1, 0, 0, 0, 0, 0, 0];
      this.answers.gad7 = [0, 1, 0, 0, 0, 0, 0];
      this.answers.pss10 = [1, 0, 1, 3, 3, 0, 3, 3, 1, 0];
      this.answers.role_screener[currentRole] = [0, 1, 0, 0, 0, 0];
    } else if (type === 'masked') {
      this.answers.phq9 = [1, 0, 1, 0, 0, 0, 0, 0, 0];
      this.answers.gad7 = [1, 0, 1, 0, 0, 0, 0];
      this.answers.pss10 = [1, 1, 1, 2, 2, 1, 2, 2, 1, 1];
      this.answers.role_screener[currentRole] = [1, 1, 0, 1, 0, 1];
    } else {
      // High/Moderate Role Strain
      this.answers.phq9 = [1, 2, 2, 2, 1, 1, 2, 0, 0];
      this.answers.gad7 = [2, 2, 3, 2, 1, 1, 1];
      this.answers.pss10 = [3, 2, 3, 1, 1, 3, 1, 1, 3, 2];
      this.answers.role_screener[currentRole] = [2, 3, 2, 2, 2, 1];
    }

    this.renderActiveScreener();
    this.updateSummaryPills();
  }
}

window.screenersManager = new ScreenersManager();
