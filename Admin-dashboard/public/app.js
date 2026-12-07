// ---------------------------------------------------------------------------
// Application State
// ---------------------------------------------------------------------------
const state = {
  section: 'overview',
  users: [],
  content: [],
  userQuery: '',
  userStatus: 'ALL',
  userSortKey: 'name',
  userSortDir: 'asc',
  userPage: 1,
  pageSize: 5,
  contentQuery: '',
  modalMode: null, // 'user-add' | 'user-edit' | 'content-add' | 'content-edit'
  editingId: null,
  contentStatus: 'ALL',
  selected: new Set(),
  pageRows: [],
  lastFocus: null,
  settingsSaved: '',
  weeklyTraffic: [],
  forecastScenario: 'baseline'
};

const SECTION_META = {
  overview: { title: 'Overview', subtitle: 'Traffic, team members, and recent updates' },
  users: { title: 'Users', subtitle: 'Manage team members, roles, and account statuses' },
  content: { title: 'Content', subtitle: 'Create, edit, and publish website entries' },
  settings: { title: 'Settings', subtitle: 'Configure global site preferences' }
};

// ---------------------------------------------------------------------------
// DOM Helpers & Toast
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(message, isError = false, action = null) {
  const toast = $('toast');
  const btn = $('toastAction');
  $('toastMsg').textContent = message;
  btn.hidden = !action;
  btn.onclick = action
    ? () => {
        action.run();
        toast.classList.remove('show');
      }
    : null;
  toast.className = `toast show${isError ? ' error' : ''}`;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.remove('show'), action ? 5000 : 3000);
}

async function apiRequest(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || 'Request failed');
    err.errors = data.errors || null;
    throw err;
  }
  return data;
}

// ---------------------------------------------------------------------------
// Navigation & Mobile Drawer
// ---------------------------------------------------------------------------
function sectionFromHash() {
  const name = location.hash.slice(1);
  return SECTION_META[name] ? name : 'overview';
}

function switchSection(section) {
  state.section = section;
  document.querySelectorAll('.nav-item').forEach((btn) => {
    const active = btn.dataset.section === section;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-current', active ? 'page' : 'false');
  });
  document.querySelectorAll('.page-section').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `section-${section}`);
  });

  const meta = SECTION_META[section];
  $('pageTitle').textContent = meta.title;
  $('pageSubtitle').textContent = meta.subtitle;
  document.title = `${meta.title} · Admin Dashboard`;
  $('quickAddBtn').hidden = section === 'settings';
  $('quickAddBtn').textContent = section === 'content' ? '+ New Entry' : '+ New User';
  window.scrollTo(0, 0);

  // Close mobile drawer after navigation
  $('sidebar').classList.remove('open');
  $('sidebarBackdrop').classList.remove('open');
}

function initNavigation() {
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      location.hash = btn.dataset.section;
      $('sidebar').classList.remove('open');
      $('sidebarBackdrop').classList.remove('open');
    });
  });

  $('menuToggle').addEventListener('click', () => {
    $('sidebar').classList.add('open');
    $('sidebarBackdrop').classList.add('open');
  });

  $('sidebarBackdrop').addEventListener('click', () => {
    $('sidebar').classList.remove('open');
    $('sidebarBackdrop').classList.remove('open');
  });

  $('quickAddBtn').addEventListener('click', () => (state.section === 'content' ? openContentModal() : openUserModal()));

  window.addEventListener('hashchange', () => switchSection(sectionFromHash()));
}

// ---------------------------------------------------------------------------
// Overview & SVG Chart
// ---------------------------------------------------------------------------
async function loadOverview() {
  try {
    const data = await apiRequest('/api/overview');
    $('statTotalUsers').textContent = data.stats.totalUsers;
    $('statActiveSessions').textContent = data.stats.activeSessions;
    $('statPublishedContent').textContent = data.stats.publishedContent;
    $('statRecentEvents').textContent = data.stats.recentEvents;

    $('statUsersTrend').textContent = `${data.stats.newUsersLast30Days} new in the last 30 days`;
    $('statusPill').classList.toggle('warn', data.maintenanceMode);
    $('statusText').textContent = data.maintenanceMode ? 'Maintenance mode' : 'All systems normal';

    renderTrafficChart(data.weeklyTraffic);
    state.weeklyTraffic = data.weeklyTraffic;
    renderForecastChart(data.weeklyTraffic, state.forecastScenario);
    renderActivityList(data.recentActivity);
  } catch (err) {
    showToast(err.message, true);
  }
}

function renderTrafficChart(series) {
  const width = 620;
  const height = 220;
  const pad = { top: 16, right: 40, bottom: 32, left: 40 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const maxVisits = Math.ceil(Math.max(...series.map((d) => d.visits), 1) / 200) * 200;
  const maxSignups = Math.ceil(Math.max(...series.map((d) => d.signups), 1) / 10) * 10;
  const step = plotW / series.length;
  const barW = Math.min(24, step * 0.34);

  let svg = '';
  for (let i = 0; i <= 4; i++) {
    const y = pad.top + (plotH / 4) * i;
    svg += `
      <line class="grid-line" x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" />
      <text class="axis-text" x="${pad.left - 8}" y="${y + 4}" text-anchor="end">${Math.round(maxVisits - (maxVisits / 4) * i)}</text>
      <text class="axis-text" x="${width - pad.right + 8}" y="${y + 4}">${Math.round(maxSignups - (maxSignups / 4) * i)}</text>`;
  }

  series.forEach((d, i) => {
    const cx = pad.left + step * i + step / 2;
    const vh = (d.visits / maxVisits) * plotH;
    const sh = (d.signups / maxSignups) * plotH;
    svg += `
      <rect class="chart-bar bar-visits" x="${cx - barW - 2}" y="${pad.top + plotH - vh}" width="${barW}" height="${vh}" rx="4"><title>${d.day}: ${d.visits} visits</title></rect>
      <rect class="chart-bar bar-signups" x="${cx + 2}" y="${pad.top + plotH - sh}" width="${barW}" height="${sh}" rx="4"><title>${d.day}: ${d.signups} signups</title></rect>
      <text class="axis-text" x="${cx}" y="${height - 8}" text-anchor="middle">${d.day}</text>`;
  });

  $('trafficChart').innerHTML = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Weekly traffic: visits on the left axis, signups on the right axis">${svg}</svg>`;
}

function buildForecastSeries(series, scenario) {
  if (!series || !series.length) return [];
  const n = series.length;
  const mult = scenario === 'conservative' ? 0.55 : scenario === 'optimistic' ? 1.45 : 1.0;

  // Least-squares linear trend on visits
  const meanX = (n - 1) / 2;
  const meanY = series.reduce((sum, d) => sum + d.visits, 0) / n;
  let num = 0;
  let den = 0;
  series.forEach((d, i) => {
    num += (i - meanX) * (d.visits - meanY);
    den += (i - meanX) * (i - meanX);
  });
  const slope = (den ? num / den : 0) * mult;
  const avgConv = series.reduce((sum, d) => sum + d.signups / Math.max(d.visits, 1), 0) / n;

  // Residual std dev for confidence band
  const variance = series.reduce((sum, d, i) => {
    const est = meanY + (den ? num / den : 0) * (i - meanX);
    return sum + (d.visits - est) ** 2;
  }, 0) / Math.max(1, n - 2);
  const stdErr = Math.sqrt(variance);

  return series.map((d, i) => {
    // Blend linear trend with same-day-last-week seasonality
    const trendVal = meanY + slope * (n + i - meanX);
    const seasonal = d.visits + slope * n;
    const projected = Math.max(50, Math.round(trendVal * 0.55 + seasonal * 0.45));
    const spread = Math.round(stdErr * (0.65 + i * 0.14));
    const low = Math.max(0, projected - spread);
    const high = projected + spread;
    const signups = Math.max(1, Math.round(projected * avgConv * (scenario === 'optimistic' ? 1.05 : scenario === 'conservative' ? 0.95 : 1)));
    return {
      day: `${d.day}+`,
      visits: projected,
      low,
      high,
      signups
    };
  });
}

function renderForecastChart(series, scenario = 'baseline') {
  const container = $('forecastChart');
  if (!container || !series || !series.length) return;

  const projected = buildForecastSeries(series, scenario);
  const actualTotal = series.reduce((s, d) => s + d.visits, 0);
  const fcTotal = projected.reduce((s, d) => s + d.visits, 0);
  const fcSignups = projected.reduce((s, d) => s + d.signups, 0);
  const deltaPct = ((fcTotal - actualTotal) / Math.max(1, actualTotal)) * 100;
  const peak = projected.reduce((best, d) => (d.visits > best.visits ? d : best), projected[0]);

  $('fcTotalVisits').textContent = fcTotal.toLocaleString();
  const deltaEl = $('fcVisitsDelta');
  deltaEl.textContent = `${deltaPct >= 0 ? '+' : ''}${deltaPct.toFixed(1)}% vs this week`;
  deltaEl.className = `forecast-metric-delta ${deltaPct >= 0 ? 'positive' : 'warn'}`;

  $('fcTotalSignups').textContent = fcSignups.toLocaleString();
  $('fcConvRate').textContent = `${((fcSignups / Math.max(1, fcTotal)) * 100).toFixed(1)}% est. conversion`;

  $('fcPeakDay').textContent = `Next ${peak.day.replace('+', '')}`;
  $('fcPeakVal').textContent = `~${peak.visits.toLocaleString()} expected visits`;

  const allPoints = [
    ...series.map((d) => ({ ...d, kind: 'actual', low: d.visits, high: d.visits })),
    ...projected.map((d) => ({ ...d, kind: 'projected' }))
  ];

  const width = 920;
  const height = 250;
  const pad = { top: 24, right: 24, bottom: 32, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const maxVal = Math.ceil(Math.max(...allPoints.map((d) => d.high), 100) / 200) * 200;
  const stepX = plotW / (allPoints.length - 1);

  const xAt = (idx) => pad.left + stepX * idx;
  const yAt = (val) => pad.top + plotH - (val / maxVal) * plotH;

  let svg = '';
  for (let i = 0; i <= 4; i++) {
    const val = Math.round(maxVal - (maxVal / 4) * i);
    const y = pad.top + (plotH / 4) * i;
    svg += `
      <line class="grid-line" x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" />
      <text class="axis-text" x="${pad.left - 8}" y="${y + 4}" text-anchor="end">${val}</text>`;
  }

  // Confidence band polygon connecting last actual point through projected highs & lows
  const splitIdx = series.length - 1;
  const upperBand = allPoints.slice(splitIdx).map((d, i) => `${xAt(splitIdx + i).toFixed(1)},${yAt(d.high).toFixed(1)}`);
  const lowerBand = allPoints
    .slice(splitIdx)
    .reverse()
    .map((d, i) => `${xAt(allPoints.length - 1 - i).toFixed(1)},${yAt(d.low).toFixed(1)}`);
  svg += `<polygon class="fc-band" points="${[...upperBand, ...lowerBand].join(' ')}" />`;

  // Divider at Today (between index 6 and 7)
  const divX = (xAt(splitIdx) + xAt(splitIdx + 1)) / 2;
  svg += `
    <line class="fc-divider" x1="${divX}" y1="${pad.top}" x2="${divX}" y2="${pad.top + plotH}" />
    <text class="fc-divider-label" x="${divX}" y="${pad.top - 8}" text-anchor="middle">Forecast starts</text>`;

  // Actual & Projected polylines (projected starts from last actual point for continuity)
  const actualPts = allPoints.slice(0, series.length).map((d, i) => `${xAt(i).toFixed(1)},${yAt(d.visits).toFixed(1)}`).join(' ');
  const projPts = allPoints.slice(splitIdx).map((d, i) => `${xAt(splitIdx + i).toFixed(1)},${yAt(d.visits).toFixed(1)}`).join(' ');

  svg += `<polyline class="fc-line-actual" points="${actualPts}" />`;
  svg += `<polyline class="fc-line-projected" points="${projPts}" />`;

  // Data point circles & x-axis labels
  allPoints.forEach((d, i) => {
    const cx = xAt(i).toFixed(1);
    const cy = yAt(d.visits).toFixed(1);
    const cls = d.kind === 'actual' ? 'fc-dot-actual' : 'fc-dot-projected';
    const tip =
      d.kind === 'actual'
        ? `${d.day}: ${d.visits} visits (${d.signups} signups)`
        : `Next ${d.day.replace('+', '')}: ~${d.visits} visits (range ${d.low}–${d.high}, ~${d.signups} signups)`;
    svg += `
      <circle class="${cls}" cx="${cx}" cy="${cy}" r="4"><title>${tip}</title></circle>
      <text class="axis-text" x="${cx}" y="${height - 8}" text-anchor="middle">${d.day}</text>`;
  });

  container.innerHTML = `<svg class="forecast-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="7-day traffic forecast comparing actual visits and projected visits">${svg}</svg>`;
}

function initForecastControls() {
  document.querySelectorAll('.forecast-controls .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.forecastScenario = btn.dataset.scenario;
      document.querySelectorAll('.forecast-controls .seg-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      renderForecastChart(state.weeklyTraffic, state.forecastScenario);
    });
  });
}

function renderActivityList(items) {
  const list = $('activityList');
  if (!items.length) {
    list.innerHTML = '<li class="activity-meta">No recent activity yet.</li>';
    return;
  }
  list.innerHTML = items
    .map(
      (item) => `
      <li class="activity-item">
        <span class="activity-dot ${escapeHtml(item.type)}"></span>
        <div>
          <div class="activity-text">${escapeHtml(item.action)}</div>
          <div class="activity-meta">${escapeHtml(item.user)} · ${escapeHtml(timeAgo(item))}</div>
        </div>
      </li>
    `
    )
    .join('');
}

// ---------------------------------------------------------------------------
// Users Table (Search, Sort, Pagination, CRUD)
// ---------------------------------------------------------------------------
async function loadUsers() {
  try {
    state.users = await apiRequest('/api/users');
    renderUsersTable();
  } catch (err) {
    showToast(err.message, true);
  }
}

function getFilteredSortedUsers() {
  const q = state.userQuery.toLowerCase();
  const filtered = state.users.filter((u) => {
    const matchesQuery =
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q);
    const matchesStatus = state.userStatus === 'ALL' || u.status === state.userStatus;
    return matchesQuery && matchesStatus;
  });

  filtered.sort((a, b) => {
    const valA = String(a[state.userSortKey] || '').toLowerCase();
    const valB = String(b[state.userSortKey] || '').toLowerCase();
    if (valA < valB) return state.userSortDir === 'asc' ? -1 : 1;
    if (valA > valB) return state.userSortDir === 'asc' ? 1 : -1;
    return 0;
  });

  return filtered;
}

function renderUsersTable() {
  const rows = getFilteredSortedUsers();
  const totalPages = Math.max(1, Math.ceil(rows.length / state.pageSize));
  if (state.userPage > totalPages) state.userPage = totalPages;

  const start = (state.userPage - 1) * state.pageSize;
  const pageRows = rows.slice(start, start + state.pageSize);
  const tbody = $('usersTableBody');

  if (!pageRows.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No matching users found.</td></tr>';
  } else {
    tbody.innerHTML = pageRows
      .map(
        (u) => `
        <tr>
          <td class="check-col"><input type="checkbox" class="row-check" data-id="${u.id}" ${state.selected.has(u.id) ? 'checked' : ''} aria-label="Select ${escapeHtml(u.name)}" /></td>
          <td><div class="user-cell"><span class="avatar sm" aria-hidden="true">${escapeHtml(initials(u.name))}</span><strong>${escapeHtml(u.name)}</strong></div></td>
          <td>${escapeHtml(u.email)}</td>
          <td><span class="badge badge-role">${escapeHtml(u.role)}</span></td>
          <td><span class="badge badge-${escapeHtml(u.status.toLowerCase())}">${escapeHtml(u.status)}</span></td>
          <td>${escapeHtml(u.joined)}</td>
          <td class="actions-col">
            <div class="row-actions">
              <button class="btn btn-outline btn-sm" onclick="openUserModal(${u.id})">Edit</button>
              <button class="btn btn-danger btn-sm" onclick="deleteUser(${u.id})">Delete</button>
            </div>
          </td>
        </tr>
      `
      )
      .join('');
  }

  $('userPaginationInfo').textContent = `Showing ${pageRows.length} of ${rows.length} users`;
  $('pageIndicator').textContent = `Page ${state.userPage} of ${totalPages}`;
  $('prevPageBtn').disabled = state.userPage <= 1;
  $('nextPageBtn').disabled = state.userPage >= totalPages;
  state.pageRows = pageRows;
  syncChrome();
}

function initUsersControls() {
  $('userSearch').addEventListener('input', (e) => {
    state.userQuery = e.target.value.trim();
    state.userPage = 1;
    renderUsersTable();
  });

  $('userStatusFilter').addEventListener('change', (e) => {
    state.userStatus = e.target.value;
    state.userPage = 1;
    renderUsersTable();
  });

  document.querySelectorAll('#section-users th.sortable').forEach((th) => {
    th.tabIndex = 0;
    th.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        th.click();
      }
    });
    th.addEventListener('click', () => {
      const key = th.dataset.sort;
      if (state.userSortKey === key) {
        state.userSortDir = state.userSortDir === 'asc' ? 'desc' : 'asc';
      } else {
        state.userSortKey = key;
        state.userSortDir = 'asc';
      }
      renderUsersTable();
    });
  });

  $('prevPageBtn').addEventListener('click', () => {
    if (state.userPage > 1) {
      state.userPage--;
      renderUsersTable();
    }
  });

  $('nextPageBtn').addEventListener('click', () => {
    state.userPage++;
    renderUsersTable();
  });

  $('addUserBtn').addEventListener('click', () => openUserModal());
  $('exportUsersBtn').addEventListener('click', exportUsersCsv);

  $('usersTableBody').addEventListener('change', (e) => {
    if (!e.target.classList.contains('row-check')) return;
    const id = Number(e.target.dataset.id);
    if (e.target.checked) state.selected.add(id);
    else state.selected.delete(id);
    syncChrome();
  });

  $('selectAllUsers').addEventListener('change', (e) => {
    state.pageRows.forEach((u) => (e.target.checked ? state.selected.add(u.id) : state.selected.delete(u.id)));
    renderUsersTable();
  });

  $('bulkDeleteBtn').addEventListener('click', () => {
    const ids = [...state.selected];
    deferDelete('user', ids, `Deleted ${ids.length} user${ids.length === 1 ? '' : 's'}`);
  });
}

window.deleteUser = function (id) {
  const user = state.users.find((u) => u.id === id);
  if (user) deferDelete('user', [id], `Deleted ${user.name}`);
};

// ---------------------------------------------------------------------------
// Content Table
// ---------------------------------------------------------------------------
async function loadContent() {
  try {
    state.content = await apiRequest('/api/content');
    renderContentTable();
  } catch (err) {
    showToast(err.message, true);
  }
}

function renderContentTable() {
  const q = state.contentQuery.toLowerCase();
  const rows = state.content.filter(
    (c) =>
      (state.contentStatus === 'ALL' || c.status === state.contentStatus) &&
      (c.title.toLowerCase().includes(q) ||
        c.author.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q))
  );

  const tbody = $('contentTableBody');
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No content entries found.</td></tr>';
    return;
  }

  tbody.innerHTML = rows
    .map(
      (c) => `
      <tr>
        <td><strong>${escapeHtml(c.title)}</strong></td>
        <td>${escapeHtml(c.category)}</td>
        <td>${escapeHtml(c.author)}</td>
        <td><span class="badge badge-${escapeHtml(c.status.toLowerCase())}">${escapeHtml(c.status)}</span></td>
        <td>${escapeHtml(c.updated)}</td>
        <td class="actions-col">
          <div class="row-actions">
            ${c.status !== 'Published' ? `<button class="btn btn-outline btn-sm" onclick="publishContent(${c.id})">Publish</button>` : ''}
            <button class="btn btn-outline btn-sm" onclick="openContentModal(${c.id})">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteContent(${c.id})">Delete</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');
}

function initContentControls() {
  $('contentSearch').addEventListener('input', (e) => {
    state.contentQuery = e.target.value.trim();
    renderContentTable();
  });
  $('addContentBtn').addEventListener('click', () => openContentModal());
  $('contentStatusFilter').addEventListener('change', (e) => {
    state.contentStatus = e.target.value;
    renderContentTable();
  });
}

window.deleteContent = function (id) {
  const item = state.content.find((c) => c.id === id);
  if (item) deferDelete('content', [id], `Deleted "${item.title}"`);
};

window.publishContent = async function (id) {
  const item = state.content.find((c) => c.id === id);
  if (!item) return;
  try {
    await apiRequest(`/api/content/${id}`, { method: 'PUT', body: JSON.stringify({ ...item, status: 'Published' }) });
    showToast(`Published "${item.title}"`);
    await Promise.all([loadContent(), loadOverview()]);
  } catch (err) {
    showToast(err.message, true);
  }
};

// ---------------------------------------------------------------------------
// Modal Forms & Validation (Add / Edit User & Content)
// ---------------------------------------------------------------------------
function openModal(title, fieldsHtml, submitLabel) {
  $('modalTitle').textContent = title;
  $('modalFields').innerHTML = fieldsHtml;
  $('modalSubmitBtn').textContent = submitLabel;
  $('modalOverlay').classList.add('open');
  $('modalOverlay').setAttribute('aria-hidden', 'false');
  state.lastFocus = document.activeElement;
  setTimeout(() => $('modalFields').querySelector('input, select')?.focus(), 0);
}

function closeModal() {
  $('modalOverlay').classList.remove('open');
  $('modalOverlay').setAttribute('aria-hidden', 'true');
  state.modalMode = null;
  state.editingId = null;
  state.lastFocus?.focus();
}

window.openUserModal = function (id = null) {
  const user = id ? state.users.find((u) => u.id === id) : null;
  state.modalMode = user ? 'user-edit' : 'user-add';
  state.editingId = id;

  const roleOptions = ['Admin', 'Editor', 'Author', 'Viewer']
    .map((r) => `<option value="${r}" ${user && user.role === r ? 'selected' : ''}>${r}</option>`)
    .join('');

  const statusOptions = ['Active', 'Pending', 'Inactive']
    .map((s) => `<option value="${s}" ${user && user.status === s ? 'selected' : ''}>${s}</option>`)
    .join('');

  openModal(
    user ? 'Edit User' : 'Add New User',
    `
      <div class="form-group">
        <label for="f-name">Full Name</label>
        <input type="text" id="f-name" value="${user ? escapeHtml(user.name) : ''}" placeholder="e.g. Jordan Lee" required />
        <span class="field-error" id="err-name"></span>
      </div>
      <div class="form-group">
        <label for="f-email">Email Address</label>
        <input type="email" id="f-email" value="${user ? escapeHtml(user.email) : ''}" placeholder="jordan@example.com" required />
        <span class="field-error" id="err-email"></span>
      </div>
      <div class="form-group">
        <label for="f-role">Role</label>
        <select id="f-role">${roleOptions}</select>
        <span class="field-error" id="err-role"></span>
      </div>
      <div class="form-group">
        <label for="f-status">Status</label>
        <select id="f-status">${statusOptions}</select>
        <span class="field-error" id="err-status"></span>
      </div>
    `,
    user ? 'Save Changes' : 'Create User'
  );
};

window.openContentModal = function (id = null) {
  const item = id ? state.content.find((c) => c.id === id) : null;
  state.modalMode = item ? 'content-edit' : 'content-add';
  state.editingId = id;

  const statusOptions = ['Published', 'Review', 'Draft']
    .map((s) => `<option value="${s}" ${item && item.status === s ? 'selected' : ''}>${s}</option>`)
    .join('');

  openModal(
    item ? 'Edit Content Entry' : 'New Content Entry',
    `
      <div class="form-group">
        <label for="f-title">Title</label>
        <input type="text" id="f-title" value="${item ? escapeHtml(item.title) : ''}" placeholder="Article headline" required />
        <span class="field-error" id="err-title"></span>
      </div>
      <div class="form-group">
        <label for="f-category">Category</label>
        <input type="text" id="f-category" value="${item ? escapeHtml(item.category) : ''}" placeholder="Guide, Blog, Documentation..." required />
        <span class="field-error" id="err-category"></span>
      </div>
      <div class="form-group">
        <label for="f-author">Author</label>
        <input type="text" id="f-author" value="${item ? escapeHtml(item.author) : ''}" placeholder="Author name" required />
        <span class="field-error" id="err-author"></span>
      </div>
      <div class="form-group">
        <label for="f-cstatus">Status</label>
        <select id="f-cstatus">${statusOptions}</select>
        <span class="field-error" id="err-status"></span>
      </div>
    `,
    item ? 'Save Changes' : 'Publish Entry'
  );
};

function clearFieldErrors() {
  document.querySelectorAll('.field-error').forEach((el) => {
    el.textContent = '';
  });
}

function showFieldErrors(errors) {
  Object.entries(errors).forEach(([field, msg]) => {
    const target = $(`err-${field}`);
    if (target) target.textContent = msg;
  });
}

function initModal() {
  $('modalCloseBtn').addEventListener('click', closeModal);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('modalOverlay').classList.contains('open')) closeModal();
  });

  $('modalOverlay').addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const focusable = [...$('modalOverlay').querySelectorAll('button, input, select')].filter((el) => !el.disabled);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  $('modalCancelBtn').addEventListener('click', closeModal);
  $('modalOverlay').addEventListener('click', (e) => {
    if (e.target === $('modalOverlay')) closeModal();
  });

  $('modalForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors();
    $('modalSubmitBtn').disabled = true;

    try {
      if (state.modalMode === 'user-add' || state.modalMode === 'user-edit') {
        const payload = {
          name: $('f-name').value.trim(),
          email: $('f-email').value.trim(),
          role: $('f-role').value,
          status: $('f-status').value
        };

        // Client-side validation
        const clientErrors = {};
        if (payload.name.length < 2) clientErrors.name = 'Name must be at least 2 characters.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) clientErrors.email = 'Enter a valid email address.';
        if (Object.keys(clientErrors).length) {
          showFieldErrors(clientErrors);
          return;
        }

        if (state.modalMode === 'user-edit') {
          await apiRequest(`/api/users/${state.editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
          showToast('User updated');
        } else {
          await apiRequest('/api/users', { method: 'POST', body: JSON.stringify(payload) });
          showToast('User created');
        }
        closeModal();
        await Promise.all([loadUsers(), loadOverview()]);
      } else if (state.modalMode === 'content-add' || state.modalMode === 'content-edit') {
        const payload = {
          title: $('f-title').value.trim(),
          category: $('f-category').value.trim(),
          author: $('f-author').value.trim(),
          status: $('f-cstatus').value
        };

        const clientErrors = {};
        if (payload.title.length < 3) clientErrors.title = 'Title must be at least 3 characters.';
        if (!payload.category) clientErrors.category = 'Category is required.';
        if (!payload.author) clientErrors.author = 'Author is required.';
        if (Object.keys(clientErrors).length) {
          showFieldErrors(clientErrors);
          return;
        }

        if (state.modalMode === 'content-edit') {
          await apiRequest(`/api/content/${state.editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
          showToast('Content updated');
        } else {
          await apiRequest('/api/content', { method: 'POST', body: JSON.stringify(payload) });
          showToast('Content entry created');
        }
        closeModal();
        await Promise.all([loadContent(), loadOverview()]);
      }
    } catch (err) {
      if (err.errors) {
        showFieldErrors(err.errors);
      } else {
        showToast(err.message, true);
      }
    } finally {
      $('modalSubmitBtn').disabled = false;
    }
  });
}

// ---------------------------------------------------------------------------
// Settings Form
// ---------------------------------------------------------------------------
async function loadSettings() {
  try {
    const s = await apiRequest('/api/settings');
    $('settingSiteName').value = s.siteName;
    $('settingSupportEmail').value = s.supportEmail;
    $('settingDefaultRole').value = s.defaultRole;
    $('settingAllowReg').checked = s.allowRegistrations;
    $('settingMaintenance').checked = s.maintenanceMode;
    $('brandSiteName').textContent = s.siteName;
    state.settingsSaved = JSON.stringify(readSettings());
    syncSettingsButtons();
  } catch (err) {
    showToast(err.message, true);
  }
}

function readSettings() {
  return {
    siteName: $('settingSiteName').value.trim(),
    supportEmail: $('settingSupportEmail').value.trim(),
    defaultRole: $('settingDefaultRole').value,
    allowRegistrations: $('settingAllowReg').checked,
    maintenanceMode: $('settingMaintenance').checked
  };
}

function syncSettingsButtons() {
  const dirty = JSON.stringify(readSettings()) !== state.settingsSaved;
  $('settingsSaveBtn').disabled = !dirty;
  $('settingsResetBtn').disabled = !dirty;
}

function initSettingsForm() {
  $('settingsForm').addEventListener('input', syncSettingsButtons);
  $('settingsResetBtn').addEventListener('click', loadSettings);
  $('settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors();

    const payload = {
      siteName: $('settingSiteName').value.trim(),
      supportEmail: $('settingSupportEmail').value.trim(),
      defaultRole: $('settingDefaultRole').value,
      allowRegistrations: $('settingAllowReg').checked,
      maintenanceMode: $('settingMaintenance').checked
    };

    const clientErrors = {};
    if (payload.siteName.length < 2) clientErrors.siteName = 'Site name must be at least 2 characters.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.supportEmail)) clientErrors.supportEmail = 'Enter a valid support email.';
    if (Object.keys(clientErrors).length) {
      showFieldErrors(clientErrors);
      return;
    }

    try {
      const updated = await apiRequest('/api/settings', {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      $('brandSiteName').textContent = updated.siteName;
      showToast('Settings saved');
      state.settingsSaved = JSON.stringify(readSettings());
      syncSettingsButtons();
      loadOverview();
    } catch (err) {
      if (err.errors) showFieldErrors(err.errors);
      else showToast(err.message, true);
    }
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

function timeAgo(item) {
  if (!item.at) return item.time || '';
  const s = Math.max(0, Math.floor((Date.now() - new Date(item.at)) / 1000));
  if (s < 60) return 'Just now';
  if (s < 3600) return rtf.format(-Math.floor(s / 60), 'minute');
  if (s < 86400) return rtf.format(-Math.floor(s / 3600), 'hour');
  return rtf.format(-Math.floor(s / 86400), 'day');
}

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

function renderKind(kind) {
  if (kind === 'user') renderUsersTable();
  else renderContentTable();
}

function syncChrome() {
  const n = state.selected.size;
  $('bulkBar').hidden = n === 0;
  $('bulkCount').textContent = `${n} selected`;
  const all = $('selectAllUsers');
  all.checked = state.pageRows.length > 0 && state.pageRows.every((u) => state.selected.has(u.id));
  all.indeterminate = !all.checked && state.pageRows.some((u) => state.selected.has(u.id));
  document.querySelectorAll('#section-users th.sortable').forEach((th) => {
    const active = th.dataset.sort === state.userSortKey;
    const asc = state.userSortDir === 'asc';
    th.setAttribute('aria-sort', active ? (asc ? 'ascending' : 'descending') : 'none');
    th.querySelector('.sort-ind').textContent = active ? (asc ? '↑' : '↓') : '↕';
  });
}

function deferDelete(kind, ids, label) {
  const list = kind === 'user' ? state.users : state.content;
  const path = kind === 'user' ? 'users' : 'content';
  const snapshot = list.slice();
  const remove = new Set(ids);
  list.splice(0, list.length, ...list.filter((x) => !remove.has(x.id)));
  state.selected.clear();
  renderKind(kind);

  let undone = false;
  const timer = setTimeout(async () => {
    if (undone) return;
    try {
      await Promise.all(ids.map((id) => apiRequest(`/api/${path}/${id}`, { method: 'DELETE' })));
      loadOverview();
    } catch (err) {
      showToast(err.message, true);
      if (kind === 'user') loadUsers();
      else loadContent();
    }
  }, 5000);

  showToast(label, false, {
    run: () => {
      undone = true;
      clearTimeout(timer);
      list.splice(0, list.length, ...snapshot);
      renderKind(kind);
    }
  });
}

function exportUsersCsv() {
  const safe = (v) => {
    const s = String(v);
    return `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`;
  };
  const rows = [['Name', 'Email', 'Role', 'Status', 'Joined'], ...getFilteredSortedUsers().map((u) => [u.name, u.email, u.role, u.status, u.joined])];
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(safe).join(',')).join('\n')], { type: 'text/csv' }));
  link.download = 'users.csv';
  link.click();
  URL.revokeObjectURL(link.href);
}

function initTheme() {
  $('themeToggle').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('theme', next);
  });
}

function initShortcuts() {
  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    const target = { users: 'userSearch', content: 'contentSearch' }[state.section];
    if (target) {
      e.preventDefault();
      $(target).focus();
    }
  });
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initShortcuts();
  initNavigation();
  switchSection(sectionFromHash());
  initUsersControls();
  initContentControls();
  initForecastControls();
  initModal();
  initSettingsForm();

  loadOverview();
  loadUsers();
  loadContent();
  loadSettings();
});
