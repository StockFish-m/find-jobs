// State Management
let state = {
  jobs: [],
  filteredJobs: [],
  selectedJob: null,
  config: null,
  scheduler: null,
  activeTab: 'jobs',
  ws: null,
  isRunningProcess: false
};

// Elements
const el = {
  // Navigation
  navItems: document.querySelectorAll('.nav-item'),
  panels: document.querySelectorAll('.tab-panel'),
  pageTitle: document.getElementById('page-title'),
  jobsCountBadge: document.getElementById('jobs-count-badge'),
  
  // Status Sidebar
  statusFb: document.getElementById('status-fb'),
  statusScheduler: document.getElementById('status-scheduler'),
  
  // Tab Jobs
  searchInput: document.getElementById('search-input'),
  groupFilter: document.getElementById('group-filter'),
  filteredCount: document.getElementById('filtered-count'),
  jobsList: document.getElementById('jobs-list'),
  jobDetailEmpty: document.getElementById('job-detail-empty'),
  jobDetailContent: document.getElementById('job-detail-content'),
  detAuthor: document.getElementById('det-author'),
  detTime: document.getElementById('det-time'),
  detDeleteBtn: document.getElementById('det-delete-btn'),
  detFbLink: document.getElementById('det-fb-link'),
  detGroupLink: document.getElementById('det-group-link'),
  detBodyText: document.getElementById('det-body-text'),
  
  // Tab Config
  configForm: document.getElementById('config-form'),
  groupsInputsContainer: document.getElementById('groups-list-inputs'),
  addGroupBtn: document.getElementById('add-group-btn'),
  
  // Tab Scheduler
  schedName: document.getElementById('sched-name'),
  schedStatus: document.getElementById('sched-status'),
  schedNext: document.getElementById('sched-next'),
  schedTimeInput: document.getElementById('sched-time-input'),
  saveSchedBtn: document.getElementById('save-sched-btn'),
  schedErrorMsg: document.getElementById('sched-error-msg'),
  
  // Tab Runner
  runScraperBtn: document.getElementById('run-scraper-btn'),
  runLoginBtn: document.getElementById('run-login-btn'),
  submitLoginBtn: document.getElementById('submit-login-btn'),
  killProcBtn: document.getElementById('kill-proc-btn'),
  clearTermBtn: document.getElementById('clear-term-btn'),
  terminalOutput: document.getElementById('terminal-output'),
  runnerKillSection: document.getElementById('runner-kill-section'),
  runnerInteractiveSection: document.getElementById('runner-interactive-section'),
  quickRunBtn: document.getElementById('quick-run-btn'),
  
  // Tab Logs
  refreshLogsBtn: document.getElementById('refresh-logs-btn'),
  logFileContent: document.getElementById('log-file-content'),
  
  // Toast
  toastContainer: document.getElementById('toast-container')
};

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
  setupNavigation();
  setupJobsTab();
  setupConfigTab();
  setupSchedulerTab();
  setupRunnerTab();
  setupLogsTab();
  
  // Fetch initial data
  loadAllData();
  setupWebSocket();
});

// Toast System
function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let iconClass = 'fa-circle-check';
  if (type === 'danger') iconClass = 'fa-circle-xmark';
  if (type === 'warning') iconClass = 'fa-triangle-exclamation';
  
  toast.innerHTML = `
    <div class="toast-content">
      <i class="fa-solid ${iconClass}" style="margin-right: 8px;"></i>
      <span>${message}</span>
    </div>
    <button class="toast-close"><i class="fa-solid fa-xmark"></i></button>
  `;
  
  el.toastContainer.appendChild(toast);
  
  // Close handler
  toast.querySelector('.toast-close').addEventListener('click', () => {
    toast.style.transform = 'translateX(120%)';
    setTimeout(() => toast.remove(), 300);
  });
  
  // Auto remove
  setTimeout(() => {
    if (toast.parentElement) {
      toast.style.transform = 'translateX(120%)';
      setTimeout(() => toast.remove(), 300);
    }
  }, 4000);
}

// Format date helper
function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  try {
    const d = new Date(dateStr);
    return d.toLocaleString('vi-VN');
  } catch (e) {
    return dateStr;
  }
}

// Fetch all initial data
async function loadAllData() {
  await Promise.all([
    fetchJobs(),
    fetchConfig(),
    fetchSchedulerStatus(),
    fetchSessionStatus()
  ]);
}

// Setup WebSocket
function setupWebSocket() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}`;
  
  state.ws = new WebSocket(wsUrl);
  
  state.ws.onopen = () => {
    console.log('Đã kết nối kênh WebSocket cào dữ liệu.');
  };
  
  state.ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    
    if (msg.event === 'log') {
      appendTerminalLog(msg.data);
    } else if (msg.event === 'exit') {
      state.isRunningProcess = false;
      appendTerminalLog(`\n[Hệ thống] Tiến trình đã dừng (Exit Code: ${msg.code})\n`);
      toggleRunnerButtons(false);
      loadAllData(); // Refresh UI values after process finish
    }
  };
  
  state.ws.onclose = () => {
    console.log('Kênh WebSocket cào dữ liệu đã ngắt. Kết nối lại sau 3 giây...');
    setTimeout(setupWebSocket, 3000);
  };
}

// Append log helper with basic formatting
function appendTerminalLog(text) {
  // Convert standard newlines to HTML br and wrap log strings
  let formatted = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  
  // Format system lines
  formatted = formatted.replace(/(\[Hệ thống\])/g, '<span style="color: var(--accent); font-weight: 500;">$1</span>');
  formatted = formatted.replace(/(LỖI:?)/gi, '<span style="color: var(--danger); font-weight: 600;">$1</span>');
  formatted = formatted.replace(/(Quét nhóm thành công)/g, '<span style="color: var(--success);">$1</span>');
  formatted = formatted.replace(/(Hoàn thành công việc quét dữ liệu)/g, '<span style="color: var(--success); font-weight: 600;">$1</span>');
  formatted = formatted.replace(/(https?:\/\/[^\s\n\r]+)/g, '<a href="$1" target="_blank" style="text-decoration: underline;">$1</a>');
  
  el.terminalOutput.innerHTML += formatted;
  el.terminalOutput.scrollTop = el.terminalOutput.scrollHeight;
}

// Toggle Runner State in UI
function toggleRunnerButtons(running, type = '') {
  state.isRunningProcess = running;
  if (running) {
    el.runScraperBtn.disabled = true;
    el.runLoginBtn.disabled = true;
    el.quickRunBtn.disabled = true;
    el.runnerKillSection.classList.remove('hidden');
    
    if (type === 'login') {
      el.runnerInteractiveSection.classList.remove('hidden');
    }
  } else {
    el.runScraperBtn.disabled = false;
    el.runLoginBtn.disabled = false;
    el.quickRunBtn.disabled = false;
    el.runnerKillSection.classList.add('hidden');
    el.runnerInteractiveSection.classList.add('hidden');
  }
}

// -------------------------------------------------------------
// NAVIGATION SECTION
// -------------------------------------------------------------
function setupNavigation() {
  el.navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      
      const tabId = item.getAttribute('data-tab');
      
      // Update Active Navigation Item
      el.navItems.forEach(n => n.classList.remove('active'));
      item.classList.add('active');
      
      // Update Panels Visiblity
      el.panels.forEach(p => p.classList.remove('active'));
      document.getElementById(`tab-${tabId}`).classList.add('active');
      
      // Update Page Title
      const tabTitleMap = {
        'jobs': 'Tin Tuyển Dụng Đã Thu Thập',
        'config': 'Cấu Hình Lọc & Nhóm Quét',
        'scheduler': 'Lịch Quét Tự Động',
        'runner': 'Bàn Điều Khiển Chạy Scraper',
        'logs': 'Nhật Ký File Scraper'
      };
      el.pageTitle.textContent = tabTitleMap[tabId] || 'FB Job Finder';
      state.activeTab = tabId;
      
      // Special logic on tab open
      if (tabId === 'logs') {
        fetchLogs();
      }
    });
  });
  
  // Header quick run button
  el.quickRunBtn.addEventListener('click', () => {
    // Switch to Runner tab
    const runnerNav = Array.from(el.navItems).find(n => n.getAttribute('data-tab') === 'runner');
    if (runnerNav) runnerNav.click();
    
    // Start scraper
    el.runScraperBtn.click();
  });
}

// -------------------------------------------------------------
// JOBS DATABASE SECTION
// -------------------------------------------------------------
async function fetchJobs() {
  try {
    const res = await fetch('/api/jobs');
    state.jobs = await res.json();
    state.filteredJobs = [...state.jobs];
    
    // Update Badge
    el.jobsCountBadge.textContent = state.jobs.length;
    
    // Render
    renderGroupFilterOptions();
    renderJobsList();
  } catch (e) {
    showToast('Không thể kết nối lấy dữ liệu việc làm.', 'danger');
  }
}

function renderGroupFilterOptions() {
  const groups = new Set();
  state.jobs.forEach(job => {
    if (job.groupUrl) groups.add(job.groupUrl);
  });
  
  // Keep the 'all' option
  el.groupFilter.innerHTML = '<option value="all">Tất cả các nhóm</option>';
  
  groups.forEach(group => {
    const opt = document.createElement('option');
    opt.value = group;
    // Extract a readable group name or ID
    const match = group.match(/groups\/([^/?]+)/);
    opt.textContent = match ? `Nhóm: ${match[1]}` : group;
    el.groupFilter.appendChild(opt);
  });
}

function renderJobsList() {
  el.jobsList.innerHTML = '';
  
  if (state.filteredJobs.length === 0) {
    el.filteredCount.textContent = 'Không có tin tuyển dụng nào phù hợp.';
    el.jobsList.innerHTML = `
      <div style="text-align: center; padding: 40px 20px; color: var(--text-muted);">
        <i class="fa-solid fa-circle-question" style="font-size: 24px; opacity: 0.5; margin-bottom: 8px;"></i>
        <p>Không tìm thấy tin phù hợp.</p>
      </div>
    `;
    return;
  }
  
  el.filteredCount.textContent = `Hiển thị ${state.filteredJobs.length} trên tổng số ${state.jobs.length} tin`;
  
  state.filteredJobs.forEach(job => {
    const card = document.createElement('div');
    card.className = 'job-card';
    if (state.selectedJob && state.selectedJob.url === job.url) {
      card.classList.add('selected');
    }
    
    // Extracted techs based on config key words (simple highlight)
    const detectedTechs = [];
    if (state.config && state.config.technologies) {
      const contentLower = job.content.toLowerCase();
      state.config.technologies.forEach(tech => {
        if (contentLower.includes(tech.toLowerCase()) && detectedTechs.length < 3) {
          if (!detectedTechs.includes(tech)) detectedTechs.push(tech);
        }
      });
    }
    
    const timeStr = job.scrapedAt ? new Date(job.scrapedAt).toLocaleDateString('vi-VN') : 'N/A';
    
    // Group display
    const groupMatch = job.groupUrl ? job.groupUrl.match(/groups\/([^/?]+)/) : null;
    const groupName = groupMatch ? groupMatch[1] : 'Facebook Post';
    
    card.innerHTML = `
      <div class="job-card-header">
        <h4>${job.author}</h4>
        <span class="job-card-date">${timeStr}</span>
      </div>
      <p class="job-card-snippet">${job.content}</p>
      <div class="job-card-footer">
        <span class="job-card-group"><i class="fa-brands fa-facebook"></i> ${groupName}</span>
        <div class="job-card-techs">
          ${detectedTechs.map(t => `<span class="tech-mini-tag">${t}</span>`).join('')}
        </div>
      </div>
    `;
    
    card.addEventListener('click', () => {
      selectJob(job);
      // Remove selected class from others
      document.querySelectorAll('.job-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
    });
    
    el.jobsList.appendChild(card);
  });
}

function selectJob(job) {
  state.selectedJob = job;
  
  el.jobDetailEmpty.classList.add('hidden');
  el.jobDetailContent.classList.remove('hidden');
  
  el.detAuthor.textContent = job.author;
  el.detTime.textContent = `Quét vào lúc: ${formatDate(job.scrapedAt)}`;
  el.detFbLink.href = job.url;
  
  const groupMatch = job.groupUrl ? job.groupUrl.match(/groups\/([^/?]+)/) : null;
  el.detGroupLink.href = job.groupUrl || '#';
  el.detGroupLink.textContent = groupMatch ? `Nhóm: ${groupMatch[1]} (Xem nguồn)` : 'Xem nhóm Facebook';
  
  // Format body text with links and tags highlighting
  let bodyHtml = job.content
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>');
    
  // Highlight tech words inside details
  if (state.config && state.config.technologies) {
    state.config.technologies.forEach(tech => {
      // Avoid highlighting subwords of larger words, basic regex
      try {
        const regex = new RegExp(`\\b(${tech})\\b`, 'gi');
        bodyHtml = bodyHtml.replace(regex, '<span style="color: var(--accent); font-weight: 600;">$1</span>');
      } catch(e) {}
    });
  }
  
  el.detBodyText.innerHTML = bodyHtml;
}

function setupJobsTab() {
  // Search Input listener
  el.searchInput.addEventListener('input', applyJobsFilter);
  
  // Group Filter listener
  el.groupFilter.addEventListener('change', applyJobsFilter);
  
  // Delete job listener
  el.detDeleteBtn.addEventListener('click', async () => {
    if (!state.selectedJob) return;
    
    if (confirm(`Bạn có chắc muốn xóa tin tuyển dụng này của tác giả "${state.selectedJob.author}" khỏi cơ sở dữ liệu?`)) {
      try {
        const res = await fetch('/api/jobs', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: state.selectedJob.url })
        });
        
        const data = await res.json();
        if (data.success) {
          showToast(data.message);
          state.selectedJob = null;
          el.jobDetailContent.classList.add('hidden');
          el.jobDetailEmpty.classList.remove('hidden');
          fetchJobs();
        } else {
          showToast(data.error || 'Có lỗi xảy ra khi xóa.', 'danger');
        }
      } catch (e) {
        showToast('Lỗi mạng, không thể xóa tin.', 'danger');
      }
    }
  });
}

function applyJobsFilter() {
  const query = el.searchInput.value.toLowerCase().trim();
  const selectedGroup = el.groupFilter.value;
  
  state.filteredJobs = state.jobs.filter(job => {
    const matchesSearch = 
      job.author.toLowerCase().includes(query) || 
      job.content.toLowerCase().includes(query);
      
    const matchesGroup = 
      selectedGroup === 'all' || 
      job.groupUrl === selectedGroup;
      
    return matchesSearch && matchesGroup;
  });
  
  renderJobsList();
}

// -------------------------------------------------------------
// CONFIGURATIONS SECTION (FILTERS & GROUPS)
// -------------------------------------------------------------
async function fetchConfig() {
  try {
    const res = await fetch('/api/config');
    state.config = await res.json();
    
    // Render UI Config elements
    renderConfigForm();
  } catch (e) {
    showToast('Không thể lấy cấu hình.', 'danger');
  }
}

function renderConfigForm() {
  if (!state.config) return;
  
  // 1. Group inputs
  el.groupsInputsContainer.innerHTML = '';
  const groups = state.config.groups || [];
  if (groups.length === 0) {
    addGroupInputRow('');
  } else {
    groups.forEach(grp => addGroupInputRow(grp));
  }
  
  // 2. Tag inputs
  setupTagInputs('tech-tags-container', 'tech-input-text', state.config.technologies || []);
  setupTagInputs('entry-tags-container', 'entry-input-text', state.config.entryKeywords || []);
  setupTagInputs('general-tags-container', 'general-input-text', state.config.generalKeywords || []);
  setupTagInputs('location-tags-container', 'location-input-text', state.config.locations || []);
  setupTagInputs('extech-tags-container', 'extech-input-text', state.config.excludeTech || []);
  setupTagInputs('exlevel-tags-container', 'exlevel-input-text', state.config.excludeLevel || []);
}

function addGroupInputRow(value = '') {
  const row = document.createElement('div');
  row.className = 'group-input-row';
  row.innerHTML = `
    <input type="url" class="form-control group-url-field" value="${value}" placeholder="https://www.facebook.com/groups/..." required>
    <button type="button" class="btn btn-danger btn-icon-only remove-group-btn" title="Xóa nhóm">
      <i class="fa-solid fa-trash-can"></i>
    </button>
  `;
  
  row.querySelector('.remove-group-btn').addEventListener('click', () => {
    // Don't remove the absolute last input, just clear it
    if (el.groupsInputsContainer.querySelectorAll('.group-input-row').length > 1) {
      row.remove();
    } else {
      row.querySelector('.group-url-field').value = '';
    }
  });
  
  el.groupsInputsContainer.appendChild(row);
}

function setupTagInputs(containerId, inputId, tagsArray) {
  const container = document.getElementById(containerId);
  const input = document.getElementById(inputId);
  
  // Clear existing tags (excluding the input element)
  const tags = container.querySelectorAll('.tag-badge');
  tags.forEach(t => t.remove());
  
  // Add tag badges
  tagsArray.forEach(tag => {
    const badge = createTagBadge(tag, () => {
      // Remove callback
      const idx = tagsArray.indexOf(tag);
      if (idx !== -1) {
        tagsArray.splice(idx, 1);
        badge.remove();
      }
    });
    container.insertBefore(badge, input);
  });
  
  // Input event listener (add tag on Enter or comma)
  input.replaceWith(input.cloneNode(true)); // remove old listener
  const newInput = document.getElementById(inputId);
  
  newInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const value = newInput.value.trim().replace(/,/g, '');
      if (value && !tagsArray.includes(value.toLowerCase())) {
        tagsArray.push(value.toLowerCase());
        const badge = createTagBadge(value.toLowerCase(), () => {
          const idx = tagsArray.indexOf(value.toLowerCase());
          if (idx !== -1) {
            tagsArray.splice(idx, 1);
            badge.remove();
          }
        });
        container.insertBefore(badge, newInput);
        newInput.value = '';
      }
    }
  });
}

function createTagBadge(text, onRemove) {
  const badge = document.createElement('span');
  badge.className = 'tag-badge';
  badge.innerHTML = `
    <span>${text}</span>
    <i class="fa-solid fa-xmark"></i>
  `;
  badge.querySelector('i').addEventListener('click', onRemove);
  return badge;
}

function setupConfigTab() {
  // Add group button listener
  el.addGroupBtn.addEventListener('click', () => {
    addGroupInputRow('');
  });
  
  // Submit configuration form
  el.configForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // Read group urls
    const groupFields = el.groupsInputsContainer.querySelectorAll('.group-url-field');
    const groups = Array.from(groupFields)
      .map(f => f.value.trim())
      .filter(v => v !== '');
      
    // Create new config object from current arrays
    const updatedConfig = {
      groups,
      entryKeywords: state.config.entryKeywords || [],
      generalKeywords: state.config.generalKeywords || [],
      technologies: state.config.technologies || [],
      excludeTech: state.config.excludeTech || [],
      excludeLevel: state.config.excludeLevel || [],
      locations: state.config.locations || []
    };
    
    try {
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedConfig)
      });
      
      const data = await res.json();
      if (data.success) {
        showToast(data.message);
        state.config = updatedConfig;
        renderJobsList(); // Re-render jobs to apply potential changes in highlights
      } else {
        showToast(data.error || 'Có lỗi xảy ra khi lưu.', 'danger');
      }
    } catch(e) {
      showToast('Lỗi mạng, không thể lưu cấu hình.', 'danger');
    }
  });
}

// -------------------------------------------------------------
// TASK SCHEDULER SECTION
// -------------------------------------------------------------
async function fetchSchedulerStatus() {
  try {
    const res = await fetch('/api/scheduler');
    const data = await res.json();
    state.scheduler = data;
    
    // Update UI
    if (data.active) {
      el.statusScheduler.textContent = 'Active';
      el.statusScheduler.className = 'status-badge status-success';
      
      el.schedStatus.textContent = 'Đang Chờ Kích Hoạt';
      el.schedStatus.className = 'status-badge status-success';
      el.schedName.textContent = data.taskName;
      el.schedNext.textContent = data.nextRunTime;
      
      // Try to parse the scheduled hour from next run time
      // Scheduler time standard: "6/18/2026 3:00:00 PM"
      const timeMatch = data.nextRunTime.match(/(\d+):(\d+):\d+\s+(AM|PM)/i);
      if (timeMatch) {
        let hr = parseInt(timeMatch[1]);
        const min = timeMatch[2];
        const ampm = timeMatch[3].toUpperCase();
        if (ampm === 'PM' && hr < 12) hr += 12;
        if (ampm === 'AM' && hr === 12) hr = 0;
        
        const hrStr = hr.toString().padStart(2, '0');
        el.schedTimeInput.value = `${hrStr}:${min}`;
      }
    } else {
      el.statusScheduler.textContent = 'Offline';
      el.statusScheduler.className = 'status-badge status-danger';
      
      el.schedStatus.textContent = 'Không Tìm Thấy';
      el.schedStatus.className = 'status-badge status-danger';
      el.schedNext.textContent = 'N/A (Chưa tạo task)';
    }
  } catch (e) {
    el.statusScheduler.textContent = 'Error';
    el.statusScheduler.className = 'status-badge status-danger';
  }
}

function setupSchedulerTab() {
  el.saveSchedBtn.addEventListener('click', async () => {
    const time = el.schedTimeInput.value;
    if (!time) {
      showToast('Vui lòng chọn giờ chạy hợp lệ.', 'warning');
      return;
    }
    
    el.schedErrorMsg.classList.add('hidden');
    el.saveSchedBtn.disabled = true;
    
    try {
      const res = await fetch('/api/scheduler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ time })
      });
      
      const data = await res.json();
      
      if (data.success) {
        showToast(data.message);
        fetchSchedulerStatus();
      } else {
        el.schedErrorMsg.textContent = data.error || 'Lỗi cập nhật scheduler.';
        el.schedErrorMsg.classList.remove('hidden');
        showToast('Lỗi cập nhật lịch chạy.', 'danger');
      }
    } catch (e) {
      showToast('Lỗi kết nối server.', 'danger');
    } finally {
      el.saveSchedBtn.disabled = false;
    }
  });
}

// -------------------------------------------------------------
// RUNNER & TERMINAL SECTION
// -------------------------------------------------------------
async function fetchSessionStatus() {
  try {
    const res = await fetch('/api/session-status');
    const data = await res.json();
    
    if (data.loggedIn) {
      el.statusFb.textContent = 'Logged In';
      el.statusFb.className = 'status-badge status-success';
    } else {
      el.statusFb.textContent = 'No Session';
      el.statusFb.className = 'status-badge status-warning';
    }
  } catch (e) {
    el.statusFb.textContent = 'Error';
    el.statusFb.className = 'status-badge status-danger';
  }
}

function setupRunnerTab() {
  // Clear terminal button
  el.clearTermBtn.addEventListener('click', () => {
    el.terminalOutput.innerHTML = '[Hệ thống] Bảng điều khiển đã xóa sạch.\n';
  });
  
  // Run scraper script button
  el.runScraperBtn.addEventListener('click', () => {
    if (!state.ws || state.ws.readyState !== WebSocket.OPEN) {
      showToast('Mất kết nối tới server. Đang thử kết nối lại...', 'danger');
      setupWebSocket();
      return;
    }
    
    el.terminalOutput.innerHTML = ''; // Clear console
    toggleRunnerButtons(true, 'scrape');
    state.ws.send(JSON.stringify({ action: 'run-scrape' }));
  });
  
  // Run login script button
  el.runLoginBtn.addEventListener('click', () => {
    if (!state.ws || state.ws.readyState !== WebSocket.OPEN) {
      showToast('Mất kết nối tới server.', 'danger');
      return;
    }
    
    el.terminalOutput.innerHTML = ''; // Clear console
    toggleRunnerButtons(true, 'login');
    state.ws.send(JSON.stringify({ action: 'run-login' }));
  });
  
  // Confirm/submit login button
  el.submitLoginBtn.addEventListener('click', () => {
    if (state.ws && state.ws.readyState === WebSocket.OPEN) {
      state.ws.send(JSON.stringify({ action: 'login-input', data: '\n' }));
      // Give it a small timeout then hide this button
      el.runnerInteractiveSection.classList.add('hidden');
    }
  });
  
  // Kill process button
  el.killProcBtn.addEventListener('click', () => {
    if (state.ws && state.ws.readyState === WebSocket.OPEN) {
      state.ws.send(JSON.stringify({ action: 'kill-process' }));
    }
  });
}

// -------------------------------------------------------------
// NHẬT KÝ SCRAPER (LOGS FILE)
// -------------------------------------------------------------
async function fetchLogs() {
  el.logFileContent.textContent = 'Đang tải nội dung file log...';
  try {
    const res = await fetch('/api/logs');
    const text = await res.json();
    
    if (text) {
      // Decode unicode escapes or formatting (logs have mojibake issues in console, we can do some cleanups)
      // Standard console encoding in Windows CMD can make characters like 'Đ' print as '?'
      // The log file itself might have these. Let's show as is, but we can do simple cleanups
      let cleanedText = text
        .replace(/\?/g, 'Đ')
        .replace(/\^/g, 'đ')
        .replace(//g, ''); // simple fix for terminal logs
        
      el.logFileContent.textContent = text;
    }
  } catch (e) {
    el.logFileContent.textContent = 'Không thể kết nối lấy dữ liệu nhật ký.';
  }
}

function setupLogsTab() {
  el.refreshLogsBtn.addEventListener('click', fetchLogs);
}
