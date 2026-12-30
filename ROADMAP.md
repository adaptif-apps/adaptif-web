# Adaptif Website & Tools: Roadmap v1

Hoja de ruta viva organizada en 4 etapas hacia la v1.

## Etapa 1: Fundación y estabilidad
- [x] Sitio público Astro con diseño global (`tokens.css` y `global.css`).
- [x] Toolbox interno (`/toolbox`) y acceso local/producción en Vercel.
- [x] Endpoints vivos del Brand Kit (`/brand-style/kit`, `adaptif.css`, `adaptif-core.css`, `tokens.json`, `guide.md`).
- [x] 9 activos oficiales extraídos del PDF en `public/brand/` (SVG vectoriales + PNG/JPG).
- [ ] Verificar variables de entorno y respaldo de datos en todas las herramientas internas.

## Etapa 2: Flujos principales completos
- [x] Adaptif Leads modularizado con listas, filtros, estadísticas y alcance de correos.
- [x] Adaptif Brand Style navegable con vista previa de tokens, tipografía y componentes.
- [x] Compartir Brand Kit desde un solo enlace carpeta con soporte HTML y JSON.
- [ ] Completar flujos de punta a punta de Campaign Builder / Academy sin pasos manuales.

## Etapa 3: Ergonomía, UI/UX y código limpio
- [x] Botones, etiquetas y modales unificados con animaciones de apertura y cierre.
- [x] Índice automático de clases reutilizables dentro de `guide.md`.
- [x] Capa de 24 tokens semánticos `light-dark()` y sombra proyectada global `--shadow-ui-drop`.
- [x] Auditoría automática de contraste WCAG Dark + Light (`npm run audit:contrast`).
- [ ] Modularizar archivos grandes pendientes (`brand-style.astro`, `studio-adaptif-9x4k.astro`, `AppLayout.astro`).
- [ ] Unificar estados vacíos y retroalimentación de errores en todas las herramientas del Toolbox.

## Etapa 4: Pulido final v1
- [x] Modal minimalista de **Adaptif Brand Kit** con textos en una sola línea.
- [ ] Revisión final de accesibilidad, contraste y diseño móvil en rutas principales.
- [ ] Pulido cosmético de microinteracciones y consistencia de copy en toda la suite.
