# Myu’s Diary ♡

Aplicación privada para organizar la vida cotidiana y el trabajo creativo de Myu y Xergno. **No se ha desplegado.** Los comandos para hacerlo están en [DEPLOYMENT.md](DEPLOYMENT.md).

## Empezar en desarrollo

### Arranque local automático (configurado en este equipo)

```powershell
cd C:\Users\maufi\Documents\ChatGPT\myu-planner
npm run local
```

Inicia PostgreSQL local persistente y Next.js únicamente en [localhost:3000](http://localhost:3000). La base se guarda en `.local-data/postgres`, excluida de Git y Docker. No borres esa carpeta si quieres conservar tus registros. El comando aplica migraciones y conserva las cuentas existentes. Las contraseñas iniciales se retiran de `.env` después del seed; los usuarios guardan únicamente hashes bcrypt en PostgreSQL. No es un despliegue de producción.

La instancia iniciada por el asistente funciona en segundo plano. Sus logs y PID están en `.local-data/`. Al reiniciar Windows puedes volver a iniciarla con el comando anterior. No abras una segunda instancia si el puerto 3000 ya está ocupado.

### Preparación manual con PostgreSQL existente

Requisitos: Node.js 24 y PostgreSQL 17 o posterior. Para contenedores, Docker Engine y Compose v2.

```powershell
Copy-Item .env.example .env
# Edita .env: DATABASE_URL debe apuntar a tu PostgreSQL local.
npm ci
npm run db:generate
npm run db:migrate
```

Inicializa las dos cuentas sin incluir contraseñas en los comandos ni en Git:

```powershell
$env:SEED_USER1_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Contraseña inicial de Myu' -AsSecureString)).Password
$env:SEED_USER2_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Contraseña inicial de Xergno' -AsSecureString)).Password
npm run db:seed
Remove-Item Env:SEED_USER1_PASSWORD, Env:SEED_USER2_PASSWORD
npm run dev
```

Abre [localhost:3000](http://localhost:3000). Usa los nombres de usuario configurados en `.env`. Las contraseñas iniciales solicitadas se introducen en esos prompts; no están incluidas en ningún archivo del proyecto. Cambia las contraseñas desde Mi perfil después de iniciar sesión. El seed conserva las cuentas existentes y sus hashes.

## Qué funciona

**Calendario y categorías:** al crear desde el calendario puedes elegir el tipo de registro (actividad, tarea, sesión fotográfica, stream, etc.). Además, las tareas y actividades genéricas aparecen como registros relacionados en la pestaña vinculada a su categoría. Por ejemplo, una actividad con categoría «Sesiones fotográficas» se encuentra también en Sesiones fotográficas, sin crear otra copia. Su estado y formulario siguen siendo los de la actividad original. Para una sesión con fotógrafo, presupuesto y demás campos específicos, elige el tipo «Sesiones fotográficas» al crearla. Las asociaciones se editan en Configuración → Categorías → Pestaña vinculada; las categorías iniciales se vinculan automáticamente al aplicar la migración.

- Login privado con bcrypt, sesión opaca persistida, cookies HttpOnly, caducidad, rate limiting en PostgreSQL, logout, cambio de contraseña y cierre de sesiones. Sin registro público.
- Perfil, preferencias, temas claro/oscuro/sistema, navegación móvil, búsqueda y acciones rápidas con Ctrl K.
- Dashboard con widgets reordenables y ocultables; Mi día con tareas, agenda, hábitos, proyectos, notas y compromisos.
- CRUD persistente de todos los módulos de navegación, categorías con HEX y archivado, prioridad, privacidad, favoritos, checklist, filtros, lista, tarjetas y Kanban.
- Calendario mensual, semanal, diario y próximos eventos; mover eventos arrastrando, edición de horarios, repeticiones simples y exportaciones CSV/ICS.
- Diario siempre privado, texto o Markdown almacenado como texto seguro, autoguardado opcional al editar una entrada existente.
- Contactos, aportes, regalos físicos, recompensas, entregas, mensajes y plantillas en tres idiomas. Copiar mensajes/enlaces es manual; no se envían mensajes.
- Ideas, publicaciones planificadas internamente, streams, colaboraciones, proyectos, inventario, sesiones, convenciones, sets, ventas, metas, finanzas y estadísticas.
- Donación confirmada → transacción única, agradecimiento y recompensa si se especifica. Regalo recibido → agradecimiento y recompensa sin ingreso monetario. Venta confirmada → ingreso y entrega con enlace del set. Stream/sesión → tareas relacionadas. Calendario, metas y recordatorios derivan los datos accesibles.
- Papelera y restauración. Los registros compartidos se pueden editar por ambos usuarios, pero solo el propietario puede eliminarlos o cambiar su visibilidad.

## Alcance de esta versión

Esta es una **primera versión funcional**, no una implementación exhaustiva de los 43 apartados del documento. [ROADMAP.md](ROADMAP.md) enumera los pendientes y [VALIDATION.md](VALIDATION.md) separa lo probado de lo no verificado.

No hay SMTP, recuperación por correo, push, sincronización con plataformas ni publicación automática. No hay carga binaria de archivos, editor enriquecido, moodboard visual ni OAuth. Las imágenes y archivos se referencian mediante enlaces HTTPS, accesibles solo tras autorización. El texto Markdown no se transforma en HTML.

Los componentes de cosplay se siguen mediante checklist, sin estados individuales de compra/envío. Las recurrencias se visualizan en el calendario, sin generar instancias independientes. Mi día y el dashboard comparten sus widgets. Las estadísticas son básicas y los recordatorios se consultan al abrir la aplicación, sin proceso en segundo plano. Las preferencias de idioma están limitadas a español de Chile. No hay soporte multimoneda con conversión automática.

La consulta inicial carga hasta 1.000 registros accesibles y 5.000 movimientos; la paginación de tablas se hace en el navegador. Antes de superar esos límites conviene implementar paginación por cursor en el servidor. La arquitectura usa un agregado común con payload validado por módulo en lugar de una tabla por cada entidad especializada.

## Arquitectura

```text
src/app/             App Router, páginas privadas y API
src/components/      interfaz, editor y configuración
src/lib/modules.ts   catálogo de módulos y sus campos
src/lib/validation.ts contratos Zod y reglas de datos
src/lib/records.ts   autorización, transacciones y automatizaciones
src/lib/auth.ts      sesiones y credenciales
src/lib/policy.ts    políticas de visibilidad y moneda
prisma/              modelo, migración SQL y seed
scripts/             pruebas locales y restablecimiento administrativo
tests/               dominio, integración HTTP y navegador
```

Next.js 16, React 19, TypeScript, CSS con variables y Lucide. Prisma 6.19 para PostgreSQL; versiones exactas resueltas en `package-lock.json`. Se usaron controles nativos y CSS propio para reducir dependencias. Las herramientas transitivas `effect` y `deepmerge-ts` se fijan mediante overrides compatibles para resolver avisos de seguridad.

Las fechas se guardan como instantes UTC y los formularios convierten explícitamente la zona de cada perfil. Los importes usan Decimal en PostgreSQL y se resumen por moneda. Los permisos se aplican en las consultas, operaciones y exportaciones; ocultar enlaces en la interfaz no constituye el control de acceso. Una referencia compartida no puede apuntar a un recurso privado.

## Comprobaciones

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run verify:local
npm run verify:browser
```

`verify:local` crea PostgreSQL temporal en `.test-runtime`, aplica la migración, genera contraseñas aleatorias de prueba y comprueba los endpoints reales. No usa tu `.env` ni tu base habitual. `verify:browser` añade Edge sin interfaz en Windows y guarda capturas en `test-results`. Configura `channel` en `playwright.config.ts` para usar otro navegador instalado. En entornos restringidos puede necesitar permisos para ejecutar PostgreSQL/Edge. No ejecutarlo como root; usa una cuenta de desarrollo.

## Administración

Restablecer una contraseña sin correo:

```powershell
$env:RESET_USERNAME = Read-Host 'Usuario'
$env:RESET_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Nueva contraseña' -AsSecureString)).Password
npm run db:reset-password
Remove-Item Env:RESET_USERNAME, Env:RESET_PASSWORD
```

Esta acción invalida todas las sesiones de esa cuenta. Solo debe ejecutarla quien administra la instalación y tiene acceso a la base de datos. Para backups y restauración consulta [DEPLOYMENT.md](DEPLOYMENT.md).
