/**
 * Capa de datos compartida (esquema único) para index.html y admin.html.
 * Soporta localStorage (con sincronización inmediata entre pestañas) y Firebase Firestore.
 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "elan_estetica_db_v1";
  const CHANNEL_NAME = "elan_estetica_sync_v1";

  const DAY_NAMES_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const DAY_NAMES_LONG = [
    "Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"
  ];
  const MONTH_NAMES = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
  ];

  // ---------------------------------------------------------------------------
  // Utilidades de fechas, horarios y formato (siempre en hora local)
  // ---------------------------------------------------------------------------
  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function formatDateISO(date) {
    return (
      date.getFullYear() +
      "-" +
      pad(date.getMonth() + 1) +
      "-" +
      pad(date.getDate())
    );
  }

  function parseDateISO(iso) {
    const parts = String(iso || "").split("-").map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return new Date();
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function todayISO() {
    return formatDateISO(new Date());
  }

  function addDaysISO(iso, deltaDays) {
    const d = parseDateISO(iso);
    d.setDate(d.getDate() + deltaDays);
    return formatDateISO(d);
  }

  function timeToMinutes(hhmm) {
    const parts = String(hhmm || "00:00").split(":").map(Number);
    return (parts[0] || 0) * 60 + (parts[1] || 0);
  }

  function minutesToTime(totalMinutes) {
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return pad(h) + ":" + pad(m);
  }

  function formatDateHuman(iso) {
    const d = parseDateISO(iso);
    const dayName = DAY_NAMES_LONG[d.getDay()];
    const monthName = MONTH_NAMES[d.getMonth()].toLowerCase();
    return `${dayName} ${d.getDate()} de ${monthName} de ${d.getFullYear()}`;
  }

  function formatDateShort(iso) {
    const d = parseDateISO(iso);
    const dayName = DAY_NAMES_SHORT[d.getDay()];
    const monthShort = MONTH_NAMES[d.getMonth()].slice(0, 3).toLowerCase();
    return `${dayName} ${d.getDate()} ${monthShort}`;
  }

  function formatCurrency(amount, symbol) {
    const cur = symbol || (store.state.settings && store.state.settings.currencySymbol) || "$";
    const num = Number(amount) || 0;
    return `${cur} ${num.toLocaleString("es-AR")}`;
  }

  function formatDuration(minutes) {
    const m = Number(minutes) || 0;
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem === 0 ? `${h} h` : `${h} h ${rem} min`;
  }

  function normalizePhone(raw) {
    return String(raw || "").replace(/[^\d]/g, "");
  }

  function generateId(prefix) {
    const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
    const ts = Date.now().toString(36).slice(-4).toUpperCase();
    return `${prefix}-${ts}${rand}`;
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // ---------------------------------------------------------------------------
  // Datos semilla realistas (relativos al día de hoy)
  // ---------------------------------------------------------------------------
  function buildSeedData() {
    const today = todayISO();
    const defaultSettings = Object.assign({}, (global.APP_CONFIG && global.APP_CONFIG.defaultSettings) || {
      businessName: "Élan Estética",
      businessTagline: "Estudio de Estética & Bienestar",
      businessAddress: "Av. Alvear 1840, Piso 2 · Recoleta",
      businessWhatsapp: "5491155551234",
      currencySymbol: "$",
      openTime: "09:00",
      closeTime: "20:00",
      slotInterval: 30,
      closedDays: [0]
    });

    // Asegurar fechas hábiles (no domingo) para turnos de ejemplo
    function nextOpenDay(baseIso, offset) {
      let target = addDaysISO(baseIso, offset);
      let d = parseDateISO(target);
      if (defaultSettings.closedDays.includes(d.getDay())) {
        target = addDaysISO(target, offset >= 0 ? 1 : -1);
      }
      return target;
    }

    const dayToday = nextOpenDay(today, 0);
    const dayTomorrow = nextOpenDay(dayToday, 1);
    const dayYesterday = nextOpenDay(dayToday, -1);
    const dayTwoAgo = nextOpenDay(dayToday, -2);
    const dayNextTwo = nextOpenDay(dayToday, 2);

    const services = [
      {
        id: "srv-limpieza-facial",
        name: "Limpieza Facial Profunda",
        category: "Facial",
        description: "Higiene profunda con punta de diamante, extracciones suaves, máscara descongestiva e hidratación.",
        duration: 60,
        price: 32000,
        active: true
      },
      {
        id: "srv-hydrafacial",
        name: "HydraGlow Revitalizante",
        category: "Facial",
        description: "Exfoliación suave, infusión de ácido hialurónico, vitamina C y terapia LED regeneradora.",
        duration: 75,
        price: 46000,
        active: true
      },
      {
        id: "srv-cejas-laminado",
        name: "Perfilado & Laminado de Cejas",
        category: "Cejas & Pestañas",
        description: "Diseño según visagismo, perfilado con pinza, laminado nutritivo con keratina y tinte natural.",
        duration: 45,
        price: 22000,
        active: true
      },
      {
        id: "srv-lifting-pestanas",
        name: "Lifting de Pestañas + Nutrición",
        category: "Cejas & Pestañas",
        description: "Curvatura natural desde la raíz con sérum de keratina y tinte negro intenso. Efecto 6 a 8 semanas.",
        duration: 60,
        price: 26000,
        active: true
      },
      {
        id: "srv-unas-soft-gel",
        name: "Uñas Soft Gel (Set Completo)",
        category: "Uñas",
        description: "Extensión con tips de gel de cobertura total, nivelación profesional y esmaltado semipermanente liso.",
        duration: 90,
        price: 34000,
        active: true
      },
      {
        id: "srv-unas-kapping",
        name: "Kapping Gel (Baño de Gel)",
        category: "Uñas",
        description: "Refuerzo protector con gel constructor sobre tu uña natural para evitar quiebres + esmaltado semipermanente.",
        duration: 75,
        price: 28000,
        active: true
      },
      {
        id: "srv-unas-esculpidas",
        name: "Uñas Esculpidas en Polygel / Acrílico",
        category: "Uñas",
        description: "Construcción esculpida en molde con largo y forma a elección (almendra, coffin, cuadrada) + esmaltado.",
        duration: 105,
        price: 39000,
        active: true
      },
      {
        id: "srv-unas-service",
        name: "Service / Mantenimiento Soft Gel o Esculpidas",
        category: "Uñas",
        description: "Relleno de crecimiento, nivelación estructural y renovación de color (recomendado cada 20 a 25 días).",
        duration: 75,
        price: 29000,
        active: true
      },
      {
        id: "srv-manicura-semi",
        name: "Manicura Rusa & Semipermanente",
        category: "Uñas",
        description: "Limpieza de cutículas de precisión, nivelación con base rubber y esmaltado semipermanente.",
        duration: 60,
        price: 24000,
        active: true
      },
      {
        id: "srv-unas-nail-art",
        name: "Nail Art & Diseño Personalizado",
        category: "Uñas",
        description: "Decoración artística a elección: francesita, baby boomer, efecto glazed, chrome o pedrería.",
        duration: 30,
        price: 10000,
        active: true
      },
      {
        id: "srv-unas-retiro",
        name: "Retiro Seguro Soft Gel / Esculpidas + Spa",
        category: "Uñas",
        description: "Remoción cuidada sin dañar la lámina natural, limado, limpieza de cutículas e hidratación nutritiva.",
        duration: 45,
        price: 14000,
        active: true
      },
      {
        id: "srv-belleza-pies",
        name: "Belleza de Pies & Semipermanente",
        category: "Uñas",
        description: "Higiene de cutículas, exfoliación suavizante, hidratación profunda y esmaltado semipermanente.",
        duration: 60,
        price: 26000,
        active: true
      },
      {
        id: "srv-masaje-relajante",
        name: "Masaje Descontracturante & Aromaterapia",
        category: "Corporal",
        description: "Sesión de cuerpo completo con aceites esenciales tibios enfocada en espalda, cuello y hombros.",
        duration: 60,
        price: 35000,
        active: true
      }
    ];

    const appointments = [
      {
        id: "ELN-1041",
        serviceId: "srv-limpieza-facial",
        serviceName: "Limpieza Facial Profunda",
        duration: 60,
        price: 32000,
        date: dayToday,
        startTime: "10:00",
        endTime: "11:00",
        clientName: "Camila Fernández",
        clientWhatsapp: "5491162348811",
        notes: "Piel sensible",
        status: "Confirmado",
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString()
      },
      {
        id: "ELN-1042",
        serviceId: "srv-cejas-laminado",
        serviceName: "Perfilado & Laminado de Cejas",
        duration: 45,
        price: 22000,
        date: dayToday,
        startTime: "12:00",
        endTime: "12:45",
        clientName: "Valentina Ríos",
        clientWhatsapp: "5491149823301",
        notes: "",
        status: "Confirmado",
        createdAt: new Date(Date.now() - 86400000 * 1.5).toISOString()
      },
      {
        id: "ELN-1043",
        serviceId: "srv-hydrafacial",
        serviceName: "HydraGlow Revitalizante",
        duration: 75,
        price: 46000,
        date: dayToday,
        startTime: "16:00",
        endTime: "17:15",
        clientName: "Sofía Méndez",
        clientWhatsapp: "5491153219904",
        notes: "Evento el fin de semana",
        status: "Confirmado",
        createdAt: new Date(Date.now() - 86400000).toISOString()
      },
      {
        id: "ELN-1044",
        serviceId: "srv-manicura-semi",
        serviceName: "Manicura Rusa & Semipermanente",
        duration: 60,
        price: 24000,
        date: dayTomorrow,
        startTime: "11:00",
        endTime: "12:00",
        clientName: "Martina López",
        clientWhatsapp: "5491138821120",
        notes: "Tono nude lechoso",
        status: "Confirmado",
        createdAt: new Date(Date.now() - 43200000).toISOString()
      },
      {
        id: "ELN-1045",
        serviceId: "srv-masaje-relajante",
        serviceName: "Masaje Descontracturante & Aromaterapia",
        duration: 60,
        price: 35000,
        date: dayYesterday,
        startTime: "15:00",
        endTime: "16:00",
        clientName: "Lucía Pereyra",
        clientWhatsapp: "5491165437788",
        notes: "",
        status: "Completado",
        createdAt: new Date(Date.now() - 86400000 * 4).toISOString()
      },
      {
        id: "ELN-1046",
        serviceId: "srv-lifting-pestanas",
        serviceName: "Lifting de Pestañas + Nutrición",
        duration: 60,
        price: 26000,
        date: dayYesterday,
        startTime: "11:00",
        endTime: "12:00",
        clientName: "Julieta Navarro",
        clientWhatsapp: "5491158894412",
        notes: "",
        status: "Completado",
        createdAt: new Date(Date.now() - 86400000 * 5).toISOString()
      },
      {
        id: "ELN-1047",
        serviceId: "srv-hydrafacial",
        serviceName: "HydraGlow Revitalizante",
        duration: 75,
        price: 46000,
        date: dayTwoAgo,
        startTime: "10:00",
        endTime: "11:15",
        clientName: "Agustina Sosa",
        clientWhatsapp: "5491160098871",
        notes: "",
        status: "Completado",
        createdAt: new Date(Date.now() - 86400000 * 6).toISOString()
      },
      {
        id: "ELN-1048",
        serviceId: "srv-cejas-laminado",
        serviceName: "Perfilado & Laminado de Cejas",
        duration: 45,
        price: 22000,
        date: dayNextTwo,
        startTime: "17:30",
        endTime: "18:15",
        clientName: "Paula Domínguez",
        clientWhatsapp: "5491141102299",
        notes: "",
        status: "Cancelado",
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString()
      }
    ];

    const blockedSlots = [
      {
        id: "BLK-1001",
        date: dayToday,
        startTime: "13:00",
        endTime: "14:00",
        fullDay: false,
        reason: "Almuerzo del equipo",
        createdAt: new Date().toISOString()
      }
    ];

    return {
      schemaVersion: 2,
      updatedAt: new Date().toISOString(),
      settings: defaultSettings,
      services: services,
      appointments: appointments,
      blockedSlots: blockedSlots
    };
  }

  // ---------------------------------------------------------------------------
  // Store principal (LocalStorage + Sync en vivo / Firebase Firestore opcional)
  // ---------------------------------------------------------------------------
  const store = {
    mode: "localStorage",
    ready: false,
    state: buildSeedData(),
    listeners: new Set(),
    channel: null,
    db: null,
    firebaseUnsubs: [],

    _loadScript(src) {
      return new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = src;
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
      });
    },

    async _ensureFirebaseScripts() {
      if (typeof global.firebase !== "undefined" && typeof global.firebase.firestore === "function") {
        return;
      }
      await this._loadScript("https://www.gstatic.com/firebasejs/10.12.5/firebase-app-compat.js");
      await this._loadScript("https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore-compat.js");
    },

    async init() {
      const cfg = global.APP_CONFIG || {};
      const shouldUseFirebase =
        cfg.useFirebase &&
        cfg.firebaseConfig &&
        cfg.firebaseConfig.projectId;

      if (shouldUseFirebase) {
        try {
          await this._ensureFirebaseScripts();
          await this._initFirebase(cfg.firebaseConfig);
          this.mode = "firestore";
          this.ready = true;
          this._notify();
          return this.state;
        } catch (err) {
          console.error("[EsteticaStore] Error conectando a Firestore, intentando modo servidor/local:", err);
        }
      }

      // Auto-detección de servidor Railway/Node (/api/state)
      if (global.location && /^https?:$/i.test(global.location.protocol)) {
        try {
          const ok = await this._initServer();
          if (ok) {
            this.mode = "server";
            this.ready = true;
            this._notify();
            return this.state;
          }
        } catch (err) {
          console.info("[EsteticaStore] Sin API de servidor, usando localStorage.");
        }
      }

      this._initLocal();
      this.mode = "localStorage";
      this.ready = true;
      this._notify();
      return this.state;
    },

    async _apiRequest(method, endpoint, body) {
      const opts = {
        method: method,
        headers: { "Content-Type": "application/json" }
      };
      if (body !== undefined) {
        opts.body = JSON.stringify(body);
      }
      const res = await fetch(endpoint, opts);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Error del servidor (${res.status})`);
      }
      return data;
    },

    async _refreshFromServer() {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (!res.ok) return false;
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) return false;
      const parsed = await res.json();
      if (!parsed || !Array.isArray(parsed.services)) return false;
      this.state = parsed;
      return true;
    },

    async _initServer() {
      const loaded = await this._refreshFromServer();
      if (!loaded) return false;

      if (typeof global.EventSource !== "undefined") {
        try {
          this.eventSource = new EventSource("/api/events");
          this.eventSource.onmessage = async (ev) => {
            try {
              const info = JSON.parse(ev.data || "{}");
              if (info.updatedAt && info.updatedAt === this.state.updatedAt) return;
              const ok = await this._refreshFromServer();
              if (ok) this._notify();
            } catch (_) {
              // noop
            }
          };
        } catch (_) {
          // noop
        }
      }

      global.addEventListener("focus", async () => {
        if (this.mode !== "server") return;
        const prev = this.state.updatedAt;
        try {
          const ok = await this._refreshFromServer();
          if (ok && this.state.updatedAt !== prev) this._notify();
        } catch (_) {
          // noop
        }
      });

      return true;
    },

    _initLocal() {
      this._loadFromLocalStorage();

      // Sincronización inmediata entre pestañas (admin.html <-> index.html)
      global.addEventListener("storage", (e) => {
        if (e.key === STORAGE_KEY) {
          this._loadFromLocalStorage();
          this._notify();
        }
      });

      if (typeof global.BroadcastChannel !== "undefined") {
        try {
          this.channel = new BroadcastChannel(CHANNEL_NAME);
          this.channel.onmessage = () => {
            this._loadFromLocalStorage();
            this._notify();
          };
        } catch (e) {
          this.channel = null;
        }
      }

      // Al volver el foco a la pestaña (útil especialmente bajo file://)
      global.addEventListener("focus", () => {
        const before = this.state.updatedAt;
        this._loadFromLocalStorage();
        if (this.state.updatedAt !== before) {
          this._notify();
        }
      });

      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          const before = this.state.updatedAt;
          this._loadFromLocalStorage();
          if (this.state.updatedAt !== before) {
            this._notify();
          }
        }
      });
    },

    _loadFromLocalStorage() {
      try {
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          this.state = buildSeedData();
          global.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
          return;
        }
        const parsed = JSON.parse(raw);
        const defaults = buildSeedData();
        const savedVersion = Number(parsed.schemaVersion) || 1;
        let services = Array.isArray(parsed.services) ? parsed.services : defaults.services;
        let migrated = false;

        // Migración v1 -> v2: agrega los nuevos servicios de uñas sin perder datos previos
        if (savedVersion < 2) {
          const existingIds = new Set(services.map((s) => s.id));
          services = services.map((s) =>
            s.id === "srv-manicura-semi" && s.category === "Manos & Pies"
              ? Object.assign({}, s, { category: "Uñas" })
              : s
          );
          defaults.services.forEach((srv) => {
            if (srv.category === "Uñas" && !existingIds.has(srv.id)) {
              services.push(srv);
            }
          });
          migrated = true;
        }

        this.state = {
          schemaVersion: defaults.schemaVersion,
          updatedAt: migrated ? new Date().toISOString() : (parsed.updatedAt || new Date().toISOString()),
          settings: Object.assign({}, defaults.settings, parsed.settings || {}),
          services: services,
          appointments: Array.isArray(parsed.appointments) ? parsed.appointments : [],
          blockedSlots: Array.isArray(parsed.blockedSlots) ? parsed.blockedSlots : []
        };

        if (migrated) {
          global.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
        }
      } catch (err) {
        console.warn("[EsteticaStore] Error leyendo localStorage, restaurando datos iniciales.", err);
        this.state = buildSeedData();
      }
    },

    _persistLocal() {
      this.state.updatedAt = new Date().toISOString();
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      } catch (err) {
        console.error("[EsteticaStore] No se pudo guardar en localStorage:", err);
      }
      if (this.channel) {
        try {
          this.channel.postMessage({ type: "sync", updatedAt: this.state.updatedAt });
        } catch (e) {
          // noop
        }
      }
      this._notify();
    },

    async _initFirebase(firebaseConfig) {
      if (!global.firebase.apps.length) {
        global.firebase.initializeApp(firebaseConfig);
      }
      this.db = global.firebase.firestore();

      // Cargar estado inicial y sembrar si está vacío
      const [srvSnap, aptSnap, blkSnap, setDoc] = await Promise.all([
        this.db.collection("services").get(),
        this.db.collection("appointments").get(),
        this.db.collection("blockedSlots").get(),
        this.db.collection("settings").doc("general").get()
      ]);

      const seed = buildSeedData();

      if (srvSnap.empty && !setDoc.exists) {
        const batch = this.db.batch();
        batch.set(this.db.collection("settings").doc("general"), seed.settings);
        seed.services.forEach((s) => {
          batch.set(this.db.collection("services").doc(s.id), s);
        });
        await batch.commit();
      } else {
        this.state.settings = setDoc.exists
          ? Object.assign({}, seed.settings, setDoc.data())
          : seed.settings;
        this.state.services = srvSnap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
        this.state.appointments = aptSnap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
        this.state.blockedSlots = blkSnap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
      }

      // Listeners en tiempo real (Firestore onSnapshot)
      this.firebaseUnsubs.push(
        this.db.collection("services").onSnapshot((snap) => {
          this.state.services = snap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
          this.state.updatedAt = new Date().toISOString();
          this._notify();
        }),
        this.db.collection("appointments").onSnapshot((snap) => {
          this.state.appointments = snap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
          this.state.updatedAt = new Date().toISOString();
          this._notify();
        }),
        this.db.collection("blockedSlots").onSnapshot((snap) => {
          this.state.blockedSlots = snap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
          this.state.updatedAt = new Date().toISOString();
          this._notify();
        }),
        this.db.collection("settings").doc("general").onSnapshot((doc) => {
          if (doc.exists) {
            this.state.settings = Object.assign({}, buildSeedData().settings, doc.data());
            this.state.updatedAt = new Date().toISOString();
            this._notify();
          }
        })
      );
    },

    subscribe(callback) {
      this.listeners.add(callback);
      return () => this.listeners.delete(callback);
    },

    _notify() {
      this.listeners.forEach((cb) => {
        try {
          cb(this.state);
        } catch (err) {
          console.error("[EsteticaStore] Error en listener:", err);
        }
      });
    },

    getState() {
      return this.state;
    },

    getSettings() {
      return this.state.settings;
    },

    getAllServices() {
      return [...this.state.services].sort((a, b) => a.name.localeCompare(b.name, "es"));
    },

    getActiveServices() {
      return this.getAllServices().filter((s) => s.active !== false);
    },

    getServiceById(id) {
      return this.state.services.find((s) => s.id === id) || null;
    },

    getAppointmentsByDate(dateISO) {
      return this.state.appointments
        .filter((a) => a.date === dateISO)
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
    },

    getBlockedSlotsByDate(dateISO) {
      return this.state.blockedSlots
        .filter((b) => b.date === dateISO)
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
    },

    // -------------------------------------------------------------------------
    // Motor de disponibilidad real (compartido entre cliente y administrador)
    // -------------------------------------------------------------------------
    isDateClosed(dateISO) {
      const d = parseDateISO(dateISO);
      const closedDays = (this.state.settings && this.state.settings.closedDays) || [0];
      return closedDays.includes(d.getDay());
    },

    isDateFullyBlocked(dateISO) {
      return this.state.blockedSlots.some((b) => b.date === dateISO && b.fullDay === true);
    },

    getDayAvailabilitySummary(dateISO, durationMinutes) {
      const today = todayISO();
      if (dateISO < today) return { status: "past", availableCount: 0 };
      if (this.isDateClosed(dateISO)) return { status: "closed", availableCount: 0 };
      if (this.isDateFullyBlocked(dateISO)) return { status: "blocked", availableCount: 0 };
      const slots = this.getAvailableSlotsForDate(dateISO, durationMinutes || 60);
      const availableCount = slots.filter((s) => s.available).length;
      return {
        status: availableCount > 0 ? "open" : "full",
        availableCount: availableCount
      };
    },

    getAvailableSlotsForDate(dateISO, durationMinutes, excludeAppointmentId) {
      const settings = this.state.settings;
      const dur = Math.max(15, Number(durationMinutes) || 30);
      const interval = Math.max(15, Number(settings.slotInterval) || 30);
      const openMin = timeToMinutes(settings.openTime || "09:00");
      const closeMin = timeToMinutes(settings.closeTime || "20:00");

      if (this.isDateClosed(dateISO) || this.isDateFullyBlocked(dateISO)) {
        return [];
      }

      const today = todayISO();
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();

      // Turnos activos (Confirmado o Completado bloquean el horario; Cancelado lo libera)
      const activeAppointments = this.state.appointments.filter(
        (a) =>
          a.date === dateISO &&
          a.status !== "Cancelado" &&
          a.id !== excludeAppointmentId
      );

      const dayBlocks = this.state.blockedSlots.filter((b) => b.date === dateISO);

      const slots = [];
      for (let start = openMin; start + dur <= closeMin; start += interval) {
        const end = start + dur;
        let reason = "available";

        if (dateISO < today || (dateISO === today && start <= nowMin + 15)) {
          reason = "past";
        } else if (
          dayBlocks.some((b) => {
            if (b.fullDay) return true;
            const bStart = timeToMinutes(b.startTime);
            const bEnd = timeToMinutes(b.endTime);
            return start < bEnd && end > bStart;
          })
        ) {
          reason = "blocked";
        } else if (
          activeAppointments.some((a) => {
            const aStart = timeToMinutes(a.startTime);
            const aEnd = timeToMinutes(a.endTime || minutesToTime(aStart + (Number(a.duration) || 30)));
            return start < aEnd && end > aStart;
          })
        ) {
          reason = "booked";
        }

        slots.push({
          time: minutesToTime(start),
          endTime: minutesToTime(end),
          available: reason === "available",
          reason: reason,
          period: start < 13 * 60 ? "morning" : "afternoon"
        });
      }

      return slots;
    },

    checkSlotAvailable(dateISO, startTime, durationMinutes, excludeAppointmentId) {
      // Recargar desde localStorage para garantizar consistencia justo antes de reservar
      if (this.mode === "localStorage") {
        this._loadFromLocalStorage();
      }
      const slots = this.getAvailableSlotsForDate(dateISO, durationMinutes, excludeAppointmentId);
      const match = slots.find((s) => s.time === startTime);
      return Boolean(match && match.available);
    },

    // -------------------------------------------------------------------------
    // Operaciones CRUD — Servicios
    // -------------------------------------------------------------------------
    async saveService(serviceInput) {
      const clean = {
        id: serviceInput.id || generateId("SRV"),
        name: String(serviceInput.name || "").trim(),
        category: String(serviceInput.category || "Estética").trim() || "Estética",
        description: String(serviceInput.description || "").trim(),
        duration: Math.max(15, Number(serviceInput.duration) || 30),
        price: Math.max(0, Number(serviceInput.price) || 0),
        active: serviceInput.active !== false
      };

      if (!clean.name) throw new Error("El nombre del servicio es obligatorio.");

      if (this.mode === "server") {
        const saved = await this._apiRequest("POST", "/api/services", clean);
        await this._refreshFromServer();
        this._notify();
        return saved;
      }

      if (this.mode === "firestore") {
        await this.db.collection("services").doc(clean.id).set(clean, { merge: true });
        return clean;
      }

      this._loadFromLocalStorage();
      const idx = this.state.services.findIndex((s) => s.id === clean.id);
      if (idx >= 0) {
        this.state.services[idx] = clean;
      } else {
        this.state.services.push(clean);
      }
      this._persistLocal();
      return clean;
    },

    async toggleServiceActive(id) {
      if (this.mode === "server") {
        const updated = await this._apiRequest("PATCH", `/api/services/${encodeURIComponent(id)}/toggle`);
        await this._refreshFromServer();
        this._notify();
        return updated;
      }
      if (this.mode === "localStorage") this._loadFromLocalStorage();
      const target = this.state.services.find((s) => s.id === id);
      if (!target) return null;
      const nextActive = target.active === false ? true : false;
      if (this.mode === "firestore") {
        await this.db.collection("services").doc(id).update({ active: nextActive });
        return Object.assign({}, target, { active: nextActive });
      }
      target.active = nextActive;
      this._persistLocal();
      return target;
    },

    async deleteService(id) {
      if (this.mode === "server") {
        await this._apiRequest("DELETE", `/api/services/${encodeURIComponent(id)}`);
        await this._refreshFromServer();
        this._notify();
        return;
      }
      if (this.mode === "firestore") {
        await this.db.collection("services").doc(id).delete();
        return;
      }
      this._loadFromLocalStorage();
      this.state.services = this.state.services.filter((s) => s.id !== id);
      this._persistLocal();
    },

    // -------------------------------------------------------------------------
    // Operaciones CRUD — Turnos
    // -------------------------------------------------------------------------
    async createAppointment(input) {
      if (this.mode === "server") {
        const created = await this._apiRequest("POST", "/api/appointments", input);
        await this._refreshFromServer();
        this._notify();
        return created;
      }

      if (this.mode === "localStorage") {
        this._loadFromLocalStorage();
      }

      const service = this.getServiceById(input.serviceId);
      const duration = Number(input.duration || (service && service.duration) || 60);
      const price = Number(input.price != null ? input.price : (service ? service.price : 0));
      const serviceName = input.serviceName || (service ? service.name : "Servicio");

      if (!input.skipAvailabilityCheck) {
        const isFree = this.checkSlotAvailable(input.date, input.startTime, duration);
        if (!isFree) {
          throw new Error("El horario seleccionado ya no se encuentra disponible. Por favor elegí otro horario.");
        }
      }

      const startMin = timeToMinutes(input.startTime);
      const endTime = minutesToTime(startMin + duration);

      const appt = {
        id: input.id || ("ELN-" + Math.floor(1000 + Math.random() * 9000)),
        serviceId: input.serviceId || "",
        serviceName: serviceName,
        duration: duration,
        price: price,
        date: input.date,
        startTime: input.startTime,
        endTime: endTime,
        clientName: String(input.clientName || "").trim(),
        clientWhatsapp: normalizePhone(input.clientWhatsapp),
        clientWhatsappDisplay: String(input.clientWhatsapp || "").trim(),
        notes: String(input.notes || "").trim(),
        status: input.status || "Confirmado",
        createdAt: new Date().toISOString()
      };

      if (!appt.clientName) throw new Error("Ingresá tu nombre para confirmar el turno.");
      if (!appt.clientWhatsapp || appt.clientWhatsapp.length < 8) {
        throw new Error("Ingresá un número de WhatsApp válido.");
      }

      if (this.mode === "firestore") {
        await this.db.collection("appointments").doc(appt.id).set(appt);
        return appt;
      }

      this.state.appointments.push(appt);
      this._persistLocal();
      return appt;
    },

    async updateAppointmentStatus(id, newStatus) {
      const allowed = ["Confirmado", "Completado", "Cancelado"];
      if (!allowed.includes(newStatus)) throw new Error("Estado inválido.");

      if (this.mode === "server") {
        await this._apiRequest("PATCH", `/api/appointments/${encodeURIComponent(id)}/status`, { status: newStatus });
        await this._refreshFromServer();
        this._notify();
        return;
      }

      if (this.mode === "firestore") {
        await this.db.collection("appointments").doc(id).update({ status: newStatus });
        return;
      }

      this._loadFromLocalStorage();
      const target = this.state.appointments.find((a) => a.id === id);
      if (target) {
        target.status = newStatus;
        this._persistLocal();
      }
    },

    async deleteAppointment(id) {
      if (this.mode === "server") {
        await this._apiRequest("DELETE", `/api/appointments/${encodeURIComponent(id)}`);
        await this._refreshFromServer();
        this._notify();
        return;
      }
      if (this.mode === "firestore") {
        await this.db.collection("appointments").doc(id).delete();
        return;
      }
      this._loadFromLocalStorage();
      this.state.appointments = this.state.appointments.filter((a) => a.id !== id);
      this._persistLocal();
    },

    // -------------------------------------------------------------------------
    // Operaciones CRUD — Bloqueos manuales de horarios
    // -------------------------------------------------------------------------
    async addBlockedSlot(input) {
      if (this.mode === "server") {
        const block = await this._apiRequest("POST", "/api/blocks", input);
        await this._refreshFromServer();
        this._notify();
        return block;
      }

      const fullDay = Boolean(input.fullDay);
      const startTime = fullDay ? (this.state.settings.openTime || "09:00") : input.startTime;
      const endTime = fullDay ? (this.state.settings.closeTime || "20:00") : input.endTime;

      if (!input.date) throw new Error("Seleccioná una fecha para bloquear.");
      if (!fullDay && timeToMinutes(endTime) <= timeToMinutes(startTime)) {
        throw new Error("La hora de fin debe ser posterior a la hora de inicio.");
      }

      const block = {
        id: generateId("BLK"),
        date: input.date,
        startTime: startTime,
        endTime: endTime,
        fullDay: fullDay,
        reason: String(input.reason || "Horario bloqueado manualmente").trim() || "Horario bloqueado",
        createdAt: new Date().toISOString()
      };

      if (this.mode === "firestore") {
        await this.db.collection("blockedSlots").doc(block.id).set(block);
        return block;
      }

      this._loadFromLocalStorage();
      this.state.blockedSlots.push(block);
      this._persistLocal();
      return block;
    },

    async removeBlockedSlot(id) {
      if (this.mode === "server") {
        await this._apiRequest("DELETE", `/api/blocks/${encodeURIComponent(id)}`);
        await this._refreshFromServer();
        this._notify();
        return;
      }
      if (this.mode === "firestore") {
        await this.db.collection("blockedSlots").doc(id).delete();
        return;
      }
      this._loadFromLocalStorage();
      this.state.blockedSlots = this.state.blockedSlots.filter((b) => b.id !== id);
      this._persistLocal();
    },

    // -------------------------------------------------------------------------
    // Configuración del centro
    // -------------------------------------------------------------------------
    async saveSettings(partial) {
      if (this.mode === "server") {
        const saved = await this._apiRequest("PUT", "/api/settings", partial);
        await this._refreshFromServer();
        this._notify();
        return saved;
      }
      const next = Object.assign({}, this.state.settings, partial);
      if (this.mode === "firestore") {
        await this.db.collection("settings").doc("general").set(next, { merge: true });
        return next;
      }
      this._loadFromLocalStorage();
      this.state.settings = next;
      this._persistLocal();
      return next;
    },

    async resetDemoData() {
      if (this.mode === "server") {
        const fresh = await this._apiRequest("POST", "/api/reset");
        await this._refreshFromServer();
        this._notify();
        return fresh;
      }
      const fresh = buildSeedData();
      if (this.mode === "localStorage") {
        this.state = fresh;
        this._persistLocal();
        return fresh;
      }
      throw new Error("El reinicio rápido de datos demo no está disponible en modo Firestore.");
    },

    // -------------------------------------------------------------------------
    // Métricas mensuales
    // -------------------------------------------------------------------------
    getMonthlyMetrics(year, monthIndex) {
      const prefix = `${year}-${pad(monthIndex + 1)}-`;
      const monthAppts = this.state.appointments.filter((a) => String(a.date || "").startsWith(prefix));

      const completed = monthAppts.filter((a) => a.status === "Completado");
      const confirmed = monthAppts.filter((a) => a.status === "Confirmado");
      const cancelled = monthAppts.filter((a) => a.status === "Cancelado");
      const active = monthAppts.filter((a) => a.status !== "Cancelado");

      const realizedRevenue = completed.reduce((sum, a) => sum + (Number(a.price) || 0), 0);
      const projectedRevenue = confirmed.reduce((sum, a) => sum + (Number(a.price) || 0), 0);
      const totalActiveRevenue = realizedRevenue + projectedRevenue;
      const averageTicket = active.length > 0 ? Math.round(totalActiveRevenue / active.length) : 0;

      // Ranking por servicio (turnos no cancelados)
      const byServiceMap = new Map();
      active.forEach((a) => {
        const key = a.serviceName || "Otros";
        const current = byServiceMap.get(key) || { name: key, count: 0, revenue: 0 };
        current.count += 1;
        current.revenue += Number(a.price) || 0;
        byServiceMap.set(key, current);
      });

      const byService = Array.from(byServiceMap.values()).sort((a, b) => b.revenue - a.revenue);

      return {
        year: year,
        monthIndex: monthIndex,
        monthLabel: `${MONTH_NAMES[monthIndex]} ${year}`,
        totalCount: monthAppts.length,
        activeCount: active.length,
        completedCount: completed.length,
        confirmedCount: confirmed.length,
        cancelledCount: cancelled.length,
        realizedRevenue: realizedRevenue,
        projectedRevenue: projectedRevenue,
        totalActiveRevenue: totalActiveRevenue,
        averageTicket: averageTicket,
        byService: byService
      };
    }
  };

  global.EsteticaUtils = {
    DAY_NAMES_SHORT,
    DAY_NAMES_LONG,
    MONTH_NAMES,
    pad,
    formatDateISO,
    parseDateISO,
    todayISO,
    addDaysISO,
    timeToMinutes,
    minutesToTime,
    formatDateHuman,
    formatDateShort,
    formatCurrency,
    formatDuration,
    normalizePhone,
    escapeHtml
  };

  global.EsteticaStore = store;
})(window);
