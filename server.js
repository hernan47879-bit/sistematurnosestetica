/**
 * Servidor liviano (cero dependencias externas) listo para Railway.
 * Sirve las dos vistas independientes:
 *   - Cliente:       /         (index.html)
 *   - Administrador: /admin    (admin.html)
 *
 * Además expone una API REST + SSE (/api/events) para que cualquier cambio en
 * /admin (servicios, precios, bloqueos, estados) se refleje en vivo en todos
 * los dispositivos conectados a /.
 */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const PORT = Number(process.env.PORT) || 8080;
const HOST = "0.0.0.0";
const ROOT_DIR = __dirname;

// Si montás un Volume en Railway en /data, los datos persisten entre deploys.
function resolveDataDir() {
  if (process.env.DATA_DIR) return process.env.DATA_DIR;
  try {
    if (fs.existsSync("/data") && fs.statSync("/data").isDirectory()) {
      fs.accessSync("/data", fs.constants.W_OK);
      return "/data";
    }
  } catch (_) {
    // fallback local
  }
  return path.join(ROOT_DIR, "data");
}

const DATA_DIR = resolveDataDir();
const DB_FILE = path.join(DATA_DIR, "db.json");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon"
};

// -----------------------------------------------------------------------------
// Helpers de fechas y horarios (misma lógica que js/store.js)
// -----------------------------------------------------------------------------
function pad(n) {
  return String(n).padStart(2, "0");
}

function formatDateISO(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseDateISO(iso) {
  const parts = String(iso || "").split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return new Date();
  return new Date(parts[0], parts[1] - 1, parts[2]);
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
  return `${pad(h)}:${pad(m)}`;
}

function normalizePhone(raw) {
  return String(raw || "").replace(/[^\d]/g, "");
}

function generateId(prefix) {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  const ts = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${ts}${rand}`;
}

// -----------------------------------------------------------------------------
// Datos iniciales (esquema v2 compartido con js/store.js)
// -----------------------------------------------------------------------------
function buildSeedData() {
  // Usar fecha local de Argentina (UTC-3) como referencia para los turnos demo
  const nowArg = new Date(Date.now() - 3 * 60 * 60 * 1000);
  const today = `${nowArg.getUTCFullYear()}-${pad(nowArg.getUTCMonth() + 1)}-${pad(nowArg.getUTCDate())}`;

  const defaultSettings = {
    businessName: "Imperio Barbería",
    businessTagline: "Barbería Clásica & Grooming",
    businessAddress: "Av. Alvear 1840, Local 2 · Recoleta",
    businessWhatsapp: "5491155551234",
    currencySymbol: "$",
    openTime: "09:00",
    closeTime: "20:00",
    slotInterval: 30,
    closedDays: [0]
  };

  function nextOpenDay(baseIso, offset) {
    let target = addDaysISO(baseIso, offset);
    const d = parseDateISO(target);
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
      id: "srv-corte-fade",
      name: "Corte Clásico / Fade",
      category: "Corte",
      description: "Corte a tijera y máquina con degradé (low, mid o high fade), terminación a navaja y styling.",
      duration: 45,
      price: 18000,
      active: true
    },
    {
      id: "srv-corte-lavado",
      name: "Corte + Lavado & Styling",
      category: "Corte",
      description: "Asesoramiento de imagen, lavado capilar refrescante, corte de precisión y peinado con pomada mate.",
      duration: 60,
      price: 22000,
      active: true
    },
    {
      id: "srv-ritual-barba",
      name: "Perfilado & Ritual de Barba",
      category: "Barba",
      description: "Diseño y rebaje de barba con navaja, toalla caliente con aceites esenciales y bálsamo hidratante.",
      duration: 30,
      price: 14000,
      active: true
    },
    {
      id: "srv-afeitado-clasico",
      name: "Afeitado Clásico a Navaja",
      category: "Barba",
      description: "Ritual tradicional con espuma tibia, toalla caliente, doble pasada a navaja y loción aftershave.",
      duration: 35,
      price: 15000,
      active: true
    },
    {
      id: "srv-combo-imperio",
      name: "Combo Imperio (Corte + Barba)",
      category: "Combos",
      description: "Servicio completo: corte fade o clásico + ritual de barba con toalla caliente, aceites y styling final.",
      duration: 75,
      price: 29000,
      active: true
    },
    {
      id: "srv-combo-vip",
      name: "Combo VIP (Corte + Barba + Black Mask)",
      category: "Combos",
      description: "Experiencia premium completa con mascarilla black peel-off, vaporización y grooming total.",
      duration: 90,
      price: 38000,
      active: true
    },
    {
      id: "srv-cejas-barber",
      name: "Diseño de Cejas Masculino",
      category: "Tratamientos",
      description: "Perfilado natural a navaja y tijera para definir la mirada sin perder naturalidad.",
      duration: 15,
      price: 7000,
      active: true
    },
    {
      id: "srv-black-mask",
      name: "Black Mask & Detox Facial",
      category: "Tratamientos",
      description: "Limpieza profunda con carbón activado para remover impurezas y revitalizar la piel.",
      duration: 30,
      price: 16000,
      active: true
    },
    {
      id: "srv-prod-pomada",
      name: "Pomada Matte Clay 100g (Retiro en local)",
      category: "Productos",
      description: "Cera modeladora de fijación fuerte y acabado natural sin brillo. Reservá tu retiro en barbería.",
      duration: 15,
      price: 19500,
      active: true
    },
    {
      id: "srv-prod-aceite",
      name: "Aceite Premium para Barba 30ml (Retiro)",
      category: "Productos",
      description: "Blend de argán, jojoba y sándalo para suavizar, nutrir y perfumar la barba.",
      duration: 15,
      price: 16000,
      active: true
    }
  ];

  const appointments = [
    {
      id: "IMP-1041",
      serviceId: "srv-corte-fade",
      serviceName: "Corte Clásico / Fade",
      duration: 45,
      price: 18000,
      date: dayToday,
      startTime: "10:00",
      endTime: "10:45",
      clientName: "Mateo Gómez",
      clientWhatsapp: "5491162348811",
      notes: "Mid fade con textura arriba",
      status: "Confirmado",
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString()
    },
    {
      id: "IMP-1042",
      serviceId: "srv-combo-imperio",
      serviceName: "Combo Imperio (Corte + Barba)",
      duration: 75,
      price: 29000,
      date: dayToday,
      startTime: "11:30",
      endTime: "12:45",
      clientName: "Lucas Fernández",
      clientWhatsapp: "5491149823301",
      notes: "Barba definida a navaja",
      status: "Confirmado",
      createdAt: new Date(Date.now() - 86400000 * 1.5).toISOString()
    },
    {
      id: "IMP-1043",
      serviceId: "srv-combo-vip",
      serviceName: "Combo VIP (Corte + Barba + Black Mask)",
      duration: 90,
      price: 38000,
      date: dayToday,
      startTime: "16:00",
      endTime: "17:30",
      clientName: "Tomás Rodríguez",
      clientWhatsapp: "5491153219904",
      notes: "Casamiento el sábado",
      status: "Confirmado",
      createdAt: new Date(Date.now() - 86400000).toISOString()
    },
    {
      id: "IMP-1044",
      serviceId: "srv-ritual-barba",
      serviceName: "Perfilado & Ritual de Barba",
      duration: 30,
      price: 14000,
      date: dayTomorrow,
      startTime: "11:00",
      endTime: "11:30",
      clientName: "Santiago Díaz",
      clientWhatsapp: "5491138821120",
      notes: "Toalla caliente + bálsamo",
      status: "Confirmado",
      createdAt: new Date(Date.now() - 43200000).toISOString()
    },
    {
      id: "IMP-1045",
      serviceId: "srv-corte-lavado",
      serviceName: "Corte + Lavado & Styling",
      duration: 60,
      price: 22000,
      date: dayYesterday,
      startTime: "15:00",
      endTime: "16:00",
      clientName: "Nicolás Pereyra",
      clientWhatsapp: "5491165437788",
      notes: "",
      status: "Completado",
      createdAt: new Date(Date.now() - 86400000 * 4).toISOString()
    },
    {
      id: "IMP-1046",
      serviceId: "srv-afeitado-clasico",
      serviceName: "Afeitado Clásico a Navaja",
      duration: 35,
      price: 15000,
      date: dayYesterday,
      startTime: "11:00",
      endTime: "11:35",
      clientName: "Joaquín Navarro",
      clientWhatsapp: "5491158894412",
      notes: "",
      status: "Completado",
      createdAt: new Date(Date.now() - 86400000 * 5).toISOString()
    },
    {
      id: "IMP-1047",
      serviceId: "srv-combo-imperio",
      serviceName: "Combo Imperio (Corte + Barba)",
      duration: 75,
      price: 29000,
      date: dayTwoAgo,
      startTime: "10:00",
      endTime: "11:15",
      clientName: "Franco Sosa",
      clientWhatsapp: "5491160098871",
      notes: "",
      status: "Completado",
      createdAt: new Date(Date.now() - 86400000 * 6).toISOString()
    },
    {
      id: "IMP-1048",
      serviceId: "srv-black-mask",
      serviceName: "Black Mask & Detox Facial",
      duration: 30,
      price: 16000,
      date: dayNextTwo,
      startTime: "17:30",
      endTime: "18:00",
      clientName: "Bruno Domínguez",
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
    services,
    appointments,
    blockedSlots
  };
}

// -----------------------------------------------------------------------------
// Persistencia en disco + SSE en tiempo real
// -----------------------------------------------------------------------------
const sseClients = new Set();
let dbState = null;
dbState = loadDB();

function loadDB() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, "utf8");
      const parsed = JSON.parse(raw);
      const defaults = buildSeedData();
      return {
        schemaVersion: parsed.schemaVersion || 2,
        updatedAt: parsed.updatedAt || new Date().toISOString(),
        settings: Object.assign({}, defaults.settings, parsed.settings || {}),
        services: Array.isArray(parsed.services) ? parsed.services : defaults.services,
        appointments: Array.isArray(parsed.appointments) ? parsed.appointments : [],
        blockedSlots: Array.isArray(parsed.blockedSlots) ? parsed.blockedSlots : []
      };
    }
  } catch (err) {
    console.error("[Server] Error cargando db.json, iniciando datos demo:", err.message);
  }
  const seed = buildSeedData();
  saveDB(seed, false);
  return seed;
}

function saveDB(nextState, broadcast = true) {
  dbState = nextState;
  dbState.updatedAt = new Date().toISOString();
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(dbState, null, 2), "utf8");
    fs.renameSync(tmp, DB_FILE);
  } catch (err) {
    console.error("[Server] Error guardando db.json:", err.message);
  }
  if (broadcast) {
    broadcastUpdate();
  }
}

function broadcastUpdate() {
  const payload = `data: ${JSON.stringify({ updatedAt: dbState.updatedAt })}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch (_) {
      sseClients.delete(res);
    }
  }
}

// Validación de disponibilidad real en el servidor
function isSlotAvailableOnServer(dateISO, startTime, durationMinutes) {
  const d = parseDateISO(dateISO);
  const closedDays = (dbState.settings && dbState.settings.closedDays) || [0];
  if (closedDays.includes(d.getDay())) return false;

  const openMin = timeToMinutes(dbState.settings.openTime || "09:00");
  const closeMin = timeToMinutes(dbState.settings.closeTime || "20:00");
  const start = timeToMinutes(startTime);
  const dur = Math.max(15, Number(durationMinutes) || 30);
  const end = start + dur;

  if (start < openMin || end > closeMin) return false;

  const blocked = dbState.blockedSlots.some((b) => {
    if (b.date !== dateISO) return false;
    if (b.fullDay) return true;
    const bStart = timeToMinutes(b.startTime);
    const bEnd = timeToMinutes(b.endTime);
    return start < bEnd && end > bStart;
  });
  if (blocked) return false;

  const conflict = dbState.appointments.some((a) => {
    if (a.date !== dateISO || a.status === "Cancelado") return false;
    const aStart = timeToMinutes(a.startTime);
    const aEnd = timeToMinutes(a.endTime || minutesToTime(aStart + (Number(a.duration) || 30)));
    return start < aEnd && end > aStart;
  });
  return !conflict;
}

// -----------------------------------------------------------------------------
// Helpers HTTP
// -----------------------------------------------------------------------------
function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error("Cuerpo demasiado grande."));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (_) {
        reject(new Error("JSON inválido."));
      }
    });
    req.on("error", reject);
  });
}

function serveStaticFile(res, relativePath) {
  const fullPath = path.resolve(ROOT_DIR, relativePath);
  if (!fullPath.startsWith(ROOT_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  fs.readFile(fullPath, (err, content) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Archivo no encontrado");
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=300"
    });
    res.end(content);
  });
}

// -----------------------------------------------------------------------------
// Router principal
// -----------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  try {
    // Healthcheck para Railway
    if (method === "GET" && pathname === "/health") {
      return sendJson(res, 200, { ok: true, updatedAt: dbState.updatedAt });
    }

    // Rutas de páginas (dos links limpios)
    if (method === "GET" && (pathname === "/" || pathname === "/index.html")) {
      return serveStaticFile(res, "index.html");
    }
    if (method === "GET" && pathname === "/admin/") {
      res.writeHead(302, { Location: "/admin" });
      return res.end();
    }
    if (method === "GET" && (pathname === "/admin" || pathname === "/admin.html")) {
      return serveStaticFile(res, "admin.html");
    }

    // Archivos estáticos permitidos (css/ y js/)
    if (method === "GET" && (pathname.startsWith("/css/") || pathname.startsWith("/js/"))) {
      const safeRel = pathname.replace(/^\/+/, "");
      if (safeRel.includes("..")) {
        res.writeHead(403);
        return res.end("Forbidden");
      }
      return serveStaticFile(res, safeRel);
    }

    // SSE: sincronización en vivo entre /admin y /
    if (method === "GET" && pathname === "/api/events") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive"
      });
      res.write(`data: ${JSON.stringify({ updatedAt: dbState.updatedAt })}\n\n`);
      sseClients.add(res);
      const keepAlive = setInterval(() => {
        try {
          res.write(": ping\n\n");
        } catch (_) {
          clearInterval(keepAlive);
          sseClients.delete(res);
        }
      }, 25000);
      req.on("close", () => {
        clearInterval(keepAlive);
        sseClients.delete(res);
      });
      return;
    }

    // API REST compartida
    if (method === "GET" && pathname === "/api/state") {
      return sendJson(res, 200, dbState);
    }

    // --- SERVICIOS ---
    if (method === "POST" && pathname === "/api/services") {
      const input = await readJsonBody(req);
      const clean = {
        id: input.id || generateId("SRV"),
        name: String(input.name || "").trim(),
        category: String(input.category || "Barbería").trim() || "Barbería",
        description: String(input.description || "").trim(),
        duration: Math.max(15, Number(input.duration) || 30),
        price: Math.max(0, Number(input.price) || 0),
        active: input.active !== false
      };
      if (!clean.name) return sendJson(res, 400, { error: "El nombre del servicio es obligatorio." });

      const idx = dbState.services.findIndex((s) => s.id === clean.id);
      if (idx >= 0) dbState.services[idx] = clean;
      else dbState.services.push(clean);
      saveDB(dbState);
      return sendJson(res, 200, clean);
    }

    const srvToggleMatch = pathname.match(/^\/api\/services\/([^/]+)\/toggle$/);
    if (method === "PATCH" && srvToggleMatch) {
      const id = decodeURIComponent(srvToggleMatch[1]);
      const target = dbState.services.find((s) => s.id === id);
      if (!target) return sendJson(res, 404, { error: "Servicio no encontrado." });
      target.active = target.active === false ? true : false;
      saveDB(dbState);
      return sendJson(res, 200, target);
    }

    const srvDelMatch = pathname.match(/^\/api\/services\/([^/]+)$/);
    if (method === "DELETE" && srvDelMatch) {
      const id = decodeURIComponent(srvDelMatch[1]);
      dbState.services = dbState.services.filter((s) => s.id !== id);
      saveDB(dbState);
      return sendJson(res, 200, { ok: true });
    }

    // --- TURNOS ---
    if (method === "POST" && pathname === "/api/appointments") {
      const input = await readJsonBody(req);
      const service = dbState.services.find((s) => s.id === input.serviceId) || null;
      const duration = Number(input.duration || (service && service.duration) || 60);
      const price = Number(input.price != null ? input.price : (service ? service.price : 0));
      const serviceName = input.serviceName || (service ? service.name : "Servicio");

      if (!input.skipAvailabilityCheck) {
        if (!isSlotAvailableOnServer(input.date, input.startTime, duration)) {
          return sendJson(res, 409, {
            error: "El horario seleccionado ya no se encuentra disponible. Por favor elegí otro horario."
          });
        }
      }

      const clientName = String(input.clientName || "").trim();
      const clientWhatsapp = normalizePhone(input.clientWhatsapp);
      if (!clientName) return sendJson(res, 400, { error: "Ingresá tu nombre para confirmar el turno." });
      if (!clientWhatsapp || clientWhatsapp.length < 8) {
        return sendJson(res, 400, { error: "Ingresá un número de WhatsApp válido." });
      }

      const startMin = timeToMinutes(input.startTime);
      const appt = {
        id: input.id || `IMP-${Math.floor(1000 + Math.random() * 9000)}`,
        serviceId: input.serviceId || "",
        serviceName,
        duration,
        price,
        date: input.date,
        startTime: input.startTime,
        endTime: minutesToTime(startMin + duration),
        clientName,
        clientWhatsapp,
        clientWhatsappDisplay: String(input.clientWhatsapp || "").trim(),
        notes: String(input.notes || "").trim(),
        status: input.status || "Confirmado",
        createdAt: new Date().toISOString()
      };

      dbState.appointments.push(appt);
      saveDB(dbState);
      return sendJson(res, 201, appt);
    }

    const apptStatusMatch = pathname.match(/^\/api\/appointments\/([^/]+)\/status$/);
    if (method === "PATCH" && apptStatusMatch) {
      const id = decodeURIComponent(apptStatusMatch[1]);
      const input = await readJsonBody(req);
      const allowed = ["Confirmado", "Completado", "Cancelado"];
      if (!allowed.includes(input.status)) return sendJson(res, 400, { error: "Estado inválido." });
      const target = dbState.appointments.find((a) => a.id === id);
      if (!target) return sendJson(res, 404, { error: "Turno no encontrado." });
      target.status = input.status;
      saveDB(dbState);
      return sendJson(res, 200, target);
    }

    const apptDelMatch = pathname.match(/^\/api\/appointments\/([^/]+)$/);
    if (method === "DELETE" && apptDelMatch) {
      const id = decodeURIComponent(apptDelMatch[1]);
      dbState.appointments = dbState.appointments.filter((a) => a.id !== id);
      saveDB(dbState);
      return sendJson(res, 200, { ok: true });
    }

    // --- BLOQUEOS MANUALES ---
    if (method === "POST" && pathname === "/api/blocks") {
      const input = await readJsonBody(req);
      const fullDay = Boolean(input.fullDay);
      const startTime = fullDay ? (dbState.settings.openTime || "09:00") : input.startTime;
      const endTime = fullDay ? (dbState.settings.closeTime || "20:00") : input.endTime;

      if (!input.date) return sendJson(res, 400, { error: "Seleccioná una fecha para bloquear." });
      if (!fullDay && timeToMinutes(endTime) <= timeToMinutes(startTime)) {
        return sendJson(res, 400, { error: "La hora de fin debe ser posterior a la hora de inicio." });
      }

      const block = {
        id: generateId("BLK"),
        date: input.date,
        startTime,
        endTime,
        fullDay,
        reason: String(input.reason || "Horario bloqueado manualmente").trim() || "Horario bloqueado",
        createdAt: new Date().toISOString()
      };

      dbState.blockedSlots.push(block);
      saveDB(dbState);
      return sendJson(res, 201, block);
    }

    const blkDelMatch = pathname.match(/^\/api\/blocks\/([^/]+)$/);
    if (method === "DELETE" && blkDelMatch) {
      const id = decodeURIComponent(blkDelMatch[1]);
      dbState.blockedSlots = dbState.blockedSlots.filter((b) => b.id !== id);
      saveDB(dbState);
      return sendJson(res, 200, { ok: true });
    }

    // --- CONFIGURACIÓN ---
    if (method === "PUT" && pathname === "/api/settings") {
      const partial = await readJsonBody(req);
      dbState.settings = Object.assign({}, dbState.settings, partial);
      saveDB(dbState);
      return sendJson(res, 200, dbState.settings);
    }

    // --- RESET DEMO ---
    if (method === "POST" && pathname === "/api/reset") {
      saveDB(buildSeedData());
      return sendJson(res, 200, dbState);
    }

    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Ruta no encontrada");
  } catch (err) {
    console.error("[Server] Error en request:", err);
    sendJson(res, 500, { error: err.message || "Error interno del servidor." });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Imperio Barbería corriendo en http://${HOST}:${PORT}`);
  console.log(`  Vista Cliente:       /`);
  console.log(`  Vista Administrador: /admin`);
  console.log(`  Base de datos JSON:  ${DB_FILE}`);
});
