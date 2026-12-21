/**
 * AURA Wellness: Main Application Controller & State Orchestrator
 */

class AppController {
  constructor() {
    this.activeTab = 'classroom';
    this.initTheme();
    this.initNavigation();
    this.initSampleProfiles();
  }

  initTheme() {
    const savedTheme = localStorage.getItem('aura_theme') || 'light';
    if (savedTheme === 'dark') {
      document.body.classList.add('dark-theme');
    }
    this.updateThemeButtonLabel();
  }

  toggleTheme() {
    document.body.classList.toggle('dark-theme');
    const isDark = document.body.classList.contains('dark-theme');
    localStorage.setItem('aura_theme', isDark ? 'dark' : 'light');
    this.updateThemeButtonLabel();
    showToast(`Switched to ${isDark ? 'Dark Theme' : 'Light Theme'}`, 'info');
  }

  updateThemeButtonLabel() {
    const btn = document.getElementById('btn-theme-toggle');
    if (!btn) return;
    const isDark = document.body.classList.contains('dark-theme');
    const sunIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`;
    const moonIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
    btn.innerHTML = isDark ? `${sunIcon} <span>Light Mode</span>` : `${moonIcon} <span>Dark Mode</span>`;
  }

  initNavigation() {
    const navButtons = document.querySelectorAll('.nav-tab-btn');
    navButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const tabId = btn.dataset.tab;
        this.switchTab(tabId);
      });
    });
  }

  switchTab(tabId) {
    this.activeTab = tabId;
    
    // Update nav buttons
    document.querySelectorAll('.nav-tab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tabId);
    });
    
    // Update panels
    document.querySelectorAll('.tab-content-panel').forEach(p => {
      p.classList.toggle('active', p.id === `tab-${tabId}`);
    });
  }

  initSampleProfiles() {
    const sampleBtn = document.getElementById('btn-load-sample-profile');
    if (sampleBtn) {
      const presets = ['phone', 'focused', 'looking_away'];
      let currentIdx = 0;
      sampleBtn.addEventListener('click', () => {
        if (this.activeTab === 'classroom' && window.classroomMonitor) {
          window.classroomMonitor.simulateActivity(presets[currentIdx]);
          currentIdx = (currentIdx + 1) % presets.length;
        } else {
          const ferPresets = ['thriving', 'masked', 'academic_strain'];
          this.loadSamplePreset(ferPresets[currentIdx]);
          currentIdx = (currentIdx + 1) % ferPresets.length;
        }
      });
    }
  }

  loadSamplePreset(presetType) {
    if (presetType === 'thriving') {
      window.faceTracker?.updateEmotions({ happy: 0.72, neutral: 0.20, sad: 0.02, fearful: 0.02, angry: 0.01, surprised: 0.03, disgusted: 0.0 });
      showToast('Loaded "Content & Happy" FER Expression preset', 'success');
    } else if (presetType === 'masked') {
      window.faceTracker?.updateEmotions({ happy: 0.05, neutral: 0.30, sad: 0.40, fearful: 0.20, angry: 0.03, surprised: 0.01, disgusted: 0.01 });
      showToast('Loaded "Distress & Sadness" FER Expression preset', 'info');
    } else {
      window.faceTracker?.updateEmotions({ happy: 0.04, neutral: 0.35, sad: 0.15, fearful: 0.38, angry: 0.05, surprised: 0.02, disgusted: 0.01 });
      showToast('Loaded "Anxiety & Tension" FER Expression preset', 'warning');
    }
  }
}

// Toast notification helper
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  
  const toast = document.createElement('div');
  toast.className = 'toast';
  
  let iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" style="color: var(--primary);"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
  if (type === 'success') {
    iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" style="color: var(--status-success);"><polyline points="20 6 9 17 4 12"/></svg>`;
  } else if (type === 'error') {
    iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" style="color: var(--status-danger);"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
  }
  
  toast.innerHTML = `${iconSvg} <span>${message}</span>`;
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// Boot up app on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  window.appController = new AppController();
  console.log('AURA Multimodal Student Wellness platform initialized.');
});
