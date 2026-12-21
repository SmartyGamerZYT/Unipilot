/**
 * AURA Wellness: NLP Reflection Journal & Keyword Sentiment Module
 */

class NLPAnalyzerManager {
  constructor() {
    this.textarea = document.getElementById('journal-input');
    this.sentimentBadge = document.getElementById('nlp-sentiment-badge');
    this.distressBar = document.getElementById('nlp-distress-bar');
    this.distressVal = document.getElementById('nlp-distress-val');
    this.compoundVal = document.getElementById('nlp-compound-val');
    this.keywordsContainer = document.getElementById('nlp-keywords-container');
    
    this.lastAnalysis = null;
    this.debounceTimer = null;
    
    this.init();
  }

  init() {
    if (this.textarea) {
      this.textarea.addEventListener('input', () => {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(() => this.analyzeText(), 500);
      });
    }
  }

  async analyzeText() {
    const text = this.textarea ? this.textarea.value.trim() : '';
    if (!text) {
      this.resetAnalysis();
      return;
    }

    try {
      const resp = await fetch('/api/health-monitor/api/analyze-sentiment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      });
      
      if (!resp.ok) throw new Error('NLP API failed');
      const data = await resp.json();
      this.lastAnalysis = data;
      this.renderResults(data);
    } catch (err) {
      console.warn('NLP analysis error:', err);
    }
  }

  renderResults(data) {
    if (this.sentimentBadge) {
      this.sentimentBadge.innerText = data.sentiment_label;
      if (data.compound >= 0.2) {
        this.sentimentBadge.style.color = '#10b981';
        this.sentimentBadge.style.borderColor = 'rgba(16, 185, 129, 0.4)';
      } else if (data.compound <= -0.2) {
        this.sentimentBadge.style.color = '#f43f5e';
        this.sentimentBadge.style.borderColor = 'rgba(244, 63, 94, 0.4)';
      } else {
        this.sentimentBadge.style.color = '#06b6d4';
        this.sentimentBadge.style.borderColor = 'rgba(6, 182, 212, 0.4)';
      }
    }

    if (this.distressBar) {
      this.distressBar.style.width = `${data.distress_index}%`;
      if (data.distress_index > 50) {
        this.distressBar.style.background = 'linear-gradient(90deg, #f59e0b, #ef4444)';
      } else {
        this.distressBar.style.background = 'linear-gradient(90deg, #10b981, #06b6d4)';
      }
    }

    if (this.distressVal) this.distressVal.innerText = `${data.distress_index} / 100`;
    if (this.compoundVal) {
      const comp = data.compound;
      this.compoundVal.innerText = comp > 0 ? `+${comp.toFixed(2)}` : comp.toFixed(2);
    }

    // Render keyword chips
    if (this.keywordsContainer) {
      if (!data.detected_categories || data.detected_categories.length === 0) {
        this.keywordsContainer.innerHTML = `<span style="font-size: 0.8rem; color: var(--text-dim);">No specific stress triggers or coping patterns detected yet. Continue typing...</span>`;
      } else {
        let html = '';
        data.detected_categories.forEach(cat => {
          let tagClass = 'stress';
          if (cat.category_key === 'academic_pressure') tagClass = 'academic';
          else if (cat.category_key === 'sleep_fatigue') tagClass = 'sleep';
          else if (cat.category_key === 'positive_coping') tagClass = 'coping';
          
          cat.matched_words.forEach(word => {
            html += `
              <span class="keyword-tag ${tagClass}">
                <strong>${cat.label}:</strong> "${word}"
              </span>
            `;
          });
        });
        this.keywordsContainer.innerHTML = html;
      }
    }

    // Safety crisis flag
    if (data.crisis_flag) {
      document.getElementById('crisis-safety-alert')?.classList.remove('hidden');
    }
  }

  resetAnalysis() {
    if (this.sentimentBadge) this.sentimentBadge.innerText = 'Neutral / Ready';
    if (this.distressBar) this.distressBar.style.width = '0%';
    if (this.distressVal) this.distressVal.innerText = '0.0 / 100';
    if (this.compoundVal) this.compoundVal.innerText = '0.00';
    if (this.keywordsContainer) {
      this.keywordsContainer.innerHTML = `<span style="font-size: 0.8rem; color: var(--text-dim);">Type your thoughts above to see real-time NLP keywords and polarity.</span>`;
    }
    this.lastAnalysis = null;
  }

  insertPrompt(promptText) {
    if (!this.textarea) return;
    this.textarea.value = promptText;
    this.analyzeText();
    showToast('Reflection prompt loaded', 'info');
  }

  getPayload() {
    return {
      journal_text: this.textarea ? this.textarea.value : '',
      analysis: this.lastAnalysis
    };
  }
}

window.nlpManager = new NLPAnalyzerManager();
