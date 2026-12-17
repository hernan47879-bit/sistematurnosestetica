/**
 * Controlador de la Vista Cliente (index.html).
 * Sincronizado en tiempo real con EsteticaStore (localStorage / Firestore).
 */
(function () {
  "use strict";

  const Store = window.EsteticaStore;
  const U = window.EsteticaUtils;

  const state = {
    step: 1,
    activeCategory: "Todos",
    selectedServiceId: null,
    calendarYear: new Date().getFullYear(),
    calendarMonth: new Date().getMonth(),
    selectedDate: null,
    selectedTime: null,
    confirmedAppointment: null
  };

  // Referencias DOM
  const els = {
    brandInitial: document.getElementById("brandInitial"),
    businessName: document.getElementById("businessName"),
    businessTagline: document.getElementById("businessTagline"),
    businessAddress: document.getElementById("businessAddress"),
    footerCopyright: document.getElementById("footerCopyright"),
    syncBadge: document.getElementById("syncBadge"),

    stepper: document.getElementById("stepper"),
    stepPills: Array.from(document.querySelectorAll(".step-pill")),
    steps: {
      1: document.getElementById("step1"),
      2: document.getElementById("step2"),
      3: document.getElementById("step3"),
      4: document.getElementById("step4")
    },

    categoryPills: document.getElementById("categoryPills"),
    serviceList: document.getElementById("serviceList"),

    step2Summary: document.getElementById("step2Summary"),
    prevMonthBtn: document.getElementById("prevMonthBtn"),
    nextMonthBtn: document.getElementById("nextMonthBtn"),
    calendarMonthLabel: document.getElementById("calendarMonthLabel"),
    calendarGrid: document.getElementById("calendarGrid"),
    selectedDateLabel: document.getElementById("selectedDateLabel"),
    slotsCountLabel: document.getElementById("slotsCountLabel"),
    slotsContainer: document.getElementById("slotsContainer"),
    backToStep1Btn: document.getElementById("backToStep1Btn"),
    toStep3Btn: document.getElementById("toStep3Btn"),

    step3Summary: document.getElementById("step3Summary"),
    bookingForm: document.getElementById("bookingForm"),
    clientName: document.getElementById("clientName"),
    clientWhatsapp: document.getElementById("clientWhatsapp"),
    clientNotes: document.getElementById("clientNotes"),
    backToStep2Btn: document.getElementById("backToStep2Btn"),
    confirmBookingBtn: document.getElementById("confirmBookingBtn"),

    confirmCode: document.getElementById("confirmCode"),
    confirmSummary: document.getElementById("confirmSummary"),
    whatsappShareBtn: document.getElementById("whatsappShareBtn"),
    copySummaryBtn: document.getElementById("copySummaryBtn"),
    newBookingBtn: document.getElementById("newBookingBtn"),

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
    }, 3200);
  }

  function getSelectedService() {
    if (!state.selectedServiceId) return null;
    const srv = Store.getServiceById(state.selectedServiceId);
    if (!srv || srv.active === false) return null;
    return srv;
  }

  function findFirstAvailableDate(duration) {
    let cursor = U.todayISO();
    for (let i = 0; i < 45; i++) {
      const summary = Store.getDayAvailabilitySummary(cursor, duration);
      if (summary.status === "open") {
        return cursor;
      }
      cursor = U.addDaysISO(cursor, 1);
    }
    return U.todayISO();
  }

  // ---------------------------------------------------------------------------
  // Renderizado general + sincronización en vivo
  // ---------------------------------------------------------------------------
  function renderBranding() {
    const s = Store.getSettings();
    const name = s.businessName || "Élan Estética";
    document.title = `Reservar Turno · ${name}`;
    els.brandInitial.textContent = name.trim().charAt(0).toUpperCase();
    els.businessName.textContent = name;
    els.businessTagline.textContent = s.businessTagline || "Estudio de Estética & Bienestar";
    els.businessAddress.textContent = s.businessAddress || "";
    els.footerCopyright.textContent = `© ${new Date().getFullYear()} ${name} · Turnos Online`;

    const modeLabel =
      Store.mode === "firestore"
        ? "Conectado a Firebase Firestore en tiempo real"
        : "Disponibilidad sincronizada en tiempo real";
    els.syncBadge.innerHTML = `<span class="sync-dot"></span><span>${U.escapeHtml(modeLabel)}</span>`;
  }

  function goToStep(stepNum) {
    state.step = stepNum;
    Object.keys(els.steps).forEach((key) => {
      els.steps[key].classList.toggle("hidden", Number(key) !== stepNum);
    });

    els.stepper.classList.toggle("hidden", stepNum === 4);

    els.stepPills.forEach((pill) => {
      const n = Number(pill.dataset.step);
      pill.classList.toggle("is-active", n === stepNum);
      pill.classList.toggle("is-done", n < stepNum);

      if (n === 1) {
        pill.disabled = false;
      } else if (n === 2) {
        pill.disabled = !getSelectedService();
      } else if (n === 3) {
        pill.disabled = !(getSelectedService() && state.selectedDate && state.selectedTime);
      }
    });

    renderCurrentStep();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderCurrentStep() {
    if (state.step === 1) {
      renderServices();
    } else if (state.step === 2) {
      renderStep2();
    } else if (state.step === 3) {
      renderStep3();
    } else if (state.step === 4) {
      renderStep4();
    }
  }

  // ---------------------------------------------------------------------------
  // PASO 1: Servicios
  // ---------------------------------------------------------------------------
  function renderServices() {
    const services = Store.getActiveServices();
    const categories = ["Todos", ...Array.from(new Set(services.map((s) => s.category || "Estética")))];

    if (!categories.includes(state.activeCategory)) {
      state.activeCategory = "Todos";
    }

    els.categoryPills.innerHTML = categories
      .map(
        (cat) => `
        <button type="button" class="cat-pill ${cat === state.activeCategory ? "is-active" : ""}" data-category="${U.escapeHtml(cat)}">
          ${U.escapeHtml(cat)}
        </button>`
      )
      .join("");

    const filtered =
      state.activeCategory === "Todos"
        ? services
        : services.filter((s) => (s.category || "Estética") === state.activeCategory);

    if (!filtered.length) {
      els.serviceList.innerHTML = `
        <div class="empty-state">
          <strong>No hay servicios disponibles por el momento</strong>
          <span>Consultanos por WhatsApp o volvé a intentar más tarde.</span>
        </div>`;
      return;
    }

    els.serviceList.innerHTML = filtered
      .map((srv) => {
        const selected = srv.id === state.selectedServiceId;
        return `
          <button type="button" class="service-card ${selected ? "is-selected" : ""}" data-service-id="${U.escapeHtml(srv.id)}">
            <div class="service-card-top">
              <span class="service-name">${U.escapeHtml(srv.name)}</span>
              <span class="service-price num">${U.escapeHtml(U.formatCurrency(srv.price))}</span>
            </div>
            ${srv.description ? `<p class="service-desc">${U.escapeHtml(srv.description)}</p>` : ""}
            <div class="service-meta">
              <span class="service-tag num">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                ${U.escapeHtml(U.formatDuration(srv.duration))}
              </span>
              <span style="font-size:0.78rem; font-weight:600; color:var(--accent);">Elegir →</span>
            </div>
          </button>`;
      })
      .join("");
  }

  // ---------------------------------------------------------------------------
  // PASO 2: Calendario y horarios disponibles
  // ---------------------------------------------------------------------------
  function renderStep2() {
    const srv = getSelectedService();
    if (!srv) {
      goToStep(1);
      return;
    }

    els.step2Summary.innerHTML = `
      <div>
        <div class="selected-strip-title">${U.escapeHtml(srv.name)}</div>
        <div class="selected-strip-sub num">${U.escapeHtml(U.formatDuration(srv.duration))} · ${U.escapeHtml(U.formatCurrency(srv.price))}</div>
      </div>
      <button type="button" class="btn btn-outline btn-sm" id="changeServiceBtn">Cambiar</button>
    `;

    document.getElementById("changeServiceBtn").addEventListener("click", () => goToStep(1));

    if (!state.selectedDate) {
      const firstDate = findFirstAvailableDate(srv.duration);
      state.selectedDate = firstDate;
      const d = U.parseDateISO(firstDate);
      state.calendarYear = d.getFullYear();
      state.calendarMonth = d.getMonth();
    }

    renderCalendar(srv);
    renderSlots(srv);
  }

  function renderCalendar(srv) {
    const year = state.calendarYear;
    const month = state.calendarMonth;
    els.calendarMonthLabel.textContent = `${U.MONTH_NAMES[month]} ${year}`;

    const today = U.todayISO();
    const todayDate = U.parseDateISO(today);
    const isCurrentOrPastMonth =
      year < todayDate.getFullYear() ||
      (year === todayDate.getFullYear() && month <= todayDate.getMonth());
    els.prevMonthBtn.disabled = isCurrentOrPastMonth;

    const firstDayOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // Lunes = 0 ... Domingo = 6
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;

    let html = "";
    for (let i = 0; i < startOffset; i++) {
      html += `<span></span>`;
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateISO = `${year}-${U.pad(month + 1)}-${U.pad(day)}`;
      const summary = Store.getDayAvailabilitySummary(dateISO, srv.duration);
      const isSelected = dateISO === state.selectedDate;
      const isToday = dateISO === today;
      const isDisabled = summary.status === "past" || summary.status === "closed" || summary.status === "blocked";

      const classes = ["cal-day", "num"];
      if (isToday) classes.push("is-today");
      if (isSelected) classes.push("is-selected");
      if (summary.status === "blocked") classes.push("is-blocked");

      html += `
        <button
          type="button"
          class="${classes.join(" ")}"
          data-date="${dateISO}"
          ${isDisabled ? "disabled" : ""}
          aria-label="${U.escapeHtml(U.formatDateHuman(dateISO))}"
        >
          <span>${day}</span>
          ${summary.status === "open" ? `<span class="cal-dot"></span>` : ""}
        </button>`;
    }

    els.calendarGrid.innerHTML = html;
  }

  function renderSlots(srv) {
    if (!state.selectedDate) {
      els.selectedDateLabel.textContent = "Seleccioná una fecha";
      els.slotsCountLabel.textContent = "";
      els.slotsContainer.innerHTML = "";
      els.toStep3Btn.disabled = true;
      return;
    }

    els.selectedDateLabel.textContent = U.formatDateHuman(state.selectedDate);

    if (Store.isDateClosed(state.selectedDate)) {
      els.slotsCountLabel.textContent = "Cerrado";
      els.slotsContainer.innerHTML = `
        <div class="empty-state" style="margin-top:10px;">
          <strong>El estudio permanece cerrado este día</strong>
          <span>Por favor seleccioná otra fecha en el calendario.</span>
        </div>`;
      state.selectedTime = null;
      els.toStep3Btn.disabled = true;
      return;
    }

    if (Store.isDateFullyBlocked(state.selectedDate)) {
      els.slotsCountLabel.textContent = "No disponible";
      els.slotsContainer.innerHTML = `
        <div class="empty-state" style="margin-top:10px;">
          <strong>Agenda bloqueada para esta fecha</strong>
          <span>Elegí otro día disponible en el calendario.</span>
        </div>`;
      state.selectedTime = null;
      els.toStep3Btn.disabled = true;
      return;
    }

    const slots = Store.getAvailableSlotsForDate(state.selectedDate, srv.duration);
    const visibleSlots = slots.filter((s) => s.reason !== "past");
    const availableSlots = visibleSlots.filter((s) => s.available);

    // Si el horario seleccionado ya no está disponible (por cambio desde admin.html)
    if (state.selectedTime) {
      const stillValid = availableSlots.some((s) => s.time === state.selectedTime);
      if (!stillValid) {
        state.selectedTime = null;
        showToast("El horario elegido dejó de estar disponible. Seleccioná otro.", "error");
      }
    }

    els.slotsCountLabel.textContent = `${availableSlots.length} disponible${availableSlots.length === 1 ? "" : "s"}`;
    els.toStep3Btn.disabled = !state.selectedTime;

    if (!visibleSlots.length || !availableSlots.length) {
      els.slotsContainer.innerHTML = `
        <div class="empty-state" style="margin-top:10px;">
          <strong>Sin horarios disponibles para este día</strong>
          <span>Probá seleccionando otra fecha en el calendario.</span>
        </div>`;
      return;
    }

    const morning = visibleSlots.filter((s) => s.period === "morning");
    const afternoon = visibleSlots.filter((s) => s.period === "afternoon");

    const renderGroup = (title, list) => {
      if (!list.length) return "";
      return `
        <div class="slots-section-title">${title}</div>
        <div class="slots-grid">
          ${list
            .map((slot) => {
              const isSelected = slot.available && slot.time === state.selectedTime;
              const reasonLabel =
                slot.reason === "booked"
                  ? "Ocupado"
                  : slot.reason === "blocked"
                  ? "Bloqueado"
                  : "";
              return `
                <button
                  type="button"
                  class="slot-btn num ${isSelected ? "is-selected" : ""}"
                  data-time="${slot.time}"
                  ${slot.available ? "" : "disabled"}
                >
                  <span>${slot.time}</span>
                  ${reasonLabel ? `<span class="slot-state">${reasonLabel}</span>` : ""}
                </button>`;
            })
            .join("")}
        </div>`;
    };

    els.slotsContainer.innerHTML =
      renderGroup("Mañana", morning) + renderGroup("Tarde", afternoon);
  }

  // ---------------------------------------------------------------------------
  // PASO 3: Formulario de datos
  // ---------------------------------------------------------------------------
  function renderStep3() {
    const srv = getSelectedService();
    if (!srv || !state.selectedDate || !state.selectedTime) {
      goToStep(srv ? 2 : 1);
      return;
    }

    // Revalidar en vivo que el horario siga libre
    if (!Store.checkSlotAvailable(state.selectedDate, state.selectedTime, srv.duration)) {
      state.selectedTime = null;
      showToast("Ese horario acaba de ser ocupado o bloqueado. Elegí otro.", "error");
      goToStep(2);
      return;
    }

    const endTime = U.minutesToTime(U.timeToMinutes(state.selectedTime) + srv.duration);

    els.step3Summary.innerHTML = `
      <div>
        <div class="selected-strip-title">${U.escapeHtml(srv.name)} · ${U.escapeHtml(U.formatCurrency(srv.price))}</div>
        <div class="selected-strip-sub num">
          ${U.escapeHtml(U.formatDateHuman(state.selectedDate))} · ${state.selectedTime} a ${endTime} hs (${U.escapeHtml(U.formatDuration(srv.duration))})
        </div>
      </div>
      <button type="button" class="btn btn-outline btn-sm" id="changeSlotBtn">Editar</button>
    `;

    document.getElementById("changeSlotBtn").addEventListener("click", () => goToStep(2));
  }

  // ---------------------------------------------------------------------------
  // PASO 4: Resumen final + Botón de compartir por WhatsApp
  // ---------------------------------------------------------------------------
  function buildWhatsappText(appt) {
    return [
      `*Turno confirmado*`,
      `*N° de turno:* #${appt.id}`,
      `*Servicio:* ${appt.serviceName}`,
      `*Horario:* ${U.formatDateHuman(appt.date)} · ${appt.startTime} a ${appt.endTime} hs`
    ].join("\n");
  }

  function renderStep4() {
    const appt = state.confirmedAppointment;
    if (!appt) {
      goToStep(1);
      return;
    }
    const settings = Store.getSettings();

    els.confirmCode.textContent = `#${appt.id}`;
    els.confirmSummary.innerHTML = `
      <div class="summary-row">
        <span class="label">Servicio</span>
        <span class="value">${U.escapeHtml(appt.serviceName)}</span>
      </div>
      <div class="summary-row">
        <span class="label">Fecha</span>
        <span class="value">${U.escapeHtml(U.formatDateHuman(appt.date))}</span>
      </div>
      <div class="summary-row">
        <span class="label">Horario</span>
        <span class="value num">${appt.startTime} a ${appt.endTime} hs (${U.escapeHtml(U.formatDuration(appt.duration))})</span>
      </div>
      <div class="summary-row">
        <span class="label">Cliente</span>
        <span class="value">${U.escapeHtml(appt.clientName)}</span>
      </div>
      <div class="summary-row">
        <span class="label">WhatsApp</span>
        <span class="value num">${U.escapeHtml(appt.clientWhatsappDisplay || appt.clientWhatsapp)}</span>
      </div>
      ${
        settings.businessAddress
          ? `<div class="summary-row">
               <span class="label">Ubicación</span>
               <span class="value">${U.escapeHtml(settings.businessAddress)}</span>
             </div>`
          : ""
      }
      ${
        appt.notes
          ? `<div class="summary-row">
               <span class="label">Nota</span>
               <span class="value">${U.escapeHtml(appt.notes)}</span>
             </div>`
          : ""
      }
      <hr class="summary-divider" />
      <div class="summary-row summary-total">
        <span class="label">Valor del servicio</span>
        <span class="value num">${U.escapeHtml(U.formatCurrency(appt.price))}</span>
      </div>
    `;

    const text = buildWhatsappText(appt);
    const bizPhone = U.normalizePhone(settings.businessWhatsapp || "");
    els.whatsappShareBtn.href = bizPhone
      ? `https://wa.me/${bizPhone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  // ---------------------------------------------------------------------------
  // Eventos de interacción
  // ---------------------------------------------------------------------------
  els.stepper.addEventListener("click", (e) => {
    const pill = e.target.closest(".step-pill");
    if (!pill || pill.disabled) return;
    goToStep(Number(pill.dataset.step));
  });

  els.categoryPills.addEventListener("click", (e) => {
    const btn = e.target.closest(".cat-pill");
    if (!btn) return;
    state.activeCategory = btn.dataset.category;
    renderServices();
  });

  els.serviceList.addEventListener("click", (e) => {
    const card = e.target.closest(".service-card");
    if (!card) return;
    const nextId = card.dataset.serviceId;
    if (state.selectedServiceId !== nextId) {
      state.selectedServiceId = nextId;
      state.selectedTime = null;
    }
    goToStep(2);
  });

  els.prevMonthBtn.addEventListener("click", () => {
    state.calendarMonth -= 1;
    if (state.calendarMonth < 0) {
      state.calendarMonth = 11;
      state.calendarYear -= 1;
    }
    renderStep2();
  });

  els.nextMonthBtn.addEventListener("click", () => {
    state.calendarMonth += 1;
    if (state.calendarMonth > 11) {
      state.calendarMonth = 0;
      state.calendarYear += 1;
    }
    renderStep2();
  });

  els.calendarGrid.addEventListener("click", (e) => {
    const dayBtn = e.target.closest(".cal-day");
    if (!dayBtn || dayBtn.disabled) return;
    state.selectedDate = dayBtn.dataset.date;
    state.selectedTime = null;
    const srv = getSelectedService();
    if (srv) {
      renderCalendar(srv);
      renderSlots(srv);
    }
  });

  els.slotsContainer.addEventListener("click", (e) => {
    const slotBtn = e.target.closest(".slot-btn");
    if (!slotBtn || slotBtn.disabled) return;
    state.selectedTime = slotBtn.dataset.time;
    const srv = getSelectedService();
    if (srv) renderSlots(srv);
  });

  els.backToStep1Btn.addEventListener("click", () => goToStep(1));
  els.toStep3Btn.addEventListener("click", () => {
    if (!state.selectedDate || !state.selectedTime) return;
    goToStep(3);
  });
  els.backToStep2Btn.addEventListener("click", () => goToStep(2));

  els.bookingForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const srv = getSelectedService();
    if (!srv || !state.selectedDate || !state.selectedTime) {
      showToast("Revisá los datos del turno antes de confirmar.", "error");
      return;
    }

    const name = els.clientName.value.trim();
    const whatsapp = els.clientWhatsapp.value.trim();
    const notes = els.clientNotes.value.trim();

    if (name.length < 2) {
      showToast("Por favor ingresá tu nombre y apellido.", "error");
      els.clientName.focus();
      return;
    }

    if (U.normalizePhone(whatsapp).length < 8) {
      showToast("Ingresá un número de WhatsApp válido (mínimo 8 dígitos).", "error");
      els.clientWhatsapp.focus();
      return;
    }

    els.confirmBookingBtn.disabled = true;
    els.confirmBookingBtn.textContent = "Confirmando...";

    try {
      const created = await Store.createAppointment({
        serviceId: srv.id,
        serviceName: srv.name,
        duration: srv.duration,
        price: srv.price,
        date: state.selectedDate,
        startTime: state.selectedTime,
        clientName: name,
        clientWhatsapp: whatsapp,
        notes: notes
      });

      state.confirmedAppointment = created;
      els.bookingForm.reset();
      showToast("¡Tu turno fue confirmado!", "success");
      goToStep(4);
    } catch (err) {
      showToast(err.message || "No se pudo confirmar el turno.", "error");
      if (String(err.message || "").toLowerCase().includes("horario")) {
        state.selectedTime = null;
        goToStep(2);
      }
    } finally {
      els.confirmBookingBtn.disabled = false;
      els.confirmBookingBtn.textContent = "Confirmar turno";
    }
  });

  els.copySummaryBtn.addEventListener("click", async () => {
    if (!state.confirmedAppointment) return;
    const text = buildWhatsappText(state.confirmedAppointment);
    try {
      await navigator.clipboard.writeText(text);
      showToast("Resumen copiado al portapapeles.", "success");
    } catch (err) {
      showToast("No se pudo copiar automáticamente.", "error");
    }
  });

  els.newBookingBtn.addEventListener("click", () => {
    state.selectedServiceId = null;
    state.selectedDate = null;
    state.selectedTime = null;
    state.confirmedAppointment = null;
    goToStep(1);
  });

  // ---------------------------------------------------------------------------
  // Inicialización y suscripción en tiempo real a cambios de admin.html
  // ---------------------------------------------------------------------------
  Store.subscribe(() => {
    renderBranding();
    // Si el servicio seleccionado fue eliminado o pausado desde admin.html
    if ((state.step === 2 || state.step === 3) && !getSelectedService()) {
      state.selectedServiceId = null;
      state.selectedTime = null;
      showToast("El servicio seleccionado fue actualizado. Elegí un servicio nuevamente.");
      goToStep(1);
      return;
    }
    renderCurrentStep();
  });

  Store.init().then(() => {
    renderBranding();
    goToStep(1);
  });
})();
