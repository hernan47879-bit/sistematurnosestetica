# Élan Estética — Sistema Web de Turnos

Sistema web de reservas para centros de estética dividido en dos páginas independientes conectadas a la misma base de datos y esquema compartido:

- **`index.html` (Vista Cliente — Link público):** Diseño *mobile-first*, minimalista y elegante. Permite elegir servicio (duración y precio), fecha en calendario interactivo, horarios disponibles reales (bloqueando automáticamente los turnos ocupados y bloqueos manuales), ingresar nombre y WhatsApp, confirmar el turno y compartir el resumen final por WhatsApp.
- **`admin.html` (Vista Administrador — Link privado):** Protegida con pantalla de login. Incluye agenda diaria y semanal, cambio de estado de turnos (`Confirmado`, `Completado`, `Cancelado`), bloqueo manual de horarios o días completos, CRUD completo de servicios (nombre, categoría, duración, precio, descripción) y métricas mensuales de turnos e ingresos.

## Estructura del proyecto

```text
├── server.js        # Servidor Node.js sin dependencias listo para Railway (API + SSE en tiempo real)
├── package.json     # Configuración de arranque (`npm start`) para Railway
├── index.html       # Vista Cliente (link público: /)
├── admin.html       # Vista Administrador (link privado con login: /admin)
├── css/
│   └── styles.css   # Sistema de diseño compartido
└── js/
    ├── config.js    # Configuración (credenciales demo, datos del centro y Firebase opcional)
    ├── store.js     # Capa de datos y motor de disponibilidad (Railway API / Firestore / localStorage)
    ├── client.js    # Lógica de reserva del cliente
    └── admin.js     # Lógica del panel administrador
```

## Cómo publicar en Railway (2 links independientes sincronizados entre dispositivos)

1. Subí esta carpeta a un repositorio en GitHub (puede ser privado).
2. En [Railway](https://railway.app/), creá un nuevo proyecto → **Deploy from GitHub repo** y seleccioná el repositorio.
3. Railway detectará `package.json` automáticamente y ejecutará `node server.js`.
4. Entrá a tu servicio → pestaña **Settings → Networking → Generate Domain** para obtener tu dominio (por ejemplo `elan-estetica.up.railway.app`, podés editar el subdominio ahí mismo).
5. **Tus dos links listos para usar:**
   - **Link público para clientes (sacar turnos):** `https://tu-dominio.up.railway.app/`
   - **Link privado de administrador:** `https://tu-dominio.up.railway.app/admin`
6. *(Recomendado)* Para que los turnos y servicios no se reinicien cuando hagas nuevos deploys, en el servicio de Railway agregá un **Volume** montado en `/data` (`server.js` lo detecta automáticamente y guarda ahí `db.json`).

## Cómo probar en local (con sincronización inmediata)

Por defecto funciona con **`localStorage` + sincronización en vivo** (`storage` event + `BroadcastChannel`), sin necesidad de instalar dependencias:

1. Iniciá un servidor local simple en esta carpeta (recomendado para que los eventos entre pestañas funcionen de forma instantánea en todos los navegadores):
   - Con Python: `python -m http.server 8080`
   - O con Node: `npx serve .`
2. Abrí ambas páginas en pestañas separadas (o lado a lado):
   - Cliente: `http://localhost:8080/index.html`
   - Administrador: `http://localhost:8080/admin.html`
3. Iniciá sesión en `admin.html` con las credenciales demo configuradas en `js/config.js`:
   - **Usuario:** `admin@elanestetica.com`
   - **Contraseña:** `admin1234`
4. Probá crear/editar un servicio, cambiar un precio, cancelar un turno o bloquear un horario en `admin.html` y verás el cambio reflejado al instante en `index.html`.

> También podés abrir ambos archivos directamente haciendo doble clic (`file://`). Al cambiar entre pestañas, la app recarga automáticamente el estado más reciente al recuperar el foco.

## Cómo conectar a Firebase Firestore (producción)

1. Creá un proyecto en [Firebase Console](https://console.firebase.google.com/) y activá **Cloud Firestore**.
2. Abrí `js/config.js`, completá `firebaseConfig` con tus credenciales web y cambiá `useFirebase: true`.
3. `js/store.js` cargará automáticamente el SDK de Firestore y usará suscripciones en tiempo real (`onSnapshot`) sobre las colecciones compartidas `services`, `appointments`, `blockedSlots` y `settings/general`.
