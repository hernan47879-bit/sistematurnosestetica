/**
 * Configuración global compartida entre index.html (Cliente) y admin.html (Administrador).
 *
 * Por defecto funciona en modo LOCAL (localStorage + sincronización entre pestañas en tiempo real)
 * para probar inmediatamente sin configuración externa.
 *
 * Para conectar a Firebase Firestore en producción:
 * 1. Creá un proyecto en https://console.firebase.google.com/ y habilitá Firestore Database.
 * 2. Completá `firebaseConfig` abajo con tus credenciales web.
 * 3. Cambiá `useFirebase` a `true`.
 */
window.APP_CONFIG = {
  // Cambiar a true cuando completes firebaseConfig
  useFirebase: false,

  // Credenciales de Firebase Web App (opcional si usás modo local)
  firebaseConfig: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: ""
  },

  // Credenciales de acceso para admin.html (modo local / demo)
  adminAuth: {
    email: "admin@elanestetica.com",
    password: "admin1234"
  },

  // Datos iniciales del centro de estética (se pueden editar desde admin.html)
  defaultSettings: {
    businessName: "Élan Estética",
    businessTagline: "Estudio de Estética & Bienestar",
    businessAddress: "Av. Alvear 1840, Piso 2 · Recoleta",
    businessWhatsapp: "5491155551234",
    currencySymbol: "$",
    openTime: "09:00",
    closeTime: "20:00",
    slotInterval: 30, // minutos entre horarios disponibles
    closedDays: [0]   // 0 = Domingo cerrado (1=Lun ... 6=Sáb)
  }
};
