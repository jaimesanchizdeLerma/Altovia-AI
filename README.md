# Altovia AI — SaaS de atención inteligente (portfolio showcase)

**Demo pública:** https://jaimesanchizdeLerma.github.io/Altovia-AI/

**Resumen:** demo full-stack, local-first y ejecutable de un SaaS para negocios locales. Incluye asistente conversacional con proveedor intercambiable, flujo de pedidos con importes calculados en servidor y panel de operaciones autenticado.

> **Transparencia:** este repositorio está aislado de la producción. No contiene claves, URLs del proyecto Supabase real, datos de clientes ni buzones personales. El asistente funciona por defecto en **modo mock local**; no se llama a ningún proveedor externo. Checkout, pedidos, reservas y pagos son demostraciones y no mueven dinero ni envían correos.

## Arranque rápido

Requisitos: **Node.js 20+**. No hace falta instalar paquetes externos.

```bash
# 1. Descomprime el ZIP y entra en la carpeta del proyecto
cd altovia-ai-saas-showcase

# 2. Opcional: copia la configuración local de ejemplo
cp .env.example .env

# 3. Arranca el servidor
npm start
```

Abre [http://localhost:8787](http://localhost:8787). Para el entorno aislado de preview se puede usar `HOST=0.0.0.0 npm start`.

### Recorrido para revisar

1. **Landing del proyecto:** `http://localhost:8787/` — producto, arquitectura y capacidades.
2. **Asistente IA:** `http://localhost:8787/demo.html` — introduce valores ficticios, completa la demo y pregunta por horario, precios o reservas. El frontend llama a `POST /api/assistant/chat`.
3. **Checkout de demo:** `http://localhost:8787/pago.html?plan=negocio` — crea un pedido local con referencia única; el total lo decide el servidor. No se procesa ningún pago.
4. **Panel:** `http://localhost:8787/admin.html` — clave local `local-demo-only` (solo para este entorno); explora filtros y transiciones de estado sobre datos sintéticos.
5. **Salud de API:** `http://localhost:8787/api/health`.

La primera ejecución crea `.local/demo-store.json` con registros **sintéticos**. La carpeta está ignorada por Git. Se puede borrar con el servidor parado para volver a sembrar la demo.

## IA: modo local y proveedor opcional

El modo por defecto es `AI_PROVIDER=mock`: respuestas deterministas apoyadas en perfiles ficticios guardados en `src/assistant.mjs`. No necesita clave, no envía información fuera del proceso y declara cuando un dato no está verificado.

Para probar un proveedor LLM compatible con la API Chat Completions:

1. Añade una clave propia a `.env` (nunca al frontend ni al repositorio).
2. Configura `AI_PROVIDER=openai`, `OPENAI_API_KEY=...`, `OPENAI_MODEL=...` y, si procede, `OPENAI_BASE_URL=...`.
3. Reinicia el servidor. Las llamadas salen desde el backend; el navegador no recibe la clave.

El modo externo puede implicar costes y transferencia de los mensajes al proveedor elegido. No introduzcas información personal o confidencial en la demo.

## Tests y CI

```bash
npm test
npm run check
```

Los tests usan `node:test`, cubren validación, precios autoritativos, asistente, API HTTP, autenticación y transiciones de pedidos; no requieren servicios externos. GitHub Actions ejecuta tests y comprobación sintáctica en cada push y pull request.

## Capacidades técnicas demostradas

- **Backend:** servidor HTTP Node.js con módulos nativos, rutas JSON y serving estático seguro.
- **IA:** contrato de proveedor, modo mock sin coste y adapter LLM opcional; contexto desde perfiles server-side, límite de longitud, timeout y respuestas de fallback.
- **Checkout:** validación server-side, normalización de URL, allowlists, consentimiento, honeypot, cálculo de precio en servidor y referencia aleatoria criptográfica.
- **Panel:** clave fuera del bundle, comparación de credenciales en tiempo constante, cabeceras protegidas, filtros, métricas y máquina de estados.
- **Resiliencia:** límite básico por IP, tamaño máximo de body, errores normalizados y escritura atómica de la store demo.
- **Frontend:** responsive, sin framework ni dependencias CDN, accesible por teclado y con mensajes insertados como texto.
- **Integraciones:** funciones Supabase/Deno, migración SQL con RLS y plantilla Gmail Apps Script sin secretos reales.
- **Delivery:** documentación bilingüe, CI de GitHub Actions y ejecución sin `npm install`.

## Arquitectura

```text
HTML/CSS/JS (same-origin, sin claves)
        │ /api/*
        ▼
Node.js HTTP API ── validación · auth · rate limit · reglas de negocio
    ├── /api/assistant/chat ── provider mock | OpenAI-compatible (opt-in)
    ├── /api/orders ───────── precio server-side · referencia · persistencia demo
    └── /api/admin/orders ─── protección por clave · estados · KPIs
                                  │
                                  └── .local/demo-store.json (solo portfolio)

Integración alternativa preparada:
Supabase Edge Functions (Deno) + SQL/RLS + Gmail Apps Script
```

### Estructura principal

```text
src/app.mjs                    Router/API, auth, rate-limit y archivos estáticos
src/assistant.mjs              Perfiles demo, prompt y adaptador de IA
src/store.mjs                  Store JSON aislada para el recorrido local
src/validation.mjs              Validación del checkout y normalización de URL
src/pricing.mjs                 Tabla de precios server-side
server.mjs                     Bootstrap, variables de entorno y shutdown
js/                            Checkout, panel y demo de navegador
supabase/functions/            Plantillas Deno para backend serverless
supabase/migrations/            Esquema SQL ilustrativo con RLS
integrations/google-apps-script/ Webhook Gmail con credenciales en Script Properties
test/                          Pruebas de reglas, proveedor y API HTTP
```

## GitHub: subir el proyecto

1. Crea un repositorio público vacío, por ejemplo `altovia-ai-saas-showcase`.
2. Descomprime el archivo y sube **el contenido** de esta carpeta como raíz del repositorio.
3. Comprueba que `.env`, `.local/`, claves y archivos de datos no aparecen en `git status`.
4. En GitHub, añade una descripción corta: `Full-stack AI SaaS demo · Node.js · Supabase · secure order workflow`.
5. Mantén visibles `README.md`, `README.en.md` y el workflow de CI.

```bash
git init
git add .
git status --short
git commit -m "feat: add Altovia AI SaaS portfolio showcase"
git branch -M main
git remote add origin <URL-DE-TU-REPOSITORIO>
git push -u origin main
```

No se crea ni se inventa un repositorio remoto desde este ZIP. El proyecto puede inspeccionarse y ejecutarse localmente tras descomprimirlo.

## Límites y siguiente paso para producción

- La store JSON y la clave demo **no son una configuración de producción**. Para usuarios reales, reemplazar la store por Supabase/PostgreSQL, configurar autenticación robusta, límites distribuidos, observabilidad y backups.
- Las plantillas de Supabase requieren proyecto propio, migración, revisión de políticas y secretos configurados fuera del repositorio. `ALLOWED_ORIGINS` debe contener los orígenes reales.
- Gmail Apps Script solo se activa tras crear y desplegar la app web con secretos en Script Properties y Supabase Secrets.
- No hay Stripe, pago real, reservas reales, notificaciones reales, cuentas multiusuario ni panel multi-tenant en este showcase.
- Textos legales, precios y perfiles son material de demostración; revisar con asesoría antes de cualquier actividad comercial.

Para detalles de arquitectura, seguridad, demo y un recorrido recomendado para entrevistas, consulta [`docs/architecture.md`](docs/architecture.md), [`docs/security.md`](docs/security.md), [`docs/demo-flow.md`](docs/demo-flow.md) y [`docs/recruiter-brief.md`](docs/recruiter-brief.md).
