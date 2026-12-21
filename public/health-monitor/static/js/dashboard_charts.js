/**
 * dashboard_charts.js - Comprehensive Chart.js & Historical Records Controller
 * Manages dynamic graphs, data storage synchronization, and summary dashboards
 * for both Classroom Study Monitor and Face Emotion Recognition (FER) projects.
 */

class DashboardChartsManager {
  constructor() {
    this.charts = {
      classroomDistribution: null,
      classroomScoreTrend: null,
      classroomAlerts: null,
      ferRadar: null,
      ferValence: null,
      ferDominant: null,
      dashboardComparative: null
    };

    this.isInitialized = false;
    this.init();
  }

  init() {
    if (this.isInitialized) return;
    this.isInitialized = true;

    // Load initial analytics and records
    this.loadAll();

    // Auto-refresh analytics periodically when tab is visible
    setInterval(() => {
      if (!document.hidden) {
        this.loadCurrentTabAnalytics();
      }
    }, 15000);

    // Event delegation for record deletions and export buttons
    this.bindControls();
  }

  getThemeColors() {
    const isDark = document.body.classList.contains('dark-theme');
    return {
      isDark,
      textColor: isDark ? '#cbd5e1' : '#334155',
      mutedText: isDark ? '#94a3b8' : '#64748b',
      gridColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
      cardBg: isDark ? '#111827' : '#ffffff',
      primary: isDark ? '#3b82f6' : '#2563eb',
      success: isDark ? '#4ade80' : '#16a34a',
      warning: isDark ? '#fbbf24' : '#d97706',
      danger: isDark ? '#f87171' : '#dc2626',
      purple: isDark ? '#c084fc' : '#9333ea',
      cyan: isDark ? '#22d3ee' : '#0891b2'
    };
  }

  loadCurrentTabAnalytics() {
    const activeTab = window.appController ? window.appController.activeTab : 'classroom';
    if (activeTab === 'classroom') {
      this.loadClassroomAnalytics();
    } else if (activeTab === 'fer') {
      this.loadFERAnalytics();
    } else if (activeTab === 'dashboard') {
      this.loadDashboardOverview();
    }
  }

  loadAll() {
    this.loadClassroomAnalytics();
    this.loadFERAnalytics();
    this.loadDashboardOverview();
  }

  // =========================================================================
  // CLASSROOM STUDY MONITOR ANALYTICS & CHARTS
  // =========================================================================

  async loadClassroomAnalytics() {
    try {
      const [analyticsRes, recordsRes] = await Promise.all([
        fetch('/api/health-monitor/api/classroom/analytics').then(r => r.json()),
        fetch('/api/health-monitor/api/classroom/records?limit=25').then(r => r.json())
      ]);

      this.renderClassroomCharts(analyticsRes);
      this.renderClassroomTable(recordsRes.records || []);
    } catch (err) {
      console.warn('Classroom analytics fetch notice:', err);
    }
  }

  renderClassroomCharts(data) {
    if (typeof Chart === 'undefined') return;
    const theme = this.getThemeColors();

    // 1. Time Allocation Doughnut Chart
    const distCtx = document.getElementById('chart-classroom-distribution');
    if (distCtx) {
      const dist = data.time_distribution || { focused: 100, phone: 0, looking_away: 0 };
      const totalSecs = dist.focused + dist.phone + dist.looking_away;
      const focusedPct = totalSecs > 0 ? Math.round((dist.focused / totalSecs) * 100) : 100;
      const phonePct = totalSecs > 0 ? Math.round((dist.phone / totalSecs) * 100) : 0;
      const awayPct = totalSecs > 0 ? Math.max(0, 100 - focusedPct - phonePct) : 0;

      if (this.charts.classroomDistribution) {
        this.charts.classroomDistribution.destroy();
      }

      this.charts.classroomDistribution = new Chart(distCtx, {
        type: 'doughnut',
        data: {
          labels: ['Focused Study', 'Phone Distraction', 'Looking Away'],
          datasets: [{
            data: [focusedPct, phonePct, awayPct],
            backgroundColor: [
              theme.isDark ? '#34d399' : '#10b981',
              theme.isDark ? '#f87171' : '#ef4444',
              theme.isDark ? '#fbbf24' : '#f59e0b'
            ],
            borderColor: theme.cardBg,
            borderWidth: 2,
            hoverOffset: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '72%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: { color: theme.textColor, font: { family: 'Inter', size: 11 }, padding: 12 }
            },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${ctx.label}: ${ctx.raw}%`
              }
            }
          }
        }
      });
    }

    // 2. Focus Score History Line Chart
    const trendCtx = document.getElementById('chart-classroom-score-trend');
    if (trendCtx) {
      const chartData = data.charts || { labels: [], focus_scores: [] };

      if (this.charts.classroomScoreTrend) {
        this.charts.classroomScoreTrend.destroy();
      }

      const gradient = trendCtx.getContext('2d').createLinearGradient(0, 0, 0, 200);
      gradient.addColorStop(0, theme.isDark ? 'rgba(59, 130, 246, 0.45)' : 'rgba(37, 99, 235, 0.25)');
      gradient.addColorStop(1, 'rgba(59, 130, 246, 0.0)');

      this.charts.classroomScoreTrend = new Chart(trendCtx, {
        type: 'line',
        data: {
          labels: chartData.labels.length > 0 ? chartData.labels : ['Session 1'],
          datasets: [{
            label: 'Focus Score (%)',
            data: chartData.focus_scores.length > 0 ? chartData.focus_scores : [100],
            borderColor: theme.primary,
            backgroundColor: gradient,
            borderWidth: 2.5,
            tension: 0.35,
            fill: true,
            pointRadius: 4,
            pointBackgroundColor: theme.primary,
            pointHoverRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              min: 0,
              max: 100,
              grid: { color: theme.gridColor },
              ticks: { color: theme.mutedText, font: { family: 'Inter', size: 10 }, stepSize: 20 }
            },
            x: {
              grid: { display: false },
              ticks: { color: theme.mutedText, font: { family: 'Inter', size: 9 }, maxRotation: 45 }
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => ` Attention Score: ${ctx.raw}%`
              }
            }
          }
        }
      });
    }

    // 3. Phone Distraction Incidents Bar Chart
    const alertsCtx = document.getElementById('chart-classroom-alerts');
    if (alertsCtx) {
      const chartData = data.charts || { labels: [], phone_alerts: [] };

      if (this.charts.classroomAlerts) {
        this.charts.classroomAlerts.destroy();
      }

      this.charts.classroomAlerts = new Chart(alertsCtx, {
        type: 'bar',
        data: {
          labels: chartData.labels.length > 0 ? chartData.labels : ['Session 1'],
          datasets: [{
            label: 'Phone Distraction Alerts',
            data: chartData.phone_alerts.length > 0 ? chartData.phone_alerts : [0],
            backgroundColor: theme.isDark ? '#f87171' : '#ef4444',
            borderRadius: 5,
            maxBarThickness: 24
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              beginAtZero: true,
              grid: { color: theme.gridColor },
              ticks: { color: theme.mutedText, font: { family: 'Inter', size: 10 }, precision: 0 }
            },
            x: {
              grid: { display: false },
              ticks: { color: theme.mutedText, font: { family: 'Inter', size: 9 } }
            }
          },
          plugins: {
            legend: { display: false }
          }
        }
      });
    }
  }

  renderClassroomTable(records) {
    const tbody = document.getElementById('classroom-records-tbody');
    const emptyState = document.getElementById('classroom-records-empty');
    if (!tbody) return;

    if (!records || records.length === 0) {
      tbody.innerHTML = '';
      if (emptyState) emptyState.classList.remove('hidden');
      return;
    }

    if (emptyState) emptyState.classList.add('hidden');

    tbody.innerHTML = records.map(r => {
      const focusClass = r.focus_score >= 80 ? 'badge-pill-success' : (r.focus_score >= 60 ? 'badge-pill-warning' : 'badge-pill-danger');
      const formattedDuration = this.formatSeconds(r.duration_seconds);
      const formattedPhone = this.formatSeconds(r.phone_seconds);

      return `
        <tr>
          <td><span class="table-timestamp">${r.timestamp}</span></td>
          <td><span class="table-metric">${formattedDuration}</span></td>
          <td><span class="status-pill-badge ${focusClass}">${r.focus_score}%</span></td>
          <td><span class="table-metric danger-text">${formattedPhone}</span></td>
          <td><span class="table-metric">${r.phone_incidents} ${r.phone_incidents === 1 ? 'alert' : 'alerts'}</span></td>
          <td><span class="status-pill-badge ${r.primary_status === 'phone' ? 'badge-pill-danger' : 'badge-pill-info'}">${this.capitalize(r.primary_status)}</span></td>
          <td class="text-right">
            <button type="button" class="btn-table-del" onclick="window.dashboardManager.deleteClassroomRecord(${r.id})" title="Delete record">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  async deleteClassroomRecord(id) {
    if (!confirm('Are you sure you want to delete this study session record?')) return;
    try {
      await fetch(`/api/health-monitor/api/classroom/records/${id}`, { method: 'DELETE' });
      showToast('Record deleted successfully', 'info');
      this.loadClassroomAnalytics();
      this.loadDashboardOverview();
    } catch (err) {
      showToast('Failed to delete record', 'error');
    }
  }

  async clearClassroomRecords() {
    if (!confirm('Are you sure you want to clear all classroom study monitoring history?')) return;
    try {
      await fetch('/api/health-monitor/api/classroom/records', { method: 'DELETE' });
      showToast('All classroom study records cleared', 'info');
      this.loadClassroomAnalytics();
      this.loadDashboardOverview();
    } catch (err) {
      showToast('Failed to clear records', 'error');
    }
  }

  // =========================================================================
  // FACIAL EMOTION RECOGNITION (FER) ANALYTICS & CHARTS
  // =========================================================================

  async loadFERAnalytics() {
    try {
      const [analyticsRes, recordsRes] = await Promise.all([
        fetch('/api/health-monitor/api/fer/analytics').then(r => r.json()),
        fetch('/api/health-monitor/api/fer/records?limit=25').then(r => r.json())
      ]);

      this.renderFERCharts(analyticsRes);
      this.renderFERTable(recordsRes.records || []);
    } catch (err) {
      console.warn('FER analytics fetch notice:', err);
    }
  }

  renderFERCharts(data) {
    if (typeof Chart === 'undefined') return;
    const theme = this.getThemeColors();

    // 1. Emotion Affect Radar Chart
    const radarCtx = document.getElementById('chart-fer-radar');
    if (radarCtx) {
      const emo = data.emotion_distribution || { happy: 0, neutral: 100, sad: 0, fearful: 0, angry: 0, surprised: 0, disgusted: 0 };

      if (this.charts.ferRadar) {
        this.charts.ferRadar.destroy();
      }

      this.charts.ferRadar = new Chart(radarCtx, {
        type: 'radar',
        data: {
          labels: ['Happy', 'Neutral', 'Sad', 'Fearful', 'Angry', 'Surprised', 'Disgusted'],
          datasets: [{
            label: 'Emotion Distribution (%)',
            data: [emo.happy, emo.neutral, emo.sad, emo.fearful, emo.angry, emo.surprised, emo.disgusted],
            backgroundColor: theme.isDark ? 'rgba(34, 211, 238, 0.25)' : 'rgba(6, 182, 212, 0.2)',
            borderColor: theme.cyan,
            borderWidth: 2,
            pointBackgroundColor: theme.cyan,
            pointHoverRadius: 5
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            r: {
              angleLines: { color: theme.gridColor },
              grid: { color: theme.gridColor },
              pointLabels: { color: theme.textColor, font: { family: 'Inter', size: 10, weight: 500 } },
              ticks: { display: false, stepSize: 20 },
              suggestedMin: 0,
              suggestedMax: 100
            }
          },
          plugins: {
            legend: { display: false }
          }
        }
      });
    }

    // 2. Emotional Valence & Stability Stream Chart
    const valCtx = document.getElementById('chart-fer-valence');
    if (valCtx) {
      const chartData = data.charts || { labels: [], valence_stream: [] };

      if (this.charts.ferValence) {
        this.charts.ferValence.destroy();
      }

      const gradient = valCtx.getContext('2d').createLinearGradient(0, 0, 0, 200);
      gradient.addColorStop(0, theme.isDark ? 'rgba(74, 222, 128, 0.35)' : 'rgba(22, 163, 74, 0.25)');
      gradient.addColorStop(1, 'rgba(248, 113, 113, 0.05)');

      this.charts.ferValence = new Chart(valCtx, {
        type: 'line',
        data: {
          labels: chartData.labels.length > 0 ? chartData.labels : ['Sample 1'],
          datasets: [{
            label: 'Valence (-1.0 to +1.0)',
            data: chartData.valence_stream.length > 0 ? chartData.valence_stream : [0.0],
            borderColor: theme.success,
            backgroundColor: gradient,
            borderWidth: 2.5,
            tension: 0.35,
            fill: true,
            pointRadius: 4,
            pointBackgroundColor: theme.success,
            pointHoverRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              min: -1.0,
              max: 1.0,
              grid: { color: theme.gridColor },
              ticks: { color: theme.mutedText, font: { family: 'Inter', size: 10 }, stepSize: 0.5 }
            },
            x: {
              grid: { display: false },
              ticks: { color: theme.mutedText, font: { family: 'Inter', size: 9 }, maxRotation: 45 }
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => ` Valence: ${ctx.raw > 0 ? '+' : ''}${ctx.raw}`
              }
            }
          }
        }
      });
    }

    // 3. Dominant Emotion Frequency Bar Chart
    const domCtx = document.getElementById('chart-fer-dominant');
    if (domCtx) {
      const counts = data.dominant_frequencies || {};
      const labels = Object.keys(counts).map(k => this.capitalize(k));
      const values = Object.values(counts);

      if (this.charts.ferDominant) {
        this.charts.ferDominant.destroy();
      }

      this.charts.ferDominant = new Chart(domCtx, {
        type: 'bar',
        data: {
          labels: labels.length > 0 ? labels : ['Neutral'],
          datasets: [{
            label: 'Frequency',
            data: values.length > 0 ? values : [1],
            backgroundColor: [
              '#10b981', '#06b6d4', '#818cf8', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6'
            ],
            borderRadius: 6,
            maxBarThickness: 24
          }]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: {
              beginAtZero: true,
              grid: { color: theme.gridColor },
              ticks: { color: theme.mutedText, font: { family: 'Inter', size: 10 }, precision: 0 }
            },
            y: {
              grid: { display: false },
              ticks: { color: theme.textColor, font: { family: 'Inter', size: 10, weight: 500 } }
            }
          },
          plugins: {
            legend: { display: false }
          }
        }
      });
    }
  }

  renderFERTable(records) {
    const tbody = document.getElementById('fer-records-tbody');
    const emptyState = document.getElementById('fer-records-empty');
    if (!tbody) return;

    if (!records || records.length === 0) {
      tbody.innerHTML = '';
      if (emptyState) emptyState.classList.remove('hidden');
      return;
    }

    if (emptyState) emptyState.classList.add('hidden');

    const emotionPillColors = {
      happy: 'badge-pill-success',
      neutral: 'badge-pill-info',
      sad: 'badge-pill-purple',
      fearful: 'badge-pill-warning',
      angry: 'badge-pill-danger',
      surprised: 'badge-pill-pink',
      disgusted: 'badge-pill-dark'
    };

    tbody.innerHTML = records.map(r => {
      const emoColor = emotionPillColors[r.dominant_emotion.toLowerCase()] || 'badge-pill-info';
      const formattedValence = r.valence > 0 ? `+${r.valence.toFixed(2)}` : r.valence.toFixed(2);

      return `
        <tr>
          <td><span class="table-timestamp">${r.timestamp}</span></td>
          <td><span class="status-pill-badge ${emoColor}">${this.capitalize(r.dominant_emotion)}</span></td>
          <td><span class="table-metric">${formattedValence}</span></td>
          <td><span class="status-pill-badge ${r.stability === 'Optimal' ? 'badge-pill-success' : 'badge-pill-warning'}">${r.stability}</span></td>
          <td><span class="table-metric">${r.frames_count} frames</span></td>
          <td><span class="table-detail-subtle">H: ${Math.round(r.happy)}% | N: ${Math.round(r.neutral)}% | S: ${Math.round(r.sad)}%</span></td>
          <td class="text-right">
            <button type="button" class="btn-table-del" onclick="window.dashboardManager.deleteFERRecord(${r.id})" title="Delete record">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  async deleteFERRecord(id) {
    if (!confirm('Are you sure you want to delete this facial emotion detection record?')) return;
    try {
      await fetch(`/api/health-monitor/api/fer/records/${id}`, { method: 'DELETE' });
      showToast('FER record deleted', 'info');
      this.loadFERAnalytics();
      this.loadDashboardOverview();
    } catch (err) {
      showToast('Failed to delete FER record', 'error');
    }
  }

  async clearFERRecords() {
    if (!confirm('Are you sure you want to clear all facial emotion recognition records?')) return;
    try {
      await fetch('/api/health-monitor/api/fer/records', { method: 'DELETE' });
      showToast('All facial emotion records cleared', 'info');
      this.loadFERAnalytics();
      this.loadDashboardOverview();
    } catch (err) {
      showToast('Failed to clear records', 'error');
    }
  }

  // =========================================================================
  // UNIFIED EXECUTIVE DASHBOARD
  // =========================================================================

  async loadDashboardOverview() {
    try {
      const data = await fetch('/api/health-monitor/api/dashboard/overview').then(r => r.json());
      const classKPI = data.classroom?.kpis || {};
      const ferKPI = data.fer?.kpis || {};

      // Populate KPI cards
      this.setText('kpi-total-sessions', classKPI.total_records || 0);
      this.setText('kpi-avg-focus', `${classKPI.avg_focus_score || 100}%`);
      this.setText('kpi-phone-alerts', `${classKPI.total_phone_incidents || 0}`);
      this.setText('kpi-total-fer', ferKPI.total_records || 0);
      this.setText('kpi-predominant-emo', ferKPI.predominant_emotion || 'Neutral');
      this.setText('kpi-avg-valence', ferKPI.avg_valence > 0 ? `+${ferKPI.avg_valence}` : `${ferKPI.avg_valence || '0.00'}`);

      // Render Comparative Cross-Project Chart
      this.renderComparativeChart(data);
    } catch (err) {
      console.warn('Dashboard overview error:', err);
    }
  }

  renderComparativeChart(data) {
    const compCtx = document.getElementById('chart-dashboard-comparative');
    if (!compCtx || typeof Chart === 'undefined') return;
    const theme = this.getThemeColors();

    const classData = data.classroom?.charts || { labels: [], focus_scores: [] };
    const ferData = data.fer?.charts || { labels: [], valence_stream: [] };

    // Find shared length
    const labels = classData.labels.length >= ferData.labels.length ? classData.labels : ferData.labels;

    if (this.charts.dashboardComparative) {
      this.charts.dashboardComparative.destroy();
    }

    this.charts.dashboardComparative = new Chart(compCtx, {
      type: 'line',
      data: {
        labels: labels.length > 0 ? labels : ['Session 1'],
        datasets: [
          {
            label: 'Study Attention Score (%)',
            data: classData.focus_scores.length > 0 ? classData.focus_scores : [100],
            borderColor: theme.primary,
            backgroundColor: 'transparent',
            borderWidth: 2.5,
            tension: 0.3,
            yAxisID: 'y'
          },
          {
            label: 'Emotional Valence (-1.0 to +1.0)',
            data: ferData.valence_stream.length > 0 ? ferData.valence_stream : [0.0],
            borderColor: theme.success,
            backgroundColor: 'transparent',
            borderWidth: 2.5,
            tension: 0.3,
            yAxisID: 'y1'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        scales: {
          y: {
            type: 'linear',
            display: true,
            position: 'left',
            min: 0,
            max: 100,
            grid: { color: theme.gridColor },
            ticks: { color: theme.primary, font: { family: 'Inter', size: 10 } }
          },
          y1: {
            type: 'linear',
            display: true,
            position: 'right',
            min: -1.0,
            max: 1.0,
            grid: { drawOnChartArea: false },
            ticks: { color: theme.success, font: { family: 'Inter', size: 10 } }
          },
          x: {
            grid: { display: false },
            ticks: { color: theme.mutedText, font: { family: 'Inter', size: 9 }, maxRotation: 45 }
          }
        },
        plugins: {
          legend: {
            position: 'top',
            labels: { color: theme.textColor, font: { family: 'Inter', size: 11 }, boxWidth: 14 }
          }
        }
      }
    });
  }

  // =========================================================================
  // SEED SAMPLE DEMO DATA & CSV EXPORT
  // =========================================================================

  async seedSampleData() {
    try {
      showToast('Seeding realistic historical records with date & time...', 'info');
      const res = await fetch('/api/health-monitor/api/seed-sample-records', { method: 'POST' }).then(r => r.json());
      showToast('Sample historical records added successfully!', 'success');
      this.loadAll();
    } catch (err) {
      showToast('Failed to seed sample data', 'error');
    }
  }

  bindControls() {
    // Seed Sample Data button
    document.querySelectorAll('.btn-seed-sample-data').forEach(btn => {
      btn.addEventListener('click', () => this.seedSampleData());
    });

    // Clear Classroom Records button
    const btnClearClassroom = document.getElementById('btn-clear-classroom-records');
    if (btnClearClassroom) {
      btnClearClassroom.addEventListener('click', () => this.clearClassroomRecords());
    }

    // Clear FER Records button
    const btnClearFER = document.getElementById('btn-clear-fer-records');
    if (btnClearFER) {
      btnClearFER.addEventListener('click', () => this.clearFERRecords());
    }
  }

  onThemeChange() {
    // Re-render charts with updated theme colors
    this.renderClassroomCharts(this.lastClassroomData || {});
    this.renderFERCharts(this.lastFERData || {});
    this.loadAll();
  }

  // Helpers
  formatSeconds(secs) {
    const m = Math.floor((secs || 0) / 60);
    const s = (secs || 0) % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.innerText = text;
  }
}

// Global initialization
document.addEventListener('DOMContentLoaded', () => {
  window.dashboardManager = new DashboardChartsManager();
});
