/**
 * AURA Wellness: Interactive Grounding, 4-7-8 Breathing Circle & Soundscapes Module
 */

class GroundingManager {
  constructor() {
    this.circleEl = document.getElementById('breathing-circle');
    this.phaseText = document.getElementById('breathing-phase-text');
    this.countdownText = document.getElementById('breathing-countdown');
    this.cycleCountText = document.getElementById('breathing-cycle-count');
    this.btnStart = document.getElementById('btn-start-breathing');
    this.btnStop = document.getElementById('btn-stop-breathing');
    
    this.audioCtx = null;
    this.isRunning = false;
    this.timerId = null;
    this.cyclesCompleted = 0;
    
    // Ambient Soundscape state
    this.activeSoundscape = null;
    this.soundscapeNodes = null;

    this.initChecklist();
  }

  initAudio() {
    if (!this.audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        this.audioCtx = new AudioContext();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  playTone(freq = 432, duration = 0.4) {
    try {
      this.initAudio();
      if (!this.audioCtx) return;
      
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, this.audioCtx.currentTime);
      
      gain.gain.setValueAtTime(0.01, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, this.audioCtx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + duration);
      
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      
      osc.start();
      osc.stop(this.audioCtx.currentTime + duration);
    } catch (e) {
      // Audio autoplay policy fallback
    }
  }

  toggleSoundscape(type) {
    this.initAudio();
    if (!this.audioCtx) return;

    if (this.activeSoundscape === type) {
      this.stopSoundscape();
      showToast(`Stopped ${type} soundscape`, 'info');
      return;
    }

    this.stopSoundscape();
    this.activeSoundscape = type;

    // Update soundscape cards visual active state
    document.querySelectorAll('.soundscape-card').forEach(card => {
      card.classList.toggle('active', card.dataset.soundscape === type);
    });

    try {
      if (type === 'alpha') {
        // Binaural Alpha Beats (200Hz Left, 210Hz Right -> 10Hz Alpha difference)
        const oscL = this.audioCtx.createOscillator();
        const oscR = this.audioCtx.createOscillator();
        const merger = this.audioCtx.createChannelMerger(2);
        const masterGain = this.audioCtx.createGain();

        oscL.type = 'sine'; oscL.frequency.value = 200;
        oscR.type = 'sine'; oscR.frequency.value = 210;

        oscL.connect(merger, 0, 0);
        oscR.connect(merger, 0, 1);

        masterGain.gain.setValueAtTime(0.08, this.audioCtx.currentTime);
        merger.connect(masterGain);
        masterGain.connect(this.audioCtx.destination);

        oscL.start(); oscR.start();
        this.soundscapeNodes = [oscL, oscR, masterGain];
      } else if (type === 'rain' || type === 'focus') {
        // Pink Noise Synthesizer for Gentle Rain or Deep Focus
        const bufferSize = 2 * this.audioCtx.sampleRate;
        const noiseBuffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          output[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
          output[i] *= 0.11;
          b6 = white * 0.115926;
        }

        const whiteNoise = this.audioCtx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;
        whiteNoise.loop = true;

        const filter = this.audioCtx.createBiquadFilter();
        filter.type = type === 'rain' ? 'lowpass' : 'bandpass';
        filter.frequency.value = type === 'rain' ? 800 : 400;

        const gain = this.audioCtx.createGain();
        gain.gain.setValueAtTime(0.06, this.audioCtx.currentTime);

        whiteNoise.connect(filter);
        filter.connect(gain);
        gain.connect(this.audioCtx.destination);

        whiteNoise.start();
        this.soundscapeNodes = [whiteNoise, filter, gain];
      }

      showToast(`Playing ${type} ambient soundscape`, 'success');
    } catch (e) {
      console.error('Audio soundscape error:', e);
    }
  }

  stopSoundscape() {
    if (this.soundscapeNodes) {
      this.soundscapeNodes.forEach(node => {
        try { if (node.stop) node.stop(); node.disconnect(); } catch (e) {}
      });
      this.soundscapeNodes = null;
    }
    this.activeSoundscape = null;
    document.querySelectorAll('.soundscape-card').forEach(card => card.classList.remove('active'));
  }

  startBreathing() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.cyclesCompleted = 0;
    if (this.cycleCountText) this.cycleCountText.innerText = '0 Cycles';
    
    if (this.btnStart) this.btnStart.classList.add('hidden');
    if (this.btnStop) this.btnStop.classList.remove('hidden');
    
    showToast('4-7-8 Breathing Started: Follow the expanding circle', 'info');
    this.runCycle();
  }

  runCycle() {
    if (!this.isRunning) return;
    
    // Phase 1: INHALE (4 Seconds)
    this.setPhase('Inhale (Nose)', 4, '#06b6d4', 1.35, 432);
    
    let countdown = 4;
    const inhaleInterval = setInterval(() => {
      if (!this.isRunning) { clearInterval(inhaleInterval); return; }
      countdown--;
      if (this.countdownText) this.countdownText.innerText = countdown;
      
      if (countdown <= 0) {
        clearInterval(inhaleInterval);
        
        // Phase 2: HOLD (7 Seconds)
        this.setPhase('Hold Breath', 7, '#8b5cf6', 1.35, 528);
        let holdCountdown = 7;
        const holdInterval = setInterval(() => {
          if (!this.isRunning) { clearInterval(holdInterval); return; }
          holdCountdown--;
          if (this.countdownText) this.countdownText.innerText = holdCountdown;
          
          if (holdCountdown <= 0) {
            clearInterval(holdInterval);
            
            // Phase 3: EXHALE (8 Seconds)
            this.setPhase('Exhale (Mouth)', 8, '#10b981', 0.95, 396);
            let exhaleCountdown = 8;
            const exhaleInterval = setInterval(() => {
              if (!this.isRunning) { clearInterval(exhaleInterval); return; }
              exhaleCountdown--;
              if (this.countdownText) this.countdownText.innerText = exhaleCountdown;
              
              if (exhaleCountdown <= 0) {
                clearInterval(exhaleInterval);
                this.cyclesCompleted++;
                if (this.cycleCountText) this.cycleCountText.innerText = `${this.cyclesCompleted} Cycles`;
                
                // Repeat next cycle
                if (this.isRunning) {
                  this.runCycle();
                }
              }
            }, 1000);
          }
        }, 1000);
      }
    }, 1000);
  }

  setPhase(label, seconds, color, scale, toneFreq) {
    if (this.phaseText) {
      this.phaseText.innerText = label;
      this.phaseText.style.color = color;
    }
    if (this.countdownText) {
      this.countdownText.innerText = seconds;
      this.countdownText.style.color = color;
    }
    if (this.circleEl) {
      this.circleEl.style.transform = `scale(${scale})`;
      this.circleEl.style.borderColor = color;
      this.circleEl.style.boxShadow = `0 0 45px ${color}66`;
    }
    this.playTone(toneFreq, 0.45);
  }

  stopBreathing() {
    this.isRunning = false;
    if (this.phaseText) this.phaseText.innerText = 'Ready';
    if (this.countdownText) this.countdownText.innerText = '4-7-8';
    if (this.circleEl) {
      this.circleEl.style.transform = 'scale(1)';
      this.circleEl.style.borderColor = 'var(--primary)';
      this.circleEl.style.boxShadow = '0 0 35px var(--primary-glow)';
    }
    
    if (this.btnStart) this.btnStart.classList.remove('hidden');
    if (this.btnStop) this.btnStop.classList.add('hidden');
    showToast('Breathing session paused', 'info');
  }

  initChecklist() {
    const steps = document.querySelectorAll('.grounding-step');
    steps.forEach(step => {
      step.addEventListener('click', () => {
        step.classList.toggle('completed');
      });
    });
  }
}

window.groundingManager = new GroundingManager();
