/**
 * AURA Wellness: Multimodal Triangulation & Wellness Synthesis Dashboard
 * Fuses FER, PHQ-9, GAD-7, PSS-10, and NLP signals into unified index and radar chart
 */

class TriangulationManager {
  constructor() {
    this.scoreNumber = document.getElementById('tri-score-number');
    this.scoreCircle = document.getElementById('tri-score-circle');
    this.tierBadge = document.getElementById('tri-tier-badge');
    this.tierDesc = document.getElementById('tri-tier-desc');
    
    this.screenerRiskVal = document.getElementById('tri-screener-risk-val');
    this.nlpRiskVal = document.getElementById('tri-nlp-risk-val');
    this.facialRiskVal = document.getElementById('tri-facial-risk-val');
    
    this.consistencyStatus = document.getElementById('tri-consistency-status');
    this.consistencyInsights = document.getElementById('tri-consistency-insights');
    this.consistencyCard = document.getElementById('tri-consistency-card');
    
    this.recommendationsContainer = document.getElementById('tri-recommendations-list');
    this.radarCanvas = document.getElementById('tri-radar-canvas');
    this.radarCtx = this.radarCanvas ? this.radarCanvas.getContext('2d') : null;
    
    this.lastResult = null;
  }

  async runTriangulation() {
    showToast('Computing Multimodal Triangulation...', 'info');
    
    const screenersData = window.screenersManager ? window.screenersManager.getPayload() : {};
    const nlpData = window.nlpManager ? window.nlpManager.getPayload() : {};
    const facialData = window.faceTracker ? window.faceTracker.getSessionSummary() : {};
    
    try {
      const resp = await fetch('/api/health-monitor/api/triangulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          screeners: screenersData,
          nlp: nlpData,
          facial: facialData
        })
      });
      
      if (!resp.ok) throw new Error('Triangulation API request failed');
      const data = await resp.json();
      this.lastResult = data;
      this.renderReport(data);
      showToast('Holistic Wellness Report Generated!', 'success');
    } catch (err) {
      console.error('Triangulation calculation error:', err);
      showToast('Error computing triangulation. Check console.', 'error');
    }
  }

  renderReport(data) {
    // 1. Circular Wellness Score (0 to 100)
    const score = data.wellness_score;
    if (this.scoreNumber) this.scoreNumber.innerText = score.toFixed(1);
    
    // SVG circle circumference = 2 * PI * 90 = ~565.48
    const circumference = 565.48;
    const offset = circumference - (score / 100) * circumference;
    if (this.scoreCircle) {
      this.scoreCircle.style.strokeDashoffset = offset;
      this.scoreCircle.style.stroke = data.tier.color;
    }
    
    // 2. Wellness Tier Badge
    if (this.tierBadge) {
      this.tierBadge.innerText = data.tier.label;
      this.tierBadge.style.backgroundColor = `${data.tier.color}22`;
      this.tierBadge.style.color = data.tier.color;
      this.tierBadge.style.border = `1px solid ${data.tier.color}55`;
    }
    if (this.tierDesc) this.tierDesc.innerText = data.tier.description;
    
    // 3. Modality Sub-Risk Chips
    if (this.screenerRiskVal) this.screenerRiskVal.innerText = `${data.components.screener_risk}%`;
    if (this.nlpRiskVal) this.nlpRiskVal.innerText = `${data.components.nlp_risk}%`;
    if (this.facialRiskVal) this.facialRiskVal.innerText = `${data.components.facial_risk}%`;
    
    // 4. Triangulation Consistency & Masking Card
    if (this.consistencyStatus) this.consistencyStatus.innerText = data.consistency.status;
    if (this.consistencyCard) {
      this.consistencyCard.className = `consistency-card ${data.consistency.type.includes('divergent') ? 'divergent' : 'concordant'}`;
    }
    if (this.consistencyInsights) {
      this.consistencyInsights.innerHTML = data.consistency.insights
        .map(item => `<p style="margin-top: 0.35rem; font-size: 0.88rem; color: var(--text-main);">• ${item}</p>`)
        .join('');
    }
    
    // 5. Draw 5-Axis Radar Chart
    this.drawRadarChart(data.radar_dimensions);
    
    // 6. Actionable Recommendations List
    this.renderRecommendations(data.recommendations);
  }

  drawRadarChart(dimensions) {
    if (!this.radarCanvas || !this.radarCtx) return;
    const ctx = this.radarCtx;
    const w = this.radarCanvas.width || 440;
    const h = this.radarCanvas.height || 380;
    ctx.clearRect(0, 0, w, h);
    
    const centerX = w / 2;
    const centerY = h / 2;
    const radius = Math.min(centerX, centerY) - 50;
    
    const labels = Object.keys(dimensions);
    const values = Object.values(dimensions);
    const numPoints = labels.length;
    const angleStep = (Math.PI * 2) / numPoints;
    
    // Draw concentric web rings
    const levels = 4;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    for (let level = 1; level <= levels; level++) {
      const r = (radius / levels) * level;
      ctx.beginPath();
      for (let i = 0; i < numPoints; i++) {
        const angle = i * angleStep - Math.PI / 2;
        const x = centerX + r * Math.cos(angle);
        const y = centerY + r * Math.sin(angle);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }
    
    // Draw axis lines and labels
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    for (let i = 0; i < numPoints; i++) {
      const angle = i * angleStep - Math.PI / 2;
      const x = centerX + radius * Math.cos(angle);
      const y = centerY + radius * Math.sin(angle);
      
      // Axis line
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(x, y);
      ctx.strokeStyle = '#cbd5e1';
      ctx.stroke();
      
      // Axis label position
      const labelX = centerX + (radius + 28) * Math.cos(angle);
      const labelY = centerY + (radius + 24) * Math.sin(angle);
      
      // Shorten label for neat canvas fit
      const shortLabel = labels[i].split(' (')[0];
      ctx.fillText(shortLabel, labelX, labelY);
    }
    
    // Draw Risk Data Polygon
    ctx.beginPath();
    for (let i = 0; i < numPoints; i++) {
      const angle = i * angleStep - Math.PI / 2;
      const val = Math.max(5, Math.min(100, values[i]));
      const r = (val / 100) * radius;
      const x = centerX + r * Math.cos(angle);
      const y = centerY + r * Math.sin(angle);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    
    // Fill polygon gradient
    const grad = ctx.createRadialGradient(centerX, centerY, 10, centerX, centerY, radius);
    grad.addColorStop(0, 'rgba(2, 132, 199, 0.35)');
    grad.addColorStop(1, 'rgba(13, 148, 136, 0.15)');
    ctx.fillStyle = grad;
    ctx.fill();
    
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    
    // Draw data points
    ctx.fillStyle = '#0284c7';
    for (let i = 0; i < numPoints; i++) {
      const angle = i * angleStep - Math.PI / 2;
      const val = Math.max(5, Math.min(100, values[i]));
      const r = (val / 100) * radius;
      const x = centerX + r * Math.cos(angle);
      const y = centerY + r * Math.sin(angle);
      
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  renderRecommendations(recs) {
    if (!this.recommendationsContainer) return;
    
    if (!recs || recs.length === 0) {
      this.recommendationsContainer.innerHTML = `<p style="font-size: 0.85rem; color: var(--text-dim);">No active recommendations needed. Maintain current wellness practices.</p>`;
      return;
    }
    
    let html = '';
    recs.forEach(rec => {
      let iconSvg = '🌟';
      if (rec.type === 'safety') iconSvg = '🚨';
      else if (rec.type === 'relaxation') iconSvg = '🫁';
      else if (rec.type === 'sleep') iconSvg = '🌙';
      else if (rec.type === 'academic') iconSvg = '⏳';
      else if (rec.type === 'social') iconSvg = '🤝';
      
      const isUrgent = rec.priority === 'URGENT';
      
      html += `
        <div class="rec-card ${isUrgent ? 'urgent' : ''}" style="${isUrgent ? 'border-color: rgba(244, 63, 94, 0.5); background: rgba(244, 63, 94, 0.08);' : ''}">
          <div class="rec-icon-wrapper" style="${isUrgent ? 'background: rgba(244, 63, 94, 0.2); color: #f43f5e;' : ''}">
            ${iconSvg}
          </div>
          <div class="rec-content" style="flex: 1;">
            <h4>${rec.title}</h4>
            <p>${rec.description}</p>
            ${rec.action_link ? 
              `<a href="${rec.action_link}" class="rec-action-btn" target="_blank" style="background: rgba(244,63,94,0.2); color: #fda4af; border-color: rgba(244,63,94,0.4);">${rec.action_label}</a>` :
              (rec.action_target ? 
                `<button type="button" class="rec-action-btn" onclick="window.appController.switchTab('${rec.action_target.includes('grounding') ? 'grounding' : 'grounding'}')">${rec.action_label}</button>` : '')
            }
          </div>
        </div>
      `;
    });
    
    this.recommendationsContainer.innerHTML = html;
  }

  printReport() {
    window.print();
  }
}

window.triangulationManager = new TriangulationManager();
