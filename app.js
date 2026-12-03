(() => {
  "use strict";

  const STORAGE_KEY = "risktrack-workspace-v1";
  const USER_KEY = "risktrack-user-v1";
  const REMEMBER_EMAIL_KEY = "risktrack-remembered-email-v1";
  const roles = { auditor: "Auditor", manager: "Audit manager", auditee: "Auditee" };
  const severityLevels = [
    { name: "Low", min: 1, max: 4, className: "low" },
    { name: "Medium", min: 5, max: 9, className: "medium" },
    { name: "High", min: 10, max: 16, className: "high" },
    { name: "Critical", min: 17, max: 25, className: "critical" },
  ];
  const pages = {
    dashboard: "Dashboard",
    risks: "IT risk register",
    findings: "Audit findings",
    actions: "Corrective actions",
    followups: "Follow-up",
    reports: "Reports",
  };
  const seed = {
    risks: [
      { id: "R-1042", title: "Privileged access review gaps", description: "Administrative access is not reviewed consistently across critical environments.", category: "Access management", system: "Core Banking Platform", likelihood: 4, impact: 5, created: "2026-10-14" },
      { id: "R-1041", title: "Unpatched internet-facing servers", description: "Critical server patches are not consistently applied within the expected timeframe.", category: "Infrastructure", system: "Customer Portal", likelihood: 4, impact: 4, created: "2026-10-10" },
      { id: "R-1040", title: "Incomplete backup restoration tests", description: "Restoration testing is not completed for all key business applications.", category: "Business continuity", system: "Data Warehouse", likelihood: 3, impact: 4, created: "2026-09-28" },
      { id: "R-1039", title: "Third-party access not monitored", description: "Vendor accounts may remain active after support activities end.", category: "Third-party", system: "ERP Suite", likelihood: 2, impact: 3, created: "2026-09-21" },
    ],
    findings: [
      { id: "F-2081", riskId: "R-1042", title: "Privileged accounts lack quarterly recertification", observation: "The audit found 18 privileged accounts without evidence of quarterly review.", rootCause: "No assigned control owner or recurring review workflow.", impact: "Excessive privileges may enable unauthorized changes to financial data.", recommendation: "Implement quarterly account recertification with documented owner approval.", status: "Open", followups: [] },
      { id: "F-2080", riskId: "R-1041", title: "Critical patches exceeded remediation SLA", observation: "Three internet-facing servers had critical vulnerabilities open for over 45 days.", rootCause: "Patch exceptions are not escalated to system owners.", impact: "Known vulnerabilities increase the risk of service compromise.", recommendation: "Enforce patch SLAs and document approved, time-bound exceptions.", status: "In progress", followups: [] },
      { id: "F-2079", riskId: "R-1040", title: "Recovery tests not performed for key data", observation: "The latest recovery exercise did not include the analytics warehouse.", rootCause: "Recovery plans were not refreshed after the platform migration.", impact: "Recovery time and data integrity may not meet business requirements.", recommendation: "Update recovery plans and complete an end-to-end restoration test.", status: "Resolved", followups: [{ result: "Restoration test evidence reviewed and accepted.", verified: true, date: "2026-10-30", by: "Jordan Davis" }] },
    ],
    actions: [
      { id: "A-3101", findingId: "F-2081", plan: "Configure a quarterly access review workflow and collect business owner attestations.", owner: "Morgan Lee", deadline: "2026-12-18", progress: 35, status: "In progress" },
      { id: "A-3100", findingId: "F-2080", plan: "Deploy the approved patch baseline and add SLA exception escalation to the change process.", owner: "Taylor Chen", deadline: "2026-11-25", progress: 65, status: "In progress" },
      { id: "A-3099", findingId: "F-2079", plan: "Update recovery documentation and complete a witnessed restoration test.", owner: "Sam Patel", deadline: "2026-10-28", progress: 100, status: "Completed" },
    ],
  };

  let data = loadData();
  let user = loadUser();
  let currentPage = "dashboard";
  let searchTerm = "";
  let statusFilter = "all";
  let charts = [];

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
  const today = () => new Date().toISOString().slice(0, 10);
  const formatDate = (date) => date ? new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—";
  const nextId = (prefix, items) => {
    const highest = items.reduce((max, item) => Math.max(max, Number(item.id.match(/\d+$/)?.[0] || 0)), 0);
    return `${prefix}-${highest + 1}`;
  };
  const severity = (risk) => severityLevels.find((level) => risk.likelihood * risk.impact >= level.min && risk.likelihood * risk.impact <= level.max);
  const score = (risk) => Number(risk.likelihood) * Number(risk.impact);
  const canEditRisks = () => user?.role === "auditor" || user?.role === "manager";
  const canEditFindings = () => user?.role === "auditor" || user?.role === "manager";
  const canManageActions = () => user?.role === "auditee";
  const canVerify = () => user?.role === "auditor" || user?.role === "manager";
  const roleName = () => roles[user?.role] || "Auditor";
  const badgeClass = (status) => status.toLowerCase().replace(/\s+/g, "-");

  function loadData() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && Array.isArray(saved.risks) && Array.isArray(saved.findings) && Array.isArray(saved.actions)) return saved;
    } catch (error) {
      console.warn("RiskTrack saved data could not be read; starting with sample records.", error);
    }
    return structuredClone(seed);
  }
  function loadUser() {
    try { return JSON.parse(sessionStorage.getItem(USER_KEY)); }
    catch (error) { console.warn("RiskTrack session could not be read.", error); return null; }
  }
  function loadRememberedEmail() {
    try { return localStorage.getItem(REMEMBER_EMAIL_KEY) || ""; }
    catch (error) {
      console.warn("RiskTrack remembered email could not be read.", error);
      return "";
    }
  }
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      render();
    } catch (error) {
      console.error("RiskTrack changes could not be saved.", error);
      toast("Changes could not be saved in this browser.");
    }
  }
  function toast(message) {
    const node = document.createElement("div");
    node.className = "toast";
    node.textContent = message;
    $("#toast-root").append(node);
    window.setTimeout(() => node.remove(), 3200);
  }
  function showApp() {
    $("#login-view").classList.toggle("hidden", Boolean(user));
    $("#app-view").classList.toggle("hidden", !user);
    if (user) {
      $("#user-name").textContent = user.name;
      $("#user-role").textContent = roleName();
      $("#avatar").textContent = user.initials;
      render();
    }
  }
  function render() {
    if (!user) return;
    charts.forEach((chart) => chart.destroy());
    charts = [];
    $("#page-crumb").textContent = pages[currentPage];
    $$(".nav-item[data-page]").forEach((button) => button.classList.toggle("active", button.dataset.page === currentPage));
    const content = $("#page-content");
    const renderers = { dashboard: renderDashboard, risks: renderRisks, findings: renderFindings, actions: renderActions, followups: renderFollowups, reports: renderReports };
    content.innerHTML = renderers[currentPage]();
    bindPageEvents();
    requestAnimationFrame(() => drawCharts(currentPage));
  }
  function heading(title, description, buttonLabel, buttonAction) {
    return `<div class="page-heading"><div><p class="overline">RISKTRACK WORKSPACE</p><h1>${title}</h1><p>${description}</p></div>${buttonLabel ? `<div class="heading-actions"><button class="button button-primary" data-action="${buttonAction}">＋ ${buttonLabel}</button></div>` : ""}</div>`;
  }
  function statCard(label, value, icon, note) {
    return `<article class="stat-card"><div class="stat-top"><span>${label}</span><span class="stat-icon">${icon}</span></div><strong>${value}</strong><span class="muted" style="font-size:9px">${note}</span></article>`;
  }
  function severityMarkup(level) { return `<span class="badge ${level.className}">${level.name}</span>`; }
  function statusMarkup(status) { return `<span class="badge ${badgeClass(status)}">${escapeHtml(status)}</span>`; }
  function findingTitle(id) { return data.findings.find((finding) => finding.id === id)?.title || "Finding removed"; }
  function riskTitle(id) { return data.risks.find((risk) => risk.id === id)?.title || "Risk removed"; }
  function filtered(items, statusGetter = (item) => item.status) {
    return items.filter((item) => {
      const matchesSearch = !searchTerm || JSON.stringify(item).toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === "all" || statusGetter(item) === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }
  function table(title, subtitle, headers, rows, emptyMessage = "Nothing to show yet.") {
    return `<section class="table-panel"><div class="table-title"><div><h2>${title}</h2><p>${subtitle}</p></div></div><div class="table-scroll"><table><thead><tr>${headers.map((header) => `<th>${header}</th>`).join("")}</tr></thead><tbody>${rows || `<tr><td class="empty-state" colspan="${headers.length}">${emptyMessage}</td></tr>`}</tbody></table></div></section>`;
  }
  function dashboardRiskRows() {
    return [...data.risks].sort((a, b) => score(b) - score(a)).slice(0, 4).map((risk) => `<tr><td><div class="risk-name"><strong>${escapeHtml(risk.title)}</strong><small>${escapeHtml(risk.id)} · ${escapeHtml(risk.system)}</small></div></td><td>${escapeHtml(risk.category)}</td><td><strong>${score(risk)}</strong> / 25</td><td>${severityMarkup(severity(risk))}</td></tr>`).join("");
  }
  function renderDashboard() {
    const open = data.findings.filter((finding) => finding.status !== "Resolved" && finding.status !== "Closed").length;
    const overdue = data.actions.filter((action) => action.deadline < today() && action.status !== "Completed").length;
    const progress = data.actions.length ? Math.round(data.actions.reduce((sum, action) => sum + Number(action.progress), 0) / data.actions.length) : 0;
    const severities = severityLevels.map((level) => ({ ...level, count: data.risks.filter((risk) => severity(risk)?.name === level.name).length }));
    return `${heading(`Good ${greeting()}, ${escapeHtml(user.name.split(" ")[0])}`, "Here’s your IT risk and audit overview.", null, null)}
      <div class="stat-grid">${statCard("Identified IT risks", data.risks.length, "◈", "Across all categories")}${statCard("Open findings", open, "▤", "Require follow-up")}${statCard("Overdue actions", overdue, "◷", overdue ? "Past implementation deadline" : "No overdue actions")}${statCard("Action completion", `${progress}%`, "↗", "Average progress")}</div>
      <div class="dashboard-grid"><section class="panel"><div class="panel-heading"><div><h2>Risk severity</h2><p>Current distribution by calculated score</p></div><button class="text-button" data-nav="risks">View register →</button></div><div class="chart-wrap"><canvas id="severity-chart" aria-label="Risk severity doughnut chart"></canvas></div></section>
      <section class="panel"><div class="panel-heading"><div><h2>Severity breakdown</h2><p>Likelihood × impact · 1–25</p></div></div><div class="severity-list">${severities.map((level) => `<div class="severity-row"><span class="severity-color ${level.className}"></span><span>${level.name} <small class="muted">(${level.min}–${level.max})</small></span><strong class="severity-count">${level.count}</strong><div class="severity-bar"><span class="${level.className}" style="width:${data.risks.length ? level.count / data.risks.length * 100 : 0}%"></span></div></div>`).join("")}</div></section></div>
      ${table("Highest-scoring risks", "A quick view of your most significant exposures.", ["Risk", "Category", "Score", "Level"], dashboardRiskRows(), "Create a risk to start building your register.")}`;
  }
  function renderRisks() {
    const rows = filtered(data.risks).sort((a, b) => score(b) - score(a)).map((risk) => `<tr><td><div class="risk-name"><strong>${escapeHtml(risk.title)}</strong><small>${escapeHtml(risk.id)}</small></div></td><td>${escapeHtml(risk.category)}</td><td>${escapeHtml(risk.system)}</td><td>${risk.likelihood} × ${risk.impact}</td><td><strong>${score(risk)}</strong> / 25</td><td>${severityMarkup(severity(risk))}</td><td><div class="table-actions">${canEditRisks() ? `<button class="icon-button" data-action="edit-risk" data-id="${risk.id}" aria-label="Edit ${escapeHtml(risk.title)}">Edit</button><button class="icon-button" data-action="delete-risk" data-id="${risk.id}" aria-label="Delete ${escapeHtml(risk.title)}">×</button>` : "—"}</div></td></tr>`).join("");
    return `${heading("IT risk register", "Identify, assess, and prioritize risks across your technology environment.", canEditRisks() ? "Add risk" : null, "new-risk")}
      <div class="filter-row"><input type="search" data-filter="search" placeholder="Search risks…" value="${escapeHtml(searchTerm)}" aria-label="Search risks"><select data-filter="status" aria-label="Filter by severity"><option value="all">All severity levels</option>${severityLevels.map((level) => `<option ${statusFilter === level.name ? "selected" : ""}>${level.name}</option>`).join("")}</select></div>
      ${table("All IT risks", `${data.risks.length} records · Risk score = likelihood × impact`, ["Risk title", "Category", "Affected system", "L × I", "Score", "Severity", "Actions"], rows, "No risks match your search.")}`;
  }
  function renderFindings() {
    const rows = filtered(data.findings).map((finding) => {
      const action = data.actions.find((item) => item.findingId === finding.id);
      return `<tr><td><div class="risk-name"><strong>${escapeHtml(finding.title)}</strong><small>${escapeHtml(finding.id)}</small></div></td><td>${escapeHtml(riskTitle(finding.riskId))}</td><td>${statusMarkup(finding.status)}</td><td>${action ? `<div class="progress-cell"><div class="progress-track"><span style="width:${Number(action.progress)}%"></span></div><span>${Number(action.progress)}%</span></div>` : "No action plan"}</td><td><div class="table-actions"><button class="icon-button" data-action="view-finding" data-id="${finding.id}">View</button>${canEditFindings() ? `<button class="icon-button" data-action="edit-finding" data-id="${finding.id}">Edit</button>` : ""}</div></td></tr>`;
    }).join("");
    return `${heading("Audit findings", "Document observations and track issues through resolution.", canEditFindings() ? "Add finding" : null, "new-finding")}
      <div class="filter-row"><input type="search" data-filter="search" placeholder="Search findings…" value="${escapeHtml(searchTerm)}" aria-label="Search findings"><select data-filter="status" aria-label="Filter findings by status"><option value="all">All statuses</option>${["Open", "In progress", "Resolved", "Closed"].map((item) => `<option ${statusFilter === item ? "selected" : ""}>${item}</option>`).join("")}</select></div>
      ${table("Finding register", `${data.findings.length} findings linked to identified IT risks`, ["Finding", "Related risk", "Status", "Action progress", "Actions"], rows, "No findings match your search.")}`;
  }
  function renderActions() {
    const rows = filtered(data.actions).map((action) => {
      const isOverdue = action.deadline < today() && action.status !== "Completed";
      return `<tr><td><div class="risk-name"><strong>${escapeHtml(findingTitle(action.findingId))}</strong><small>${escapeHtml(action.id)}</small></div></td><td>${escapeHtml(action.owner)}</td><td>${formatDate(action.deadline)}${isOverdue ? `<br><span class="badge overdue">Overdue</span>` : ""}</td><td><div class="progress-cell"><div class="progress-track"><span style="width:${Number(action.progress)}%"></span></div><span>${Number(action.progress)}%</span></div></td><td>${statusMarkup(action.status)}</td><td>${canManageActions() ? `<button class="icon-button" data-action="edit-action" data-id="${action.id}">Update</button>` : "—"}</td></tr>`;
    }).join("");
    return `${heading("Corrective actions", "Track ownership, due dates, and progress on remediation plans.", canManageActions() ? "New action plan" : null, "new-action")}
      <div class="filter-row"><input type="search" data-filter="search" placeholder="Search actions…" value="${escapeHtml(searchTerm)}" aria-label="Search actions"><select data-filter="status" aria-label="Filter actions by status"><option value="all">All statuses</option>${["Not started", "In progress", "Completed"].map((item) => `<option ${statusFilter === item ? "selected" : ""}>${item}</option>`).join("")}</select></div>
      ${table("Remediation tracker", `${data.actions.length} corrective action plans`, ["Finding", "Responsible person", "Deadline", "Progress", "Status", "Actions"], rows, "No corrective action plans match your search.")}`;
  }
  function renderFollowups() {
    const findings = filtered(data.findings, (finding) => finding.status);
    const rows = findings.map((finding) => {
      const action = data.actions.find((item) => item.findingId === finding.id);
      const isOverdue = action && action.deadline < today() && action.status !== "Completed";
      return `<tr><td><div class="risk-name"><strong>${escapeHtml(finding.title)}</strong><small>${escapeHtml(finding.id)}</small></div></td><td>${action ? escapeHtml(action.owner) : "Unassigned"}</td><td>${action ? formatDate(action.deadline) : "No deadline"}</td><td>${isOverdue ? `<span class="badge overdue">Overdue</span>` : action ? statusMarkup(action.status) : "—"}</td><td>${statusMarkup(finding.status)}</td><td><div class="table-actions">${canVerify() ? `<button class="icon-button" data-action="followup" data-id="${finding.id}">Record result</button>` : `<button class="icon-button" data-action="view-finding" data-id="${finding.id}">View</button>`}${user.role === "manager" && finding.status === "Resolved" ? `<button class="icon-button" data-action="approve-closure" data-id="${finding.id}">Approve closure</button>` : ""}</div></td></tr>`;
    }).join("");
    return `${heading("Follow-up & monitoring", "Monitor outstanding findings, verify actions, and approve closures.", null, null)}
      <div class="stat-grid">${statCard("Open findings", data.findings.filter((f) => f.status === "Open" || f.status === "In progress").length, "◎", "Awaiting resolution")}${statCard("Overdue actions", data.actions.filter((a) => a.deadline < today() && a.status !== "Completed").length, "◷", "Past due date")}${statCard("Awaiting approval", data.findings.filter((f) => f.status === "Resolved").length, "✓", "Resolved findings")}${statCard("Follow-up records", data.findings.reduce((count, f) => count + f.followups.length, 0), "▤", "Verification history")}</div>
      <div class="filter-row"><input type="search" data-filter="search" placeholder="Search findings…" value="${escapeHtml(searchTerm)}" aria-label="Search findings"><select data-filter="status" aria-label="Filter follow-ups"><option value="all">All finding statuses</option>${["Open", "In progress", "Resolved", "Closed"].map((item) => `<option ${statusFilter === item ? "selected" : ""}>${item}</option>`).join("")}</select></div>
      ${table("Findings requiring attention", "Follow-up results are retained on each finding.", ["Finding", "Owner", "Due date", "Action status", "Finding status", "Follow-up"], rows, "No findings match your filters.")}`;
  }
  function renderReports() {
    return `${heading("Reports & insights", "A live summary of risk exposure and audit remediation.", null, null)}
      <div class="report-grid"><section class="panel"><div class="panel-heading"><div><h2>Risk severity</h2><p>Distribution of all registered risks</p></div></div><div class="chart-wrap"><canvas id="report-severity"></canvas></div></section>
      <section class="panel"><div class="panel-heading"><div><h2>Finding status</h2><p>Current audit issue lifecycle</p></div></div><div class="chart-wrap"><canvas id="finding-chart"></canvas></div></section>
      <section class="panel wide"><div class="panel-heading"><div><h2>Corrective action progress</h2><p>Implementation progress by action plan</p></div></div><div class="chart-wrap"><canvas id="action-chart"></canvas></div></section></div>`;
  }
  function greeting() { const hour = new Date().getHours(); return hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"; }
  function drawCharts(page) {
    if (typeof Chart === "undefined") return;
    Chart.defaults.font.family = '"DM Sans", sans-serif';
    Chart.defaults.font.size = 10;
    Chart.defaults.color = "#8b96a7";
    const palette = ["#4db998", "#e5b34d", "#e88961", "#dc6176"];
    const riskCounts = severityLevels.map((level) => data.risks.filter((risk) => severity(risk)?.name === level.name).length);
    const doughnut = (canvasId) => {
      const canvas = $(`#${canvasId}`);
      if (!canvas) return;
      charts.push(new Chart(canvas, { type: "doughnut", data: { labels: severityLevels.map((level) => level.name), datasets: [{ data: riskCounts, backgroundColor: palette, borderWidth: 0, hoverOffset: 4 }] }, options: { maintainAspectRatio: false, cutout: "72%", plugins: { legend: { position: "right", labels: { usePointStyle: true, pointStyle: "circle", boxWidth: 7, padding: 15 } }, tooltip: { callbacks: { label: (context) => ` ${context.label}: ${context.raw}` } } } } }));
    };
    if (page === "dashboard") doughnut("severity-chart");
    if (page === "reports") {
      doughnut("report-severity");
      const findingCanvas = $("#finding-chart");
      if (findingCanvas) charts.push(new Chart(findingCanvas, { type: "bar", data: { labels: ["Open", "In progress", "Resolved", "Closed"], datasets: [{ data: ["Open", "In progress", "Resolved", "Closed"].map((status) => data.findings.filter((finding) => finding.status === status).length), backgroundColor: ["#e5b34d", "#25B58A", "#4db998", "#a9b3c2"], borderRadius: 5, maxBarThickness: 36 }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: "#f0f2f6" } } } } }));
      const actionCanvas = $("#action-chart");
      if (actionCanvas) charts.push(new Chart(actionCanvas, { type: "bar", data: { labels: data.actions.map((action) => `${action.id} · ${action.owner}`), datasets: [{ label: "Progress", data: data.actions.map((action) => action.progress), backgroundColor: "#25B58A", borderRadius: 5, maxBarThickness: 30 }] }, options: { indexAxis: "y", maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (context) => ` ${context.raw}% complete` } } }, scales: { x: { beginAtZero: true, max: 100, ticks: { callback: (value) => `${value}%` }, grid: { color: "#f0f2f6" } }, y: { grid: { display: false } } } } }));
    }
  }
  function bindPageEvents() {
    $("#page-content").addEventListener("click", handlePageClick);
    $$("[data-filter]", $("#page-content")).forEach((element) => {
      element.addEventListener(element.dataset.filter === "search" ? "input" : "change", () => {
        if (element.dataset.filter === "search") searchTerm = element.value;
        if (element.dataset.filter === "status") statusFilter = element.value;
        const cursor = element.dataset.filter === "search" ? element.selectionStart : null;
        render();
        if (cursor !== null) { const field = $('[data-filter="search"]'); field.focus(); field.setSelectionRange(cursor, cursor); }
      });
    });
  }
  function handlePageClick(event) {
    const nav = event.target.closest("[data-nav]");
    if (nav) { currentPage = nav.dataset.nav; render(); return; }
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const { action, id } = button.dataset;
    if (action === "new-risk") openRiskForm();
    if (action === "edit-risk") openRiskForm(data.risks.find((item) => item.id === id));
    if (action === "delete-risk") deleteRisk(id);
    if (action === "new-finding") openFindingForm();
    if (action === "edit-finding") openFindingForm(data.findings.find((item) => item.id === id));
    if (action === "view-finding") viewFinding(id);
    if (action === "new-action") openActionForm();
    if (action === "edit-action") openActionForm(data.actions.find((item) => item.id === id));
    if (action === "followup") openFollowupForm(id);
    if (action === "approve-closure") approveClosure(id);
  }
  function openModal(title, subtitle, body, onSubmit, submitLabel = "Save changes") {
    const root = $("#modal-root");
    root.innerHTML = `<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header class="modal-header"><div><h2 id="modal-title">${title}</h2><p>${subtitle}</p></div><button class="modal-close" type="button" aria-label="Close dialog">×</button></header><form id="modal-form"><div class="modal-body">${body}<p class="validation-message" role="alert"></p></div><footer class="modal-footer"><button class="button button-secondary modal-cancel" type="button">Cancel</button><button class="button button-primary" type="submit">${submitLabel}</button></footer></form></section></div>`;
    const backdrop = $(".modal-backdrop", root);
    const close = () => { root.innerHTML = ""; document.removeEventListener("keydown", onKey); };
    const onKey = (event) => { if (event.key === "Escape") close(); };
    $(".modal-close", root).addEventListener("click", close);
    $(".modal-cancel", root).addEventListener("click", close);
    backdrop.addEventListener("click", (event) => { if (event.target === backdrop) close(); });
    document.addEventListener("keydown", onKey);
    $("#modal-form", root).addEventListener("submit", (event) => {
      event.preventDefault();
      const result = onSubmit(new FormData(event.currentTarget));
      if (result !== false) close();
    });
    $("input, select, textarea", root)?.focus();
  }
  function field(name, label, value = "", options = {}) {
    const { type = "text", required = false, choices, full = false, placeholder = "", min, max, hint } = options;
    const requiredAttr = required ? "required" : "";
    let control;
    if (choices) {
      control = `<select name="${name}" ${requiredAttr}>${choices.map((choice) => `<option value="${escapeHtml(choice.value)}" ${String(value) === String(choice.value) ? "selected" : ""}>${escapeHtml(choice.label)}</option>`).join("")}</select>`;
    } else if (type === "textarea") {
      control = `<textarea name="${name}" placeholder="${escapeHtml(placeholder)}" ${requiredAttr}>${escapeHtml(value)}</textarea>`;
    } else {
      control = `<input name="${name}" type="${type}" value="${escapeHtml(value)}" placeholder="${escapeHtml(placeholder)}" ${min !== undefined ? `min="${min}"` : ""} ${max !== undefined ? `max="${max}"` : ""} ${requiredAttr}>`;
    }
    return `<label class="${full ? "full" : ""}">${label}${control}${hint ? `<span class="form-hint">${hint}</span>` : ""}</label>`;
  }
  function formError(message) {
    const node = $(".validation-message");
    if (node) node.textContent = message;
    return false;
  }
  function openRiskForm(risk = null) {
    if (!canEditRisks()) return;
    const isEdit = Boolean(risk);
    const body = `<div class="form-grid">${field("title", "Risk title", risk?.title, { required: true, full: true, placeholder: "e.g. Incomplete privileged access reviews" })}${field("description", "Description", risk?.description, { required: true, type: "textarea", full: true, placeholder: "Describe the risk and how it could occur." })}${field("category", "Category", risk?.category, { required: true, choices: ["Access management", "Infrastructure", "Data protection", "Business continuity", "Third-party", "Change management", "Other"].map((item) => ({ value: item, label: item }))})}${field("system", "Affected IT system", risk?.system, { required: true, placeholder: "e.g. Customer Portal" })}${field("likelihood", "Likelihood (1–5)", risk?.likelihood || 3, { required: true, type: "number", min: 1, max: 5, hint: "1 = Rare · 5 = Almost certain" })}${field("impact", "Impact (1–5)", risk?.impact || 3, { required: true, type: "number", min: 1, max: 5, hint: "1 = Insignificant · 5 = Severe" })}<div class="full muted" style="font-size:10px">Score and severity are calculated automatically when you save.</div></div>`;
    openModal(isEdit ? "Edit IT risk" : "Add IT risk", "Capture the exposure and assess its potential impact.", body, (form) => {
      const title = String(form.get("title") || "").trim();
      const description = String(form.get("description") || "").trim();
      const system = String(form.get("system") || "").trim();
      const likelihood = Number(form.get("likelihood"));
      const impact = Number(form.get("impact"));
      if (!title || !description || !system) return formError("Complete the title, description, and affected system.");
      if (!Number.isInteger(likelihood) || likelihood < 1 || likelihood > 5 || !Number.isInteger(impact) || impact < 1 || impact > 5) return formError("Likelihood and impact must each be a whole number from 1 to 5.");
      const record = { id: risk?.id || nextId("R", data.risks), title, description, category: String(form.get("category")), system, likelihood, impact, created: risk?.created || today() };
      if (risk) data.risks[data.risks.findIndex((item) => item.id === risk.id)] = record;
      else data.risks.unshift(record);
      save(); toast(risk ? "Risk updated." : "Risk added.");
    }, isEdit ? "Save risk" : "Create risk");
  }
  function deleteRisk(id) {
    const linked = data.findings.some((finding) => finding.riskId === id);
    if (linked) { toast("This risk has linked findings and cannot be deleted."); return; }
    if (!window.confirm("Delete this risk record? This cannot be undone.")) return;
    data.risks = data.risks.filter((risk) => risk.id !== id);
    save(); toast("Risk deleted.");
  }
  function openFindingForm(finding = null) {
    if (!canEditFindings()) return;
    if (!data.risks.length) { toast("Create an IT risk before adding a finding."); return; }
    const findingStatuses = finding?.status === "Closed" ? ["Open", "In progress", "Resolved", "Closed"] : ["Open", "In progress", "Resolved"];
    const body = `<div class="form-grid">${field("riskId", "Linked IT risk", finding?.riskId || data.risks[0].id, { required: true, choices: data.risks.map((risk) => ({ value: risk.id, label: `${risk.id} · ${risk.title}` })), full: true })}${field("title", "Finding title", finding?.title, { required: true, full: true, placeholder: "Summarize the audit issue" })}${field("observation", "Observation", finding?.observation, { required: true, type: "textarea", full: true, placeholder: "What did the audit identify?" })}${field("rootCause", "Root cause", finding?.rootCause, { required: true, type: "textarea", placeholder: "Why did the issue occur?" })}${field("impact", "Impact", finding?.impact, { required: true, type: "textarea", placeholder: "What is the potential consequence?" })}${field("recommendation", "Recommendation", finding?.recommendation, { required: true, type: "textarea", full: true, placeholder: "What action should address the issue?" })}${field("status", "Finding status", finding?.status || "Open", { choices: findingStatuses.map((item) => ({ value: item, label: item })) })}</div>`;
    openModal(finding ? "Edit audit finding" : "Add audit finding", "Record the issue, its cause, and recommended response.", body, (form) => {
      const required = ["title", "observation", "rootCause", "impact", "recommendation"];
      if (required.some((name) => !String(form.get(name) || "").trim())) return formError("Complete all finding details before saving.");
      const record = { id: finding?.id || nextId("F", data.findings), riskId: String(form.get("riskId")), title: String(form.get("title")).trim(), observation: String(form.get("observation")).trim(), rootCause: String(form.get("rootCause")).trim(), impact: String(form.get("impact")).trim(), recommendation: String(form.get("recommendation")).trim(), status: String(form.get("status")), followups: finding?.followups || [] };
      if (finding) data.findings[data.findings.findIndex((item) => item.id === finding.id)] = record;
      else data.findings.unshift(record);
      save(); toast(finding ? "Finding updated." : "Finding added.");
    }, finding ? "Save finding" : "Create finding");
  }
  function openActionForm(action = null) {
    if (!canManageActions()) return;
    const availableFindings = data.findings.filter((finding) => finding.status !== "Closed" && (!data.actions.some((item) => item.findingId === finding.id) || finding.id === action?.findingId));
    if (!availableFindings.length) { toast("There are no findings available for a new action plan."); return; }
    const body = `<div class="form-grid">${field("findingId", "Related finding", action?.findingId || availableFindings[0].id, { required: true, choices: availableFindings.map((item) => ({ value: item.id, label: `${item.id} · ${item.title}` })), full: true })}${field("plan", "Corrective action plan", action?.plan, { required: true, type: "textarea", full: true, placeholder: "Describe the steps that will address the finding." })}${field("owner", "Responsible person", action?.owner, { required: true, placeholder: "Full name" })}${field("deadline", "Implementation deadline", action?.deadline, { required: true, type: "date" })}${field("progress", "Progress (%)", action?.progress ?? 0, { required: true, type: "number", min: 0, max: 100, hint: "Enter a whole number from 0 to 100." })}${field("status", "Action status", action?.status || "Not started", { choices: ["Not started", "In progress", "Completed"].map((item) => ({ value: item, label: item })) })}</div>`;
    openModal(action ? "Update corrective action" : "Submit corrective action plan", "Assign an owner and track implementation to completion.", body, (form) => {
      const plan = String(form.get("plan") || "").trim();
      const owner = String(form.get("owner") || "").trim();
      const progress = Number(form.get("progress"));
      const deadline = String(form.get("deadline") || "");
      if (!plan || !owner || !deadline) return formError("Complete the action plan, owner, and deadline.");
      if (!Number.isInteger(progress) || progress < 0 || progress > 100) return formError("Progress must be a whole number from 0 to 100.");
      const status = String(form.get("status"));
      if ((status === "Completed" && progress !== 100) || (progress === 100 && status !== "Completed")) return formError("Completed actions must have 100% progress, and 100% progress requires Completed status.");
      const record = { id: action?.id || nextId("A", data.actions), findingId: String(form.get("findingId")), plan, owner, deadline, progress, status };
      if (action) data.actions[data.actions.findIndex((item) => item.id === action.id)] = record;
      else data.actions.unshift(record);
      if (record.status === "Completed") {
        const finding = data.findings.find((item) => item.id === record.findingId);
        if (finding && finding.status === "Open") finding.status = "In progress";
      }
      save(); toast(action ? "Corrective action updated." : "Action plan submitted.");
    }, action ? "Save action plan" : "Submit plan");
  }
  function openFollowupForm(id) {
    if (!canVerify()) return;
    const finding = data.findings.find((item) => item.id === id);
    const action = data.actions.find((item) => item.findingId === id);
    const body = `<div class="form-grid">${field("result", "Follow-up result", "", { required: true, type: "textarea", full: true, placeholder: "Describe evidence reviewed and verification results." })}${field("verified", "Verification outcome", "true", { choices: [{ value: "true", label: "Corrective action verified" }, { value: "false", label: "Action needs further work" }] })}<div class="full muted" style="font-size:10px">${action ? `Action plan progress: ${action.progress}% · ${escapeHtml(action.status)}` : "No corrective action plan is attached to this finding."}</div></div>`;
    openModal("Record follow-up result", finding.title, body, (form) => {
      const result = String(form.get("result") || "").trim();
      if (!result) return formError("Enter the follow-up evidence and result.");
      const verified = String(form.get("verified")) === "true";
      finding.followups.push({ result, verified, date: today(), by: user.name });
      if (verified) finding.status = "Resolved";
      else if (finding.status === "Resolved") finding.status = "In progress";
      save(); toast(verified ? "Action verified; finding marked resolved." : "Follow-up recorded for further action.");
    }, "Save follow-up");
  }
  function viewFinding(id) {
    const finding = data.findings.find((item) => item.id === id);
    if (!finding) return;
    const action = data.actions.find((item) => item.findingId === id);
    const followups = finding.followups.map((item) => `<article class="followup-card"><strong>${item.verified ? "Verified" : "Further work required"} · ${formatDate(item.date)}</strong><p>${escapeHtml(item.result)}</p><div class="followup-meta"><span>Recorded by ${escapeHtml(item.by)}</span></div></article>`).join("");
    const body = `<div class="form-grid"><div class="full"><span class="badge neutral">${escapeHtml(finding.id)}</span> ${statusMarkup(finding.status)}</div><div class="full"><strong>Linked risk</strong><p class="muted">${escapeHtml(riskTitle(finding.riskId))}</p></div><div class="full"><strong>Observation</strong><p class="muted">${escapeHtml(finding.observation)}</p></div><div><strong>Root cause</strong><p class="muted">${escapeHtml(finding.rootCause)}</p></div><div><strong>Impact</strong><p class="muted">${escapeHtml(finding.impact)}</p></div><div class="full"><strong>Recommendation</strong><p class="muted">${escapeHtml(finding.recommendation)}</p></div>${action ? `<div class="full"><strong>Action plan · ${escapeHtml(action.owner)}</strong><p class="muted">${escapeHtml(action.plan)} · Due ${formatDate(action.deadline)} · ${action.progress}%</p></div>` : ""}<div class="full"><strong>Follow-up history</strong></div>${followups || `<p class="full muted">No follow-up results recorded.</p>`}</div>`;
    openModal("Finding details", finding.title, body, () => {}, "Done");
    $("#modal-form .modal-footer .button-primary").type = "button";
    $("#modal-form .modal-footer .button-primary").addEventListener("click", () => { $("#modal-root").innerHTML = ""; });
    $("#modal-form .modal-footer .modal-cancel").classList.add("hidden");
  }
  function approveClosure(id) {
    if (user.role !== "manager") return;
    const finding = data.findings.find((item) => item.id === id);
    const verified = finding.followups.some((item) => item.verified);
    if (!verified) { toast("Record a successful verification before approving closure."); return; }
    if (!window.confirm(`Approve closure of ${finding.id}?`)) return;
    finding.status = "Closed";
    save(); toast("Finding closure approved.");
  }

  const rememberedEmail = loadRememberedEmail();
  $("#login-email").value = rememberedEmail;
  $("#remember-email").checked = Boolean(rememberedEmail);
  $("#toggle-password").addEventListener("click", (event) => {
    const button = event.currentTarget;
    const passwordField = $("#login-password");
    const reveal = passwordField.type === "password";
    passwordField.type = reveal ? "text" : "password";
    button.setAttribute("aria-pressed", String(reveal));
    button.setAttribute("aria-label", reveal ? "Hide password" : "Show password");
  });
  $("#forgot-password").addEventListener("click", () => {
    toast("This demo has no password accounts. Enter any valid email and a password of 4+ characters.");
  });
  $("#login-form").addEventListener("input", () => {
    $("#login-error").textContent = "";
  });
  $("#login-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    if (!email.includes("@") || password.length < 4) {
      $("#login-error").textContent = "Enter a valid email address and a password with at least 4 characters.";
      return;
    }
    let rememberEmailWarning = false;
    try {
      if ($("#remember-email").checked) localStorage.setItem(REMEMBER_EMAIL_KEY, email);
      else localStorage.removeItem(REMEMBER_EMAIL_KEY);
    } catch (error) {
      console.warn("RiskTrack could not update the remembered email preference.", error);
      rememberEmailWarning = $("#remember-email").checked;
    }
    const name = email.split("@")[0].split(/[._-]/).filter(Boolean).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ") || "Workspace user";
    user = { name, initials: name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase(), role: String(form.get("role")) };
    try {
      sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch (error) {
      $("#login-error").textContent = "Sign-in could not be saved in this browser. Check storage permissions and try again.";
      user = null;
      return;
    }
    showApp();
    if (rememberEmailWarning) toast("Signed in, but this browser could not remember your email.");
  });
  function signOut() {
    try { sessionStorage.removeItem(USER_KEY); }
    catch (error) { console.error("Could not clear the current session.", error); }
    user = null;
    $("#login-password").value = "";
    showApp();
  }
  $("#logout-button").addEventListener("click", signOut);
  $("#topbar-logout-button").addEventListener("click", signOut);
  $("#main-nav").addEventListener("click", (event) => {
    const button = event.target.closest("[data-page]");
    if (!button) return;
    currentPage = button.dataset.page;
    searchTerm = "";
    statusFilter = "all";
    render();
    $("#page-content").focus();
  });
  $("#profile-button").addEventListener("click", () => toast(`Signed in as ${roleName()}. Access is limited by the selected workspace role.`));
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) {
      data = loadData();
      render();
      toast("Workspace data refreshed from another tab.");
    }
  });

  showApp();
})();
