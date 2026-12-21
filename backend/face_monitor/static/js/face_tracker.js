/**
 * AURA Wellness: Real-Time Facial Emotion Recognition (FER) Module
 * Powered by Face-API (TensorFlow.js / WebGL / Canvas) with fallback offline models
 */

class FaceTrackerManager {
  constructor() {
    this.videoEl = document.getElementById('webcam-video');
    this.canvasEl = document.getElementById('webcam-canvas');
    this.ctx = this.canvasEl ? this.canvasEl.getContext('2d') : null;
    
    this.isModelsLoaded = false;
    this.isStreaming = false;
    this.animationFrameId = null;
    this.demoIntervalId = null;
    this.isDemoMode = false;
    
    // Emotion accumulator for triangulation session
    this.emotionHistory = [];
    this.lastEmotions = {
      happy: 0.0,
      neutral: 1.0,
      sad: 0.0,
      angry: 0.0,
      fearful: 0.0,
      disgusted: 0.0,
      surprised: 0.0
    };
    
    this.currentValence = 0.0;
    this.currentDominant = 'neutral';
    this.sampleCount = 0;
    
    this.initElements();
  }

  initElements() {
    this.statusPill = document.getElementById('fer-status-pill');
    this.dominantLabel = document.getElementById('fer-dominant-label');
    this.valenceVal = document.getElementById('fer-valence-val');
    this.valenceCursor = document.getElementById('valence-cursor');
    this.fpsDisplay = document.getElementById('fer-fps-display');
    this.sampleCountDisplay = document.getElementById('fer-samples-count');
    
    this.bars = {
      happy: document.getElementById('bar-happy'),
      neutral: document.getElementById('bar-neutral'),
      sad: document.getElementById('bar-sad'),
      fearful: document.getElementById('bar-fearful'),
      angry: document.getElementById('bar-angry'),
      surprised: document.getElementById('bar-surprised'),
      disgusted: document.getElementById('bar-disgusted')
    };
    
    this.pcts = {
      happy: document.getElementById('pct-happy'),
      neutral: document.getElementById('pct-neutral'),
      sad: document.getElementById('pct-sad'),
      fearful: document.getElementById('pct-fearful'),
      angry: document.getElementById('pct-angry'),
      surprised: document.getElementById('pct-surprised'),
      disgusted: document.getElementById('pct-disgusted')
    };
  }

  async loadModels() {
    if (this.isModelsLoaded) return true;
    
    try {
      this.updateStatus('Loading AI Models...', 'standby');
      // Load from local /api/health-monitor/static/models/
      const MODEL_URL = '/api/health-monitor/api/health-monitor/static/models';
      
      if (typeof faceapi === 'undefined') {
        console.warn('FaceAPI library not loaded, using fallback simulated telemetry mode.');
        return false;
      }
      
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL)
      ]);
      
      this.isModelsLoaded = true;
      this.updateStatus('AI Models Ready', 'active');
      return true;
    } catch (err) {
      console.warn('Could not load local face-api models or WebGL error:', err);
      this.updateStatus('Simulation Ready', 'standby');
      return false;
    }
  }

  async startCamera() {
    try {
      await this.loadModels();
      
      if (this.isDemoMode) {
        this.stopDemoMode();
      }
      
      const constraints = {
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        },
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
      this.updateStatus('Tracking Active', 'recording');
      
      // Match canvas dimensions to video
      this.canvasEl.width = this.videoEl.videoWidth || 640;
      this.canvasEl.height = this.videoEl.videoHeight || 480;
      
      this.trackLoop();
      showToast('Webcam Facial Emotion Tracking Started', 'success');
      
      document.getElementById('btn-start-camera')?.classList.add('hidden');
      document.getElementById('btn-stop-camera')?.classList.remove('hidden');
    } catch (err) {
      console.error('Webcam access error:', err);
      showToast('Webcam access denied or unavailable. Starting Live Interactive Demo Mode.', 'info');
      this.startDemoMode();
    }
  }

  stopCamera() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    
    if (this.videoEl && this.videoEl.srcObject) {
      const tracks = this.videoEl.srcObject.getTracks();
      tracks.forEach(track => track.stop());
      this.videoEl.srcObject = null;
    }
    
    this.isStreaming = false;
    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
    }
    
    this.updateStatus('Standby', 'standby');
    document.getElementById('btn-start-camera')?.classList.remove('hidden');
    document.getElementById('btn-stop-camera')?.classList.add('hidden');
  }

  async trackLoop() {
    if (!this.isStreaming) return;
    
    const startTime = performance.now();
    
    try {
      if (typeof faceapi !== 'undefined' && this.isModelsLoaded) {
        const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 });
        const detection = await faceapi
          .detectSingleFace(this.videoEl, options)
          .withFaceLandmarks()
          .withFaceExpressions();
          
        this.ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
        
        if (detection) {
          const dims = faceapi.matchDimensions(this.canvasEl, this.videoEl, true);
          const resized = faceapi.resizeResults(detection, dims);
          
          // Draw bounding box & custom futuristic HUD
          this.drawFuturisticFaceHUD(resized);
          
          // Update expressions telemetry
          this.updateEmotions(resized.expressions);
        } else {
          this.updateDominant('No Face Detected', '#94a3b8');
        }
      }
    } catch (err) {
      console.warn('Face track step error:', err);
    }
    
    const elapsed = performance.now() - startTime;
    const fps = Math.round(1000 / Math.max(elapsed, 16));
    if (this.fpsDisplay) this.fpsDisplay.innerText = `${Math.min(fps, 60)} FPS`;
    
    this.animationFrameId = requestAnimationFrame(() => this.trackLoop());
  }

  drawFuturisticFaceHUD(detection) {
    const box = detection.detection.box;
    const ctx = this.ctx;
    
    // Draw cyber corner brackets
    ctx.strokeStyle = '#06b6d4';
    ctx.lineWidth = 2.5;
    const cornerLength = 20;
    
    // Top-Left
    ctx.beginPath();
    ctx.moveTo(box.x, box.y + cornerLength);
    ctx.lineTo(box.x, box.y);
    ctx.lineTo(box.x + cornerLength, box.y);
    ctx.stroke();
    
    // Top-Right
    ctx.beginPath();
    ctx.moveTo(box.x + box.width - cornerLength, box.y);
    ctx.lineTo(box.x + box.width, box.y);
    ctx.lineTo(box.x + box.width, box.y + cornerLength);
    ctx.stroke();
    
    // Bottom-Left
    ctx.beginPath();
    ctx.moveTo(box.x, box.y + box.height - cornerLength);
    ctx.lineTo(box.x, box.y + box.height);
    ctx.lineTo(box.x + cornerLength, box.y + box.height);
    ctx.stroke();
    
    // Bottom-Right
    ctx.beginPath();
    ctx.moveTo(box.x + box.width - cornerLength, box.y + box.height);
    ctx.lineTo(box.x + box.width, box.y + box.height);
    ctx.lineTo(box.x + box.width, box.y + box.height - cornerLength);
    ctx.stroke();
    
    // Subtle facial landmarks
    if (detection.landmarks) {
      ctx.fillStyle = 'rgba(6, 182, 212, 0.6)';
      const positions = detection.landmarks.positions;
      for (let i = 0; i < positions.length; i += 2) {
        ctx.beginPath();
        ctx.arc(positions[i].x, positions[i].y, 1.8, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
  }

  updateEmotions(expressions) {
    if (!expressions) return;
    
    this.lastEmotions = {
      happy: expressions.happy || 0.0,
      neutral: expressions.neutral || 0.0,
      sad: expressions.sad || 0.0,
      fearful: expressions.fearful || 0.0,
      angry: expressions.angry || 0.0,
      surprised: expressions.surprised || 0.0,
      disgusted: expressions.disgusted || 0.0
    };
    
    // Record sample in history
    this.emotionHistory.push({
      timestamp: Date.now(),
      ...this.lastEmotions
    });
    this.sampleCount++;
    if (this.sampleCountDisplay) this.sampleCountDisplay.innerText = `${this.sampleCount} frames`;
    
    // Update progress bars & percentages
    for (const [emo, val] of Object.entries(this.lastEmotions)) {
      const pct = Math.round(val * 100);
      if (this.bars[emo]) this.bars[emo].style.width = `${pct}%`;
      if (this.pcts[emo]) this.pcts[emo].innerText = `${pct}%`;
    }
    
    // Find dominant
    const entries = Object.entries(this.lastEmotions);
    entries.sort((a, b) => b[1] - a[1]);
    const dominant = entries[0][0];
    const dominantVal = Math.round(entries[0][1] * 100);
    this.currentDominant = dominant;
    
    const colorMap = {
      happy: '#10b981',
      neutral: '#06b6d4',
      sad: '#818cf8',
      fearful: '#f59e0b',
      angry: '#ef4444',
      surprised: '#ec4899',
      disgusted: '#8b5cf6'
    };
    
    this.updateDominant(`${dominant.toUpperCase()} (${dominantVal}%)`, colorMap[dominant] || '#06b6d4');
    
    // Calculate Emotional Valence (-1.0 to +1.0)
    const positive = this.lastEmotions.happy + (0.3 * this.lastEmotions.surprised);
    const negative = (this.lastEmotions.sad * 0.35) + (this.lastEmotions.fearful * 0.30) + (this.lastEmotions.angry * 0.20) + (this.lastEmotions.disgusted * 0.15);
    const valence = Math.max(-1.0, Math.min(1.0, positive - negative));
    this.currentValence = valence;
    
    if (this.valenceVal) this.valenceVal.innerText = (valence > 0 ? `+${valence.toFixed(2)}` : valence.toFixed(2));
    if (this.valenceCursor) {
      const percentPos = ((valence + 1) / 2) * 100;
      this.valenceCursor.style.left = `${percentPos}%`;
    }
  }

  updateDominant(text, color) {
    if (this.dominantLabel) {
      this.dominantLabel.innerText = text;
      this.dominantLabel.style.color = color;
    }
  }

  updateStatus(text, type) {
    if (!this.statusPill) return;
    this.statusPill.innerText = text;
    this.statusPill.className = `status-pill ${type}`;
  }

  /**
   * Interactive Demo / Simulation mode for environments without a physical camera
   */
  startDemoMode() {
    this.isDemoMode = true;
    this.updateStatus('Demo Live Simulation', 'recording');
    showToast('Simulation Mode Active: Generating dynamic facial affect telemetry', 'info');
    
    let step = 0;
    this.demoIntervalId = setInterval(() => {
      step += 0.08;
      // Simulated realistic student expression waves (studying, slight tension, relief)
      const happy = Math.max(0.02, 0.25 + 0.2 * Math.sin(step));
      const neutral = Math.max(0.1, 0.5 + 0.15 * Math.cos(step * 0.7));
      const sad = Math.max(0.01, 0.1 + 0.08 * Math.sin(step * 1.3));
      const fearful = Math.max(0.01, 0.08 + 0.06 * Math.cos(step * 0.5));
      const angry = 0.02;
      const surprised = Math.max(0.01, 0.05 * Math.sin(step * 2));
      const disgusted = 0.01;
      
      const total = happy + neutral + sad + fearful + angry + surprised + disgusted;
      this.updateEmotions({
        happy: happy / total,
        neutral: neutral / total,
        sad: sad / total,
        fearful: fearful / total,
        angry: angry / total,
        surprised: surprised / total,
        disgusted: disgusted / total
      });
      
      // Render simulated facial wireframe on canvas
      this.renderSimulatedCanvas(step);
    }, 100);
  }

  renderSimulatedCanvas(step) {
    if (!this.ctx || !this.canvasEl) return;
    const w = this.canvasEl.width || 640;
    const h = this.canvasEl.height || 480;
    this.ctx.clearRect(0, 0, w, h);
    
    const cx = w / 2 + Math.sin(step * 0.5) * 20;
    const cy = h / 2 + Math.cos(step * 0.5) * 15;
    
    // Draw Face Oval
    this.ctx.strokeStyle = 'rgba(6, 182, 212, 0.6)';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.ellipse(cx, cy, 110, 140, 0, 0, 2 * Math.PI);
    this.ctx.stroke();
    
    // Draw Eyes
    this.ctx.fillStyle = '#06b6d4';
    this.ctx.beginPath();
    this.ctx.arc(cx - 40, cy - 25, 6, 0, 2 * Math.PI);
    this.ctx.arc(cx + 40, cy - 25, 6, 0, 2 * Math.PI);
    this.ctx.fill();
    
    // Draw Mouth (responds to smile/calm)
    this.ctx.beginPath();
    const mouthCurve = (this.lastEmotions.happy - this.lastEmotions.sad) * 20;
    this.ctx.moveTo(cx - 30, cy + 50);
    this.ctx.quadraticCurveTo(cx, cy + 50 + mouthCurve, cx + 30, cy + 50);
    this.ctx.stroke();
    
    // Cyber HUD box
    this.drawFuturisticFaceHUD({
      detection: { box: { x: cx - 130, y: cy - 160, width: 260, height: 320 } },
      landmarks: null
    });
  }

  stopDemoMode() {
    if (this.demoIntervalId) {
      clearInterval(this.demoIntervalId);
      this.demoIntervalId = null;
    }
    this.isDemoMode = false;
  }

  getSessionSummary() {
    if (this.emotionHistory.length === 0) {
      return {
        emotion_breakdown: this.lastEmotions,
        dominant_emotion: this.currentDominant,
        valence: this.currentValence,
        samples_count: this.sampleCount
      };
    }
    
    // Calculate average across sampled session
    const sum = { happy: 0, neutral: 0, sad: 0, fearful: 0, angry: 0, surprised: 0, disgusted: 0 };
    for (const frame of this.emotionHistory) {
      for (const k of Object.keys(sum)) {
        sum[k] += frame[k] || 0;
      }
    }
    const n = this.emotionHistory.length;
    const avg = {};
    for (const k of Object.keys(sum)) {
      avg[k] = sum[k] / n;
    }
    
    return {
      emotion_breakdown: avg,
      dominant_emotion: this.currentDominant,
      valence: this.currentValence,
      samples_count: n
    };
  }
}

// Instantiate global face tracker
window.faceTracker = new FaceTrackerManager();
