/**
 * Controlador de la Vista Administrador (admin.html).
 * Protegida por login y sincronizada en tiempo real con index.html vía EsteticaStore.
 */
(function () {
  "use strict";

  const Store = window.EsteticaStore;
  const U = window.EsteticaUtils;
  const AUTH_SESSION_KEY = "elan_admin_auth_v1";

  const state = {
    authenticated: false,
    activeTab: "agenda",
    agendaView: "daily", // 'daily' | 'weekly'
    selectedDate: U.todayISO(),
    statusFilter: "Todos",
    searchQuery: "",
    metricsYear: new Date().getFullYear(),
    metricsMonth: new Date().getMonth()
  };

  // Referencias DOM
  const els = {
    loginScreen: document.getElementById("loginScreen"),
    loginForm: document.getElementById("loginForm"),
    loginEmail: document.getElementById("loginEmail"),
    loginPassword: document.getElementById("loginPassword"),
    loginError: document.getElementById("loginError"),
    loginBrandInitial: document.getElementById("loginBrandInitial"),
    hintEmail: document.getElementById("hintEmail"),
    hintPassword: document.getElementById("hintPassword"),

    adminApp: document.getElementById("adminApp"),
    adminBrandInitial: document.getElementById("adminBrandInitial"),
    adminBrandName: document.getElementById("adminBrandName"),
    dbModeBadge: document.getElementById("dbModeBadge"),
    logoutBtn: document.getElementById("logoutBtn"),
    adminNav: document.getElementById("adminNav"),
    topKpiGrid: document.getElementById("topKpiGrid"),

    tabs: {
      agenda: document.getElementById("tab-agenda"),
      services: document.getElementById("tab-services"),
      blocks: document.getElementById("tab-blocks"),
      metrics: document.getElementById("tab-metrics"),
      settings: document.getElementById("tab-settings")
    },

    // Agenda
    agendaRangeSubtitle: document.getElementById("agendaRangeSubtitle"),
    agendaViewToggle: document.getElementById("agendaViewToggle"),
    agendaPrevBtn: document.getElementById("agendaPrevBtn"),
    agendaTodayBtn: document.getElementById("agendaTodayBtn"),
    agendaNextBtn: document.getElementById("agendaNextBtn"),
    agendaDatePicker: document.getElementById("agendaDatePicker"),
    agendaStatusFilter: document.getElementById("agendaStatusFilter"),
    agendaSearchInput: document.getElementById("agendaSearchInput"),
    agendaContent: document.getElementById("agendaContent"),

    // Servicios
    newServiceBtn: document.getElementById("newServiceBtn"),
    adminServicesGrid: document.getElementById("adminServicesGrid"),
    serviceModal: document.getElementById("serviceModal"),
    serviceModalTitle: document.getElementById("serviceModalTitle"),
    serviceForm: document.getElementById("serviceForm"),
    srvId: document.getElementById("srvId"),
    srvName: document.getElementById("srvName"),
    srvCategory: document.getElementById("srvCategory"),
    srvDuration: document.getElementById("srvDuration"),
    srvPrice: document.getElementById("srvPrice"),
    srvDescription: document.getElementById("srvDescription"),
    srvActive: document.getElementById("srvActive"),

    // Bloqueos
    topBlockBtn: document.getElementById("topBlockBtn"),
    agendaBlockBtn: document.getElementById("agendaBlockBtn"),
    blocksTabAddBtn: document.getElementById("blocksTabAddBtn"),
    blocksListContainer: document.getElementById("blocksListContainer"),
    blockModal: document.getElementById("blockModal"),
    blockForm: document.getElementById("blockForm"),
    blkDate: document.getElementById("blkDate"),
    blkFullDay: document.getElementById("blkFullDay"),
    blkTimeRow: document.getElementById("blkTimeRow"),
    blkStart: document.getElementById("blkStart"),
    blkEnd: document.getElementById("blkEnd"),
    blkReason: document.getElementById("blkReason"),

    // Turno manual
    openManualApptBtn: document.getElementById("openManualApptBtn"),
    manualApptModal: document.getElementById("manualApptModal"),
    manualApptForm: document.getElementById("manualApptForm"),
    manService: document.getElementById("manService"),
    manDate: document.getElementById("manDate"),
    manTime: document.getElementById("manTime"),
    manName: document.getElementById("manName"),
    manWhatsapp: document.getElementById("manWhatsapp"),
    manNotes: document.getElementById("manNotes"),

    // Detalle rápido turno
    apptDetailModal: document.getElementById("apptDetailModal"),
    apptDetailBody: document.getElementById("apptDetailBody"),

    // Métricas
    metricsPrevMonthBtn: document.getElementById("metricsPrevMonthBtn"),
    metricsNextMonthBtn: document.getElementById("metricsNextMonthBtn"),
    metricsMonthLabel: document.getElementById("metricsMonthLabel"),
    metricsKpiGrid: document.getElementById("metricsKpiGrid"),
    metricsByService: document.getElementById("metricsByService"),
    metricsByStatus: document.getElementById("metricsByStatus"),

    // Configuración
    settingsForm: document.getElementById("settingsForm"),
    setBusinessName: document.getElementById("setBusinessName"),
    setBusinessTagline: document.getElementById("setBusinessTagline"),
    setBusinessWhatsapp: document.getElementById("setBusinessWhatsapp"),
    setCurrencySymbol: document.getElementById("setCurrencySymbol"),
    setBusinessAddress: document.getElementById("setBusinessAddress"),
    setOpenTime: document.getElementById("setOpenTime"),
    setCloseTime: document.getElementById("setCloseTime"),
    setSlotInterval: document.getElementById("setSlotInterval"),
    resetDemoBtn: document.getElementById("resetDemoBtn"),

    toastContainer: document.getElementById("toastContainer")
  };

  function showToast(message, type) {
    const el = document.createElement("div");
    el.className = "toast" + (type ? ` toast-${type}` : "");
    el.textContent = message;
    els.toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s ease";
      setTimeout(() => el.remove(), 260);
    }, 3000);
  }

  function openModal(modalEl) {
    modalEl.classList.remove("hidden");
  }

  function closeModal(modalEl) {
    modalEl.classList.add("hidden");
  }

  // ---------------------------------------------------------------------------
  // Autenticación (Login privado)
  // ---------------------------------------------------------------------------
  function getAdminCredentials() {
    return (window.APP_CONFIG && window.APP_CONFIG.adminAuth) || {
      email: "admin@imperiobarberia.com",
      password: "admin1234"
    };
  }

  function checkSession() {
    const creds = getAdminCredentials();
    els.hintEmail.textContent = creds.email;
    els.hintPassword.textContent = creds.password;

    const saved = window.sessionStorage.getItem(AUTH_SESSION_KEY);
    state.authenticated = saved === "1";
    updateAuthView();
  }

  function updateAuthView() {
    els.loginScreen.classList.toggle("hidden", state.authenticated);
    els.adminApp.classList.toggle("hidden", !state.authenticated);
    if (state.authenticated) {
      renderAll();
    }
  }

  els.loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const creds = getAdminCredentials();
    const email = els.loginEmail.value.trim().toLowerCase();
    const pass = els.loginPassword.value;

    if (email === creds.email.toLowerCase() && pass === creds.password) {
      els.loginError.classList.add("hidden");
      window.sessionStorage.setItem(AUTH_SESSION_KEY, "1");
      state.authenticated = true;
      els.loginForm.reset();
      updateAuthView();
      showToast("Sesión iniciada correctamente.", "success");
    } else {
      els.loginError.textContent = "Usuario o contraseña incorrectos. Verificá tus credenciales.";
      els.loginError.classList.remove("hidden");
    }
  });

  els.logoutBtn.addEventListener("click", () => {
    window.sessionStorage.removeItem(AUTH_SESSION_KEY);
    state.authenticated = false;
    updateAuthView();
  });

  // ---------------------------------------------------------------------------
  // Navegación de pestañas y renderizado global
  // ---------------------------------------------------------------------------
  function switchTab(tabName) {
    state.activeTab = tabName;
    Object.keys(els.tabs).forEach((key) => {
      els.tabs[key].classList.toggle("hidden", key !== tabName);
    });
    Array.from(els.adminNav.querySelectorAll(".nav-tab")).forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.tab === tabName);
    });
    renderActiveTab(true);
  }

  function renderBranding() {
    const s = Store.getSettings();
    const name = s.businessName || "Imperio Barbería";
    const initial = name.trim().charAt(0).toUpperCase();
    document.title = `Panel Administrador · ${name}`;
    els.loginBrandInitial.textContent = initial;
    els.adminBrandInitial.textContent = initial;
    els.adminBrandName.textContent = name;
    els.dbModeBadge.textContent =
      Store.mode === "firestore"
        ? "Firebase Firestore · Sincronización en tiempo real"
        : Store.mode === "server"
        ? "Servidor en la nube · Sincronización en tiempo real"
        : "Modo local (localStorage) · Sincronización en vivo";
  }

  function renderTopKpis() {
    const now = new Date();
    const m = Store.getMonthlyMetrics(now.getFullYear(), now.getMonth());
    const todayAppts = Store.getAppointmentsByDate(U.todayISO()).filter((a) => a.status !== "Cancelado");

    els.topKpiGrid.innerHTML = `
      <div class="kpi-card">
        <span class="kpi-label">Ingresos del mes (${U.escapeHtml(U.MONTH_NAMES[m.monthIndex])})</span>
        <span class="kpi-value num">${U.escapeHtml(U.formatCurrency(m.totalActiveRevenue))}</span>
        <span class="kpi-sub num">Cobrado: ${U.escapeHtml(U.formatCurrency(m.realizedRevenue))} · Proyectado: ${U.escapeHtml(U.formatCurrency(m.projectedRevenue))}</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Turnos del mes</span>
        <span class="kpi-value num">${m.activeCount} <span style="font-size:0.9rem; font-weight:500; color:var(--ink-muted);">activos</span></span>
        <span class="kpi-sub num">${m.confirmedCount} confirmados · ${m.completedCount} completados · ${m.cancelledCount} cancelados</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Turnos de hoy</span>
        <span class="kpi-value num">${todayAppts.length}</span>
        <span class="kpi-sub">${U.escapeHtml(U.formatDateShort(U.todayISO()))} · ${Store.getBlockedSlotsByDate(U.todayISO()).length} bloqueo(s)</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Ticket promedio</span>
        <span class="kpi-value num">${U.escapeHtml(U.formatCurrency(m.averageTicket))}</span>
        <span class="kpi-sub num">${Store.getActiveServices().length} servicios activos en catálogo</span>
      </div>
    `;
  }

  function renderAll() {
    renderBranding();
    if (!state.authenticated) return;
    renderTopKpis();
    renderActiveTab();
  }

  function renderActiveTab(force) {
    if (state.activeTab === "agenda") renderAgenda();
    else if (state.activeTab === "services") renderServicesAdmin();
    else if (state.activeTab === "blocks") renderBlocksTab();
    else if (state.activeTab === "metrics") renderMetricsTab();
    else if (state.activeTab === "settings") renderSettingsTab(force);
  }

  // ---------------------------------------------------------------------------
  // TAB 1: AGENDA DIARIA Y SEMANAL
  // ---------------------------------------------------------------------------
  function getWeekDates(anchorISO) {
    const d = U.parseDateISO(anchorISO);
    const dayOfWeek = d.getDay(); // 0=Dom..6=Sáb
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diffToMonday);
    const days = [];
    for (let i = 0; i < 7; i++) {
      const cur = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      days.push(U.formatDateISO(cur));
    }
    return days;
  }

  function filterAppointments(list) {
    return list.filter((a) => {
      if (state.statusFilter !== "Todos" && a.status !== state.statusFilter) return false;
      if (state.searchQuery) {
        const q = state.searchQuery.toLowerCase();
        const hay = `${a.clientName} ${a.clientWhatsapp} ${a.serviceName} ${a.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function buildClientReminderUrl(appt) {
    const s = Store.getSettings();
    const phone = U.normalizePhone(appt.clientWhatsapp);
    const text = `Hola ${appt.clientName}! Te recordamos tu turno en ${s.businessName} para ${appt.serviceName} el ${U.formatDateHuman(appt.date)} a las ${appt.startTime} hs. ¡Te esperamos!`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  }

  function renderAgenda() {
    els.agendaDatePicker.value = state.selectedDate;
    Array.from(els.agendaViewToggle.querySelectorAll("button")).forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.view === state.agendaView);
    });

    if (state.agendaView === "daily") {
      renderDailyAgenda();
    } else {
      renderWeeklyAgenda();
    }
  }

  function renderDailyAgenda() {
    els.agendaRangeSubtitle.textContent = U.formatDateHuman(state.selectedDate);

    const appts = filterAppointments(Store.getAppointmentsByDate(state.selectedDate));
    const blocks = Store.getBlockedSlotsByDate(state.selectedDate);

    // Combinar turnos y bloqueos cronológicamente
    const timeline = [
      ...appts.map((a) => ({ kind: "appt", sortKey: U.timeToMinutes(a.startTime), data: a })),
      ...blocks.map((b) => ({ kind: "block", sortKey: b.fullDay ? -1 : U.timeToMinutes(b.startTime), data: b }))
    ].sort((x, y) => x.sortKey - y.sortKey);

    if (!timeline.length) {
      els.agendaContent.innerHTML = `
        <div class="empty-state">
          <strong>No hay turnos ni bloqueos para esta fecha</strong>
          <span>Podés registrar un turno manual o bloquear horarios con los botones superiores.</span>
        </div>`;
      return;
    }

    els.agendaContent.innerHTML = `
      <div class="agenda-list">
        ${timeline
          .map((item) => {
            if (item.kind === "block") {
              const b = item.data;
              return `
                <article class="agenda-item is-blocked">
                  <div class="agenda-time num">
                    <strong>${b.fullDay ? "Día completo" : `${b.startTime}`}</strong>
                    <span>${b.fullDay ? "Agenda cerrada" : `hasta ${b.endTime}`}</span>
                  </div>
                  <div class="agenda-info">
                    <div class="agenda-client-row">
                      <span class="badge badge-bloqueado">Bloqueo manual</span>
                      <span class="agenda-client">${U.escapeHtml(b.reason)}</span>
                    </div>
                    <div class="agenda-service">No disponible para reservas en la vista cliente.</div>
                  </div>
                  <div class="agenda-controls">
                    <button type="button" class="btn btn-outline btn-sm" data-remove-block="${U.escapeHtml(b.id)}">
                      Desbloquear
                    </button>
                  </div>
                </article>`;
            }

            const a = item.data;
            const badgeClass = `badge-${a.status.toLowerCase()}`;
            return `
              <article class="agenda-item ${a.status === "Cancelado" ? "is-cancelled" : ""}">
                <div class="agenda-time num">
                  <strong>${a.startTime}</strong>
                  <span>a ${a.endTime} · ${U.escapeHtml(U.formatDuration(a.duration))}</span>
                </div>
                <div class="agenda-info">
                  <div class="agenda-client-row">
                    <span class="agenda-client">${U.escapeHtml(a.clientName)}</span>
                    <span class="badge ${badgeClass}">${U.escapeHtml(a.status)}</span>
                    <span class="num" style="font-size:0.75rem; color:var(--ink-muted);">#${U.escapeHtml(a.id)}</span>
                  </div>
                  <div class="agenda-service">${U.escapeHtml(a.serviceName)} · <strong class="num">${U.escapeHtml(U.formatCurrency(a.price))}</strong></div>
                  <div class="agenda-meta num">
                    <span>WhatsApp: ${U.escapeHtml(a.clientWhatsappDisplay || a.clientWhatsapp)}</span>
                    ${a.notes ? `<span>Nota: ${U.escapeHtml(a.notes)}</span>` : ""}
                  </div>
                </div>
                <div class="agenda-controls">
                  <select class="status-select" data-appt-status="${U.escapeHtml(a.id)}" aria-label="Cambiar estado de ${U.escapeHtml(a.clientName)}">
                    <option value="Confirmado" ${a.status === "Confirmado" ? "selected" : ""}>Confirmado</option>
                    <option value="Completado" ${a.status === "Completado" ? "selected" : ""}>Completado</option>
                    <option value="Cancelado" ${a.status === "Cancelado" ? "selected" : ""}>Cancelado</option>
                  </select>
                  <a href="${buildClientReminderUrl(a)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" title="Enviar mensaje por WhatsApp">
                    WhatsApp
                  </a>
                  <button type="button" class="btn btn-ghost btn-sm" data-delete-appt="${U.escapeHtml(a.id)}" title="Eliminar turno">
                    Eliminar
                  </button>
                </div>
              </article>`;
          })
          .join("")}
      </div>`;
  }

  function renderWeeklyAgenda() {
    const weekDates = getWeekDates(state.selectedDate);
    const today = U.todayISO();
    els.agendaRangeSubtitle.textContent = `Semana del ${U.formatDateShort(weekDates[0])} al ${U.formatDateShort(weekDates[6])}`;

    els.agendaContent.innerHTML = `
      <div class="week-grid">
        ${weekDates
          .map((dateISO) => {
            const d = U.parseDateISO(dateISO);
            const appts = filterAppointments(Store.getAppointmentsByDate(dateISO));
            const blocks = Store.getBlockedSlotsByDate(dateISO);
            const isClosed = Store.isDateClosed(dateISO);

            const itemsHtml = [
              ...blocks.map((b) => `
                <button type="button" class="week-chip status-Bloqueado" data-week-block="${U.escapeHtml(b.id)}">
                  <span class="week-chip-time num">${b.fullDay ? "Todo el día" : `${b.startTime}–${b.endTime}`}</span>
                  <span class="week-chip-name">Bloqueado</span>
                  <span class="week-chip-sub">${U.escapeHtml(b.reason)}</span>
                </button>`),
              ...appts.map((a) => `
                <button type="button" class="week-chip status-${U.escapeHtml(a.status)}" data-week-appt="${U.escapeHtml(a.id)}">
                  <span class="week-chip-time num">${a.startTime} · ${U.escapeHtml(a.status)}</span>
                  <span class="week-chip-name">${U.escapeHtml(a.clientName)}</span>
                  <span class="week-chip-sub">${U.escapeHtml(a.serviceName)}</span>
                </button>`)
            ].join("");

            return `
              <div class="week-col ${dateISO === today ? "is-today" : ""}">
                <div class="week-col-header" data-jump-date="${dateISO}" title="Ver vista diaria de esta fecha">
                  <div>
                    <div class="week-col-day">${U.DAY_NAMES_SHORT[d.getDay()]}</div>
                    <div class="week-col-date num">${d.getDate()}</div>
                  </div>
                  <span class="num" style="font-size:0.74rem; color:var(--ink-muted);">${appts.filter((a) => a.status !== "Cancelado").length} t.</span>
                </div>
                <div class="week-col-body">
                  ${
                    itemsHtml ||
                    `<div style="font-size:0.76rem; color:var(--ink-muted); text-align:center; padding:18px 6px;">
                      ${isClosed ? "Cerrado" : "Sin turnos"}
                    </div>`
                  }
                </div>
              </div>`;
          })
          .join("")}
      </div>`;
  }

  function openAppointmentDetailModal(apptId) {
    const a = Store.getState().appointments.find((item) => item.id === apptId);
    if (!a) return;

    els.apptDetailBody.innerHTML = `
      <div class="summary-ticket">
        <div class="summary-row"><span class="label">Código</span><span class="value num">#${U.escapeHtml(a.id)}</span></div>
        <div class="summary-row"><span class="label">Clienta</span><span class="value">${U.escapeHtml(a.clientName)}</span></div>
        <div class="summary-row"><span class="label">WhatsApp</span><span class="value num">${U.escapeHtml(a.clientWhatsappDisplay || a.clientWhatsapp)}</span></div>
        <div class="summary-row"><span class="label">Servicio</span><span class="value">${U.escapeHtml(a.serviceName)}</span></div>
        <div class="summary-row"><span class="label">Fecha</span><span class="value">${U.escapeHtml(U.formatDateHuman(a.date))}</span></div>
        <div class="summary-row"><span class="label">Horario</span><span class="value num">${a.startTime} a ${a.endTime} hs</span></div>
        <div class="summary-row"><span class="label">Valor</span><span class="value num">${U.escapeHtml(U.formatCurrency(a.price))}</span></div>
        ${a.notes ? `<div class="summary-row"><span class="label">Nota</span><span class="value">${U.escapeHtml(a.notes)}</span></div>` : ""}
      </div>

      <div class="form-group" style="margin-bottom:14px;">
        <label class="form-label" for="detailStatusSelect">Cambiar estado del turno</label>
        <select class="form-select" id="detailStatusSelect">
          <option value="Confirmado" ${a.status === "Confirmado" ? "selected" : ""}>Confirmado</option>
          <option value="Completado" ${a.status === "Completado" ? "selected" : ""}>Completado</option>
          <option value="Cancelado" ${a.status === "Cancelado" ? "selected" : ""}>Cancelado</option>
        </select>
      </div>

      <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:space-between;">
        <a href="${buildClientReminderUrl(a)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm">WhatsApp</a>
        <div style="display:flex; gap:8px;">
          <button type="button" class="btn btn-danger-soft btn-sm" id="detailDeleteBtn">Eliminar</button>
          <button type="button" class="btn btn-primary btn-sm" id="detailSaveStatusBtn">Guardar estado</button>
        </div>
      </div>
    `;

    document.getElementById("detailSaveStatusBtn").addEventListener("click", async () => {
      const nextStatus = document.getElementById("detailStatusSelect").value;
      await Store.updateAppointmentStatus(a.id, nextStatus);
      closeModal(els.apptDetailModal);
      showToast(`Estado actualizado a ${nextStatus}.`, "success");
    });

    document.getElementById("detailDeleteBtn").addEventListener("click", async () => {
      if (!window.confirm(`¿Eliminar definitivamente el turno de ${a.clientName}?`)) return;
      await Store.deleteAppointment(a.id);
      closeModal(els.apptDetailModal);
      showToast("Turno eliminado.");
    });

    openModal(els.apptDetailModal);
  }

  // ---------------------------------------------------------------------------
  // TAB 2: CRUD DE SERVICIOS
  // ---------------------------------------------------------------------------
  function renderServicesAdmin() {
    const services = Store.getAllServices();
    if (!services.length) {
      els.adminServicesGrid.innerHTML = `
        <div class="empty-state" style="grid-column:1 / -1;">
          <strong>Todavía no creaste servicios</strong>
          <span>Agregá tu primer tratamiento con el botón "+ Nuevo servicio".</span>
        </div>`;
      return;
    }

    els.adminServicesGrid.innerHTML = services
      .map((s) => `
        <article class="admin-service-card ${s.active === false ? "is-inactive" : ""}">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:6px;">
              <div>
                <span style="font-size:0.72rem; text-transform:uppercase; letter-spacing:0.06em; color:var(--accent); font-weight:600;">${U.escapeHtml(s.category || "Estética")}</span>
                <h3 style="font-size:1.02rem; margin-top:2px;">${U.escapeHtml(s.name)}</h3>
              </div>
              <span class="badge ${s.active === false ? "badge-cancelado" : "badge-confirmado"}">
                ${s.active === false ? "Pausado" : "Activo"}
              </span>
            </div>
            ${s.description ? `<p style="font-size:0.82rem; color:var(--ink-secondary); margin-bottom:10px;">${U.escapeHtml(s.description)}</p>` : ""}
            <div style="display:flex; gap:12px; font-size:0.88rem;" class="num">
              <span><strong>${U.escapeHtml(U.formatCurrency(s.price))}</strong></span>
              <span style="color:var(--ink-muted);">·</span>
              <span style="color:var(--ink-secondary);">${U.escapeHtml(U.formatDuration(s.duration))}</span>
            </div>
          </div>
          <div class="admin-service-footer">
            <button type="button" class="btn btn-outline btn-sm" data-edit-service="${U.escapeHtml(s.id)}">Editar</button>
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn btn-ghost btn-sm" data-toggle-service="${U.escapeHtml(s.id)}">
                ${s.active === false ? "Activar" : "Pausar"}
              </button>
              <button type="button" class="btn btn-danger-soft btn-sm" data-delete-service="${U.escapeHtml(s.id)}">
                Eliminar
              </button>
            </div>
          </div>
        </article>`)
      .join("");
  }

  function openServiceModal(serviceId) {
    els.serviceForm.reset();
    if (serviceId) {
      const s = Store.getServiceById(serviceId);
      if (!s) return;
      els.serviceModalTitle.textContent = "Editar servicio";
      els.srvId.value = s.id;
      els.srvName.value = s.name;
      els.srvCategory.value = s.category || "";
      els.srvDuration.value = s.duration;
      els.srvPrice.value = s.price;
      els.srvDescription.value = s.description || "";
      els.srvActive.checked = s.active !== false;
    } else {
      els.serviceModalTitle.textContent = "Nuevo servicio";
      els.srvId.value = "";
      els.srvDuration.value = 60;
      els.srvActive.checked = true;
    }
    openModal(els.serviceModal);
  }

  // ---------------------------------------------------------------------------
  // TAB 3: BLOQUEOS MANUALES
  // ---------------------------------------------------------------------------
  function openBlockModal(defaultDate) {
    els.blockForm.reset();
    els.blkDate.value = defaultDate || state.selectedDate || U.todayISO();
    els.blkStart.value = "13:00";
    els.blkEnd.value = "14:00";
    els.blkFullDay.checked = false;
    els.blkTimeRow.classList.remove("hidden");
    openModal(els.blockModal);
  }

  function renderBlocksTab() {
    const blocks = [...Store.getState().blockedSlots].sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return U.timeToMinutes(a.startTime) - U.timeToMinutes(b.startTime);
    });

    if (!blocks.length) {
      els.blocksListContainer.innerHTML = `
        <div class="empty-state">
          <strong>No hay horarios bloqueados actualmente</strong>
          <span>Podés bloquear franjas horarias o días completos en cualquier momento.</span>
        </div>`;
      return;
    }

    els.blocksListContainer.innerHTML = blocks
      .map((b) => `
        <article class="agenda-item is-blocked">
          <div class="agenda-time num">
            <strong>${U.escapeHtml(U.formatDateShort(b.date))}</strong>
            <span>${b.fullDay ? "Día completo" : `${b.startTime} a ${b.endTime}`}</span>
          </div>
          <div class="agenda-info">
            <div class="agenda-client-row">
              <span class="badge badge-bloqueado">${b.fullDay ? "Día cerrado" : "Franja bloqueada"}</span>
              <span class="agenda-client">${U.escapeHtml(b.reason)}</span>
            </div>
            <div class="agenda-service">${U.escapeHtml(U.formatDateHuman(b.date))}</div>
          </div>
          <div class="agenda-controls">
            <button type="button" class="btn btn-outline btn-sm" data-remove-block="${U.escapeHtml(b.id)}">
              Desbloquear
            </button>
          </div>
        </article>`)
      .join("");
  }

  // ---------------------------------------------------------------------------
  // TAB 4: MÉTRICAS DEL MES
  // ---------------------------------------------------------------------------
  function renderMetricsTab() {
    const m = Store.getMonthlyMetrics(state.metricsYear, state.metricsMonth);
    els.metricsMonthLabel.textContent = m.monthLabel;

    const completionRate =
      m.activeCount > 0 ? Math.round((m.completedCount / m.activeCount) * 100) : 0;

    els.metricsKpiGrid.innerHTML = `
      <div class="kpi-card">
        <span class="kpi-label">Ingresos cobrados (Completados)</span>
        <span class="kpi-value num">${U.escapeHtml(U.formatCurrency(m.realizedRevenue))}</span>
        <span class="kpi-sub num">${m.completedCount} turno(s) completado(s)</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Ingresos proyectados (Confirmados)</span>
        <span class="kpi-value num">${U.escapeHtml(U.formatCurrency(m.projectedRevenue))}</span>
        <span class="kpi-sub num">${m.confirmedCount} turno(s) por atender</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Total facturación estimada</span>
        <span class="kpi-value num">${U.escapeHtml(U.formatCurrency(m.totalActiveRevenue))}</span>
        <span class="kpi-sub num">Ticket promedio: ${U.escapeHtml(U.formatCurrency(m.averageTicket))}</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Volumen de turnos</span>
        <span class="kpi-value num">${m.totalCount}</span>
        <span class="kpi-sub num">${completionRate}% completados · ${m.cancelledCount} cancelado(s)</span>
      </div>
    `;

    if (!m.byService.length) {
      els.metricsByService.innerHTML = `<div class="empty-state"><strong>Sin datos en ${U.escapeHtml(m.monthLabel)}</strong><span>Todavía no hay turnos activos registrados este mes.</span></div>`;
    } else {
      const maxRev = Math.max(...m.byService.map((x) => x.revenue), 1);
      els.metricsByService.innerHTML = m.byService
        .map((item) => {
          const pct = Math.max(4, Math.round((item.revenue / maxRev) * 100));
          return `
            <div class="bar-row">
              <div class="bar-row-top">
                <span><strong>${U.escapeHtml(item.name)}</strong> <span class="num" style="color:var(--ink-muted);">(${item.count})</span></span>
                <span class="num"><strong>${U.escapeHtml(U.formatCurrency(item.revenue))}</strong></span>
              </div>
              <div class="bar-track"><div class="bar-fill" style="width:${pct}%;"></div></div>
            </div>`;
        })
        .join("");
    }

    const total = Math.max(m.totalCount, 1);
    const statuses = [
      { label: "Confirmados", count: m.confirmedCount, color: "var(--status-confirmed-text)" },
      { label: "Completados", count: m.completedCount, color: "var(--status-completed-text)" },
      { label: "Cancelados", count: m.cancelledCount, color: "var(--status-cancelled-text)" }
    ];

    els.metricsByStatus.innerHTML = statuses
      .map((st) => {
        const pct = m.totalCount > 0 ? Math.round((st.count / total) * 100) : 0;
        return `
          <div class="bar-row">
            <div class="bar-row-top">
              <span>${st.label}</span>
              <span class="num"><strong>${st.count}</strong> (${pct}%)</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${pct}%; background:${st.color};"></div>
            </div>
          </div>`;
      })
      .join("");
  }

  // ---------------------------------------------------------------------------
  // TAB 5: CONFIGURACIÓN
  // ---------------------------------------------------------------------------
  function renderSettingsTab(force) {
    if (!force && els.settingsForm.contains(document.activeElement)) return;
    const s = Store.getSettings();
    els.setBusinessName.value = s.businessName || "";
    els.setBusinessTagline.value = s.businessTagline || "";
    els.setBusinessWhatsapp.value = s.businessWhatsapp || "";
    els.setCurrencySymbol.value = s.currencySymbol || "$";
    els.setBusinessAddress.value = s.businessAddress || "";
    els.setOpenTime.value = s.openTime || "09:00";
    els.setCloseTime.value = s.closeTime || "20:00";
    els.setSlotInterval.value = String(s.slotInterval || 30);
  }

  // ---------------------------------------------------------------------------
  // Turno manual
  // ---------------------------------------------------------------------------
  function openManualApptModal() {
    const services = Store.getAllServices();
    if (!services.length) {
      showToast("Primero creá al menos un servicio.", "error");
      return;
    }
    els.manualApptForm.reset();
    els.manService.innerHTML = services
      .map(
        (s) =>
          `<option value="${U.escapeHtml(s.id)}">${U.escapeHtml(s.name)} (${U.formatDuration(s.duration)} · ${U.formatCurrency(s.price)})</option>`
      )
      .join("");
    els.manDate.value = state.selectedDate || U.todayISO();
    els.manTime.value = "10:00";
    openModal(els.manualApptModal);
  }

  // ---------------------------------------------------------------------------
  // Event Listeners
  // ---------------------------------------------------------------------------
  els.adminNav.addEventListener("click", (e) => {
    const btn = e.target.closest(".nav-tab");
    if (!btn) return;
    switchTab(btn.dataset.tab);
  });

  // Cerrar modales
  document.addEventListener("click", (e) => {
    const closeBtn = e.target.closest("[data-close-modal]");
    if (closeBtn) {
      const target = document.getElementById(closeBtn.dataset.closeModal);
      if (target) closeModal(target);
    }
    if (e.target.classList.contains("modal-backdrop")) {
      closeModal(e.target);
    }
  });

  // Agenda controles
  els.agendaViewToggle.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-view]");
    if (!btn) return;
    state.agendaView = btn.dataset.view;
    renderAgenda();
  });

  els.agendaPrevBtn.addEventListener("click", () => {
    state.selectedDate = U.addDaysISO(state.selectedDate, state.agendaView === "weekly" ? -7 : -1);
    renderAgenda();
  });

  els.agendaNextBtn.addEventListener("click", () => {
    state.selectedDate = U.addDaysISO(state.selectedDate, state.agendaView === "weekly" ? 7 : 1);
    renderAgenda();
  });

  els.agendaTodayBtn.addEventListener("click", () => {
    state.selectedDate = U.todayISO();
    renderAgenda();
  });

  els.agendaDatePicker.addEventListener("change", (e) => {
    if (e.target.value) {
      state.selectedDate = e.target.value;
      renderAgenda();
    }
  });

  els.agendaStatusFilter.addEventListener("change", (e) => {
    state.statusFilter = e.target.value;
    renderAgenda();
  });

  els.agendaSearchInput.addEventListener("input", (e) => {
    state.searchQuery = e.target.value.trim();
    renderAgenda();
  });

  // Acciones dentro de Agenda (delegación)
  els.agendaContent.addEventListener("change", async (e) => {
    const select = e.target.closest("select[data-appt-status]");
    if (!select) return;
    const id = select.dataset.apptStatus;
    const status = select.value;
    await Store.updateAppointmentStatus(id, status);
    showToast(`Turno actualizado a "${status}".`, "success");
  });

  els.agendaContent.addEventListener("click", async (e) => {
    const removeBlk = e.target.closest("[data-remove-block]");
    if (removeBlk) {
      await Store.removeBlockedSlot(removeBlk.dataset.removeBlock);
      showToast("Horario desbloqueado. Ya está disponible en la vista cliente.", "success");
      return;
    }

    const delAppt = e.target.closest("[data-delete-appt]");
    if (delAppt) {
      if (!window.confirm("¿Eliminar este turno permanentemente?")) return;
      await Store.deleteAppointment(delAppt.dataset.deleteAppt);
      showToast("Turno eliminado.");
      return;
    }

    const jumpDate = e.target.closest("[data-jump-date]");
    if (jumpDate) {
      state.selectedDate = jumpDate.dataset.jumpDate;
      state.agendaView = "daily";
      renderAgenda();
      return;
    }

    const weekAppt = e.target.closest("[data-week-appt]");
    if (weekAppt) {
      openAppointmentDetailModal(weekAppt.dataset.weekAppt);
      return;
    }

    const weekBlk = e.target.closest("[data-week-block]");
    if (weekBlk) {
      if (window.confirm("¿Querés desbloquear este horario?")) {
        await Store.removeBlockedSlot(weekBlk.dataset.weekBlock);
        showToast("Horario desbloqueado.", "success");
      }
    }
  });

  // Servicios CRUD
  els.newServiceBtn.addEventListener("click", () => openServiceModal(null));

  els.adminServicesGrid.addEventListener("click", async (e) => {
    const editBtn = e.target.closest("[data-edit-service]");
    if (editBtn) {
      openServiceModal(editBtn.dataset.editService);
      return;
    }

    const toggleBtn = e.target.closest("[data-toggle-service]");
    if (toggleBtn) {
      const updated = await Store.toggleServiceActive(toggleBtn.dataset.toggleService);
      if (updated) {
        showToast(updated.active ? "Servicio activado en vista cliente." : "Servicio pausado en vista cliente.");
      }
      return;
    }

    const delBtn = e.target.closest("[data-delete-service]");
    if (delBtn) {
      const s = Store.getServiceById(delBtn.dataset.deleteService);
      if (!s) return;
      if (!window.confirm(`¿Eliminar el servicio "${s.name}"?`)) return;
      await Store.deleteService(s.id);
      showToast("Servicio eliminado.");
    }
  });

  els.serviceForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await Store.saveService({
        id: els.srvId.value || undefined,
        name: els.srvName.value,
        category: els.srvCategory.value || "Barbería",
        duration: Number(els.srvDuration.value),
        price: Number(els.srvPrice.value),
        description: els.srvDescription.value,
        active: els.srvActive.checked
      });
      closeModal(els.serviceModal);
      showToast("Servicio guardado y sincronizado con la vista cliente.", "success");
    } catch (err) {
      showToast(err.message || "Error al guardar el servicio.", "error");
    }
  });

  // Bloqueos manuales
  els.topBlockBtn.addEventListener("click", () => openBlockModal(state.selectedDate));
  els.agendaBlockBtn.addEventListener("click", () => openBlockModal(state.selectedDate));
  els.blocksTabAddBtn.addEventListener("click", () => openBlockModal(U.todayISO()));

  els.blkFullDay.addEventListener("change", () => {
    els.blkTimeRow.classList.toggle("hidden", els.blkFullDay.checked);
  });

  els.blockForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await Store.addBlockedSlot({
        date: els.blkDate.value,
        fullDay: els.blkFullDay.checked,
        startTime: els.blkStart.value,
        endTime: els.blkEnd.value,
        reason: els.blkReason.value
      });
      closeModal(els.blockModal);
      showToast("Horario bloqueado y reflejado al instante en vista cliente.", "success");
    } catch (err) {
      showToast(err.message || "No se pudo crear el bloqueo.", "error");
    }
  });

  els.blocksListContainer.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-remove-block]");
    if (!btn) return;
    await Store.removeBlockedSlot(btn.dataset.removeBlock);
    showToast("Horario desbloqueado.", "success");
  });

  // Turno manual
  els.openManualApptBtn.addEventListener("click", openManualApptModal);

  els.manualApptForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await Store.createAppointment({
        serviceId: els.manService.value,
        date: els.manDate.value,
        startTime: els.manTime.value,
        clientName: els.manName.value,
        clientWhatsapp: els.manWhatsapp.value,
        notes: els.manNotes.value,
        skipAvailabilityCheck: true
      });
      closeModal(els.manualApptModal);
      showToast("Turno registrado correctamente.", "success");
    } catch (err) {
      showToast(err.message || "No se pudo guardar el turno.", "error");
    }
  });

  // Métricas navegación de mes
  els.metricsPrevMonthBtn.addEventListener("click", () => {
    state.metricsMonth -= 1;
    if (state.metricsMonth < 0) {
      state.metricsMonth = 11;
      state.metricsYear -= 1;
    }
    renderMetricsTab();
  });

  els.metricsNextMonthBtn.addEventListener("click", () => {
    state.metricsMonth += 1;
    if (state.metricsMonth > 11) {
      state.metricsMonth = 0;
      state.metricsYear += 1;
    }
    renderMetricsTab();
  });

  // Configuración
  els.settingsForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (U.timeToMinutes(els.setCloseTime.value) <= U.timeToMinutes(els.setOpenTime.value)) {
      showToast("La hora de cierre debe ser posterior a la apertura.", "error");
      return;
    }
    await Store.saveSettings({
      businessName: els.setBusinessName.value.trim() || "Imperio Barbería",
      businessTagline: els.setBusinessTagline.value.trim(),
      businessWhatsapp: U.normalizePhone(els.setBusinessWhatsapp.value),
      currencySymbol: els.setCurrencySymbol.value.trim() || "$",
      businessAddress: els.setBusinessAddress.value.trim(),
      openTime: els.setOpenTime.value,
      closeTime: els.setCloseTime.value,
      slotInterval: Number(els.setSlotInterval.value) || 30
    });
    showToast("Configuración guardada y aplicada en la vista cliente.", "success");
  });

  els.resetDemoBtn.addEventListener("click", async () => {
    if (!window.confirm("¿Restaurar servicios, turnos y bloqueos de ejemplo?")) return;
    try {
      await Store.resetDemoData();
      showToast("Datos demo restaurados.", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  // ---------------------------------------------------------------------------
  // Inicialización y suscripción en tiempo real
  // ---------------------------------------------------------------------------
  Store.subscribe(() => {
    renderAll();
  });

  Store.init().then(() => {
    checkSession();
  });
})();
