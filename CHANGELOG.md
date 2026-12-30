# Changelog

## Categorías y vistas del calendario

- Las tareas y actividades del calendario aparecen también en la pestaña vinculada a su categoría, conservando su registro, estado, privacidad e historial originales.
- Asociaciones iniciales para sesiones fotográficas, streaming, redes sociales, cosplay, convenciones, recompensas y entregas. La migración actualiza las categorías existentes sin duplicar ni convertir registros.
- Configuración de «Pestaña vinculada» en categorías; renombrar o archivar una categoría conserva su asociación, y se puede desactivar explícitamente.
- Selector «Tipo de actividad» al crear desde el calendario, para registrar sesiones, streams y otros módulos con sus campos propios.
- API, búsqueda y exportaciones incluyen los registros asociados con los mismos permisos de visibilidad.

## Textos de la interfaz

- Sustituidas las frases de autoayuda del dashboard, login, navegación y pie por guiños discretos a anime y videojuegos: save point, backlog, side quests y episodios.
- Botones y mensajes operativos mantienen textos directos; «Guardar con cariño» pasa a «Guardar».
- Descripciones de módulos, estados vacíos y estadísticas revisadas para mantener un tono consistente.

## Preparación de Dokploy

- Añadido `compose.dokploy.yaml`: PostgreSQL, migraciones, seed y aplicación en orden; sin puerto del host y con variables limitadas por servicio.
- Guía de Environment, dominio HTTPS y retirada de contraseñas iniciales después del primer despliegue.
- No se subió código ni se ejecutó ningún despliegue.

## Personaje de Myu

- Incorporado el personaje original proporcionado por la usuaria, con fondo transparente, como detalle pequeño en el dashboard.
- Espacio propio junto a próximos eventos, tamaño reducido en móvil, sin animación ni superposición con controles.
- Asset local y copia de la carpeta pública en la imagen Docker.

## Legibilidad y tema menta

- Corregida la CSP de desarrollo para permitir la depuración de React y el WebSocket local; producción mantiene bloqueado `unsafe-eval`.
- Textos ampliados en navegación, formularios, dashboard, calendario y móvil; tamaños expresados en rem.
- Tema claro con fondo, tarjetas y barra lateral en tonos menta de mayor intensidad y mejor contraste del texto secundario.
- Icono de aplicación local y ocultación del indicador de desarrollo.

## Entorno local persistente

- Comando `npm run local` para iniciar PostgreSQL y Next.js juntos en localhost.
- Configuración local con credencial de base generada y datos persistentes excluidos de Git/Docker.
- Inicialización de usuarios sin sobrescribir contraseñas existentes; retirada de contraseñas de seed tras su uso.

## 0.2.0 — Rediseño del frontend

- Composición inspirada en las referencias: marco redondeado, navegación por tarjetas, buscador amplio y calendario lateral.
- Dashboard con saludo, próximos eventos reales, captura rápida persistente y temporizador con inicio, pausa, ajuste y reinicio.
- Calendario principal con panel lateral, progreso calculado y filtros de categorías.
- Decoración exclusivamente con patrones CSS geométricos; sin paisajes ni imágenes decorativas. Superficies planas y acentos discretos en claro/oscuro.
- Diseño responsive y pruebas de los nuevos controles. Sin despliegue.

## 0.1.0 — 2026-12-30

- Proyecto creado desde un repositorio vacío, con Next.js, React, TypeScript, Prisma y PostgreSQL.
- Sistema visual menta, navegación responsive, temas claro/oscuro/sistema, estados vacíos y formularios accesibles.
- Sesiones privadas, seed configurable, bcrypt, rate limiting, controles de origen y autorización en servidor.
- Módulos de organización personal, contenido, cosplay, comunidad y administración con persistencia real.
- Dashboard configurable, calendario, Kanban, búsqueda, CSV/ICS, papelera y restauración.
- Automatizaciones transaccionales y movimientos financieros únicos por registro de origen.
- Pruebas de dominio, integración con PostgreSQL temporal y navegador Edge.
- Dockerfile multietapa, Compose, health checks, migración y procedimientos manuales de despliegue y backup.
- No se realizó despliegue. Las funcionalidades avanzadas pendientes están documentadas en ROADMAP.md.
