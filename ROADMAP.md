# Myu’s Diary — Roadmap

## Arquitectura y decisiones

Next.js App Router + React + TypeScript, Prisma 6 y PostgreSQL 17. Servicio de dominio único con autorización en cada operación. Los módulos usan un agregado Record con campos comunes tipados, payload validado, relaciones, checklist y transacciones normalizadas. Es una desviación deliberada del modelo de una tabla por módulo: reduce duplicación sin simular persistencia. La evolución hacia tablas especializadas se hará mediante migraciones.

Flujos: login → sesión opaca → espacio privado/compartido; crear/editar registro → validar y autorizar → transacción de automatizaciones → calendario, finanzas y notificaciones derivados. No hay conexiones reales con redes sociales.

## Fases implementadas — versión funcional inicial

- [x] 1. Autenticación, perfiles, sesiones, preferencias, diseño y temas.
- [x] 2. Dashboard configurable, Mi día, tareas, planner, calendario, categorías, notas, diario privado y registro diario de hábitos.
- [x] 3. Contactos, donaciones, regalos, recompensas, entregas y agradecimientos. Plantillas ES/EN/JA, referencias e historial relacionado.
- [x] 4. Ideas, publicaciones, streams y colaboraciones. Conversión idempotente de ideas y tareas/checklist desde streams.
- [x] 5. Proyectos, inventario, sesiones, convenciones, sets y ventas. Progreso por checklist y tareas automáticas de preparación/edición.
- [x] 6. Metas, finanzas, estadísticas y recordatorios internos. Monedas separadas y movimientos únicos por origen.
- [x] 7. Pruebas de dominio, HTTP y navegador; compilación, lint, tipos y documentación.
- [x] Dockerfile, Compose, health checks y guía de despliegue manual.
- [ ] Construcción y arranque de contenedores: requiere Docker, ausente en este equipo.
- [ ] Ensayo de backup/restauración y conexión HTTPS en la instalación real de Dokploy.
- Despliegue: reservado al usuario; no ejecutado.

Estas casillas describen el alcance básico implementado de cada módulo, no el cumplimiento exhaustivo de los 43 apartados del documento original.

## Ampliaciones pendientes del documento original

- [ ] Adjuntos binarios, carga de avatar, moodboard visual y selección de fotos. Actualmente se usan enlaces HTTPS; el avatar se configura como URL.
- [ ] Editor enriquecido y previsualización Markdown. El texto se almacena y muestra escapado, sin ejecutar HTML.
- [ ] Componentes de cosplay con estados individuales de compra, envío y fabricación; actualmente se utiliza checklist.
- [ ] Subtareas jerárquicas, etiquetas y plataformas como entidades editables y relaciones tipadas completas entre sesiones, sets y proyectos.
- [ ] Instancias de recurrencia independientes, excepciones, fechas de fin y recordatorios recurrentes. El calendario muestra repeticiones simples.
- [ ] Habit tracker mensual y estadísticas por frecuencia/objetivo; actualmente tiene registro diario e historial breve.
- [ ] Agenda de Mi día especializada y estado de ánimo/energía separado del diario. Por ahora comparte los widgets del dashboard.
- [ ] Publicaciones con variantes para múltiples plataformas y plantillas de stream reutilizables administrables.
- [ ] Entregas parciales como entidades separadas, conciliación de cantidades e historial detallado de valores anteriores/nuevos.
- [ ] Historial versionado de mensajes y asistente para fusionar contactos duplicados.
- [ ] Asistentes para generar sets, publicaciones y recompensas desde una sesión; actualmente genera tareas.
- [ ] Notificaciones programadas persistentes y preferencias detalladas por categoría/frecuencia. Las actuales se calculan al consultar los registros; el horario de silencio oculta la insignia.
- [ ] Recuperación por SMTP al configurar un proveedor. Actualmente existe restablecimiento administrativo seguro.
- [ ] Más widgets de dashboard, informes especializados, monedas adicionales, formatos e idiomas configurables.
- [ ] Paginación por cursor, pruebas de carga y mayor cobertura de accesibilidad. La carga inicial se limita a 1.000 registros y 5.000 movimientos.
- [ ] Revisión independiente de seguridad antes de gestionar datos especialmente sensibles.

## Dependencias y riesgos

PostgreSQL real requerido para integración. Docker no está instalado en el entorno inicial. Secretos de seed se configuran fuera del repositorio. SMTP, push y APIs sociales no configurados: no se mostrarán como integraciones disponibles. Adjuntos binarios quedan fuera de la primera implementación; usar enlaces HTTPS privados sujetos a autorización.
