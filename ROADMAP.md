# Adaptif Website & Tools: Roadmap v1

Hoja de ruta viva organizada en 4 etapas hacia la v1.

## Etapa 1: Fundación y estabilidad
- [x] Sitio público Astro con diseño global (`tokens.css` y `global.css`).
- [x] Toolbox interno (`/toolbox`) y acceso local/producción en Vercel.
- [x] Endpoints vivos del Brand Kit (`/brand-style/kit`, `adaptif.css`, `adaptif-core.css`, `tokens.json`, `guide.md`).
- [x] 9 activos oficiales extraídos del PDF en `public/brand/` (SVG vectoriales + PNG/JPG).
- [x] Verificar variables de entorno y respaldo de datos en todas las herramientas internas.
- [x] Resiliencia automática con reintento corto ante picos de IA en `generate-step.ts`.

## Etapa 2: Flujos principales completos
- [x] Adaptif Leads modularizado con listas, filtros, estadísticas y alcance de correos.
- [x] Adaptif Brand Style navegable con vista previa de tokens, tipografía y componentes.
- [x] Compartir Brand Kit desde un solo enlace carpeta con soporte HTML y JSON.
- [x] Librería de 25 componentes visuales reutilizables (incl. grafos lineales/ramificados de Imagen y Video, `Messaging Pillars Stack` y splits editoriales full-bleed `media-right` / `media-left`).
- [x] Conectar el prompt generador con el catálogo real de los 25 componentes y reglas de ritmo editorial determinísticas (`enforceDeckRhythm`, 14-18 slides sin repetir layouts).
- [x] Conectar el mini-set de imágenes generadas por campaña a los slides `media-right`, `media-left` y grafos de nodos de imagen/video.

## Etapa 3: Ergonomía, UI/UX y código limpio
- [x] Sistema global de jerarquía tonal (`L0`–`L4`), marcos `Frosted` vs `Volume`, fondos globales Dark/Light y `.adaptif-bg-dots`.
- [x] Estado global activo de vidrio frosted iluminado (`.adaptif-active-glow`) y barras/anillos de vidrio iluminado.
- [x] Auditoría automática de contraste WCAG Dark + Light (`npm run audit:contrast`).
- [x] Unificar `SAMPLE_SLIDES` entre `ComponentLibraryGallery` y `AcademyTemplatesGallery` (fuente única en `src/data/sampleSlides.ts`).
- [x] Cerrar el 100% de acento dinámico `--pack-accent` en todas las plantillas de `Slide Templates`.
- [ ] Modularizar archivos grandes pendientes (`brand-style.astro`, `studio-adaptif-9x4k.astro`, `AppLayout.astro`).

## Etapa 4: Pulido final v1
- [x] Modal minimalista de **Adaptif Brand Kit** con textos en una sola línea.
- [x] Coreografía global de motion sutil al cambiar de slide (`slideMotion.css`, respeta `prefers-reduced-motion`).
- [ ] **Roadmap Motion Graphics (componente por componente, estado final = PDF):**
  - [x] Base: Lenguaje de movimiento (`motionGraphics.css`) + átomo #1 `Motion Title + Description`.
  - [ ] Base: Lista escalonada / Checklist animada y Callout / Regla con trazo de borde.
  - [ ] Datos: `Metric + Trend Delta` (count-up + sparkline SVG) y `Score Meter` (arco progresivo).
  - [ ] Narrativa: `Before / After Delta` y `Timeline Strip` paso a paso.
  - [ ] Flujos: `Node Flow Diagram` y `Image Node Graph` con dibujado de cables y encendido secuencial.
  - [ ] Especiales: `Annotated Wireframe` (pines numerados) y `Live Render Progress` (Three.js + PDF asentado).
- [ ] Revisión final de accesibilidad, contraste y diseño móvil en rutas principales.
- [ ] Pulido cosmético de microinteracciones y consistencia de copy en toda la suite.
