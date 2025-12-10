/* -----------------------------------------
   Local Storage Keys
----------------------------------------- */
const LS_KEYS = {
  USERS: "hr_users",
  CURRENT_USER: "hr_current_user",
  ATTENDANCE: "hr_attendance",
  LEAVES: "hr_leaves",
  COMPLAINTS: "hr_complaints",
  OVERTIME: "hr_overtime",
  CHAT: "hr_chat",
  LINKS: "hr_links",
  SETTINGS: "hr_settings"
};

/* -----------------------------------------
   Utility Functions
----------------------------------------- */
function saveData(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function loadData(key, fallback) {
  const data = localStorage.getItem(key);
  return data ? JSON.parse(data) : fallback;
}

function generateId() {
  return "id-" + Math.random().toString(36).substr(2, 9);
}

/* -----------------------------------------
   Global State
----------------------------------------- */
let currentUser = null;

/* -----------------------------------------
   Splash Screen
----------------------------------------- */
window.addEventListener("load", () => {
  setTimeout(() => {
    const splash = document.getElementById("splash-screen");
    if (splash) splash.classList.add("hidden");

    const auth = document.getElementById("auth-container");
    if (auth) auth.classList.remove("hidden");

    // If someone is already logged in, initialize immediately
    const stored = loadData(LS_KEYS.CURRENT_USER, null);
    if (stored) {
      initAfterLogin();
      if (auth) auth.classList.add("hidden");
      const app = document.getElementById("app-container");
      if (app) app.classList.remove("hidden");
    }
  }, 1500);
});

/* -----------------------------------------
   Login System
----------------------------------------- */
const loginBtn = document.getElementById("login-btn");
if (loginBtn) {
  loginBtn.addEventListener("click", () => {
    const identifierEl = document.getElementById("login-identifier");
    const passwordEl = document.getElementById("login-password");
    const identifier = identifierEl ? identifierEl.value.trim() : "";
    const password = passwordEl ? passwordEl.value.trim() : "";

    const users = loadData(LS_KEYS.USERS, []);

    const user = users.find(
      u =>
        (u.code === identifier || u.phone === identifier) &&
        u.password === password
    );

    if (!user) {
      alert("بيانات الدخول غير صحيحة");
      return;
    }

    currentUser = user;
    saveData(LS_KEYS.CURRENT_USER, user);

    const authContainer = document.getElementById("auth-container");
    const appContainer = document.getElementById("app-container");
    if (authContainer) authContainer.classList.add("hidden");
    if (appContainer) appContainer.classList.remove("hidden");

    initAfterLogin();
  });
}

/* -----------------------------------------
   Initialize After Login
----------------------------------------- */
function initAfterLogin() {
  currentUser = loadData(LS_KEYS.CURRENT_USER, null);

  if (!currentUser) return;

  const nameEl = document.getElementById("current-user-name");
  const roleEl = document.getElementById("current-user-role");
  const branchBadge = document.getElementById("current-branch-badge");

  if (nameEl) nameEl.textContent = currentUser.name || "";
  if (roleEl) roleEl.textContent = currentUser.role || "";
  if (branchBadge) branchBadge.textContent = currentUser.branch || "";

  // Employee card
  const empName = document.getElementById("emp-card-name");
  const empRole = document.getElementById("emp-card-role");
  const empPhone = document.getElementById("emp-card-phone");
  const empBranch = document.getElementById("emp-card-branch");
  const empCar = document.getElementById("emp-card-car");
  const empCode = document.getElementById("emp-card-code");

  if (empName) empName.textContent = currentUser.name || "";
  if (empRole) empRole.textContent = currentUser.role || "";
  if (empPhone) empPhone.textContent = currentUser.phone || "";
  if (empBranch) empBranch.textContent = currentUser.branch || "";
  if (empCar) empCar.textContent = currentUser.hasCar || "";
  if (empCode) empCode.textContent = currentUser.code || "";

  // Admin section visibility
  const adminSection = document.getElementById("admin-only-section");
  if (adminSection) {
    adminSection.style.display = currentUser.isAdmin ? "block" : "none";
  }

  setupNavigation();
  loadAttendanceTable();
  loadLeavesTable();
  loadComplaints();
  loadOvertime();
  loadChat();
  loadLinks();
  setupGroupsScreen();
  refreshSettingsUI();
  loadEmployeesTable();
}

/* -----------------------------------------
   Logout
----------------------------------------- */
const logoutBtn = document.getElementById("logout-btn");
if (logoutBtn) {
  logoutBtn.addEventListener("click", () => {
    localStorage.removeItem(LS_KEYS.CURRENT_USER);
    location.reload();
  });
}

/* -----------------------------------------
   Navigation
----------------------------------------- */
function setupNavigation() {
  const buttons = document.querySelectorAll(".sidebar-item");
  const screens = document.querySelectorAll(".screen");

  buttons.forEach(btn => {
    btn.addEventListener("click", () => {
      buttons.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");

      screens.forEach(s => s.classList.remove("active"));
      const screenId = "screen-" + btn.dataset.screen;
      const target = document.getElementById(screenId);
      if (target) target.classList.add("active");
    });
  });
}

/* -----------------------------------------
   Attendance
----------------------------------------- */
const checkinBtn = document.getElementById("btn-check-in");
if (checkinBtn) checkinBtn.addEventListener("click", () => recordAttendance("checkin"));

const checkoutBtn = document.getElementById("btn-check-out");
if (checkoutBtn) checkoutBtn.addEventListener("click", () => recordAttendance("checkout"));

function recordAttendance(type) {
  if (!currentUser) {
    alert("الرجاء تسجيل الدخول أولاً");
    return;
  }

  const attendance = loadData(LS_KEYS.ATTENDANCE, []);

  const today = new Date().toISOString().split("T")[0];

  let record = attendance.find(
    a => a.userId === currentUser.id && a.date === today
  );

  if (!record) {
    record = {
      id: generateId(),
      userId: currentUser.id,
      date: today,
      checkin: null,
      checkout: null,
      lateMinutes: 0,
      branch: currentUser.branch || "",
      location: "غير محدد"
    };
    attendance.push(record);
  }

  // Use 24-hour format HH:MM
  const now = new Date();
  const hours = now.getHours().toString().padStart(2, "0");
  const minutes = now.getMinutes().toString().padStart(2, "0");
  const timeStr = `${hours}:${minutes}`;

  if (type === "checkin") {
    record.checkin = timeStr;
    record.lateMinutes = calculateLate(timeStr);
    const msgEl = document.getElementById("attendance-message");
    if (msgEl) msgEl.textContent = "تم تسجيل الحضور";
  } else {
    record.checkout = timeStr;
    const msgEl = document.getElementById("attendance-message");
    if (msgEl) msgEl.textContent = "تم تسجيل الانصراف";
  }

  saveData(LS_KEYS.ATTENDANCE, attendance);
  loadAttendanceTable();
}

function calculateLate(time) {
  const settings = loadData(LS_KEYS.SETTINGS, {
    workStart: "08:30",
    grace: 15
  });

  // time expected as "HH:MM"
  const [h, m] = time.split(":").map(x => parseInt(x, 10));
  const [sh, sm] = (settings.workStart || "08:30").split(":").map(x => parseInt(x, 10));
  const grace = parseInt(settings.grace || 0, 10);

  const nowMinutes = h * 60 + m;
  const startMinutes = sh * 60 + sm + grace;

  return nowMinutes > startMinutes ? nowMinutes - startMinutes : 0;
}

function loadAttendanceTable() {
  if (!currentUser) return;

  const attendance = loadData(LS_KEYS.ATTENDANCE, []);
  const tbody = document.getElementById("attendance-table-body");

  if (!tbody) return;

  tbody.innerHTML = "";

  attendance
    .filter(a => a.userId === currentUser.id)
    .forEach(a => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${a.date}</td>
        <td>${a.checkin || "-"}</td>
        <td>${a.checkout || "-"}</td>
        <td>${a.lateMinutes}</td>
        <td>${a.branch || "-"}</td>
        <td>${a.location || "-"}</td>
      `;
      tbody.appendChild(tr);
    });
}

/* -----------------------------------------
   Leaves
----------------------------------------- */
const submitLeaveBtn = document.getElementById("submit-leave");
if (submitLeaveBtn) {
  submitLeaveBtn.addEventListener("click", () => {
    if (!currentUser) {
      alert("الرجاء تسجيل الدخول أولاً");
      return;
    }

    const leaves = loadData(LS_KEYS.LEAVES, []);

    const from = document.getElementById("leave-from") ? document.getElementById("leave-from").value : "";
    const to = document.getElementById("leave-to") ? document.getElementById("leave-to").value : "";
    const type = document.getElementById("leave-type") ? document.getElementById("leave-type").value : "";
    const reason = document.getElementById("leave-reason") ? document.getElementById("leave-reason").value : "";

    leaves.push({
      id: generateId(),
      userId: currentUser.id,
      from,
      to,
      type,
      reason,
      status: "قيد المراجعة"
    });

    saveData(LS_KEYS.LEAVES, leaves);
    const msg = document.getElementById("leave-message");
    if (msg) msg.textContent = "تم إرسال الطلب";
    loadLeavesTable();
  });
}

function loadLeavesTable() {
  if (!currentUser) return;

  const leaves = loadData(LS_KEYS.LEAVES, []);
  const tbody = document.getElementById("leave-table-body");

  if (!tbody) return;

  tbody.innerHTML = "";

  leaves
    .filter(l => l.userId === currentUser.id)
    .forEach(l => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${l.from} → ${l.to}</td>
        <td>${l.type}</td>
        <td>${l.status}</td>
      `;
      tbody.appendChild(tr);
    });
}

/* -----------------------------------------
   Complaints
----------------------------------------- */
const submitComplaintBtn = document.getElementById("submit-complaint");
if (submitComplaintBtn) {
  submitComplaintBtn.addEventListener("click", () => {
    if (!currentUser) {
      alert("الرجاء تسجيل الدخول أولاً");
      return;
    }

    const complaints = loadData(LS_KEYS.COMPLAINTS, []);
    const titleEl = document.getElementById("complaint-title");
    const detailsEl = document.getElementById("complaint-details");

    const title = titleEl ? titleEl.value.trim() : "";
    const details = detailsEl ? detailsEl.value.trim() : "";

    if (!title) {
      const msg = document.getElementById("complaint-message");
      if (msg) msg.textContent = "الرجاء إدخال عنوان الشكوى.";
      return;
    }

    complaints.push({
      id: generateId(),
      userId: currentUser.id,
      title,
      details,
      date: new Date().toLocaleDateString("ar-EG")
    });

    saveData(LS_KEYS.COMPLAINTS, complaints);
    const msg = document.getElementById("complaint-message");
    if (msg) msg.textContent = "تم إرسال الشكوى";
    loadComplaints();
  });
}

function loadComplaints() {
  const complaints = loadData(LS_KEYS.COMPLAINTS, []);
  const tbody = document.getElementById("admin-complaints-table-body");

  if (!tbody) return;

  tbody.innerHTML = "";

  complaints.forEach(c => {
    const user = loadData(LS_KEYS.USERS, []).find(u => u.id === c.userId);

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${user ? user.name : "-"}</td>
      <td>${c.title}</td>
      <td>${c.details}</td>
      <td>${c.date}</td>
    `;
    tbody.appendChild(tr);
  });
}

/* -----------------------------------------
   Overtime
----------------------------------------- */
const submitOvertimeBtn = document.getElementById("submit-overtime");
if (submitOvertimeBtn) {
  submitOvertimeBtn.addEventListener("click", () => {
    if (!currentUser) {
      alert("الرجاء تسجيل الدخول أولاً");
      return;
    }

    const overtime = loadData(LS_KEYS.OVERTIME, []);
    const date = document.getElementById("overtime-date") ? document.getElementById("overtime-date").value : "";
    const hours = document.getElementById("overtime-hours") ? document.getElementById("overtime-hours").value : "";
    const notes = document.getElementById("overtime-notes") ? document.getElementById("overtime-notes").value : "";

    overtime.push({
      id: generateId(),
      userId: currentUser.id,
      date,
      hours,
      notes
    });

    saveData(LS_KEYS.OVERTIME, overtime);
    const msg = document.getElementById("overtime-message");
    if (msg) msg.textContent = "تم تسجيل الإضافي";
    loadOvertime();
  });
}

function loadOvertime() {
  const overtime = loadData(LS_KEYS.OVERTIME, []);
  const tbody = document.getElementById("admin-overtime-table-body");

  if (!tbody) return;

  tbody.innerHTML = "";

  overtime.forEach(o => {
    const user = loadData(LS_KEYS.USERS, []).find(u => u.id === o.userId);

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${user ? user.name : "-"}</td>
      <td>${o.date}</td>
      <td>${o.hours}</td>
      <td>${o.notes}</td>
    `;
    tbody.appendChild(tr);
  });
}

/* -----------------------------------------
   Chat System
----------------------------------------- */
const chatSendBtn = document.getElementById("chat-send-btn");
if (chatSendBtn) {
  chatSendBtn.addEventListener("click", () => {
    if (!currentUser) {
      alert("الرجاء تسجيل الدخول أولاً");
      return;
    }

    const chat = loadData(LS_KEYS.CHAT, []);
    const inputEl = document.getElementById("chat-message-input");
    const msg = inputEl ? inputEl.value.trim() : "";

    if (!msg) return;

    chat.push({
      id: generateId(),
      userId: currentUser.id,
      message: msg,
      time: new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })
    });

    saveData(LS_KEYS.CHAT, chat);
    if (inputEl) inputEl.value = "";
    loadChat();
  });
}

function loadChat() {
  const chat = loadData(LS_KEYS.CHAT, []);
  const windowEl = document.getElementById("chat-window");

  if (!windowEl) return;

  windowEl.innerHTML = "";

  chat.forEach(m => {
    const user = loadData(LS_KEYS.USERS, []).find(u => u.id === m.userId);

    const div = document.createElement("div");
    div.className = "chat-message" + (m.userId === currentUser?.id ? " me" : "");

    div.innerHTML = `
      <div class="chat-bubble">${m.message}</div>
      <div class="chat-meta">${user ? user.name : ""} • ${m.time}</div>
    `;

    windowEl.appendChild(div);
  });

  windowEl.scrollTop = windowEl.scrollHeight;
}

/* -----------------------------------------
   Links (Reports, Statements, Special)
----------------------------------------- */
function loadLinks() {
  const links = loadData(LS_KEYS.LINKS, {
    reports: [],
    statements: [],
    specials: [],
    groups: {
      whatsapp: "",
      telegram: ""
    }
  });

  // Reports
  const reportsList = document.getElementById("reports-links-list");
  if (reportsList) {
    reportsList.innerHTML = "";
    (links.reports || []).forEach(l => {
      const li = document.createElement("li");
      li.innerHTML = `<a href="${l.url}" target="_blank" rel="noopener">${l.label}</a>`;
      reportsList.appendChild(li);
    });
  }

  // Statements
  const statementsList = document.getElementById("statements-links-list");
  if (statementsList) {
    statementsList.innerHTML = "";
    (links.statements || []).forEach(l => {
      const li = document.createElement("li");
      li.innerHTML = `<a href="${l.url}" target="_blank" rel="noopener">${l.label}</a>`;
      statementsList.appendChild(li);
    });
  }

  // Specials (if any)
  const specialsList = document.getElementById("special-links-list");
  if (specialsList) {
    specialsList.innerHTML = "";
    (links.specials || []).forEach(l => {
      const li = document.createElement("li");
      li.innerHTML = `<a href="${l.url}" target="_blank" rel="noopener">${l.label}</a>`;
      specialsList.appendChild(li);
    });
  }
}

/* -----------------------------------------
   Admin: Manage Links & Settings UI
----------------------------------------- */
function refreshSettingsUI() {
  const links = loadData(LS_KEYS.LINKS, {
    reports: [],
    statements: [],
    specials: [],
    groups: {}
  });

  // Reports (admin)
  const reportsAdmin = document.getElementById("reports-links-admin");
  if (reportsAdmin) {
    reportsAdmin.innerHTML = "";
    (links.reports || []).forEach((l, i) => {
      const div = document.createElement("div");
      div.className = "link-item-admin";
      div.innerHTML = `
        <span>${l.label}</span>
        <button onclick="deleteReport(${i})">حذف</button>
      `;
      reportsAdmin.appendChild(div);
    });
  }

  // Statements
  const statementsAdmin = document.getElementById("statements-links-admin");
  if (statementsAdmin) {
    statementsAdmin.innerHTML = "";
    (links.statements || []).forEach((l, i) => {
      const div = document.createElement("div");
      div.className = "link-item-admin";
      div.innerHTML = `
        <span>${l.label}</span>
        <button onclick="deleteStatement(${i})">حذف</button>
      `;
      statementsAdmin.appendChild(div);
    });
  }

  // Specials
  const specialsAdmin = document.getElementById("special-links-admin");
  if (specialsAdmin) {
    specialsAdmin.innerHTML = "";
    (links.specials || []).forEach((l, i) => {
      const div = document.createElement("div");
      div.className = "link-item-admin";
      div.innerHTML = `
        <span>${l.label}</span>
        <button onclick="deleteSpecial(${i})">حذف</button>
      `;
      specialsAdmin.appendChild(div);
    });
  }

  // Groups
  const gw = document.getElementById("group-whatsapp-input");
  const gt = document.getElementById("group-telegram-input");
  if (gw) gw.value = (links.groups && links.groups.whatsapp) || "";
  if (gt) gt.value = (links.groups && links.groups.telegram) || "";
}

function deleteReport(i) {
  const links = loadData(LS_KEYS.LINKS, { reports: [] });
  links.reports.splice(i, 1);
  saveData(LS_KEYS.LINKS, links);
  refreshSettingsUI();
}

function deleteStatement(i) {
  const links = loadData(LS_KEYS.LINKS, { statements: [] });
  links.statements.splice(i, 1);
  saveData(LS_KEYS.LINKS, links);
  refreshSettingsUI();
}

function deleteSpecial(i) {
  const links = loadData(LS_KEYS.LINKS, { specials: [] });
  links.specials.splice(i, 1);
  saveData(LS_KEYS.LINKS, links);
  refreshSettingsUI();
}

const addReportBtn = document.getElementById("add-report-link-btn");
if (addReportBtn) addReportBtn.addEventListener("click", () => {
  const labelEl = document.getElementById("new-report-link-label");
  const urlEl = document.getElementById("new-report-link-url");
  const label = labelEl ? labelEl.value.trim() : "";
  const url = urlEl ? urlEl.value.trim() : "";
  if (!label || !url) return;

  const links = loadData(LS_KEYS.LINKS, { reports: [] });
  links.reports = links.reports || [];
  links.reports.push({ label, url });
  saveData(LS_KEYS.LINKS, links);

  if (labelEl) labelEl.value = "";
  if (urlEl) urlEl.value = "";

  refreshSettingsUI();
});

const addStatementBtn = document.getElementById("add-statement-link-btn");
if (addStatementBtn) addStatementBtn.addEventListener("click", () => {
  const labelEl = document.getElementById("new-statement-link-label");
  const urlEl = document.getElementById("new-statement-link-url");
  const label = labelEl ? labelEl.value.trim() : "";
  const url = urlEl ? urlEl.value.trim() : "";
  if (!label || !url) return;

  const links = loadData(LS_KEYS.LINKS, { statements: [] });
  links.statements = links.statements || [];
  links.statements.push({ label, url });
  saveData(LS_KEYS.LINKS, links);

  if (labelEl) labelEl.value = "";
  if (urlEl) urlEl.value = "";

  refreshSettingsUI();
});

const addSpecialBtn = document.getElementById("add-special-link-btn");
if (addSpecialBtn) addSpecialBtn.addEventListener("click", () => {
  const labelEl = document.getElementById("new-special-link-label");
  const urlEl = document.getElementById("new-special-link-url");
  const label = labelEl ? labelEl.value.trim() : "";
  const url = urlEl ? urlEl.value.trim() : "";
  if (!label || !url) return;

  const links = loadData(LS_KEYS.LINKS, { specials: [] });
  links.specials = links.specials || [];
  links.specials.push({ label, url });
  saveData(LS_KEYS.LINKS, links);

  if (labelEl) labelEl.value = "";
  if (urlEl) urlEl.value = "";

  refreshSettingsUI();
});

/* -----------------------------------------
   ✅ Groups Screen (WhatsApp + Telegram)
----------------------------------------- */
function setupGroupsScreen() {
  const links = loadData(LS_KEYS.LINKS, {
    groups: {
      whatsapp: "",
      telegram: ""
    }
  });

  // Show groups only for branch "الطائف"
  if (currentUser && currentUser.branch !== "الطائف") {
    const btn = document.querySelector('[data-screen="groups"]');
    if (btn) btn.style.display = "none";
    return;
  }

  // Load links into page elements
  const wa = document.getElementById("whatsapp-group-link");
  const tg = document.getElementById("telegram-group-link");
  if (wa) wa.href = (links.groups && links.groups.whatsapp) || "#";
  if (tg) tg.href = (links.groups && links.groups.telegram) || "#";
}

// Save groups links (admin-only)
const saveGroupsBtn = document.getElementById("save-groups-links");
if (saveGroupsBtn) saveGroupsBtn.addEventListener("click", () => {
  if (!currentUser || !currentUser.isAdmin) {
    const msg = document.getElementById("groups-links-message");
    if (msg) msg.textContent = "فقط المدير يمكنه تعديل الجروبات.";
    return;
  }

  const links = loadData(LS_KEYS.LINKS, { groups: {} });

  const gw = document.getElementById("group-whatsapp-input");
  const gt = document.getElementById("group-telegram-input");

  links.groups = {
    whatsapp: gw ? gw.value.trim() : "",
    telegram: gt ? gt.value.trim() : ""
  };

  saveData(LS_KEYS.LINKS, links);

  const msg = document.getElementById("groups-links-message");
  if (msg) msg.textContent = "تم حفظ روابط الجروبات.";
});

/* -----------------------------------------
   Admin: Employees Management
----------------------------------------- */
const saveEmployeeBtn = document.getElementById("save-employee");
if (saveEmployeeBtn) saveEmployeeBtn.addEventListener("click", () => {
  if (!currentUser || !currentUser.isAdmin) {
    const msg = document.getElementById("employee-form-message");
    if (msg) msg.textContent = "فقط المدير يمكنه إضافة موظفين.";
    return;
  }

  const users = loadData(LS_KEYS.USERS, []);

  const user = {
    id: generateId(),
    name: document.getElementById("emp-name") ? document.getElementById("emp-name").value.trim() : "",
    role: document.getElementById("emp-role") ? document.getElementById("emp-role").value.trim() : "",
    phone: document.getElementById("emp-phone") ? document.getElementById("emp-phone").value.trim() : "",
    hasCar: document.getElementById("emp-has-car") ? document.getElementById("emp-has-car").value.trim() : "",
    branch: document.getElementById("emp-branch") ? document.getElementById("emp-branch").value.trim() : "",
    code: document.getElementById("emp-code") ? document.getElementById("emp-code").value.trim() : "",
    password: document.getElementById("emp-password") ? document.getElementById("emp-password").value.trim() : "",
    isAdmin: false
  };

  users.push(user);
  saveData(LS_KEYS.USERS, users);

  const msg = document.getElementById("employee-form-message");
  if (msg) msg.textContent = "تم حفظ الموظف بنجاح";

  // clear form fields
  ["emp-name","emp-role","emp-phone","emp-has-car","emp-branch","emp-code","emp-password"].forEach(id=>{
    const el=document.getElementById(id); if(el) el.value="";
  });

  loadEmployeesTable();
});

function loadEmployeesTable() {
  const users = loadData(LS_KEYS.USERS, []);
  const tbody = document.getElementById("employees-table-body");

  if (!tbody) return;

  tbody.innerHTML = "";

  users.forEach(u => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${u.name}</td>
      <td>${u.role}</td>
      <td>${u.phone}</td>
      <td>${u.hasCar}</td>
      <td>${u.branch}</td>
      <td>${u.code}</td>
      <td><button onclick="deleteEmployee('${u.id}')">حذف</button></td>
    `;
    tbody.appendChild(tr);
  });
}

function deleteEmployee(id) {
  if (!confirm("هل أنت متأكد من حذف الموظف؟")) return;
  let users = loadData(LS_KEYS.USERS, []);
  users = users.filter(u => u.id !== id);
  saveData(LS_KEYS.USERS, users);
  loadEmployeesTable();
}

/* -----------------------------------------
   Settings (Work hours)
----------------------------------------- */
const saveSettingsBtn = document.getElementById("save-settings");
if (saveSettingsBtn) saveSettingsBtn.addEventListener("click", () => {
  const settings = {
    workStart: document.getElementById("work-start") ? document.getElementById("work-start").value : "08:30",
    workEnd: document.getElementById("work-end") ? document.getElementById("work-end").value : "17:00",
    grace: document.getElementById("grace-minutes") ? document.getElementById("grace-minutes").value : "15"
  };

  saveData(LS_KEYS.SETTINGS, settings);
  const msg = document.getElementById("settings-message");
  if (msg) msg.textContent = "تم حفظ الإعدادات";
});

/* -----------------------------------------
   Assistant Bot (Simple rule-based)
----------------------------------------- */
const assistantBtn = document.getElementById("assistant-send-btn");
if (assistantBtn) assistantBtn.addEventListener("click", () => {
  const inputEl = document.getElementById("assistant-input");
  const input = inputEl ? inputEl.value.trim() : "";
  if (!input) return;

  const windowEl = document.getElementById("assistant-window");
  if (!windowEl) return;

  const userMsg = document.createElement("div");
  userMsg.className = "assistant-message user";
  userMsg.innerHTML = `<div class="assistant-bubble">${escapeHtml(input)}</div>`;
  windowEl.appendChild(userMsg);

  const reply = getAssistantReply(input);

  const botMsg = document.createElement("div");
  botMsg.className = "assistant-message";
  botMsg.innerHTML = `<div class="assistant-bubble">${escapeHtml(reply)}</div>`;
  windowEl.appendChild(botMsg);

  if (inputEl) inputEl.value = "";
  windowEl.scrollTop = windowEl.scrollHeight;
});

function getAssistantReply(q) {
  q = q.toLowerCase();

  if (q.includes("حضور")) return "لتسجيل الحضور، انتقل إلى شاشة الحضور واضغط على زر تسجيل حضور.";
  if (q.includes("انصراف")) return "لتسجيل الانصراف، اضغط على زر تسجيل انصراف.";
  if (q.includes("إجازة") || q.includes("اجازة")) return "يمكنك تقديم طلب إجازة من شاشة الإجازات.";
  if (q.includes("شكوى")) return "يمكنك إرسال شكوى من شاشة الشكاوى.";
  if (q.includes("جروب") || q.includes("واتساب") || q.includes("تيليجرام") || q.includes("تلجرام"))
    return "يمكنك رؤية جروبات فرع الطائف من شاشة الجروبات.";
  if (q.includes("موظف") || q.includes("إضافة موظف") || q.includes("اضافة موظف"))
    return "لإضافة موظف جديد، انتقل إلى شاشة الموظفين واملأ نموذج إضافة موظف.";
  if (q.includes("معلومات") || q.includes("بيانات"))
    return "يمكنك الاطلاع على بياناتك في بطاقة الموظف الموجودة أعلى الشاشة.";

  return "لم أفهم سؤالك، حاول صياغته بطريقة أخرى.";
}

function escapeHtml(text) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return (text || "").replace(/[&<>"']/g, function(m) { return map[m]; });
}

/* -----------------------------------------
   ✅ إنشاء حساب مدير تلقائي + 10 موظفين تلقائياً لو مش موجودين
----------------------------------------- */
(function createDefaultAdminAndEmployees() {
  let users = loadData(LS_KEYS.USERS, []);

  // Ensure admin exists
  const adminExists = users.some(u => u.code === "ADMIN");
  if (!adminExists) {
    users.push({
      id: "admin-001",
      name: "المدير العام",
      role: "مدير النظام",
      phone: "0000",
      hasCar: "no",
      branch: "الفرع الرئيسي",
      code: "HR2026",
      password: "HR123456",
      isAdmin: true
    });
  }

  // Add 10 sample employees if their codes don't exist
  const defaultEmployees = [
    { code: "gmal", name: "جمال فتح الرحمن", role: "مهندس امن وسلامة", phone: "0575142114", hasCar: "نعم", branch: "الطائف", password: "gmal123", branchDisplay: "الطائف" },
    { code: "ibrahem", name: "ابراهيم عيد", role: "مهندس مدني", phone: "0505518917", hasCar: "لا", branch: "الطائف", password: "ibrahem123", branchDisplay: "الطائف" },
    { code: "mohamedkh", name: "محمد خالد", role: "مبرمج", phone: "0510436560", hasCar: "لا", branch: "الطائف", password: "mohamed123", branchDisplay: "الطائف" },
    { code: "mohamedgm", name: "محمد جمال", role: "مشرف", phone: "0561078417", hasCar: "لا", branch: "الطائف", password: "mohamedgm123", branchDisplay: "الطائف" },
    { code: "mohamedm", name: " محمد ابو النبايل", role: "مشرف", phone: "0568034594", hasCar: "لا", branch: "الطائف ", password: "mohamedm123", branchDisplay: " الطائف" },
    { code: "mohamede", name: "محمد المعداوي", role: "مساح", phone: "0502966144", hasCar: "نعم", branch: "الطائف", password: "mohamede123", branchDisplay: "الطائف" },
    { code: "abdallh", name: "عبدالله محمد", role: "مشرف", phone: "0544917109", hasCar: "نعم", branch: "الطائف", password: "abdallh123", branchDisplay: "الطائف" },
    { code: "mohamedy", name: "محمد يحي", role: "مشرف", phone: "0545538451", hasCar: "لا", branch: "الطائف", password: "mohamedy123", branchDisplay: "الطائف" },
    { code: "alit", name: "علي طه", role: "مشرف", phone: "0556648907", hasCar: "لا", branch: "الطائف", password: "alit123", branchDisplay: "الطائف" },
    { code: "salem", name: "سالم مشعل", role: "مشرف", phone: "0570980358", hasCar: "نعم", branch: "الطائف", password: "salem123", branchDisplay: "الطائف" }
  ];

  defaultEmployees.forEach(emp => {
    const exists = users.some(u => u.code === emp.code);
    if (!exists) {
      users.push({
        id: generateId(),
        name: emp.name,
        role: emp.role,
        phone: emp.phone,
        hasCar: emp.hasCar,
        branch: emp.branchDisplay,
        code: emp.code,
        password: emp.password,
        isAdmin: false
      });
    }
  });

  saveData(LS_KEYS.USERS, users);
})();

/* ✅ Mobile Menu Navigation */
document.querySelectorAll(".mobile-menu-item").forEach(item => {
  item.addEventListener("click", () => {
    const screen = item.dataset.screen;
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    const target = document.getElementById("screen-" + screen);
    if (target) target.classList.add("active");
  });
});

/* -----------------------------------------
   End of file
----------------------------------------- */
