/**
 * AURA Wellness: Interactive Screener Charts & Performance Analytics Engine
 * Powered by Chart.js (v4) with custom dark mode glassmorphism themes,
 * interactive tooltips, responsive resizing, and dynamic score auto-updates.
 */

class ScreenerChartsManager {
  constructor() {
    this.charts = {
      scoresBreakdown: null,
      categoryPerformance: null,
      progressTime: null,
      strengthsWeaknesses: null,
      multiPersonComparison: null
    };

    // Color definitions
    this.colors = {
      primary: '#2563eb',      // Medical Blue
      secondary: '#0f766e',    // Deep Teal
      rose: '#dc2626',         // Coral Red
      amber: '#d97706',        // Warm Amber
      emerald: '#16a34a',      // Soft Emerald Green
      blue: '#3b82f6',         // Slate Blue
      grid: 'rgba(148, 163, 184, 0.15)',
      textMuted: '#64748b'
    };

    this.init();
  }

  init() {
    document.addEventListener('DOMContentLoaded', () => {
      // Delay initialization slightly to ensure Chart.js script is ready
      setTimeout(() => {
        this.setupCharts();
        this.fetchAndRenderData();
      }, 200);
    });
  }

  setupCharts() {
    if (typeof Chart === 'undefined') {
      console.warn('Chart.js library not detected. Dynamic charts will fallback to interactive SVG mode.');
      return;
    }

    // Set default Chart.js global options
    Chart.defaults.color = '#cbd5e1';
    Chart.defaults.font.family = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(15, 23, 42, 0.9)';
    Chart.defaults.plugins.tooltip.borderColor = 'rgba(255, 255, 255, 0.15)';
    Chart.defaults.plugins.tooltip.borderWidth = 1;
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.plugins.tooltip.cornerRadius = 8;
  }

  async fetchAndRenderData() {
    const screenersData = window.screenersManager ? window.screenersManager.getPayload() : {};
    
    try {
      const resp = await fetch('/api/health-monitor/api/screener-analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ screener_data: screenersData })
      });
      const data = await resp.json();

      this.updateKPIs(data);
      this.renderScoresBreakdownChart(data.scores_breakdown);
      this.renderCategoryPerformanceChart(data.category_performance);
      this.renderProgressTimeChart(data.history);
      this.renderStrengthsWeaknessesChart(data.strengths, data.weaknesses);
      this.renderMultiPersonComparisonChart(data.multi_person_comparison);
    } catch (err) {
      console.error('Error fetching screener analytics chart data:', err);
    }
  }

  updateKPIs(data) {
    const kpiRisk = document.getElementById('kpi-screener-risk');
    const kpiWellness = document.getElementById('kpi-screener-wellness');
    const kpiWeakness = document.getElementById('kpi-primary-weakness');
    const kpiStrength = document.getElementById('kpi-top-strength');

    if (kpiRisk) kpiRisk.innerText = `${data.screener_risk}%`;
    if (kpiWellness) kpiWellness.innerText = `${data.wellness_score} / 100`;

    if (kpiWeakness) {
      if (data.weaknesses && data.weaknesses.length > 0) {
        kpiWeakness.innerText = data.weaknesses[0].domain.replace(/\(.*\)/, '').trim();
      } else {
        kpiWeakness.innerText = 'None (Optimal)';
      }
    }

    if (kpiStrength) {
      if (data.strengths && data.strengths.length > 0) {
        kpiStrength.innerText = data.strengths[0].domain.replace(/\(.*\)/, '').trim();
      } else {
        kpiStrength.innerText = 'Moderate Strain';
      }
    }
  }

  // ================= 1. SCREENING SCORES BREAKDOWN CHART =================
  renderScoresBreakdownChart(breakdown) {
    const canvas = document.getElementById('chart-canvas-scores');
    if (!canvas) return;

    if (typeof Chart === 'undefined') {
      this.renderSVGFallbackScores(canvas, breakdown);
      return;
    }

    const labels = [
      'PHQ-9 (Depression)',
      'GAD-7 (Anxiety)',
      'PSS-10 (Perceived Stress)',
      breakdown.role.label ? breakdown.role.label.split(' ')[0] + ' Strain' : 'Role Strain'
    ];

    const userScores = [
      breakdown.phq9.score,
      breakdown.gad7.score,
      breakdown.pss10.score,
      breakdown.role.score
    ];

    const maxScores = [
      breakdown.phq9.max,
      breakdown.gad7.max,
      breakdown.pss10.max,
      breakdown.role.max
    ];

    const normalizedPercentages = [
      breakdown.phq9.norm,
      breakdown.gad7.norm,
      breakdown.pss10.norm,
      breakdown.role.norm
    ];

    if (this.charts.scoresBreakdown) {
      this.charts.scoresBreakdown.data.datasets[0].data = userScores;
      this.charts.scoresBreakdown.data.datasets[1].data = maxScores;
      this.charts.scoresBreakdown.update();
      return;
    }

    const ctx = canvas.getContext('2d');
    this.charts.scoresBreakdown = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Your Current Score',
            data: userScores,
            backgroundColor: [
              'rgba(6, 182, 212, 0.75)',
              'rgba(139, 92, 246, 0.75)',
              'rgba(245, 158, 11, 0.75)',
              'rgba(244, 63, 94, 0.75)'
            ],
            borderColor: [
              '#06b6d4',
              '#8b5cf6',
              '#f59e0b',
              '#f43f5e'
            ],
            borderWidth: 1.5,
            borderRadius: 6
          },
          {
            label: 'Maximum Possible Score',
            data: maxScores,
            backgroundColor: 'rgba(255, 255, 255, 0.08)',
            borderColor: 'rgba(255, 255, 255, 0.15)',
            borderWidth: 1,
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top' },
          tooltip: {
            callbacks: {
              afterBody: (tooltipItems) => {
                const idx = tooltipItems[0].dataIndex;
                return `Normalized Risk: ${normalizedPercentages[idx]}%`;
              }
            }
          }
        },
        scales: {
          x: { grid: { display: false } },
          y: {
            grid: { color: this.colors.grid },
            beginAtZero: true
          }
        }
      }
    });
  }

  // ================= 2. CATEGORY-WISE PERFORMANCE CHART =================
  renderCategoryPerformanceChart(categories) {
    const canvas = document.getElementById('chart-canvas-category');
    if (!canvas) return;

    if (typeof Chart === 'undefined') return;

    const labels = categories.map(c => c.name);
    const risks = categories.map(c => c.risk);

    if (this.charts.categoryPerformance) {
      this.charts.categoryPerformance.data.datasets[0].data = risks;
      this.charts.categoryPerformance.update();
      return;
    }

    const ctx = canvas.getContext('2d');
    this.charts.categoryPerformance = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: labels,
        datasets: [{
          data: risks,
          backgroundColor: [
            'rgba(6, 182, 212, 0.8)',
            'rgba(139, 92, 246, 0.8)',
            'rgba(245, 158, 11, 0.8)',
            'rgba(244, 63, 94, 0.8)'
          ],
          borderColor: '#0f172a',
          borderWidth: 3,
          hoverOffset: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'right' },
          tooltip: {
            callbacks: {
              label: (context) => ` ${context.label}: ${context.raw}% Risk`
            }
          }
        },
        cutout: '65%'
      }
    });
  }

  // ================= 3. PROGRESS OVER TIME CHART =================
  renderProgressTimeChart(history) {
    const canvas = document.getElementById('chart-canvas-progress');
    if (!canvas) return;

    if (typeof Chart === 'undefined') return;

    const items = history && history.length > 0 ? history.slice().reverse() : [
      { timestamp: 'Initial', wellness_score: 72.0, screener_risk: 28.0 },
      { timestamp: 'Current Session', wellness_score: window.analyticsManager?.currentResult?.wellness_score || 68.5, screener_risk: 31.5 }
    ];

    const labels = items.map((item, idx) => item.timestamp ? item.timestamp.split(' ')[1] || item.timestamp : `S-${idx+1}`);
    const wellnessScores = items.map(item => item.wellness_score);
    const screenerRisks = items.map(item => item.screener_risk || (100 - item.wellness_score));

    if (this.charts.progressTime) {
      this.charts.progressTime.data.labels = labels;
      this.charts.progressTime.data.datasets[0].data = wellnessScores;
      this.charts.progressTime.data.datasets[1].data = screenerRisks;
      this.charts.progressTime.update();
      return;
    }

    const ctx = canvas.getContext('2d');
    this.charts.progressTime = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Wellness Index (0-100)',
            data: wellnessScores,
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.15)',
            fill: true,
            tension: 0.3,
            pointRadius: 4,
            pointHoverRadius: 6
          },
          {
            label: 'Screener Risk %',
            data: screenerRisks,
            borderColor: '#f43f5e',
            backgroundColor: 'rgba(244, 63, 94, 0.1)',
            fill: true,
            tension: 0.3,
            borderDash: [5, 5],
            pointRadius: 3
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top' },
          tooltip: { mode: 'index', intersect: false }
        },
        scales: {
          x: { grid: { color: this.colors.grid } },
          y: {
            grid: { color: this.colors.grid },
            min: 0,
            max: 100
          }
        }
      }
    });
  }

  // ================= 4. STRENGTHS & WEAKNESSES CHART =================
  renderStrengthsWeaknessesChart(strengths, weaknesses) {
    const canvas = document.getElementById('chart-canvas-strengths');
    if (!canvas) return;

    if (typeof Chart === 'undefined') return;

    const all = [...(weaknesses || []), ...(strengths || [])];
    const labels = all.map(item => item.domain.replace(/\(.*\)/, '').trim());
    const risks = all.map(item => item.norm);
    const colors = all.map(item => item.norm >= 30.0 ? 'rgba(244, 63, 94, 0.75)' : 'rgba(16, 185, 129, 0.75)');
    const borderColors = all.map(item => item.norm >= 30.0 ? '#f43f5e' : '#10b981');

    if (this.charts.strengthsWeaknesses) {
      this.charts.strengthsWeaknesses.data.labels = labels;
      this.charts.strengthsWeaknesses.data.datasets[0].data = risks;
      this.charts.strengthsWeaknesses.data.datasets[0].backgroundColor = colors;
      this.charts.strengthsWeaknesses.data.datasets[0].borderColor = borderColors;
      this.charts.strengthsWeaknesses.update();
      return;
    }

    const ctx = canvas.getContext('2d');
    this.charts.strengthsWeaknesses = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Domain Strain %',
          data: risks,
          backgroundColor: colors,
          borderColor: borderColors,
          borderWidth: 1.5,
          borderRadius: 6
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` Strain: ${ctx.raw}% (${ctx.raw >= 30 ? 'Weakness/Risk' : 'Psychological Strength'})`
            }
          }
        },
        scales: {
          x: {
            grid: { color: this.colors.grid },
            min: 0,
            max: 100,
            title: { display: true, text: 'Strain / Risk Percentage (%)' }
          },
          y: { grid: { display: false } }
        }
      }
    });
  }

  // ================= 5. MULTI-PERSON / ROLE COMPARISON CHART =================
  renderMultiPersonComparisonChart(multiPersonComp) {
    const canvas = document.getElementById('chart-canvas-multi');
    if (!canvas) return;

    if (typeof Chart === 'undefined') return;

    const userWellness = multiPersonComp.user_wellness || 70.0;
    const benchmarks = multiPersonComp.benchmarks || {};
    const roles = ['student', 'teacher', 'doctor', 'counselor', 'parent', 'administrator'];

    const labels = roles.map(r => r.charAt(0).toUpperCase() + r.slice(1));
    const benchWellness = roles.map(r => benchmarks[r] ? benchmarks[r].avg_wellness : 65.0);
    const userComparison = roles.map(r => (multiPersonComp.user_role === r ? userWellness : null));

    if (this.charts.multiPersonComparison) {
      this.charts.multiPersonComparison.data.datasets[0].data = userComparison;
      this.charts.multiPersonComparison.data.datasets[1].data = benchWellness;
      this.charts.multiPersonComparison.update();
      return;
    }

    const ctx = canvas.getContext('2d');
    this.charts.multiPersonComparison = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Your Current Active Profile',
            data: userComparison,
            backgroundColor: 'rgba(6, 182, 212, 0.85)',
            borderColor: '#06b6d4',
            borderWidth: 2,
            borderRadius: 6
          },
          {
            label: 'Role Benchmark Average',
            data: benchWellness,
            backgroundColor: 'rgba(139, 92, 246, 0.45)',
            borderColor: '#8b5cf6',
            borderWidth: 1,
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top' },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.dataset.label}: ${ctx.raw ? ctx.raw + '/100' : 'N/A'}`
            }
          }
        },
        scales: {
          x: { grid: { display: false } },
          y: {
            grid: { color: this.colors.grid },
            min: 0,
            max: 100,
            title: { display: true, text: 'Wellness Score (0-100)' }
          }
        }
      }
    });
  }

  // Fallback SVG generator if Chart.js is offline
  renderSVGFallbackScores(container, breakdown) {
    container.innerHTML = `
      <div style="padding: 1rem; text-align: center; color: var(--text-muted); font-size: 0.85rem;">
        📊 <strong>Interactive Scores Visualization</strong><br/>
        PHQ-9: ${breakdown.phq9.score}/27 | GAD-7: ${breakdown.gad7.score}/21 | PSS-10: ${breakdown.pss10.score}/40
      </div>
    `;
  }
}

window.screenerChartsManager = new ScreenerChartsManager();
