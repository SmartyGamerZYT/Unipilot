/**
 * AURA: Classroom Study Monitor & Phone Distraction Detection
 * Computer-vision based system using laptop camera to monitor student study activity
 * and identify mobile phone distractions in real-time.
 * 
 * Design: Simple, clean, human-centered, easy to understand.
 */

class ClassroomMonitor {
  constructor() {
    this.videoEl = document.getElementById('classroom-video');
    this.canvasEl = document.getElementById('classroom-canvas');
    this.ctx = this.canvasEl ? this.canvasEl.getContext('2d') : null;

    // State flags
    this.isRunning = false;
    this.isModelLoaded = false;
    this.isStreaming = false;
    this.animationFrameId = null;
    this.timerIntervalId = null;
    this.cocoModel = null;
    this.audioAlertEnabled = true;

    // Detection state
    this.currentActivity = 'focused'; // 'focused' | 'phone' | 'looking_away' | 'absent'
    this.consecutivePhoneFrames = 0;
    this.consecutiveLookingAwayFrames = 0;
    this.phoneAlertPlayedForCurrentIncident = false;
    this.activePhoneIncidentStart = null;

    // Session Statistics (in seconds)
    this.sessionStartTime = null;
    this.totalSeconds = 0;
    this.focusedSeconds = 0;
    this.phoneSeconds = 0;
    this.lookingAwaySeconds = 0;
    this.absentSeconds = 0;
    this.phoneIncidentsCount = 0;

    // Event log
    this.events = [];

    // Simulated test state
    this.simulatedMode = false;
    this.simulatedType = null;
    this.simulatedInterval = null;

    this.audioCtx = null;

    this.initElements();
    this.initEventListeners();
  }

  initElements() {
    // Buttons
    this.btnStart = document.getElementById('btn-classroom-start');
    this.btnPause = document.getElementById('btn-classroom-pause');
    this.btnReset = document.getElementById('btn-classroom-reset');
    this.btnAudioToggle = document.getElementById('btn-classroom-audio');

    // Status & Badges
    this.statusBanner = document.getElementById('classroom-status-banner');
    this.statusBadge = document.getElementById('classroom-status-badge');
    this.statusDescription = document.getElementById('classroom-status-desc');
    this.cameraStatusPill = document.getElementById('classroom-camera-pill');
    this.videoOverlayBadge = document.getElementById('classroom-overlay-badge');

    // Timers & Metrics
    this.sessionTimer = document.getElementById('classroom-timer-val');
    this.focusScoreVal = document.getElementById('classroom-focus-score');
    this.focusScoreBar = document.getElementById('classroom-score-bar');
    this.timeFocusedVal = document.getElementById('classroom-time-focused');
    this.timePhoneVal = document.getElementById('classroom-time-phone');
    this.phoneAlertsCountVal = document.getElementById('classroom-phone-alerts-count');

    // Breakdown Bars
    this.barFocused = document.getElementById('bar-classroom-focused');
    this.barPhone = document.getElementById('bar-classroom-phone');
    this.barLookingAway = document.getElementById('bar-classroom-away');
    this.pctFocused = document.getElementById('pct-classroom-focused');
    this.pctPhone = document.getElementById('pct-classroom-phone');
    this.pctLookingAway = document.getElementById('pct-classroom-away');

    // Timeline Log
    this.timelineContainer = document.getElementById('classroom-timeline-list');
  }

  initEventListeners() {
    this.btnStart?.addEventListener('click', () => this.startMonitoring());
    this.btnPause?.addEventListener('click', () => this.pauseMonitoring());
    this.btnReset?.addEventListener('click', () => this.resetSession());
    this.btnAudioToggle?.addEventListener('click', () => this.toggleAudioNudge());

    // Scenario test buttons
    document.querySelectorAll('[data-sim-scenario]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const scenario = e.currentTarget.dataset.simScenario;
        this.simulateActivity(scenario);
      });
    });

    const btnClearLog = document.getElementById('btn-clear-timeline');
    if (btnClearLog) {
      btnClearLog.addEventListener('click', () => this.clearTimeline());
    }
  }

  // Soft human-pleasant audio chime using Web Audio API (no external MP3 needed)
  playSoftChime() {
    if (!this.audioAlertEnabled) return;
    try {
      if (!this.audioCtx) {
        this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }

      const now = this.audioCtx.currentTime;

      // Two-tone gentle notification chime (E5 -> G5)
      const osc1 = this.audioCtx.createOscillator();
      const osc2 = this.audioCtx.createOscillator();
      const gainNode = this.audioCtx.createGain();

      osc1.type = 'sine';
      osc2.type = 'sine';

      osc1.frequency.setValueAtTime(659.25, now); // E5
      osc1.frequency.setValueAtTime(783.99, now + 0.12); // G5

      osc2.frequency.setValueAtTime(1318.5, now); // soft octave overtone
      osc2.frequency.setValueAtTime(1567.98, now + 0.12);

      // Smooth amplitude envelope
      gainNode.gain.setValueAtTime(0.001, now);
      gainNode.gain.linearRampToValueAtTime(0.18, now + 0.04);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(this.audioCtx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.45);
      osc2.stop(now + 0.45);
    } catch (e) {
      console.warn('Web Audio chime not allowed or failed:', e);
    }
  }

  toggleAudioNudge() {
    this.audioAlertEnabled = !this.audioAlertEnabled;
    if (this.btnAudioToggle) {
      if (this.audioAlertEnabled) {
        this.btnAudioToggle.classList.remove('off');
        this.btnAudioToggle.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/>
          </svg>
          <span>Chime Alert: On</span>
        `;
        showToast('Gentle audio alert enabled for phone distractions', 'info');
      } else {
        this.btnAudioToggle.classList.add('off');
        this.btnAudioToggle.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <line x1="1" y1="1" x2="23" y2="23"/>
            <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/>
            <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"/>
          </svg>
          <span>Chime Alert: Off</span>
        `;
        showToast('Audio alert muted', 'info');
      }
    }
  }

  async loadModel() {
    if (this.isModelLoaded) return true;
    try {
      this.updateCameraPill('Loading detection model...', 'standby');
      if (typeof cocoSsd !== 'undefined') {
        this.cocoModel = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
        this.isModelLoaded = true;
        this.updateCameraPill('Camera Ready', 'standby');
        return true;
      } else {
        console.warn('COCO-SSD not available, using built-in face and heuristic detector.');
        return false;
      }
    } catch (err) {
      console.warn('COCO-SSD load error:', err);
      return false;
    }
  }

  async startMonitoring() {
    if (this.isRunning) return;

    await this.loadModel();

    try {
      const constraints = {
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.videoEl.srcObject = stream;

      await new Promise((resolve) => {
        this.videoEl.onloadedmetadata = () => {
          this.videoEl.play();
          resolve();
        };
      });

      this.isStreaming = true;
      this.canvasEl.width = this.videoEl.videoWidth || 640;
      this.canvasEl.height = this.videoEl.videoHeight || 480;

      this.isRunning = true;
      this.simulatedMode = false;
      this.updateCameraPill('Monitoring Active', 'recording');

      this.btnStart?.classList.add('hidden');
      this.btnPause?.classList.remove('hidden');

      if (!this.sessionStartTime) {
        this.sessionStartTime = Date.now();
        this.logEvent('start', 'Study session started', 'Monitoring student focus and phone activity');
      }

      this.startTimerLoop();
      this.detectLoop();
      showToast('Classroom monitoring active. Camera tracking focus & phone usage.', 'success');

    } catch (err) {
      console.error('Camera access error:', err);
      showToast('Camera unavailable or permission denied. Starting demo mode.', 'info');
      this.startSimulatedMode();
    }
  }

  pauseMonitoring() {
    this.isRunning = false;

    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    if (this.timerIntervalId) {
      clearInterval(this.timerIntervalId);
      this.timerIntervalId = null;
    }

    if (this.simulatedInterval) {
      clearInterval(this.simulatedInterval);
      this.simulatedInterval = null;
    }

    if (this.videoEl && this.videoEl.srcObject) {
      const tracks = this.videoEl.srcObject.getTracks();
      tracks.forEach(track => track.stop());
      this.videoEl.srcObject = null;
    }
    this.isStreaming = false;

    this.updateCameraPill('Monitoring Paused', 'standby');
    this.btnStart?.classList.remove('hidden');
    this.btnPause?.classList.add('hidden');

    this.logEvent('pause', 'Session paused', `Total focus: ${this.formatTime(this.focusedSeconds)}`);
    this.syncSessionToBackend();
    showToast('Classroom monitoring paused', 'info');
  }

  resetSession() {
    this.pauseMonitoring();

    this.sessionStartTime = null;
    this.totalSeconds = 0;
    this.focusedSeconds = 0;
    this.phoneSeconds = 0;
    this.lookingAwaySeconds = 0;
    this.absentSeconds = 0;
    this.phoneIncidentsCount = 0;
    this.currentActivity = 'focused';
    this.activePhoneIncidentStart = null;
    this.events = [];

    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
    }

    this.updateUI();
    this.updateStatusBanner('focused', 'Ready to begin study session');
    this.renderTimeline();
    showToast('Session metrics and timeline reset', 'info');
  }

  startTimerLoop() {
    if (this.timerIntervalId) clearInterval(this.timerIntervalId);

    this.timerIntervalId = setInterval(() => {
      if (!this.isRunning) return;

      this.totalSeconds++;

      if (this.currentActivity === 'focused') {
        this.focusedSeconds++;
      } else if (this.currentActivity === 'phone') {
        this.phoneSeconds++;
      } else if (this.currentActivity === 'looking_away') {
        this.lookingAwaySeconds++;
      } else if (this.currentActivity === 'absent') {
        this.absentSeconds++;
      }

      this.updateUI();
    }, 1000);
  }

  async detectLoop() {
    if (!this.isRunning || !this.isStreaming) return;

    try {
      let phoneDetected = false;
      let personDetected = false;
      let phoneBox = null;
      let personBox = null;
      let headTurned = false;

      // 1. Run COCO-SSD object detection
      if (this.cocoModel && this.videoEl.readyState >= 2) {
        const predictions = await this.cocoModel.detect(this.videoEl);

        for (const pred of predictions) {
          // Detect phone / mobile device
          if ((pred.class === 'cell phone' || pred.class === 'remote') && pred.score >= 0.40) {
            phoneDetected = true;
            phoneBox = pred.bbox; // [x, y, width, height]
          }
          // Detect student person
          if (pred.class === 'person' && pred.score >= 0.45) {
            personDetected = true;
            personBox = pred.bbox;
          }
        }
      }

      // 2. Run Face-API for face presence & head orientation (if available)
      if (typeof faceapi !== 'undefined' && window.faceTracker && window.faceTracker.isModelsLoaded) {
        try {
          const faceDetection = await faceapi
            .detectSingleFace(this.videoEl, new faceapi.TinyFaceDetectorOptions({ scoreThreshold: 0.4 }))
            .withFaceLandmarks();

          if (faceDetection) {
            personDetected = true;
            const landmarks = faceDetection.landmarks;
            const nose = landmarks.getNose();
            const leftEye = landmarks.getLeftEye();
            const rightEye = landmarks.getRightEye();

            // Head yaw check: nose deviation from eye center
            const eyeMidX = (leftEye[0].x + rightEye[3].x) / 2;
            const noseX = nose[3].x;
            const eyeDist = Math.abs(rightEye[3].x - leftEye[0].x);

            if (eyeDist > 20) {
              const yawOffset = (noseX - eyeMidX) / eyeDist;
              if (Math.abs(yawOffset) > 0.38) {
                headTurned = true;
              }
            }
          }
        } catch (e) {
          // Face-API optional step
        }
      }

      // 3. Evaluate State Machine
      let newActivity = 'focused';

      if (phoneDetected) {
        this.consecutivePhoneFrames++;
        if (this.consecutivePhoneFrames >= 2) {
          newActivity = 'phone';
        }
      } else {
        this.consecutivePhoneFrames = 0;
      }

      if (newActivity !== 'phone') {
        if (!personDetected) {
          newActivity = 'absent';
        } else if (headTurned) {
          this.consecutiveLookingAwayFrames++;
          if (this.consecutiveLookingAwayFrames >= 3) {
            newActivity = 'looking_away';
          }
        } else {
          this.consecutiveLookingAwayFrames = 0;
          newActivity = 'focused';
        }
      }

      // 4. Handle State Transitions
      this.handleActivityTransition(newActivity);

      // 5. Render Clean Overlay on Canvas
      this.renderCanvasOverlay(phoneBox, personBox);

    } catch (err) {
      console.warn('Classroom detection loop step:', err);
    }

    // Schedule next frame with ~150ms interval for smooth, low CPU monitoring
    setTimeout(() => {
      if (this.isRunning) {
        this.animationFrameId = requestAnimationFrame(() => this.detectLoop());
      }
    }, 140);
  }

  handleActivityTransition(newActivity) {
    const prevActivity = this.currentActivity;

    if (newActivity === 'phone') {
      if (prevActivity !== 'phone') {
        // New phone distraction incident started
        this.phoneIncidentsCount++;
        this.activePhoneIncidentStart = Date.now();
        this.phoneAlertPlayedForCurrentIncident = false;
        this.logEvent('phone_start', 'Mobile phone in use', 'Student picked up mobile phone instead of studying');
      }

      // If phone active for >= 2 seconds, play friendly chime once
      if (this.activePhoneIncidentStart && (Date.now() - this.activePhoneIncidentStart >= 1800)) {
        if (!this.phoneAlertPlayedForCurrentIncident) {
          this.playSoftChime();
          this.phoneAlertPlayedForCurrentIncident = true;
          showToast('📱 Reminder: Please refocus on class material', 'error');
        }
      }
    } else if (prevActivity === 'phone' && newActivity !== 'phone') {
      // Returned from phone distraction
      const durationSec = this.activePhoneIncidentStart
        ? Math.max(1, Math.round((Date.now() - this.activePhoneIncidentStart) / 1000))
        : 1;
      this.logEvent('phone_end', 'Returned to study material', `Phone used for ${durationSec}s`);
      this.activePhoneIncidentStart = null;
      this.phoneAlertPlayedForCurrentIncident = false;
    } else if (prevActivity !== 'looking_away' && newActivity === 'looking_away') {
      this.logEvent('look_away', 'Looking away from screen', 'Student attention drifted away from study area');
    } else if (prevActivity === 'absent' && newActivity !== 'absent') {
      this.logEvent('student_return', 'Student returned to desk', 'Active study resumed');
    }

    this.currentActivity = newActivity;
    this.updateStatusBanner(newActivity);
  }

  renderCanvasOverlay(phoneBox, personBox) {
    if (!this.ctx || !this.canvasEl) return;
    const ctx = this.ctx;
    const w = this.canvasEl.width;
    const h = this.canvasEl.height;

    ctx.clearRect(0, 0, w, h);

    // Render Clean Rounded Phone Bounding Box (Soft Coral / Red)
    if (phoneBox) {
      const [x, y, bw, bh] = phoneBox;
      ctx.save();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      this.drawRoundedRect(ctx, x, y, bw, bh, 8);
      ctx.stroke();

      // Clean, human tag pill
      const tagText = '📱 Mobile Phone';
      ctx.font = '600 12px Inter, sans-serif';
      const textWidth = ctx.measureText(tagText).width;
      const tagH = 22;
      const tagW = textWidth + 16;
      const tagX = Math.max(6, x);
      const tagY = Math.max(tagH + 4, y - 6);

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      this.drawRoundedRect(ctx, tagX, tagY - tagH, tagW, tagH, 5);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.fillText(tagText, tagX + 8, tagY - 6);
      ctx.restore();
    }

    // Render Clean Student Presence Outline (Soft Neutral Gray/Teal)
    if (personBox && !phoneBox) {
      const [px, py, pw, ph] = personBox;
      ctx.save();
      ctx.strokeStyle = this.currentActivity === 'focused' ? 'rgba(16, 185, 129, 0.5)' : 'rgba(245, 158, 11, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      this.drawRoundedRect(ctx, px, py, pw, ph, 10);
      ctx.stroke();

      const label = this.currentActivity === 'focused' ? '✓ Student Focused' : '👁 Looking Away';
      ctx.font = '500 11px Inter, sans-serif';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = this.currentActivity === 'focused' ? 'rgba(16, 185, 129, 0.9)' : 'rgba(245, 158, 11, 0.9)';
      ctx.beginPath();
      this.drawRoundedRect(ctx, px, py - 20, tw + 14, 18, 4);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, px + 7, py - 6);
      ctx.restore();
    }
  }

  drawRoundedRect(ctx, x, y, width, height, radius) {
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
  }

  updateStatusBanner(state, customDesc = null) {
    if (!this.statusBadge || !this.statusDescription) return;

    // Reset status classes
    this.statusBanner?.classList.remove('status-focused', 'status-phone', 'status-away', 'status-absent');

    if (state === 'phone') {
      this.statusBanner?.classList.add('status-phone');
      this.statusBadge.innerHTML = `<span class="badge-icon">📱</span> Mobile Phone in Use`;
      this.statusBadge.className = 'status-pill danger-prominent';
      this.statusDescription.innerText = customDesc || 'Distraction detected: Student is using a mobile phone instead of studying.';
      if (this.videoOverlayBadge) {
        this.videoOverlayBadge.className = 'camera-overlay-badge badge-phone';
        this.videoOverlayBadge.innerHTML = `⚠️ Phone Detected`;
      }
    } else if (state === 'looking_away') {
      this.statusBanner?.classList.add('status-away');
      this.statusBadge.innerHTML = `<span class="badge-icon">👁️</span> Looking Away`;
      this.statusBadge.className = 'status-pill warning';
      this.statusDescription.innerText = customDesc || 'Student head is turned away from the class or study material.';
      if (this.videoOverlayBadge) {
        this.videoOverlayBadge.className = 'camera-overlay-badge badge-away';
        this.videoOverlayBadge.innerHTML = `👁️ Head Turned`;
      }
    } else if (state === 'absent') {
      this.statusBanner?.classList.add('status-absent');
      this.statusBadge.innerHTML = `<span class="badge-icon">👤</span> Away from Desk`;
      this.statusBadge.className = 'status-pill standby';
      this.statusDescription.innerText = customDesc || 'No student detected in front of the laptop camera.';
      if (this.videoOverlayBadge) {
        this.videoOverlayBadge.className = 'camera-overlay-badge badge-standby';
        this.videoOverlayBadge.innerHTML = `👤 Away`;
      }
    } else {
      this.statusBanner?.classList.add('status-focused');
      this.statusBadge.innerHTML = `<span class="badge-icon">✓</span> Attentive & Studying`;
      this.statusBadge.className = 'status-pill active';
      this.statusDescription.innerText = customDesc || 'Student is actively engaged and focused on study material.';
      if (this.videoOverlayBadge) {
        this.videoOverlayBadge.className = 'camera-overlay-badge badge-focused';
        this.videoOverlayBadge.innerHTML = `✓ Attentive`;
      }
    }
  }

  updateUI() {
    // 1. Session Timer
    if (this.sessionTimer) {
      this.sessionTimer.innerText = this.formatTime(this.totalSeconds);
    }

    // 2. Times
    if (this.timeFocusedVal) {
      this.timeFocusedVal.innerText = this.formatTime(this.focusedSeconds);
    }
    if (this.timePhoneVal) {
      this.timePhoneVal.innerText = this.formatTime(this.phoneSeconds);
    }
    if (this.phoneAlertsCountVal) {
      this.phoneAlertsCountVal.innerText = `${this.phoneIncidentsCount} ${this.phoneIncidentsCount === 1 ? 'alert' : 'alerts'}`;
    }

    // 3. Focus Score Calculation
    const activeStudyTime = this.focusedSeconds + this.phoneSeconds + this.lookingAwaySeconds;
    const focusScore = activeStudyTime > 0
      ? Math.round((this.focusedSeconds / activeStudyTime) * 100)
      : 100;

    if (this.focusScoreVal) {
      this.focusScoreVal.innerText = `${focusScore}%`;
      if (focusScore >= 80) {
        this.focusScoreVal.style.color = 'var(--status-success)';
      } else if (focusScore >= 60) {
        this.focusScoreVal.style.color = 'var(--status-warning)';
      } else {
        this.focusScoreVal.style.color = 'var(--status-danger)';
      }
    }

    if (this.focusScoreBar) {
      this.focusScoreBar.style.width = `${focusScore}%`;
    }

    // 4. Breakdown Percentages
    if (activeStudyTime > 0) {
      const pctF = Math.round((this.focusedSeconds / activeStudyTime) * 100);
      const pctP = Math.round((this.phoneSeconds / activeStudyTime) * 100);
      const pctA = Math.max(0, 100 - pctF - pctP);

      if (this.barFocused) this.barFocused.style.width = `${pctF}%`;
      if (this.barPhone) this.barPhone.style.width = `${pctP}%`;
      if (this.barLookingAway) this.barLookingAway.style.width = `${pctA}%`;

      if (this.pctFocused) this.pctFocused.innerText = `${pctF}%`;
      if (this.pctPhone) this.pctPhone.innerText = `${pctP}%`;
      if (this.pctLookingAway) this.pctLookingAway.innerText = `${pctA}%`;
    }
  }

  formatTime(totalSec) {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  updateCameraPill(text, type = 'standby') {
    if (this.cameraStatusPill) {
      this.cameraStatusPill.innerText = text;
      this.cameraStatusPill.className = `status-pill ${type}`;
    }
  }

  logEvent(type, title, detail) {
    const now = new Date();
    const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    const eventObj = {
      id: Date.now() + Math.random(),
      time: timeString,
      type,
      title,
      detail
    };

    this.events.unshift(eventObj);
    if (this.events.length > 25) this.events.pop();

    this.renderTimeline();
  }

  renderTimeline() {
    if (!this.timelineContainer) return;

    if (this.events.length === 0) {
      this.timelineContainer.innerHTML = `
        <div class="timeline-empty-state">
          <span>No activity logged yet. Click <strong>Start Monitoring</strong> or test a scenario.</span>
        </div>
      `;
      return;
    }

    const typeIcons = {
      phone_start: { icon: '📱', cls: 'event-danger' },
      phone_end: { icon: '✓', cls: 'event-success' },
      look_away: { icon: '👁️', cls: 'event-warning' },
      student_return: { icon: '👤', cls: 'event-info' },
      start: { icon: '▶', cls: 'event-info' },
      pause: { icon: '⏸', cls: 'event-standby' }
    };

    this.timelineContainer.innerHTML = this.events.map(ev => {
      const meta = typeIcons[ev.type] || { icon: '•', cls: 'event-info' };
      return `
        <div class="timeline-item ${meta.cls}">
          <div class="timeline-time">${ev.time}</div>
          <div class="timeline-icon">${meta.icon}</div>
          <div class="timeline-body">
            <strong class="timeline-title">${ev.title}</strong>
            <span class="timeline-detail">${ev.detail}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  clearTimeline() {
    this.events = [];
    this.renderTimeline();
    showToast('Activity log cleared', 'info');
  }

  // Interactive Scenario Simulator for instant evaluator/teacher testing
  simulateActivity(scenario) {
    if (!this.isRunning) {
      this.isRunning = true;
      this.startTimerLoop();
      this.btnStart?.classList.add('hidden');
      this.btnPause?.classList.remove('hidden');
      this.updateCameraPill('Demo Testing Mode', 'recording');
      if (!this.sessionStartTime) {
        this.sessionStartTime = Date.now();
      }
    }

    this.simulatedMode = true;
    this.simulatedType = scenario;

    if (this.ctx && this.canvasEl) {
      this.ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
    }

    if (scenario === 'phone') {
      this.handleActivityTransition('phone');
      // Draw simulated phone box on canvas
      if (this.ctx && this.canvasEl) {
        const w = this.canvasEl.width || 640;
        const h = this.canvasEl.height || 480;
        this.renderCanvasOverlay([w / 2 - 40, h / 2 + 30, 80, 140], [w / 2 - 140, h / 2 - 160, 280, 320]);
      }
      showToast('Simulated Scenario: Student is using mobile phone', 'error');
    } else if (scenario === 'looking_away') {
      this.handleActivityTransition('looking_away');
      if (this.ctx && this.canvasEl) {
        const w = this.canvasEl.width || 640;
        const h = this.canvasEl.height || 480;
        this.renderCanvasOverlay(null, [w / 2 - 140, h / 2 - 160, 280, 320]);
      }
      showToast('Simulated Scenario: Student head turned away', 'warning');
    } else if (scenario === 'absent') {
      this.handleActivityTransition('absent');
      if (this.ctx && this.canvasEl) {
        this.ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
      }
      showToast('Simulated Scenario: Student left desk', 'info');
    } else {
      // focused
      this.handleActivityTransition('focused');
      if (this.ctx && this.canvasEl) {
        const w = this.canvasEl.width || 640;
        const h = this.canvasEl.height || 480;
        this.renderCanvasOverlay(null, [w / 2 - 140, h / 2 - 160, 280, 320]);
      }
      showToast('Simulated Scenario: Student attentively studying', 'success');
    }

    this.updateUI();
  }

  // Automatic Fallback Demo loop if camera is denied
  startSimulatedMode() {
    this.isRunning = true;
    this.simulatedMode = true;
    this.updateCameraPill('Demo Simulation', 'recording');
    this.btnStart?.classList.add('hidden');
    this.btnPause?.classList.remove('hidden');

    if (!this.sessionStartTime) {
      this.sessionStartTime = Date.now();
      this.logEvent('start', 'Demo study session started', 'Interactive simulated classroom mode');
    }

    this.startTimerLoop();

    // Alternate between studying and occasional phone check in demo
    let cycle = 0;
    this.simulatedInterval = setInterval(() => {
      cycle = (cycle + 1) % 12;
      if (cycle === 4 || cycle === 5) {
        this.simulateActivity('phone');
      } else if (cycle === 9) {
        this.simulateActivity('looking_away');
      } else {
        this.simulateActivity('focused');
      }
    }, 4000);

    this.simulateActivity('focused');
  }

  async syncSessionToBackend() {
    if (this.totalSeconds < 3) return;

    try {
      const payload = {
        duration_seconds: this.totalSeconds,
        focused_seconds: this.focusedSeconds,
        phone_seconds: this.phoneSeconds,
        looking_away_seconds: this.lookingAwaySeconds,
        absent_seconds: this.absentSeconds,
        focus_score: this.focusedSeconds > 0
          ? Math.round((this.focusedSeconds / Math.max(1, this.focusedSeconds + this.phoneSeconds + this.lookingAwaySeconds)) * 100)
          : 100,
        phone_incidents: this.phoneIncidentsCount,
        events: this.events
      };

      await fetch('/api/health-monitor/api/classroom/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (e) {
      // Offline fallback
    }
  }
}

// Instantiate global classroom monitor on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  window.classroomMonitor = new ClassroomMonitor();
});
