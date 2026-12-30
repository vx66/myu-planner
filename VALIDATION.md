# Validación — 2026-12-30

## Categorías y pestañas relacionadas

- Compilación de producción, lint, TypeScript y diez pruebas de dominio/seguridad correctos.
- Trece comprobaciones de integración (incluido el contenedor de la suite) correctas con PostgreSQL temporal: asociación por categoría, búsqueda, CSV, privacidad, edición sin duplicación, renombrado, archivado y desvinculación.
- Migración probada en un esquema aislado con categorías existentes. Asocia categorías iniciales sin modificar registros.
- Dos pruebas de Edge correctas: creación/edición de actividad relacionada desde calendario y pestaña, selección de tipo sesión con sus campos propios y regresión general responsive.
- La migración también se aplicó a la base local persistente. No se modificó el servidor de producción ni se desplegaron cambios.

## Personaje decorativo

- PNG local de 1261 × 1247 con canal alfa comprobado: fondo exterior transparente y sin recuadro blanco.
- Revisado en Edge a 1440, 1024, 390 y 320 px, en claro y oscuro: imagen cargada, sin superposición con el saludo o próximos eventos, y sin desbordamiento horizontal.
- Tamaño reservado de 112 px en escritorio, 88 px en tablet y 72 px en móvil; sin interacción ni animación.
- Lint y TypeScript correctos. Capturas en `.local-data/`, excluidas de Git.

## Corrección del entorno local y legibilidad

- Política CSP comprobada con `next dev` en localhost: React puede depurar sin el error de `eval`; una prueba independiente comprueba que producción no permite `unsafe-eval`.
- Siete pruebas de dominio y seguridad correctas; lint y TypeScript sin errores.
- Comprobación en Edge del servidor local activo: sin errores de consola/CSP y sin desbordamiento horizontal en inicio, tareas, calendario y perfil, tanto a 1440 px como a 390 px.
- Textos base de 18 px y navegación de 15 px comprobados mediante estilos calculados; unidades rem y tema claro con superficies menta. Capturas locales en `.local-data/`.

## Entorno

Windows, Node.js 24.18.0, Next.js 16.5.3, React 19.3.1, Prisma 6.19.0. Integración probada con PostgreSQL 18.1 temporal en localhost. Compose propone PostgreSQL 17. Las versiones resueltas están fijadas en el lockfile.

## Comprobaciones ejecutadas

- `npm run build`: compilación de producción correcta.
- `npm run typecheck`: sin errores.
- `npm run lint`: sin errores ni advertencias.
- `npm test`: 6 pruebas de dominio correctas.
- `npm run verify:browser`: migración sobre PostgreSQL vacío, seed, 11 comprobaciones HTTP (incluido el contenedor de la suite) y una prueba de navegador sobre la compilación de producción local, todas correctas.
- `npm audit`: sin vulnerabilidades tras actualizar las dependencias transitivas mediante overrides.

## Flujos verificados

Autenticación y cookies; rechazo de acceso anónimo; validación del origen CSRF; privacidad de tareas, diario, búsqueda y exportaciones entre las dos cuentas; edición autorizada de registros compartidos; eliminación restringida al propietario; conflictos de versión; creación/edición de categorías; eventos y exportaciones; aporte confirmado con recompensa/agradecimiento/transacción única; cambios de monto sin duplicar; ocultación de datos derivados al privatizar un aporte; reembolso sin mantener el ingreso; regalos físicos sin ingreso; venta con entrega y enlace privado; papelera/restauración; streams y tareas generadas; checklist; hábitos; rate limit; conversión de ideas idempotente; conservación de mensajes editados; cambio de contraseña, cierre de sesiones y seed sin sobrescribir credenciales modificadas.

En Edge se verificaron login, creación de tarea mediante formulario, persistencia al recargar, tema oscuro, navegación móvil, calendario y ausencia de desbordamiento horizontal a 390 px. Las capturas se guardan localmente en `test-results/`, excluido de Git. La prueba comprueba errores de JavaScript de la página.

Rediseño del frontend: patrones geométricos CSS, captura rápida persistida de tareas para hoy, calendario lateral, temporizador con ajuste/inicio/pausa/reinicio, y calendario mensual con acceso al detalle de días con varias actividades. Se verificaron las vistas clara y oscura en escritorio y móvil. No se añadieron imágenes decorativas ni paisajes.

## Límites de la validación

No hay Docker instalado: no se construyeron imágenes ni se arrancó Compose. No se ejecutó Dokploy, no se publicó ningún dominio y no se hizo un despliegue. Los procedimientos de backup/restauración están documentados pero no se ensayaron con contenedores en este equipo.

No se probó SMTP, push ni APIs sociales porque no están implementados. No hubo auditoría independiente de seguridad ni pruebas de carga. No se certifica el cumplimiento completo de accesibilidad ni del documento original: el alcance básico y las ampliaciones pendientes están en ROADMAP.md.
