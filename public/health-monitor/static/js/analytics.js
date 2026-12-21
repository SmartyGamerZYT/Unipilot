/**
 * AURA Wellness: Multimodal Triangulation & Holistic Analytics Manager
 */

class AnalyticsManager {
  constructor() {
    this.currentResult = null;
    this.init();
  }

  init() {
    document.addEventListener('DOMContentLoaded', () => {
      this.loadRoleBenchmarks();
      this.fetchHistory();
    });
  }

  async runTriangulation() {
    // Collect multimodal payloads from window managers
    const screenersData = window.screenersManager ? window.screenersManager.getPayload() : {};
    const nlpText = document.getElementById('journal-input') ? document.getElementById('journal-input').value : '';
    const facialData = window.faceTracker ? window.faceTracker.getPayload() : {};

    const payload = {
      screeners: screenersData,
      nlp: { journal_text: nlpText },
      facial: facialData
    };

    try {
      showToast('Running multimodal triangulation synthesis...', 'info');
      const resp = await fetch('/api/health-monitor/api/triangulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await resp.json();
      this.currentResult = result;
      this.renderAnalytics(result);
      this.fetchHistory();
      showToast('Triangulation complete! Integrated score updated.', 'success');
    } catch (err) {
      console.error('Triangulation error:', err);
      showToast('Failed to run triangulation synthesis', 'error');
    }
  }

  renderAnalytics(res) {
    // 1. Update Score Dial
    const scoreValEl = document.getElementById('analytics-score-num');
    const scoreDialFill = document.getElementById('score-dial-fill');
    const tierLabelEl = document.getElementById('analytics-tier-label');
    const tierDescEl = document.getElementById('analytics-tier-desc');

    const score = res.wellness_score || 0;
    if (scoreValEl) scoreValEl.textContent = score;

    if (scoreDialFill) {
      // Circle circumference is 565px (2 * PI * 90)
      const offset = 565 - (565 * (score / 100));
      scoreDialFill.style.strokeDashoffset = offset;
      scoreDialFill.style.stroke = res.tier ? res.tier.color : '#0284c7';
    }

    if (tierLabelEl && res.tier) {
      tierLabelEl.textContent = res.tier.label;
      tierLabelEl.style.color = res.tier.color;
    }
    if (tierDescEl && res.tier) {
      tierDescEl.textContent = res.tier.description;
    }

    // 2. Component Risk Pills
    if (res.components) {
      const scrEl = document.getElementById('comp-screener-risk');
      const nlpEl = document.getElementById('comp-nlp-risk');
      const ferEl = document.getElementById('comp-fer-risk');

      if (scrEl) scrEl.textContent = `${res.components.screener_risk}% Risk`;
      if (nlpEl) nlpEl.textContent = `${res.components.nlp_risk}% Risk`;
      if (ferEl) ferEl.textContent = `${res.components.facial_risk}% Risk`;
    }

    // 3. Consistency Status & Insights
    const consistencyBadge = document.getElementById('consistency-status-badge');
    const consistencyInsights = document.getElementById('consistency-insights-container');

    if (consistencyBadge && res.consistency) {
      consistencyBadge.textContent = res.consistency.status;
      if (res.consistency.type.includes('masked')) {
        consistencyBadge.style.background = 'rgba(245, 158, 11, 0.2)';
        consistencyBadge.style.color = '#f59e0b';
      } else if (res.consistency.type.includes('concordant_distressed')) {
        consistencyBadge.style.background = 'rgba(244, 63, 94, 0.2)';
        consistencyBadge.style.color = '#f43f5e';
      } else {
        consistencyBadge.style.background = 'rgba(16, 185, 129, 0.2)';
        consistencyBadge.style.color = '#10b981';
      }
    }

    if (consistencyInsights && res.consistency && res.consistency.insights) {
      consistencyInsights.innerHTML = res.consistency.insights.map(txt => `<p style="margin-top:0.4rem;">• ${txt}</p>`).join('');
    }

    // 4. Render SVG 5-Dimension Radar Chart
    if (res.radar_dimensions) {
      this.renderRadarChart(res.radar_dimensions);
    }

    // 5. Render Actionable Coping Plan Recommendations
    if (res.recommendations) {
      this.renderRecommendations(res.recommendations);
    }
  }

  renderRadarChart(dims) {
    const container = document.getElementById('radar-chart-container');
    if (!container) return;

    // Dimensions array
    const labels = [
      'Depression (PHQ-9)',
      'Anxiety (GAD-7)',
      'Stress (PSS-10)',
      'NLP Distress',
      'FER Tension'
    ];
    const keys = [
      'Depressive Symptoms (PHQ-9)',
      'Anxiety & Tension (GAD-7)',
      'Perceived Life Stress (PSS-10)',
      'Linguistic Distress (NLP)',
      'Facial Affect Tension (FER)'
    ];

    const values = keys.map(k => (dims[k] !== undefined ? dims[k] : 20));
    const cx = 150, cy = 130, r = 90;
    const numAxes = 5;

    // Calculate axis endpoints & polygon vertices
    let gridPolygons = '';
    [0.2, 0.4, 0.6, 0.8, 1.0].forEach(scale => {
      let pts = [];
      for (let i = 0; i < numAxes; i++) {
        const angle = (Math.PI * 2 / numAxes) * i - Math.PI / 2;
        const x = cx + r * scale * Math.cos(angle);
        const y = cy + r * scale * Math.sin(angle);
        pts.push(`${x},${y}`);
      }
      gridPolygons += `<polygon points="${pts.join(' ')}" fill="none" stroke="var(--border-glass)" stroke-width="1" />`;
    });

    // Axis lines & labels
    let axisLines = '';
    let labelTexts = '';
    for (let i = 0; i < numAxes; i++) {
      const angle = (Math.PI * 2 / numAxes) * i - Math.PI / 2;
      const x2 = cx + r * Math.cos(angle);
      const y2 = cy + r * Math.sin(angle);
      axisLines += `<line x1="${cx}" y1="${cy}" x2="${x2}" y2="${y2}" stroke="var(--border-glass)" stroke-width="1.5" />`;

      // Position text outside radius
      const lx = cx + (r + 24) * Math.cos(angle);
      const ly = cy + (r + 14) * Math.sin(angle);
      const anchor = Math.abs(Math.cos(angle)) < 0.3 ? 'middle' : (Math.cos(angle) > 0 ? 'start' : 'end');
      labelTexts += `<text x="${lx}" y="${ly}" text-anchor="${anchor}" fill="var(--text-muted)" font-size="10px" font-weight="600">${labels[i]}</text>`;
    }

    // Data polygon
    let dataPts = [];
    for (let i = 0; i < numAxes; i++) {
      const val = Math.min(100, Math.max(0, values[i])) / 100.0;
      const angle = (Math.PI * 2 / numAxes) * i - Math.PI / 2;
      const x = cx + r * val * Math.cos(angle);
      const y = cy + r * val * Math.sin(angle);
      dataPts.push(`${x},${y}`);
    }

    const svgHtml = `
      <svg class="radar-chart-svg" viewBox="0 0 300 260">
        ${gridPolygons}
        ${axisLines}
        <polygon points="${dataPts.join(' ')}" fill="rgba(2, 132, 199, 0.3)" stroke="var(--primary)" stroke-width="2.5" />
        ${dataPts.map(pt => `<circle cx="${pt.split(',')[0]}" cy="${pt.split(',')[1]}" r="4" fill="var(--primary)" />`).join('')}
        ${labelTexts}
      </svg>
    `;

    container.innerHTML = svgHtml;
  }

  renderRecommendations(recs) {
    const container = document.getElementById('analytics-recommendations-list');
    if (!container) return;

    if (!recs || recs.length === 0) {
      container.innerHTML = `<p style="font-size:0.85rem; color:var(--text-muted);">No recommendations available.</p>`;
      return;
    }

    let html = '';
    recs.forEach(rec => {
      const isUrgent = rec.priority === 'URGENT';
      html += `
        <div class="rec-card ${isUrgent ? 'urgent' : ''}" style="margin-bottom:0.75rem; padding:0.85rem; background:var(--bg-surface-elevated); border:1px solid var(--border-glass); border-radius:var(--radius-sm); display:flex; gap:0.75rem; align-items:center;">
          <div style="font-size:0.75rem; font-weight:700; color:var(--text-muted); text-transform:uppercase;">${rec.type === 'safety' ? 'Alert' : (rec.type === 'relaxation' ? 'Break' : (rec.type === 'sleep' ? 'Rest' : 'Tip'))}</div>
          <div style="flex:1;">
            <h4 style="font-size:0.9rem; font-weight:700; color:var(--text-main);">${rec.title}</h4>
            <p style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;">${rec.description}</p>
          </div>
        </div>
      `;
    });
    container.innerHTML = html;
  }

  async loadRoleBenchmarks() {
    const container = document.getElementById('role-benchmarks-container');
    if (!container) return;

    try {
      const resp = await fetch('/api/health-monitor/api/role-benchmarks');
      const data = await resp.json();
      const bench = data.benchmarks || {};

      let rows = '';
      for (const [roleKey, info] of Object.entries(bench)) {
        rows += `
          <tr>
            <td><strong style="text-transform:capitalize;">${roleKey}</strong></td>
            <td><span style="font-family:var(--font-mono); font-weight:600; color:var(--primary);">${info.avg_wellness} / 100</span></td>
            <td><span style="font-family:var(--font-mono); color:#f43f5e;">${info.burnout_rate}</span></td>
            <td style="color:var(--text-muted);">${info.top_stressor}</td>
          </tr>
        `;
      }

      container.innerHTML = `
        <table class="benchmark-table">
          <thead>
            <tr>
              <th>Role</th>
              <th>Avg Wellness</th>
              <th>Burnout Rate</th>
              <th>Top Stressor</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      `;
    } catch (err) {
      console.error('Error fetching role benchmarks:', err);
    }
  }

  async fetchHistory() {
    const container = document.getElementById('analytics-history-list');
    if (!container) return;

    try {
      const resp = await fetch('/api/health-monitor/api/history');
      const data = await resp.json();
      const list = data.history || [];

      if (list.length === 0) {
        container.innerHTML = `<p style="font-size:0.8rem; color:var(--text-dim);">No past session snapshots logged yet. Click "Run Synthesis" to save a snapshot.</p>`;
        return;
      }

      container.innerHTML = list.map(item => `
        <div class="history-item">
          <div>
            <div style="font-weight:700; color:var(--text-main);">${item.role ? item.role.toUpperCase() : 'STUDENT'} Assessment</div>
            <div style="font-size:0.75rem; color:var(--text-muted);">${item.timestamp}</div>
          </div>
          <div class="history-item-badge" style="background:var(--primary-light); color:var(--primary);">
            Score: ${item.wellness_score}/100
          </div>
        </div>
      `).join('');
    } catch (err) {
      console.error('Error loading history:', err);
    }
  }

  async exportReport() {
    if (!this.currentResult) {
      await this.runTriangulation();
    }
    if (!this.currentResult) return;

    try {
      const resp = await fetch('/api/health-monitor/api/export-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(this.currentResult)
      });
      const report = await resp.json();

      // Trigger JSON file download
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(report, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `aura_wellness_report_${Date.now()}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();

      showToast('Wellness report exported successfully!', 'success');
    } catch (err) {
      console.error('Report export error:', err);
      showToast('Failed to export report', 'error');
    }
  }
}

window.analyticsManager = new AnalyticsManager();
