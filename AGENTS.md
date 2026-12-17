# App Gamonal Trasporti — WEB (frontend) · instrucciones para agentes de código

Este archivo es para cualquier asistente de código (ChatGPT/Codex, Claude u otros).
`CLAUDE.md` solo importa este archivo: las reglas se cambian aquí.

Web y apps móviles de GAMONAL TRASPORTI (en los chats de Emerson: "gamonal driver express"):
oficina (choferes, vehículos, servicios, finanzas, horas, busta paga, multas, mapa GPS...),
app del chofer y portal del cliente.
El dueño (Emerson) no es programador: responderle en español, claro y sin jerga.

**El servidor (backend) está en otro repositorio:** `onesystec/AppGamonalTrasportiBack`.
Si un cambio necesita las dos partes, haz un PR en cada uno y dilo en los dos.

## Forma de trabajar

- Trabaja siempre en una **rama nueva** y abre un **pull request**. No fusiones a la rama principal (`Maudev`)
  sin que Emerson lo apruebe.
- **Una sola IA por proyecto a la vez.** Si ves cambios sin guardar en la carpeta que
  no son tuyos, para y avisa: puede haber otro asistente trabajando.
- Sube los cambios a tu rama en pasos pequeños: Emerson tiene en su Mac una pantalla en
  vivo que trae de GitHub cada 20 segundos lo último de cualquier rama y le muestra la app
  y el código.
- Si trabajas en la copia local de su Mac (`/Volumes/Proyectos/gamonal-driver-express/front`),
  la web suele estar ya corriendo en `localhost:5174` con recarga automática: no la arranques
  otra vez. `vite.en-vivo.config.mjs` es solo local: no lo subas.
- Antes de terminar: ejecuta `pnpm check:i18n`, `pnpm lint` y `pnpm build` y deja un resumen
  breve de lo hecho y lo pendiente.

## Estructura

```
src/
  pages/       una carpeta por sección (records, drivers, vehicles, finanzas, horas, multas, map, cliente, ...)
  components/  piezas reutilizables por sección, y ui/ y layout/ comunes
  lib/         *.api.js = llamadas al servidor (axios en lib/api.js, base VITE_API_URL); resto, lógica
  context/     AuthContext (sesión y cargo), AppUpdateContext
  i18n/        es.js e it.js: textos en español e italiano (mismas claves en los dos)
android/  ios/ Capacitor: la app nativa carga la web de Vercel
scripts/       check-i18n.mjs, copy-ocr.mjs, ios-testflight.sh
```

Archivos grandes: no leerlos enteros, buscar con `grep -n` y leer el trozo:
`pages/records/RecordDetailPage.jsx` (~2000), `RecordsListPage.jsx`, `ProfilePage.jsx`,
`MapPage.jsx`, `MultasPage.jsx` (~1100 c/u).

## Comandos

```bash
pnpm install --frozen-lockfile   # pnpm 10.27.0
pnpm dev                         # servidor local (VITE_API_URL en .env, p. ej. http://localhost:4000/api)
pnpm check:i18n                  # comprueba que es.js e it.js tienen las mismas claves
pnpm lint                        # oxlint
pnpm build                       # build de producción; ejecutar antes de cada PR
```

## Producción y móviles

- Web en **Vercel**: https://app-gamonal-trasporti-front.vercel.app (se publica al fusionar a `Maudev`, la rama principal).
- La app Android/iOS carga esa web (`server.url` en `capacitor.config.json`): **un cambio de
  pantallas llega a los móviles al publicar, sin reinstalar**.
- Solo los cambios nativos (`android/`, `ios/`, plugins de Capacitor, `capacitor.config.json`)
  necesitan APK nuevo: el workflow `android-apk.yml` lo compila, firma y publica solo
  (el número de versión sube solo). Detalles en el README.
- Servidor: https://appgamonaltrasportiback-vv19.onrender.com (repositorio del backend).

## Convenciones

- Textos de pantalla en español e italiano: claves nuevas en `src/i18n/es.js` y `it.js`.
- Respetar los permisos por cargo (OWNER, ADMIN, RRHH, CHOFER, CLIENTE): ver `lib/roles.js`.
- Pantallas del chofer pensadas para el móvil: botones grandes, acciones de un toque.
- Nunca subas claves ni archivos `.env` al repositorio (la clave de Google Maps del navegador
  va en variables de Vercel).
