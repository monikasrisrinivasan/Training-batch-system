/* ==========================================================================
   ITTechGenie - Attendance Summary Enhancement (Add-on)
   Low-attendance identification. Does not modify the existing app state/schema.
   Reads the existing LocalStorage records and stores its threshold separately.
   ========================================================================== */
(() => {
  'use strict';

  const APP_STORAGE_KEY = 'ittechgenie_tbms_v1';
  const SETTINGS_KEY = 'ittechgenie_attendance_summary_settings_v1';
  const DEFAULT_THRESHOLD = 75;
  const ROOT_ID = 'attendance-risk-enhancement';
  let threshold = DEFAULT_THRESHOLD;
  let batchFilter = 'all';
  let attendanceFilter = 'all';
  let searchTerm = '';

  const escapeHTML = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  function readAppState() {
    try {
      const raw = localStorage.getItem(APP_STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.batches) ||
          !Array.isArray(data.participants) ||
          !Array.isArray(data.allocations) ||
          !Array.isArray(data.attendance)) return null;
      return data;
    } catch (error) {
      console.warn('[Attendance Summary Enhancement] Could not read app data.', error);
      return null;
    }
  }

  function readThreshold() {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      const value = Number(saved.threshold);
      if (Number.isFinite(value) && value >= 1 && value <= 100) {
        threshold = value;
      }
    } catch (_) {
      threshold = DEFAULT_THRESHOLD;
    }
  }

  function saveThreshold(value) {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) return false;
    threshold = parsed;
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ threshold }));
      return true;
    } catch (error) {
      console.warn('[Attendance Summary Enhancement] Could not save threshold.', error);
      return false;
    }
  }

  function getParticipantStats(data, batchId, participantId) {
    const sessions = data.attendance.filter(session => session.batchId === batchId);
    let present = 0;
    let late = 0;
    let absent = 0;

    sessions.forEach(session => {
      const status = session.records && session.records[participantId];
      if (status === 'present') present += 1;
      else if (status === 'late') late += 1;
      else if (status === 'absent') absent += 1;
    });

    const total = present + late + absent;
    const attended = present + late; // Matches the existing application's rule.
    return {
      present, late, absent, total, attended,
      percentage: total ? Math.round((attended / total) * 100) : null
    };
  }

  function getRows(data) {
    const rows = [];
    data.allocations.forEach(allocation => {
      const batch = data.batches.find(item => item.id === allocation.batchId);
      const participant = data.participants.find(item => item.id === allocation.participantId);
      if (!batch || !participant) return;

      const stats = getParticipantStats(data, batch.id, participant.id);
      const isLow = stats.percentage !== null && stats.percentage < threshold;
      rows.push({
        batchId: batch.id,
        course: batch.courseName,
        participantId: participant.id,
        name: participant.name,
        client: participant.org,
        ...stats,
        isLow
      });
    });
    return rows;
  }

  function mountStyles() {
    if (document.querySelector('link[data-attendance-summary-enhancement]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'attendance-summary-enhancement.css';
    link.dataset.attendanceSummaryEnhancement = 'true';
    document.head.appendChild(link);
  }

  function mountPanel() {
    if (document.getElementById(ROOT_ID)) return;
    const view = document.getElementById('view-summaries');
    if (!view) return;

    const panel = document.createElement('section');
    panel.className = 'panel attendance-risk-panel';
    panel.id = ROOT_ID;
    panel.setAttribute('aria-labelledby', 'attendance-risk-title');
    panel.innerHTML = `
      <div class="panel-header attendance-risk-heading">
        <div>
          <h2 id="attendance-risk-title">Low Attendance Identification</h2>
          <p class="muted-text">Participant-level attendance monitoring using saved session records</p>
        </div>
        <span class="attendance-risk-threshold-label">Alert below <strong id="attendance-risk-threshold-label">${threshold}%</strong></span>
      </div>
      <div class="attendance-risk-controls">
        <div class="form-group">
          <label for="attendance-risk-threshold">Low attendance threshold (%)</label>
          <input class="input" id="attendance-risk-threshold" type="number" min="1" max="100" step="1" value="${threshold}" />
          <small>Students below this percentage are flagged.</small>
        </div>
        <div class="form-group">
          <label for="attendance-risk-batch">Training batch</label>
          <select class="input" id="attendance-risk-batch">
            <option value="all">All batches</option>
          </select>
        </div>
        <div class="form-group">
          <label for="attendance-risk-filter">Attendance status</label>
          <select class="input" id="attendance-risk-filter">
            <option value="all">All participants</option>
            <option value="low">Low attendance</option>
            <option value="meeting">Meeting threshold</option>
            <option value="no-records">No attendance records</option>
          </select>
        </div>
        <div class="form-group">
          <label for="attendance-risk-search">Search participant</label>
          <input class="input" id="attendance-risk-search" type="search" placeholder="Search ID, name, or client" />
        </div>
      </div>
      <div class="attendance-risk-metrics" aria-live="polite">
        <article class="attendance-risk-metric"><span>Participants monitored</span><strong id="risk-total">0</strong></article>
        <article class="attendance-risk-metric risk-metric-low"><span>Need attention</span><strong id="risk-low">0</strong></article>
        <article class="attendance-risk-metric risk-metric-ok"><span>Meeting threshold</span><strong id="risk-meeting">0</strong></article>
        <article class="attendance-risk-metric"><span>No records</span><strong id="risk-no-records">0</strong></article>
      </div>
      <div class="table-responsive">
        <table class="data-table attendance-risk-table">
          <thead>
            <tr>
              <th>Participant</th><th>Client</th><th>Batch</th>
              <th>Present</th><th>Late</th><th>Absent</th>
              <th>Attendance</th><th>Status</th>
            </tr>
          </thead>
          <tbody id="attendance-risk-body">
            <tr><td colspan="8"><div class="empty-state">Loading attendance summary…</div></td></tr>
          </tbody>
        </table>
      </div>
      <p class="attendance-risk-footnote">Attendance percentage = (Present + Late) ÷ recorded sessions × 100. Participants without recorded marks are shown as “No records” and are not automatically classified as low attendance.</p>
    `;

    const existingSummaryPanel = view.querySelector('.panel');
    if (existingSummaryPanel) existingSummaryPanel.insertAdjacentElement('afterend', panel);
    else view.appendChild(panel);

    bindPanelEvents(panel);
  }

  function bindPanelEvents(panel) {
    panel.addEventListener('change', event => {
      const target = event.target;
      if (target.id === 'attendance-risk-threshold') {
        if (!saveThreshold(target.value)) {
          target.value = threshold;
          target.setCustomValidity('Enter a whole number from 1 to 100.');
          target.reportValidity();
          target.setCustomValidity('');
          return;
        }
        render();
      } else if (target.id === 'attendance-risk-batch') {
        batchFilter = target.value;
        render();
      } else if (target.id === 'attendance-risk-filter') {
        attendanceFilter = target.value;
        render();
      }
    });

    panel.addEventListener('input', event => {
      if (event.target.id === 'attendance-risk-search') {
        searchTerm = event.target.value.trim().toLowerCase();
        renderTableOnly();
      }
    });
  }

  function updateBatchOptions(data) {
    const select = document.getElementById('attendance-risk-batch');
    if (!select) return;
    const current = batchFilter;
    const options = ['<option value="all">All batches</option>']
      .concat(data.batches.map(batch =>
        `<option value="${escapeHTML(batch.id)}">${escapeHTML(batch.id)} — ${escapeHTML(batch.courseName)}</option>`
      ));
    select.innerHTML = options.join('');
    select.value = data.batches.some(batch => batch.id === current) ? current : 'all';
    batchFilter = select.value;
  }

  function getFilteredRows(rows) {
    return rows.filter(row => {
      if (batchFilter !== 'all' && row.batchId !== batchFilter) return false;
      if (attendanceFilter === 'low' && !row.isLow) return false;
      if (attendanceFilter === 'meeting' &&
          (row.percentage === null || row.percentage < threshold)) return false;
      if (attendanceFilter === 'no-records' && row.percentage !== null) return false;
      if (searchTerm) {
        const haystack = `${row.participantId} ${row.name} ${row.client} ${row.batchId} ${row.course}`.toLowerCase();
        if (!haystack.includes(searchTerm)) return false;
      }
      return true;
    });
  }

  function renderTableOnly() {
    const data = readAppState();
    const tbody = document.getElementById('attendance-risk-body');
    if (!tbody) return;
    if (!data) {
      tbody.innerHTML = '<tr><td colspan="8"><div class="empty-state">Attendance data is unavailable. Check the existing application storage.</div></td></tr>';
      return;
    }

    const rows = getFilteredRows(getRows(data));
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="8"><div class="empty-state">No participants match the selected filters.</div></td></tr>';
      return;
    }

    tbody.innerHTML = rows.map(row => {
      const status = row.percentage === null
        ? '<span class="risk-status risk-status-none">No records</span>'
        : row.isLow
          ? '<span class="risk-status risk-status-low">Needs attention</span>'
          : '<span class="risk-status risk-status-ok">On track</span>';
      const rate = row.percentage === null ? 'N/A' : `${row.percentage}%`;
      const rateClass = row.isLow ? 'risk-rate-low' : row.percentage === null ? '' : 'risk-rate-ok';
      return `
        <tr class="${row.isLow ? 'attendance-risk-low-row' : ''}">
          <td><strong>${escapeHTML(row.name)}</strong><span class="cell-sub">${escapeHTML(row.participantId)}</span></td>
          <td>${escapeHTML(row.client)}</td>
          <td><span class="code-id">${escapeHTML(row.batchId)}</span><span class="cell-sub">${escapeHTML(row.course)}</span></td>
          <td>${row.present}</td><td>${row.late}</td><td>${row.absent}</td>
          <td><strong class="${rateClass}">${rate}</strong></td>
          <td>${status}</td>
        </tr>`;
    }).join('');
  }

  function render() {
    const panel = document.getElementById(ROOT_ID);
    if (!panel) return;
    const data = readAppState();
    if (!data) {
      renderTableOnly();
      return;
    }

    updateBatchOptions(data);
    const rows = getRows(data);
    const low = rows.filter(row => row.isLow).length;
    const meeting = rows.filter(row => row.percentage !== null && !row.isLow).length;
    const noRecords = rows.filter(row => row.percentage === null).length;

    document.getElementById('attendance-risk-threshold-label').textContent = `${threshold}%`;
    document.getElementById('risk-total').textContent = rows.length;
    document.getElementById('risk-low').textContent = low;
    document.getElementById('risk-meeting').textContent = meeting;
    document.getElementById('risk-no-records').textContent = noRecords;
    renderTableOnly();
  }

  function observeExistingApp() {
    const summaryBody = document.getElementById('summaries-table-body');
    const historyBody = document.getElementById('attendance-history-body');
    const observer = new MutationObserver(() => render());
    [summaryBody, historyBody].filter(Boolean).forEach(target => {
      observer.observe(target, { childList: true, subtree: true, characterData: true });
    });

    // Refresh when the existing app saves or resets its LocalStorage data in another tab.
    window.addEventListener('storage', event => {
      if (event.key === APP_STORAGE_KEY) render();
    });
  }

  function init() {
    mountStyles();
    readThreshold();
    mountPanel();
    observeExistingApp();
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();