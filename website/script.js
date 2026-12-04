/* ==========================================================================
   ITTechGenie  Trainee Batch Management System
   Client-Side State, Validation, Attendance & LocalStorage Persistence
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'ittechgenie_tbms_v1';

  const VIEW_META = {
    dashboard: {
      title: 'Dashboard',
      subtitle: 'Centralized training batches, trainer allocations, and attendance'
    },
    batches: {
      title: 'Training Batches',
      subtitle: 'Create, edit, filter, and manage active, upcoming, and completed batches'
    },
    participants: {
      title: 'Participants & Allocations',
      subtitle: 'Register corporate trainees and assign them to batches without duplicates'
    },
    attendance: {
      title: 'Attendance Tracking',
      subtitle: 'Mark session-wise attendance and review recorded training logs'
    },
    summaries: {
      title: 'Batch-Wise Attendance Summaries',
      subtitle: 'Monitor attendance percentages and participant-level compliance per batch'
    }
  };

  let state = null;
  let currentView = 'dashboard';
  let batchStatusFilter = 'all';
  let draftAttendance = {};
  let pendingConfirmCallback = null;

  /* ------------------------------------------------------------------------
     Date & Formatting Helpers
     ------------------------------------------------------------------------ */
  function toISODate(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function addDays(baseDate, offset) {
    const d = new Date(baseDate);
    d.setDate(d.getDate() + offset);
    return toISODate(d);
  }

  function todayISO() {
    return toISODate(new Date());
  }

  function formatDate(iso) {
    if (!iso) return '';
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function getBatchStatus(batch) {
    const today = todayISO();
    if (today < batch.startDate) return 'upcoming';
    if (today > batch.endDate) return 'completed';
    return 'active';
  }

  function escapeHTML(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ------------------------------------------------------------------------
     Seed Prototype Data & LocalStorage Persistence
     ------------------------------------------------------------------------ */
  function buildSeedData() {
    const now = new Date();
    const b1Start = addDays(now, -7);
    const b1End = addDays(now, 14);
    const b2Start = addDays(now, 10);
    const b2End = addDays(now, 31);
    const b3Start = addDays(now, -35);
    const b3End = addDays(now, -10);

    return {
      counters: { batch: 4, participant: 7 },
      batches: [
        {
          id: 'ITG-B-001',
          courseName: 'Azure DevOps & Terraform Infrastructure',
          trainerName: 'Priya Nair',
          startDate: b1Start,
          endDate: b1End,
          capacity: 20
        },
        {
          id: 'ITG-B-002',
          courseName: 'Kubernetes & Cloud-Native Microservices',
          trainerName: 'Rohan Kulkarni',
          startDate: b2Start,
          endDate: b2End,
          capacity: 15
        },
        {
          id: 'ITG-B-003',
          courseName: 'Python Automation & CI/CD Pipelines',
          trainerName: 'Ananya Sharma',
          startDate: b3Start,
          endDate: b3End,
          capacity: 18
        }
      ],
      participants: [
        { id: 'ITG-P-001', name: 'Arjun Mehta', email: 'arjun.mehta@fincore.in', org: 'FinCore Technologies' },
        { id: 'ITG-P-002', name: 'Sneha Iyer', email: 'sneha.iyer@fincore.in', org: 'FinCore Technologies' },
        { id: 'ITG-P-003', name: 'Karthik Reddy', email: 'karthik.reddy@cloudaxis.io', org: 'CloudAxis Systems' },
        { id: 'ITG-P-004', name: 'Divya Menon', email: 'divya.menon@cloudaxis.io', org: 'CloudAxis Systems' },
        { id: 'ITG-P-005', name: 'Vikram Joshi', email: 'vikram.joshi@nexabank.com', org: 'NexaBank India' },
        { id: 'ITG-P-006', name: 'Meera Krishnan', email: 'meera.krishnan@nexabank.com', org: 'NexaBank India' }
      ],
      allocations: [
        { batchId: 'ITG-B-001', participantId: 'ITG-P-001' },
        { batchId: 'ITG-B-001', participantId: 'ITG-P-002' },
        { batchId: 'ITG-B-001', participantId: 'ITG-P-003' },
        { batchId: 'ITG-B-002', participantId: 'ITG-P-004' },
        { batchId: 'ITG-B-002', participantId: 'ITG-P-005' },
        { batchId: 'ITG-B-003', participantId: 'ITG-P-001' },
        { batchId: 'ITG-B-003', participantId: 'ITG-P-005' },
        { batchId: 'ITG-B-003', participantId: 'ITG-P-006' }
      ],
      attendance: [
        {
          id: 'ATT-1',
          batchId: 'ITG-B-001',
          date: addDays(now, -5),
          records: { 'ITG-P-001': 'present', 'ITG-P-002': 'present', 'ITG-P-003': 'late' }
        },
        {
          id: 'ATT-2',
          batchId: 'ITG-B-001',
          date: addDays(now, -2),
          records: { 'ITG-P-001': 'present', 'ITG-P-002': 'absent', 'ITG-P-003': 'present' }
        },
        {
          id: 'ATT-3',
          batchId: 'ITG-B-003',
          date: addDays(now, -20),
          records: { 'ITG-P-001': 'present', 'ITG-P-005': 'present', 'ITG-P-006': 'present' }
        },
        {
          id: 'ATT-4',
          batchId: 'ITG-B-003',
          date: addDays(now, -15),
          records: { 'ITG-P-001': 'present', 'ITG-P-005': 'late', 'ITG-P-006': 'absent' }
        }
      ]
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.batches) && Array.isArray(parsed.participants)) {
          state = parsed;
          return;
        }
      }
    } catch (err) {
      console.warn('Unable to read localStorage, loading seed data:', err);
    }
    state = buildSeedData();
    saveState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      showToast('Failed to save data to browser storage.', 'error');
    }
  }

  /* ------------------------------------------------------------------------
     Unique ID Generation
     ------------------------------------------------------------------------ */
  function generateUniqueBatchId() {
    let seq = state.counters.batch || 1;
    let candidate = '';
    do {
      candidate = `ITG-B-${String(seq).padStart(3, '0')}`;
      seq += 1;
    } while (state.batches.some((b) => b.id === candidate));
    return { id: candidate, nextSeq: seq };
  }

  function generateUniqueParticipantId() {
    let seq = state.counters.participant || 1;
    let candidate = '';
    do {
      candidate = `ITG-P-${String(seq).padStart(3, '0')}`;
      seq += 1;
    } while (state.participants.some((p) => p.id === candidate));
    return { id: candidate, nextSeq: seq };
  }

  /* ------------------------------------------------------------------------
     Domain Queries & Computations
     ------------------------------------------------------------------------ */
  function getEnrolledParticipants(batchId) {
    const ids = state.allocations
      .filter((a) => a.batchId === batchId)
      .map((a) => a.participantId);
    return state.participants.filter((p) => ids.includes(p.id));
  }

  function getParticipantBatches(participantId) {
    const batchIds = state.allocations
      .filter((a) => a.participantId === participantId)
      .map((a) => a.batchId);
    return state.batches.filter((b) => batchIds.includes(b.id));
  }

  function isParticipantInBatch(batchId, participantId) {
    return state.allocations.some(
      (a) => a.batchId === batchId && a.participantId === participantId
    );
  }

  function computeBatchAttendanceStats(batchId) {
    const sessions = state.attendance.filter((s) => s.batchId === batchId);
    let present = 0;
    let late = 0;
    let absent = 0;
    sessions.forEach((session) => {
      Object.values(session.records).forEach((status) => {
        if (status === 'present') present += 1;
        else if (status === 'late') late += 1;
        else if (status === 'absent') absent += 1;
      });
    });
    const totalMarks = present + late + absent;
    const rate = totalMarks > 0 ? Math.round(((present + late) / totalMarks) * 100) : 0;
    return {
      sessionCount: sessions.length,
      present,
      late,
      absent,
      totalMarks,
      rate
    };
  }

  function getRateClass(rate) {
    if (rate >= 80) return 'good';
    if (rate >= 60) return 'warn';
    return 'low';
  }

  /* ------------------------------------------------------------------------
     UI Helpers (Modals, Toasts, Errors)
     ------------------------------------------------------------------------ */
  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3200);
  }

  function setFormError(elId, message) {
    const el = document.getElementById(elId);
    if (!el) return;
    if (message) {
      el.textContent = message;
      el.classList.add('visible');
    } else {
      el.textContent = '';
      el.classList.remove('visible');
    }
  }

  function openModal(modalId) {
    const overlay = document.getElementById(modalId);
    if (overlay) overlay.hidden = false;
  }

  function closeModal(modalId) {
    const overlay = document.getElementById(modalId);
    if (overlay) overlay.hidden = true;
  }

  function openConfirm(title, message, onConfirm) {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    pendingConfirmCallback = onConfirm;
    openModal('confirm-modal');
  }

  /* ------------------------------------------------------------------------
     Gemini-Style Slideable Sidebar & Navigation
     ------------------------------------------------------------------------ */
  function setSidebarOpen(shouldOpen) {
    const shell = document.getElementById('app-shell');
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (!shell || !sidebar || !backdrop) return;

    const isMobile = window.innerWidth <= 760;

    if (isMobile) {
      sidebar.classList.remove('expanded');
      shell.classList.remove('sidebar-is-open');
      sidebar.classList.toggle('open', shouldOpen);
      backdrop.classList.toggle('open', shouldOpen);
    } else {
      backdrop.classList.remove('open');
      sidebar.classList.remove('open');
      sidebar.classList.toggle('expanded', shouldOpen);
      shell.classList.toggle('sidebar-is-open', shouldOpen);
    }
  }

  function openSidebar() {
    setSidebarOpen(true);
  }

  function closeSidebar() {
    setSidebarOpen(false);
  }

  function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;
    const isOpen = sidebar.classList.contains('expanded') || sidebar.classList.contains('open');
    setSidebarOpen(!isOpen);
  }

  function switchView(viewName) {
    currentView = viewName;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    document.querySelectorAll('.view-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${viewName}`);
    });
    const meta = VIEW_META[viewName] || VIEW_META.dashboard;
    const titleEl = document.getElementById('page-title');
    const subEl = document.getElementById('page-subtitle');
    if (titleEl) titleEl.textContent = meta.title;
    if (subEl) subEl.textContent = meta.subtitle;

    closeSidebar();
    renderAll();
  }

  /* ------------------------------------------------------------------------
     Render Functions
     ------------------------------------------------------------------------ */
  function renderAll() {
    renderDashboard();
    renderBatchesTable();
    renderParticipantsView();
    renderAttendanceView();
    renderSummariesTable();
  }

  function renderTopCharts(statuses) {
    const pieEl = document.getElementById('dashboard-status-pie');
    const barEl = document.getElementById('dashboard-enrollment-bar-graph');
    if (!pieEl || !barEl) return;

    const total = statuses.length;
    const activeCount = statuses.filter((s) => s === 'active').length;
    const upcomingCount = statuses.filter((s) => s === 'upcoming').length;
    const completedCount = statuses.filter((s) => s === 'completed').length;

    const activePct = total > 0 ? ((activeCount / total) * 100).toFixed(1) : 0;
    const upcomingPct = total > 0 ? ((upcomingCount / total) * 100).toFixed(1) : 0;

    pieEl.innerHTML = `
      <div class="pie-layout">
        <div class="pie-ring ${total === 0 ? 'is-empty' : ''}" style="--p-active:${activePct}%;--p-upcoming:${upcomingPct}%;">
          <div class="pie-center">
            <strong>${total}</strong>
            <small>Batches</small>
          </div>
        </div>
        <div class="pie-legend">
          <div class="pie-legend-item">
            <span class="pie-swatch-wrap"><i class="pie-swatch" style="background:#38b288;"></i><span>Active</span></span>
            <strong>${activeCount}</strong>
          </div>
          <div class="pie-legend-item">
            <span class="pie-swatch-wrap"><i class="pie-swatch" style="background:#65aee8;"></i><span>Upcoming</span></span>
            <strong>${upcomingCount}</strong>
          </div>
          <div class="pie-legend-item">
            <span class="pie-swatch-wrap"><i class="pie-swatch" style="background:#e59656;"></i><span>Completed</span></span>
            <strong>${completedCount}</strong>
          </div>
        </div>
      </div>
    `;

    if (state.batches.length === 0) {
      barEl.innerHTML = '<div class="widget-empty">Create a batch to view the enrollment bar graph.</div>';
      return;
    }

    barEl.innerHTML = `<div class="bar-chart">${state.batches
      .slice(0, 6)
      .map((b) => {
        const enrolled = getEnrolledParticipants(b.id).length;
        const pct = b.capacity > 0 ? Math.min(100, Math.round((enrolled / b.capacity) * 100)) : 0;
        return `
          <div class="bar-col" title="${escapeHTML(b.courseName)}: ${enrolled}/${b.capacity} (${pct}%)">
            <span class="bar-value">${pct}%</span>
            <div class="bar-track"><div class="bar-fill" style="--bar-pct:${pct}%;"></div></div>
            <span class="bar-label">${escapeHTML(b.id)}</span>
          </div>
        `;
      })
      .join('')}</div>`;
  }

  function setTextById(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = String(text);
  }

  function renderDashboard() {
    const statuses = state.batches.map(getBatchStatus);
    const activeCount = statuses.filter((s) => s === 'active').length;
    const upcomingCount = statuses.filter((s) => s === 'upcoming').length;
    const completedCount = statuses.filter((s) => s === 'completed').length;

    let totalAttended = 0;
    let totalMarks = 0;
    state.batches.forEach((b) => {
      const stats = computeBatchAttendanceStats(b.id);
      totalAttended += stats.present + stats.late;
      totalMarks += stats.totalMarks;
    });
    const overallRate = totalMarks > 0 ? Math.round((totalAttended / totalMarks) * 100) : 0;

    setTextById('kpi-total-batches', state.batches.length);
    setTextById('kpi-active-batches', activeCount);
    setTextById('kpi-upcoming-batches', upcomingCount);
    setTextById('kpi-completed-batches', completedCount);
    setTextById('kpi-total-participants', state.participants.length);
    setTextById('kpi-avg-attendance', `${overallRate}%`);

    renderTopCharts(statuses);

    const batchContainer = document.getElementById('dashboard-batches-list');
    const highlighted = state.batches
      .filter((b) => {
        const st = getBatchStatus(b);
        return st === 'active' || st === 'upcoming';
      })
      .sort((a, b) => a.startDate.localeCompare(b.startDate));

    if (batchContainer) {
      if (highlighted.length === 0) {
        batchContainer.innerHTML = '<div class="empty-state">No active or upcoming batches scheduled.</div>';
      } else {
        batchContainer.innerHTML = `<div class="dash-list">${highlighted
          .map((b) => {
            const st = getBatchStatus(b);
            const enrolled = getEnrolledParticipants(b.id).length;
            return `
              <div class="dash-item">
                <div>
                  <div class="cell-primary">${escapeHTML(b.courseName)}</div>
                  <div class="cell-sub">${escapeHTML(b.id)} &middot; Trainer: ${escapeHTML(b.trainerName)} &middot; ${formatDate(b.startDate)}  ${formatDate(b.endDate)}</div>
                </div>
                <div style="text-align:right">
                  <span class="badge badge-${st}">${st}</span>
                  <div class="cell-sub" style="margin-top:4px">${enrolled}/${b.capacity} seats</div>
                </div>
              </div>
            `;
          })
          .join('')}</div>`;
      }
    }

    const attContainer = document.getElementById('dashboard-attendance-list');
    if (attContainer) {
      if (state.batches.length === 0) {
        attContainer.innerHTML = '<div class="empty-state">Create a training batch to track attendance.</div>';
      } else {
        attContainer.innerHTML = `<div class="dash-list">${state.batches
          .map((b) => {
            const stats = computeBatchAttendanceStats(b.id);
            const rateCls = stats.totalMarks > 0 ? getRateClass(stats.rate) : '';
            return `
              <div class="dash-item">
                <div style="flex:1">
                  <div class="cell-primary">${escapeHTML(b.courseName)}</div>
                  <div class="cell-sub">${escapeHTML(b.id)} &middot; ${stats.sessionCount} session(s) logged</div>
                </div>
                <div class="progress-wrap">
                  <div class="progress-label">
                    <span>Attendance</span>
                    <span>${stats.totalMarks > 0 ? `${stats.rate}%` : 'N/A'}</span>
                  </div>
                  <div class="progress-track">
                    <div class="progress-fill ${rateCls}" style="width:${stats.rate}%"></div>
                  </div>
                </div>
              </div>
            `;
          })
          .join('')}</div>`;
      }
    }

    renderAnalyticsWidgets();
  }

  function renderAnalyticsWidgets() {
    const calendar = document.getElementById('dashboard-calendar');
    const trainers = document.getElementById('dashboard-trainers');
    const enrollment = document.getElementById('dashboard-enrollment-chart');
    const attendance = document.getElementById('dashboard-attendance-chart');
    if (!calendar || !trainers || !enrollment || !attendance) return;

    const today = new Date();
    const day = today.getDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const monday = new Date(today);
    monday.setDate(today.getDate() + mondayOffset);
    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return d;
    });
    const weekStart = toISODate(weekDays[0]);
    const weekEnd = toISODate(weekDays[6]);
    const weekBatches = state.batches.filter((b) => b.startDate <= weekEnd && b.endDate >= weekStart);

    calendar.innerHTML = `<div class="calendar-days">${weekDays
      .map((d) => {
        const iso = toISODate(d);
        const running = weekBatches.filter((b) => b.startDate <= iso && b.endDate >= iso);
        return `<div class="calendar-day ${iso === todayISO() ? 'is-today' : ''}">
          <span class="calendar-day-name">${d.toLocaleDateString('en', { weekday: 'short' })}</span>
          <strong>${d.getDate()}</strong>
          <div class="calendar-dots">${running
            .slice(0, 3)
            .map((b, i) => `<i class="dot-color dot-${i % 3}" title="${escapeHTML(b.courseName)}"></i>`)
            .join('')}</div>
        </div>`;
      })
      .join('')}</div>
      <div class="calendar-agenda">${
        weekBatches.length
          ? weekBatches
              .slice(0, 4)
              .map(
                (b, i) => `<div class="agenda-row">
                  <span class="agenda-mark mark-${i % 3}"></span>
                  <div><b>${escapeHTML(b.courseName)}</b><small>${escapeHTML(b.id)} � ${formatDate(b.startDate)}  ${formatDate(b.endDate)}</small></div>
                  <span class="badge badge-${getBatchStatus(b)}">${getBatchStatus(b)}</span>
                </div>`
              )
              .join('')
          : '<div class="widget-empty">No batches scheduled for this week.</div>'
      }</div>`;

    const trainerMap = new Map();
    state.batches.forEach((b) => {
      const name = b.trainerName || 'Unassigned';
      if (!trainerMap.has(name)) trainerMap.set(name, []);
      trainerMap.get(name).push(getBatchStatus(b));
    });
    const trainerRows = [...trainerMap.entries()].slice(0, 5);
    trainers.innerHTML = trainerRows.length
      ? trainerRows
          .map(([name, statuses], i) => {
            const active = statuses.includes('active');
            const upcoming = statuses.includes('upcoming');
            const label = active ? 'In session' : upcoming ? 'Upcoming' : 'Available';
            const initials = name
              .split(/\s+/)
              .map((x) => x[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();
            return `<div class="trainer-row">
              <span class="trainer-avatar avatar-${i % 4}">${escapeHTML(initials)}</span>
              <div class="trainer-info"><b>${escapeHTML(name)}</b><small>${statuses.length} assigned batch${statuses.length === 1 ? '' : 'es'}</small></div>
              <span class="availability availability-${active ? 'busy' : upcoming ? 'soon' : 'free'}">${label}</span>
            </div>`;
          })
          .join('')
      : '<div class="widget-empty">No trainers assigned yet.</div>';

    const enrollmentRows = state.batches.slice(0, 6).map((b, idx) => {
      const enrolled = getEnrolledParticipants(b.id).length;
      const pct = b.capacity > 0 ? Math.min(100, Math.round((enrolled / b.capacity) * 100)) : 0;
      return `<div class="enrollment-row">
        <div class="enrollment-meta"><b>${escapeHTML(b.id)}</b><span>${enrolled} / ${b.capacity}</span></div>
        <div class="enrollment-track"><span class="enrollment-fill fill-${idx % 4}" style="width:${pct}%"></span></div>
        <small>${escapeHTML(b.courseName)}</small>
      </div>`;
    });
    enrollment.innerHTML = enrollmentRows.length
      ? `<div class="enrollment-list">${enrollmentRows.join('')}</div><div class="chart-footnote"><span><i class="legend-dot legend-enrolled"></i> Enrolled</span><span><i class="legend-dot legend-capacity"></i> Remaining capacity</span></div>`
      : '<div class="widget-empty">Create a batch to see enrollment insights.</div>';

    let present = 0;
    let late = 0;
    let absent = 0;
    state.attendance.forEach((session) => {
      Object.values(session.records || {}).forEach((value) => {
        if (value === 'present') present += 1;
        else if (value === 'late') late += 1;
        else if (value === 'absent') absent += 1;
      });
    });
    const total = present + late + absent;
    const attended = present + late;
    const rate = total ? Math.round((attended / total) * 100) : 0;
    const pPresent = total ? (present / total) * 100 : 0;
    const pLate = total ? (late / total) * 100 : 0;
    const pAbsent = total ? (absent / total) * 100 : 0;

    attendance.innerHTML = total
      ? `<div class="attendance-chart-layout">
          <div class="donut-chart" style="--present:${pPresent}%;--late:${pLate}%;--absent:${pAbsent}%">
            <div class="donut-hole"><strong>${rate}%</strong><small>attended</small></div>
          </div>
          <div class="attendance-legend">
            <div><i class="legend-dot legend-present"></i><span>Present</span><b>${present}</b></div>
            <div><i class="legend-dot legend-late"></i><span>Late</span><b>${late}</b></div>
            <div><i class="legend-dot legend-absent"></i><span>Absent</span><b>${absent}</b></div>
          </div>
        </div>
        <p class="chart-footnote">${total} attendance records across ${state.attendance.length} saved session${state.attendance.length === 1 ? '' : 's'}.</p>`
      : `<div class="donut-empty">
          <div class="donut-chart is-empty"><div class="donut-hole"><strong></strong><small>no data</small></div></div>
          <p>Save attendance sessions to unlock this insight.</p>
        </div>`;
  }

  function renderBatchesTable() {
    const tbody = document.getElementById('batches-table-body');
    const searchEl = document.getElementById('batch-search');
    if (!tbody) return;
    const query = (searchEl ? searchEl.value : '').trim().toLowerCase();

    const filtered = state.batches.filter((b) => {
      const status = getBatchStatus(b);
      if (batchStatusFilter !== 'all' && status !== batchStatusFilter) return false;
      if (!query) return true;
      return (
        b.id.toLowerCase().includes(query) ||
        b.courseName.toLowerCase().includes(query) ||
        b.trainerName.toLowerCase().includes(query)
      );
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state">No training batches match the current filter.</div></td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map((b) => {
        const status = getBatchStatus(b);
        const enrolled = getEnrolledParticipants(b.id).length;
        const pct = Math.min(100, Math.round((enrolled / b.capacity) * 100));
        return `
          <tr>
            <td><span class="code-id">${escapeHTML(b.id)}</span></td>
            <td>
              <div class="cell-primary">${escapeHTML(b.courseName)}</div>
              <div class="cell-sub">Trainer: ${escapeHTML(b.trainerName)}</div>
            </td>
            <td>
              <div>${formatDate(b.startDate)}</div>
              <div class="cell-sub">to ${formatDate(b.endDate)}</div>
            </td>
            <td><span class="badge badge-${status}">${status}</span></td>
            <td>
              <div class="progress-wrap">
                <div class="progress-label">
                  <span>${enrolled} / ${b.capacity}</span>
                  <span>${pct}%</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" style="width:${pct}%"></div>
                </div>
              </div>
            </td>
            <td class="text-right">
              <div class="inline-actions" style="justify-content:flex-end">
                <button class="btn btn-secondary btn-sm" data-action="allocate-batch" data-id="${escapeHTML(b.id)}" type="button">Roster</button>
                <button class="btn btn-secondary btn-sm" data-action="edit-batch" data-id="${escapeHTML(b.id)}" type="button">Edit</button>
                <button class="btn btn-ghost btn-sm" data-action="delete-batch" data-id="${escapeHTML(b.id)}" type="button">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderParticipantsView() {
    const filterSelect = document.getElementById('participant-batch-filter');
    const tbody = document.getElementById('participants-table-body');
    const searchEl = document.getElementById('participant-search');
    if (!filterSelect || !tbody) return;

    const prevFilter = filterSelect.value || 'all';
    filterSelect.innerHTML =
      '<option value="all">All Batches</option>' +
      state.batches
        .map((b) => `<option value="${escapeHTML(b.id)}">${escapeHTML(b.id)}  ${escapeHTML(b.courseName)}</option>`)
        .join('');
    filterSelect.value = state.batches.some((b) => b.id === prevFilter) ? prevFilter : 'all';

    const query = (searchEl ? searchEl.value : '').trim().toLowerCase();
    const batchFilter = filterSelect.value;

    const filtered = state.participants.filter((p) => {
      if (batchFilter !== 'all' && !isParticipantInBatch(batchFilter, p.id)) return false;
      if (!query) return true;
      return (
        p.id.toLowerCase().includes(query) ||
        p.name.toLowerCase().includes(query) ||
        p.email.toLowerCase().includes(query) ||
        p.org.toLowerCase().includes(query)
      );
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5"><div class="empty-state">No participants found. Register a new participant to get started.</div></td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map((p) => {
        const batches = getParticipantBatches(p.id);
        const chipsHTML =
          batches.length > 0
            ? `<div class="chip-list">${batches
                .map(
                  (b) => `
                  <span class="chip" title="${escapeHTML(b.courseName)}">
                    ${escapeHTML(b.id)}
                    <button type="button" data-action="unassign" data-batch-id="${escapeHTML(b.id)}" data-participant-id="${escapeHTML(p.id)}" aria-label="Remove from ${escapeHTML(b.id)}">&times;</button>
                  </span>
                `
                )
                .join('')}</div>`
            : '<span class="muted-text">Unassigned</span>';

        return `
          <tr>
            <td><span class="code-id">${escapeHTML(p.id)}</span></td>
            <td>
              <div class="cell-primary">${escapeHTML(p.name)}</div>
              <div class="cell-sub">${escapeHTML(p.email)}</div>
            </td>
            <td>${escapeHTML(p.org)}</td>
            <td>${chipsHTML}</td>
            <td class="text-right">
              <div class="inline-actions" style="justify-content:flex-end">
                <button class="btn btn-secondary btn-sm" data-action="edit-participant" data-id="${escapeHTML(p.id)}" type="button">Edit</button>
                <button class="btn btn-ghost btn-sm" data-action="delete-participant" data-id="${escapeHTML(p.id)}" type="button">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderAttendanceView() {
    const batchSelect = document.getElementById('att-batch-select');
    const dateInput = document.getElementById('att-date-input');
    const metaEl = document.getElementById('att-batch-meta');
    const rosterBody = document.getElementById('attendance-roster-body');
    if (!batchSelect || !dateInput || !metaEl || !rosterBody) return;

    const prevBatchId = batchSelect.value;

    if (state.batches.length === 0) {
      batchSelect.innerHTML = '<option value="">No batches available</option>';
      metaEl.textContent = 'Create a batch first';
      rosterBody.innerHTML =
        '<tr><td colspan="4"><div class="empty-state">No training batches available.</div></td></tr>';
      renderAttendanceHistory();
      return;
    }

    batchSelect.innerHTML = state.batches
      .map((b) => `<option value="${escapeHTML(b.id)}">${escapeHTML(b.id)}  ${escapeHTML(b.courseName)}</option>`)
      .join('');
    batchSelect.value = state.batches.some((b) => b.id === prevBatchId) ? prevBatchId : state.batches[0].id;

    if (!dateInput.value) {
      dateInput.value = todayISO();
    }

    loadAttendanceRoster();
    renderAttendanceHistory();
  }

  function loadAttendanceRoster() {
    const batchId = document.getElementById('att-batch-select').value;
    const sessionDate = document.getElementById('att-date-input').value;
    const metaEl = document.getElementById('att-batch-meta');
    const tbody = document.getElementById('attendance-roster-body');
    if (!metaEl || !tbody) return;
    setFormError('attendance-error', '');

    const batch = state.batches.find((b) => b.id === batchId);
    if (!batch) {
      metaEl.textContent = 'Select a batch';
      tbody.innerHTML = '<tr><td colspan="4"><div class="empty-state">Select a batch to mark attendance.</div></td></tr>';
      return;
    }

    metaEl.textContent = `${formatDate(batch.startDate)}  ${formatDate(batch.endDate)} (${batch.trainerName})`;

    const enrolled = getEnrolledParticipants(batchId);
    if (enrolled.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="4"><div class="empty-state">No participants allocated to this batch yet. Allocate trainees first.</div></td></tr>';
      draftAttendance = {};
      return;
    }

    const existing = state.attendance.find((s) => s.batchId === batchId && s.date === sessionDate);
    draftAttendance = {};
    enrolled.forEach((p) => {
      draftAttendance[p.id] = existing && existing.records[p.id] ? existing.records[p.id] : 'present';
    });

    renderAttendanceRosterRows(enrolled);
  }

  function renderAttendanceRosterRows(enrolled) {
    const tbody = document.getElementById('attendance-roster-body');
    if (!tbody) return;
    tbody.innerHTML = enrolled
      .map((p) => {
        const status = draftAttendance[p.id] || 'present';
        return `
          <tr>
            <td><span class="code-id">${escapeHTML(p.id)}</span></td>
            <td class="cell-primary">${escapeHTML(p.name)}</td>
            <td>${escapeHTML(p.org)}</td>
            <td>
              <div class="att-radio-group" data-participant-id="${escapeHTML(p.id)}">
                <button type="button" class="att-option ${status === 'present' ? 'selected-present' : ''}" data-att-status="present">Present</button>
                <button type="button" class="att-option ${status === 'late' ? 'selected-late' : ''}" data-att-status="late">Late</button>
                <button type="button" class="att-option ${status === 'absent' ? 'selected-absent' : ''}" data-att-status="absent">Absent</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderAttendanceHistory() {
    const tbody = document.getElementById('attendance-history-body');
    if (!tbody) return;
    if (state.attendance.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state">No attendance sessions recorded yet.</div></td></tr>';
      return;
    }

    const sorted = [...state.attendance].sort((a, b) => b.date.localeCompare(a.date));
    tbody.innerHTML = sorted
      .map((session) => {
        const batch = state.batches.find((b) => b.id === session.batchId);
        const vals = Object.values(session.records);
        const present = vals.filter((v) => v === 'present').length;
        const late = vals.filter((v) => v === 'late').length;
        const absent = vals.filter((v) => v === 'absent').length;
        const total = vals.length;
        const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 0;

        return `
          <tr>
            <td class="cell-primary">${formatDate(session.date)}</td>
            <td>
              <span class="code-id">${escapeHTML(session.batchId)}</span>
              <span class="cell-sub" style="margin-left:6px">${batch ? escapeHTML(batch.courseName) : 'Removed Batch'}</span>
            </td>
            <td>${present}</td>
            <td>${late}</td>
            <td>${absent}</td>
            <td><strong>${rate}%</strong></td>
            <td class="text-right">
              <div class="inline-actions" style="justify-content:flex-end">
                <button class="btn btn-secondary btn-sm" data-action="edit-session" data-id="${escapeHTML(session.id)}" type="button">Edit</button>
                <button class="btn btn-ghost btn-sm" data-action="delete-session" data-id="${escapeHTML(session.id)}" type="button">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderSummariesTable() {
    const tbody = document.getElementById('summaries-table-body');
    if (!tbody) return;
    if (state.batches.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8"><div class="empty-state">No batches available for attendance summary.</div></td></tr>';
      return;
    }

    tbody.innerHTML = state.batches
      .map((b) => {
        const status = getBatchStatus(b);
        const enrolledCount = getEnrolledParticipants(b.id).length;
        const stats = computeBatchAttendanceStats(b.id);
        const rateCls = stats.totalMarks > 0 ? getRateClass(stats.rate) : '';

        return `
          <tr>
            <td><span class="code-id">${escapeHTML(b.id)}</span></td>
            <td>
              <div class="cell-primary">${escapeHTML(b.courseName)}</div>
              <div class="cell-sub">Trainer: ${escapeHTML(b.trainerName)}</div>
            </td>
            <td><span class="badge badge-${status}">${status}</span></td>
            <td>${enrolledCount} / ${b.capacity}</td>
            <td>${stats.sessionCount}</td>
            <td>
              <span style="color:var(--success);font-weight:600">${stats.present}P</span> /
              <span style="color:var(--warning);font-weight:600">${stats.late}L</span> /
              <span style="color:var(--danger);font-weight:600">${stats.absent}A</span>
            </td>
            <td>
              <div class="progress-wrap">
                <div class="progress-label">
                  <span>${stats.totalMarks > 0 ? `${stats.rate}%` : 'No logs'}</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill ${rateCls}" style="width:${stats.rate}%"></div>
                </div>
              </div>
            </td>
            <td class="text-right">
              <button class="btn btn-secondary btn-sm" data-action="view-breakdown" data-id="${escapeHTML(b.id)}" type="button">Breakdown</button>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  /* ------------------------------------------------------------------------
     Batch CRUD Handlers
     ------------------------------------------------------------------------ */
  function openBatchModal(editBatchId = null) {
    setFormError('batch-form-error', '');
    const form = document.getElementById('batch-form');
    if (!form) return;
    form.reset();

    if (editBatchId) {
      const batch = state.batches.find((b) => b.id === editBatchId);
      if (!batch) return;
      document.getElementById('batch-modal-title').textContent = 'Edit Training Batch';
      document.getElementById('batch-submit-btn').textContent = 'Update Batch';
      document.getElementById('batch-edit-id').value = batch.id;
      document.getElementById('batch-id').value = batch.id;
      document.getElementById('batch-course').value = batch.courseName;
      document.getElementById('batch-trainer').value = batch.trainerName;
      document.getElementById('batch-start').value = batch.startDate;
      document.getElementById('batch-end').value = batch.endDate;
      document.getElementById('batch-capacity').value = batch.capacity;
    } else {
      const { id } = generateUniqueBatchId();
      document.getElementById('batch-modal-title').textContent = 'Create Training Batch';
      document.getElementById('batch-submit-btn').textContent = 'Create Batch';
      document.getElementById('batch-edit-id').value = '';
      document.getElementById('batch-id').value = id;
      document.getElementById('batch-start').value = todayISO();
      document.getElementById('batch-end').value = addDays(new Date(), 14);
      document.getElementById('batch-capacity').value = 20;
    }

    openModal('batch-modal');
  }

  function handleBatchSubmit(e) {
    e.preventDefault();
    setFormError('batch-form-error', '');

    const editId = document.getElementById('batch-edit-id').value.trim();
    const courseName = document.getElementById('batch-course').value.trim();
    const trainerName = document.getElementById('batch-trainer').value.trim();
    const startDate = document.getElementById('batch-start').value;
    const endDate = document.getElementById('batch-end').value;
    const capacity = Number(document.getElementById('batch-capacity').value);

    if (!courseName || courseName.length < 3) {
      return setFormError('batch-form-error', 'Please enter a valid course name (at least 3 characters).');
    }
    if (!trainerName || trainerName.length < 2) {
      return setFormError('batch-form-error', 'Please enter the assigned trainer name.');
    }
    if (!startDate || !endDate) {
      return setFormError('batch-form-error', 'Both start date and end date are required.');
    }
    if (endDate < startDate) {
      return setFormError('batch-form-error', 'End date must be on or after the start date.');
    }
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) {
      return setFormError('batch-form-error', 'Batch capacity must be a whole number between 1 and 500.');
    }

    if (editId) {
      const enrolledCount = getEnrolledParticipants(editId).length;
      if (capacity < enrolledCount) {
        return setFormError(
          'batch-form-error',
          `Capacity cannot be less than currently enrolled participants (${enrolledCount}).`
        );
      }
      const batch = state.batches.find((b) => b.id === editId);
      if (batch) {
        batch.courseName = courseName;
        batch.trainerName = trainerName;
        batch.startDate = startDate;
        batch.endDate = endDate;
        batch.capacity = capacity;
      }
      saveState();
      closeModal('batch-modal');
      renderAll();
      showToast(`Batch ${editId} updated.`);
    } else {
      const { id, nextSeq } = generateUniqueBatchId();
      state.counters.batch = nextSeq;
      state.batches.push({
        id,
        courseName,
        trainerName,
        startDate,
        endDate,
        capacity
      });
      saveState();
      closeModal('batch-modal');
      renderAll();
      showToast(`Training batch ${id} created.`);
    }
  }

  function deleteBatch(batchId) {
    const batch = state.batches.find((b) => b.id === batchId);
    if (!batch) return;
    openConfirm(
      'Delete Training Batch',
      `Delete batch ${batch.id} (${batch.courseName})? All participant allocations and attendance logs for this batch will also be removed.`,
      () => {
        state.batches = state.batches.filter((b) => b.id !== batchId);
        state.allocations = state.allocations.filter((a) => a.batchId !== batchId);
        state.attendance = state.attendance.filter((s) => s.batchId !== batchId);
        saveState();
        renderAll();
        showToast(`Batch ${batchId} deleted.`);
      }
    );
  }

  /* ------------------------------------------------------------------------
     Participant CRUD & Duplicate-Protected Allocation Handlers
     ------------------------------------------------------------------------ */
  function openParticipantModal(editParticipantId = null) {
    setFormError('participant-form-error', '');
    const form = document.getElementById('participant-form');
    if (!form) return;
    form.reset();

    const batchSelect = document.getElementById('participant-batch');
    batchSelect.innerHTML =
      '<option value="">Do not assign yet</option>' +
      state.batches
        .map((b) => {
          const enrolled = getEnrolledParticipants(b.id).length;
          return `<option value="${escapeHTML(b.id)}">${escapeHTML(b.id)}  ${escapeHTML(b.courseName)} (${enrolled}/${b.capacity})</option>`;
        })
        .join('');

    const initialBatchWrap = document.getElementById('participant-initial-batch-wrap');

    if (editParticipantId) {
      const p = state.participants.find((item) => item.id === editParticipantId);
      if (!p) return;
      document.getElementById('participant-modal-title').textContent = 'Edit Participant';
      document.getElementById('participant-submit-btn').textContent = 'Update Participant';
      document.getElementById('participant-edit-id').value = p.id;
      document.getElementById('participant-id').value = p.id;
      document.getElementById('participant-name').value = p.name;
      document.getElementById('participant-email').value = p.email;
      document.getElementById('participant-org').value = p.org;
      initialBatchWrap.style.display = 'none';
    } else {
      const { id } = generateUniqueParticipantId();
      document.getElementById('participant-modal-title').textContent = 'Register Participant';
      document.getElementById('participant-submit-btn').textContent = 'Register Participant';
      document.getElementById('participant-edit-id').value = '';
      document.getElementById('participant-id').value = id;
      initialBatchWrap.style.display = 'flex';
    }

    openModal('participant-modal');
  }

  function handleParticipantSubmit(e) {
    e.preventDefault();
    setFormError('participant-form-error', '');

    const editId = document.getElementById('participant-edit-id').value.trim();
    const name = document.getElementById('participant-name').value.trim();
    const email = document.getElementById('participant-email').value.trim().toLowerCase();
    const org = document.getElementById('participant-org').value.trim();
    const selectedBatchId = document.getElementById('participant-batch').value;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!name || name.length < 2) {
      return setFormError('participant-form-error', 'Please enter the participant full name.');
    }
    if (!emailRegex.test(email)) {
      return setFormError('participant-form-error', 'Please enter a valid corporate email address.');
    }
    if (!org) {
      return setFormError('participant-form-error', 'Please enter the corporate client or department.');
    }

    const emailConflict = state.participants.find(
      (p) => p.email.toLowerCase() === email && p.id !== editId
    );
    if (emailConflict) {
      return setFormError(
        'participant-form-error',
        `A participant with email "${email}" is already registered (${emailConflict.id}  ${emailConflict.name}).`
      );
    }

    if (editId) {
      const p = state.participants.find((item) => item.id === editId);
      if (p) {
        p.name = name;
        p.email = email;
        p.org = org;
      }
      saveState();
      closeModal('participant-modal');
      renderAll();
      showToast(`Participant ${editId} updated.`);
    } else {
      if (selectedBatchId) {
        const batch = state.batches.find((b) => b.id === selectedBatchId);
        if (batch && getEnrolledParticipants(batch.id).length >= batch.capacity) {
          return setFormError(
            'participant-form-error',
            `Batch ${batch.id} is already at full capacity (${batch.capacity}/${batch.capacity}).`
          );
        }
      }

      const { id, nextSeq } = generateUniqueParticipantId();
      state.counters.participant = nextSeq;
      state.participants.push({ id, name, email, org });

      if (selectedBatchId) {
        state.allocations.push({ batchId: selectedBatchId, participantId: id });
      }

      saveState();
      closeModal('participant-modal');
      renderAll();
      showToast(
        selectedBatchId
          ? `Participant ${id} registered and allocated to ${selectedBatchId}.`
          : `Participant ${id} registered.`
      );
    }
  }

  function deleteParticipant(participantId) {
    const p = state.participants.find((item) => item.id === participantId);
    if (!p) return;
    openConfirm(
      'Delete Participant',
      `Delete participant ${p.id} (${p.name})? Their batch allocations and attendance entries will also be removed.`,
      () => {
        state.participants = state.participants.filter((item) => item.id !== participantId);
        state.allocations = state.allocations.filter((a) => a.participantId !== participantId);
        state.attendance.forEach((session) => {
          delete session.records[participantId];
        });
        saveState();
        renderAll();
        showToast(`Participant ${participantId} deleted.`);
      }
    );
  }

  function openAllocationModal(preselectedBatchId = null) {
    setFormError('alloc-form-error', '');
    const batchSelect = document.getElementById('alloc-batch-select');
    const participantSelect = document.getElementById('alloc-participant-select');
    if (!batchSelect || !participantSelect) return;

    if (state.batches.length === 0) {
      showToast('Create a training batch before allocating participants.', 'error');
      return;
    }

    batchSelect.innerHTML = state.batches
      .map((b) => `<option value="${escapeHTML(b.id)}">${escapeHTML(b.id)}  ${escapeHTML(b.courseName)}</option>`)
      .join('');
    if (preselectedBatchId && state.batches.some((b) => b.id === preselectedBatchId)) {
      batchSelect.value = preselectedBatchId;
    }

    participantSelect.innerHTML =
      state.participants.length > 0
        ? state.participants
            .map((p) => `<option value="${escapeHTML(p.id)}">${escapeHTML(p.id)}  ${escapeHTML(p.name)} (${escapeHTML(p.org)})</option>`)
            .join('')
        : '<option value="">No participants registered</option>';

    renderAllocationModalList();
    openModal('allocation-modal');
  }

  function renderAllocationModalList() {
    const batchId = document.getElementById('alloc-batch-select').value;
    const batch = state.batches.find((b) => b.id === batchId);
    const listEl = document.getElementById('alloc-current-list');
    const badgeEl = document.getElementById('alloc-capacity-badge');
    if (!listEl || !badgeEl) return;

    if (!batch) {
      listEl.innerHTML = '<li class="muted-text">No batch selected.</li>';
      badgeEl.textContent = '0 / 0';
      return;
    }

    const enrolled = getEnrolledParticipants(batchId);
    badgeEl.textContent = `${enrolled.length} / ${batch.capacity}`;
    badgeEl.className = `badge ${enrolled.length >= batch.capacity ? 'badge-danger' : 'badge-neutral'}`;

    if (enrolled.length === 0) {
      listEl.innerHTML = '<li class="muted-text">No participants allocated to this batch yet.</li>';
      return;
    }

    listEl.innerHTML = enrolled
      .map(
        (p) => `
        <li>
          <div>
            <strong>${escapeHTML(p.name)}</strong>
            <span class="cell-sub">(${escapeHTML(p.id)} &middot; ${escapeHTML(p.email)})</span>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" data-action="modal-unassign" data-batch-id="${escapeHTML(batchId)}" data-participant-id="${escapeHTML(p.id)}">Remove</button>
        </li>
      `
      )
      .join('');
  }

  function handleAllocationSubmit(e) {
    e.preventDefault();
    setFormError('alloc-form-error', '');

    const batchId = document.getElementById('alloc-batch-select').value;
    const participantId = document.getElementById('alloc-participant-select').value;

    if (!batchId || !participantId) {
      return setFormError('alloc-form-error', 'Please select both a training batch and a participant.');
    }

    const batch = state.batches.find((b) => b.id === batchId);
    const participant = state.participants.find((p) => p.id === participantId);
    if (!batch || !participant) return;

    const enrolled = getEnrolledParticipants(batchId);
    const duplicate = enrolled.some(
      (p) => p.id === participantId || p.email.toLowerCase() === participant.email.toLowerCase()
    );
    if (duplicate) {
      return setFormError(
        'alloc-form-error',
        `${participant.name} (${participant.id}) is already allocated to batch ${batchId}. Duplicate entries within a batch are not allowed.`
      );
    }

    if (enrolled.length >= batch.capacity) {
      return setFormError(
        'alloc-form-error',
        `Batch ${batchId} has reached its maximum capacity of ${batch.capacity} participants.`
      );
    }

    state.allocations.push({ batchId, participantId });
    saveState();
    renderAllocationModalList();
    renderAll();
    showToast(`${participant.name} allocated to ${batchId}.`);
  }

  function unassignParticipant(batchId, participantId) {
    state.allocations = state.allocations.filter(
      (a) => !(a.batchId === batchId && a.participantId === participantId)
    );
    saveState();
    renderAllocationModalList();
    renderAll();
    showToast(`Removed participant ${participantId} from ${batchId}.`);
  }

  /* ------------------------------------------------------------------------
     Attendance Handlers
     ------------------------------------------------------------------------ */
  function saveCurrentAttendance() {
    setFormError('attendance-error', '');
    const batchId = document.getElementById('att-batch-select').value;
    const sessionDate = document.getElementById('att-date-input').value;

    if (!batchId) {
      return setFormError('attendance-error', 'Please select a training batch.');
    }
    if (!sessionDate) {
      return setFormError('attendance-error', 'Please select a valid session date.');
    }

    const enrolled = getEnrolledParticipants(batchId);
    if (enrolled.length === 0) {
      return setFormError('attendance-error', 'Cannot record attendance for a batch with zero enrolled participants.');
    }

    const records = {};
    enrolled.forEach((p) => {
      records[p.id] = draftAttendance[p.id] || 'present';
    });

    const existing = state.attendance.find((s) => s.batchId === batchId && s.date === sessionDate);
    if (existing) {
      existing.records = records;
      showToast(`Updated attendance for ${batchId} on ${formatDate(sessionDate)}.`);
    } else {
      state.attendance.push({
        id: `ATT-${Date.now()}`,
        batchId,
        date: sessionDate,
        records
      });
      showToast(`Saved attendance for ${batchId} on ${formatDate(sessionDate)}.`);
    }

    saveState();
    renderAll();
  }

  function editAttendanceSession(sessionId) {
    const session = state.attendance.find((s) => s.id === sessionId);
    if (!session) return;
    document.getElementById('att-batch-select').value = session.batchId;
    document.getElementById('att-date-input').value = session.date;
    loadAttendanceRoster();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`Loaded session ${formatDate(session.date)} for editing.`);
  }

  function deleteAttendanceSession(sessionId) {
    const session = state.attendance.find((s) => s.id === sessionId);
    if (!session) return;
    openConfirm(
      'Delete Attendance Session',
      `Delete recorded attendance for ${session.batchId} on ${formatDate(session.date)}?`,
      () => {
        state.attendance = state.attendance.filter((s) => s.id !== sessionId);
        saveState();
        renderAll();
        showToast('Attendance session deleted.');
      }
    );
  }

  function openBreakdownModal(batchId) {
    const batch = state.batches.find((b) => b.id === batchId);
    if (!batch) return;
    document.getElementById('breakdown-title').textContent = `${batch.id}  ${batch.courseName}`;

    const enrolled = getEnrolledParticipants(batchId);
    const sessions = state.attendance.filter((s) => s.batchId === batchId);
    const tbody = document.getElementById('breakdown-body');

    if (enrolled.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state">No participants allocated to this batch.</div></td></tr>';
    } else {
      tbody.innerHTML = enrolled
        .map((p) => {
          let present = 0;
          let late = 0;
          let absent = 0;
          sessions.forEach((s) => {
            const st = s.records[p.id];
            if (st === 'present') present += 1;
            else if (st === 'late') late += 1;
            else if (st === 'absent') absent += 1;
          });
          const total = present + late + absent;
          const pct = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
          return `
            <tr>
              <td><span class="code-id">${escapeHTML(p.id)}</span></td>
              <td class="cell-primary">${escapeHTML(p.name)}</td>
              <td>${escapeHTML(p.org)}</td>
              <td>${present}</td>
              <td>${late}</td>
              <td>${absent}</td>
              <td><strong>${total > 0 ? `${pct}%` : 'N/A'}</strong></td>
            </tr>
          `;
        })
        .join('');
    }

    openModal('breakdown-modal');
  }

  /* ------------------------------------------------------------------------
     Event Wiring
     ------------------------------------------------------------------------ */
  function bindEvents() {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    document.querySelectorAll('[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.jump));
    });

    document.getElementById('open-sidebar-btn')?.addEventListener('click', toggleSidebar);
    document.getElementById('close-sidebar-btn')?.addEventListener('click', closeSidebar);
    document.getElementById('sidebar-backdrop')?.addEventListener('click', closeSidebar);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeSidebar();
    });
    window.addEventListener('resize', () => {
      const sidebar = document.getElementById('sidebar');
      const isOpen = sidebar && (sidebar.classList.contains('expanded') || sidebar.classList.contains('open'));
      if (isOpen) setSidebarOpen(true);
    });

    document.getElementById('quick-batch-btn')?.addEventListener('click', () => openBatchModal());
    document.getElementById('widget-create-batch')?.addEventListener('click', () => openBatchModal());
    document.getElementById('widget-add-participant')?.addEventListener('click', () => openParticipantModal());
    document.getElementById('widget-record-attendance')?.addEventListener('click', () => switchView('attendance'));
    document.getElementById('open-batch-modal-btn')?.addEventListener('click', () => openBatchModal());
    document.getElementById('quick-participant-btn')?.addEventListener('click', () => openParticipantModal());
    document.getElementById('open-participant-modal-btn')?.addEventListener('click', () => openParticipantModal());
    document.getElementById('open-allocation-modal-btn')?.addEventListener('click', () => openAllocationModal());

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay && overlay.id !== 'confirm-modal') {
          overlay.hidden = true;
        }
      });
    });

    const closeConfirm = () => {
      pendingConfirmCallback = null;
      closeModal('confirm-modal');
    };
    document.getElementById('confirm-cancel-btn')?.addEventListener('click', closeConfirm);
    document.getElementById('confirm-close-btn')?.addEventListener('click', closeConfirm);
    document.getElementById('confirm-ok-btn')?.addEventListener('click', () => {
      const cb = pendingConfirmCallback;
      closeConfirm();
      if (typeof cb === 'function') cb();
    });

    document.getElementById('batch-form')?.addEventListener('submit', handleBatchSubmit);
    document.getElementById('participant-form')?.addEventListener('submit', handleParticipantSubmit);
    document.getElementById('allocation-form')?.addEventListener('submit', handleAllocationSubmit);
    document.getElementById('alloc-batch-select')?.addEventListener('change', () => {
      setFormError('alloc-form-error', '');
      renderAllocationModalList();
    });

    document.querySelectorAll('[data-batch-filter]').forEach((pill) => {
      pill.addEventListener('click', () => {
        batchStatusFilter = pill.dataset.batchFilter;
        document.querySelectorAll('[data-batch-filter]').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        renderBatchesTable();
      });
    });
    document.getElementById('batch-search')?.addEventListener('input', renderBatchesTable);

    document.getElementById('participant-search')?.addEventListener('input', renderParticipantsView);
    document.getElementById('participant-batch-filter')?.addEventListener('change', renderParticipantsView);

    document.getElementById('att-batch-select')?.addEventListener('change', loadAttendanceRoster);
    document.getElementById('att-date-input')?.addEventListener('change', loadAttendanceRoster);
    document.getElementById('mark-all-present-btn')?.addEventListener('click', () => {
      const batchId = document.getElementById('att-batch-select').value;
      const enrolled = getEnrolledParticipants(batchId);
      enrolled.forEach((p) => {
        draftAttendance[p.id] = 'present';
      });
      renderAttendanceRosterRows(enrolled);
    });
    document.getElementById('save-attendance-btn')?.addEventListener('click', saveCurrentAttendance);

    document.getElementById('attendance-roster-body')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-att-status]');
      if (!btn) return;
      const group = btn.closest('[data-participant-id]');
      if (!group) return;
      const participantId = group.dataset.participantId;
      const status = btn.dataset.attStatus;
      draftAttendance[participantId] = status;
      const batchId = document.getElementById('att-batch-select').value;
      renderAttendanceRosterRows(getEnrolledParticipants(batchId));
    });

    document.body.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const { action, id, batchId, participantId } = btn.dataset;

      switch (action) {
        case 'edit-batch':
          openBatchModal(id);
          break;
        case 'delete-batch':
          deleteBatch(id);
          break;
        case 'allocate-batch':
          openAllocationModal(id);
          break;
        case 'edit-participant':
          openParticipantModal(id);
          break;
        case 'delete-participant':
          deleteParticipant(id);
          break;
        case 'unassign':
        case 'modal-unassign':
          unassignParticipant(batchId, participantId);
          break;
        case 'edit-session':
          editAttendanceSession(id);
          break;
        case 'delete-session':
          deleteAttendanceSession(id);
          break;
        case 'view-breakdown':
          openBreakdownModal(id);
          break;
        default:
          break;
      }
    });

    document.getElementById('reset-demo-btn')?.addEventListener('click', () => {
      openConfirm(
        'Reset Demo Data',
        'Replace all current browser-stored records with the default ITTechGenie sample dataset?',
        () => {
          state = buildSeedData();
          saveState();
          renderAll();
          showToast('Demo data restored.');
        }
      );
    });
  }

  /* ------------------------------------------------------------------------
     Bootstrap
     ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    loadState();
    bindEvents();
    renderAll();
  });
})();