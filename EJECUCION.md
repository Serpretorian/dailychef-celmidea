# EJECUCION — Brief de implementación para el modelo programador

> Instrucciones operativas para construir la app descrita en `PLAN.md`.
> Leé `PLAN.md` completo antes de escribir una línea de código: este archivo
> asume sus decisiones (PWA estática sin build step, vanilla JS, localStorage,
> navegación por hash, semántica de doble puntero §4 del plan).

## Reglas generales

1. **Stack fijo:** HTML + CSS + JavaScript (módulos ES) planos. Sin npm, sin
   bundler, sin framework, sin backend. Un navegador moderno sirve todo.
2. **Idiomas:** todo texto visible por el usuario (UI, recetas, avisos) en
   **español neutro** (usuario chileno). Identificadores y comentarios de
   código en inglés (convención). Documentación del repo en español.
3. **Sin datos externos en runtime:** ninguna petición a internet salvo el
   propio service worker cacheando el bundle. Cero CDNs, cero fuentes web:
   usar fuente del sistema (`system-ui`) o una fuente local si se incluye.
4. **Calidad de UI:** la app debe verse cuidada y premium (ver §7 del plan:
   tipografías grandes, chips semánticos, tema oscuro). No entregues una
   lista HTML sin estilos.
5. **Verifica cada fase contra sus criterios de aceptación antes de seguir.**

---

## Fase 0 — Verificación de entorno y del panel real

- [ ] Confirmar directorio de trabajo: `~/Proyectis/CelMidea` (git init).
- [ ] Descargar el manual oficial del MY-PC6007B (link «Manual Descargar» en
      https://www.mideastore.cl/olla-multicook-57-litros/p ) y verificar la
      nomenclatura EXACTA de las 12 funciones + «Mi Receta» + «Mantener
      Caliente» + niveles de presión y válvula en el panel chileno.
- [ ] Actualizar la tabla §2 de `PLAN.md` si difiere. **Los nombres de
      `device.function` de TODAS las recetas salen de esa tabla.**
- [ ] Definir los nombres como constante única en `js/device.js`:
      `export const DEVICE = { functions: [...], levels: [...], valves: [...] }`
      y validar recetas contra ella (ninguna función fuera de lista).

## Fase 1 — Esqueleto de la app + PWA base

Crear la estructura del §6 del plan. En esta fase ya debe existir:

- `index.html` con shell de app: header con título, contenedor de vista,
  nav inferior (Biblioteca / Mis recetas / Ajustes).
- Router hash mínimo (`js/app.js`): rutas `#/library`, `#/recipe/:id`,
  `#/recipe/:id/cook`, `#/history`, `#/settings`. Botón back del teléfono =
  history normal, sin recargas.
- `manifest.webmanifest`: nombre «DailyChef», `display: "standalone"`,
  `theme_color` oscuro, `background_color` oscuro, íconos 192 y 512
  (máscara + cualquier maskable). Los íconos pueden generarse como PNG
  simples (un glyph de olla estilizado sobre fondo oscuro está bien; que se
  vea limpio, no un cuadrado con texto).
- `sw.js` con precache de TODOS los assets + `data/recipes.json`, estrategia
  cache-first, constante de versión `CACHE = "dailychef-v1.0.0"` y limpieza
  de caches viejos en `activate`.
- `js/store.js`: API de estado (§5.2 del plan) sobre localStorage con clave
  `dailychef.state.v1`, funciones puras de lectura/escritura. Ninguna otra
  parte del código toca localStorage directamente.

**Criterio:** abrir con `python3 -m http.server` (o similar) muestra el shell
navegable y el SW registra sin errores (chrome://serviceworker-internals o
DevTools > Application).

## Fase 2 — Modelo de datos + recetas semilla

Implementar la validación de esquema (`js/schema.js`):

- `validateRecipe(recipe)` → lanza con mensaje claro si falta algo requerido,
  si `device.function` ∉ `DEVICE.functions`, si `difficulty` inválida, etc.
- Ejecutar la validación al arrancar sobre TODO el corpus (fail fast en
  desarrollo; en producción, console.warn y excluir la receta problemática).

Cargar el corpus desde `data/recipes.json` (objeto `{ "recipes": [...] }`).

**Incluir de inmediato estas 2 recetas semilla** (ya normalizadas al
dispositivo; sirven de patrón de oro para las demás):

```json
{
  "id": "cazuela-de-vacuno",
  "title": "Cazuela de vacuno",
  "category": "Sopas y cazuelas",
  "servings": 6,
  "difficulty": "facil",
  "totalMinutes": 95,
  "tags": ["chilena", "carne", "verduras", "casera"],
  "risk": null,
  "source": {
    "kind": "comunitaria",
    "name": "TrendTIC (receta para la Daily Food)",
    "url": "https://www.trendtic.cl/2023/05/aprende-a-cocinar-estos-ricos-platos-calientes-para-pasar-el-frio-en-tu-olla-multicoccion%ef%bb%bf/"
  },
  "ingredients": [
    { "group": "Base", "qty": "1", "unit": "cucharada", "item": "aceite" },
    { "group": "Base", "qty": "1", "unit": "kg", "item": "tapapecho" },
    { "group": "Base", "qty": "1/2", "unit": "unidad", "item": "pimentón en tiras" },
    { "group": "Base", "qty": "2", "unit": "dientes", "item": "ajo" },
    { "group": "Base", "qty": "1", "unit": "unidad", "item": "zanahoria en tiras" },
    { "group": "Base", "qty": "1", "unit": "ramita", "item": "apio" },
    { "group": "Base", "qty": "6", "unit": "unidades", "item": "papas" },
    { "group": "Base", "qty": "1", "unit": "taza", "item": "porotos verdes" },
    { "group": "Base", "qty": "6", "unit": "trozos", "item": "zapallo" },
    { "group": "Base", "qty": "6", "unit": "trozos", "item": "choclo" },
    { "group": "Líquidos y aliños", "qty": "1 1/2", "unit": "litro", "item": "agua fría" },
    { "group": "Líquidos y aliños", "qty": "3", "unit": "cucharadas", "item": "arroz" },
    { "group": "Líquidos y aliños", "qty": "1", "unit": "cucharada", "item": "sal" },
    { "group": "Líquidos y aliños", "qty": "1", "unit": "pizca", "item": "orégano" },
    { "group": "Al final", "qty": "", "unit": "", "item": "perejil picado" }
  ],
  "steps": [
    {
      "text": "Coloque la carne, los dientes de ajo y el pimentón en la olla. Presione «Saltear» para sellar la carne (comienza en 30 min por defecto).",
      "device": { "function": "Saltear", "timeMinutes": 30, "lid": "abierta", "valve": null, "level": null },
      "tip": "Selle la carne por todos lados para que la cazuela tome sabor. Revuelva de vez en cuando.",
      "timer": false
    },
    {
      "text": "Cuando la olla termine de saltear y entre en «Mantener Caliente», agregue las verduras, el agua con sal y el arroz. Cierre la tapa herméticamente.",
      "device": { "function": "Saltear → agregar", "timeMinutes": null, "lid": "cerrada", "valve": "Sealing", "level": null },
      "tip": "Verifique que la junta de la tapa esté bien colocada.",
      "timer": false
    },
    {
      "text": "Presione «Sopa» (o «Mi Receta» en 25 min si quiere más control) y deje cocinar a presión.",
      "device": { "function": "Sopa", "timeMinutes": 25, "lid": "cerrada", "valve": "Sealing", "level": "A Punto" },
      "tip": null,
      "timer": true
    },
    {
      "text": "Al terminar (bip), la olla pasa a «Mantener Caliente». Mueva la válvula a «Venting» con cuidado para liberar la presión.",
      "device": { "function": "Liberar presión", "timeMinutes": null, "lid": "cerrada", "valve": "Venting", "level": null },
      "tip": "Mantenga las manos y la cara lejos del vapor caliente.",
      "timer": false
    },
    {
      "text": "Abra la tapa, agregue el perejil picado y sirva.",
      "device": { "function": null, "timeMinutes": null, "lid": "abierta", "valve": null, "level": null },
      "tip": "Pruebe y ajuste la sal antes de servir.",
      "timer": false
    }
  ],
  "notes": ["Receta original de TrendTIC para la Midea Daily Food; ajustado el tiempo de «Sopa» a 25 min según el texto original."],
  "image": null
}
```

```json
{
  "id": "arroz-blanco",
  "title": "Arroz blanco",
  "category": "Arroces y granos",
  "servings": 4,
  "difficulty": "facil",
  "totalMinutes": 40,
  "tags": ["base", "acompañamiento", "rapido"],
  "risk": null,
  "source": {
    "kind": "original",
    "name": "Recetario oficial Midea (adaptado del portugués)",
    "url": "https://studylib.net/doc/27737830/11677-livro-de-receitas---panela-de-pressa--o-ele--trica-..."
  },
  "ingredients": [
    { "group": "Arroz", "qty": "2", "unit": "tazas", "item": "arroz blanco, lavado y escurrido" },
    { "group": "Arroz", "qty": "1", "unit": "hoja", "item": "laurel" },
    { "group": "Arroz", "qty": "1", "unit": "cucharadita", "item": "sal" },
    { "group": "Arroz", "qty": "", "unit": "", "item": "agua hasta la línea interior de la olla según tazas de arroz" }
  ],
  "steps": [
    {
      "text": "Lave el arroz hasta que el agua salga clara y escúrralo bien.",
      "device": { "function": null, "timeMinutes": null, "lid": null, "valve": null, "level": null },
      "tip": "Quitar el almidón evita que se apelmine.",
      "timer": false
    },
    {
      "text": "Ponga el arroz, la sal y el laurel en la olla. Agregue agua hasta la línea que corresponde a la cantidad de tazas (use el vaso medidor incluido).",
      "device": { "function": null, "timeMinutes": null, "lid": null, "valve": null, "level": null },
      "tip": "Distribuya el arroz parejo con la espátula.",
      "timer": false
    },
    {
      "text": "Cierre la tapa firmemente y deje la válvula en «Sealing». Presione «Arroz» y elija nivel «A Punto».",
      "device": { "function": "Arroz", "timeMinutes": null, "lid": "cerrada", "valve": "Sealing", "level": "A Punto" },
      "tip": "«A Punto» es el nivel recomendado para arroz blanco.",
      "timer": false
    },
    {
      "text": "Al oír el bip, la olla pasa a «Mantener Caliente». Mueva la válvula a «Venting», espere que salga todo el vapor y abra.",
      "device": { "function": "Liberar presión", "timeMinutes": null, "lid": "cerrada", "valve": "Venting", "level": null },
      "tip": "Suelte el arroz con la espátula antes de servir.",
      "timer": false
    }
  ],
  "notes": ["Traducido y adaptado del libro oficial de Midea (versión brasileña del panel) al panel chileno."],
  "image": null
}
```

**Criterio:** ambas recetas pasan `validateRecipe` y se ven en la biblioteca.

## Fase 3 — Recolección y normalización del corpus (objetivo: ≥ 40 recetas)

### Fuentes (por orden de prioridad)

1. **Recetario oficial Midea (BR, portugués)** — «Livro de Receitas Panela
   Elétrica de Pressão MIDEA PPA71/PPA72»: ~20 recetas completas para un
   panel casi idéntico. URL: ver semilla «arroz-blanco» (studylib). Traducir
   al español y mapear teclas (Carnes→Carnes, Feijão→Porotos, Minha
   Receita→Mi Receta, etc.).
2. **Ebook oficial Midea BR (multicooker con tapa de presión)** — sección
   «panela de pressão elétrica»: medalhão de mignon, sopa de cebola,
   moqueca, feijoada, risoto de funghi, ossobuco, iogurte, homus, etc.
   URL: https://www.midea.com/content/dam/midea-aem/br/portateis/fritadeiras-eletricas/multi-cookfryer-midea/ebook_multicooker_midea_A_v5-compactado.pdf
3. **Blog Midea México** (recetas en español para ollas de presión Midea,
   p. ej. macarrones con queso): https://www.midea.com/mx/blog/ver-todas/recetas
4. **TrendTIC (Chile)** — 3 recetas específicas de la Daily Food (cazuela,
   sopa de carne, charquicán vegetariano): URL en la semilla 1. Extraer las
   otras 2.
5. **Recetas comunitarias/adaptadas** de multicookers y ollas de presión
   eléctricas genéricas (Instant Pot, FoxyChef «multicooker», blogs
   hispanos). Buscar: «olla eléctrica presión receta <plato>», «multicooker
   receta», YouTube «olla midea receta». Marcar SIEMPRE `kind: "adaptada"`.

### Reglas de normalización (obligatorias)

1. Cada paso debe poder ejecutarse con los controles de la tabla §2 del plan.
   Si la receta original usa una función que no existe, reescribirla a
   «Mi Receta» (manual con minutos) o «Saltear», lo que corresponda.
2. Pasos con cocción bajo presión indican SIEMPRE tapa cerrada + válvula
   Sealing + nivel de presión (o «A Punto» si la original no especifica).
3. Liberación: si la original no especifica, usar liberación rápida
   (Venting) para platos rápidos y liberación natural (esperar 5–10 min
   antes de Venting) para sopas/legumbres — reflejarlo como paso propio con
   `timer: true` si es natural.
4. Receta adaptada ⇒ nota: «Receta adaptada de otra olla eléctrica a
   presión; los tiempos pueden requerir ajuste la primera vez que la hagas.»
5. Legumbres/granos ⇒ `risk: "legumbres"` + paso/aviso de no superar ½ olla.
   Sopas cremosas/avena ⇒ `risk: "liquidos-espumosos"` (máx ⅓).
6. Sin imágenes salvo que la fuente sea propia/libre; `image: null` está bien.
7. Categorías objetivo (balancear el corpus): Carnes (8+), Aves (6+),
   Pescados/mariscos (4+), Sopas y cazuelas (6+), Arroces y granos (5+),
   Legumbres (5+), Pastas (3+), Verduras/guarniciones (4+), Dulces y
   postres (4+), Desayunos y bases (3+). Ofrecer también 2–3 vegetarianas
   por categoría principal.
8. Registrar TODA fuente en `data/recipes.meta.json`:
   `{ compiledAt, count, sources: [{name, url, recipes: [ids]}] }`.
9. Toda receta pasa `validateRecipe` + revisión manual de tiempos
   plausibles (p. ej. pollo entero < 90 min; arroz 10–15 min a presión).

### Formato de captura sugerido

Trabajar primero en `data/captura/recetas-crudas.md` (texto plano por receta:
fuente, ingredientes, pasos originales) y luego normalizar a JSON. Así queda
trazabilidad si algo se pierde.

**Criterio:** ≥ 40 recetas validadas, todas con fuente, corpus balanceado por
categoría, `recipes.meta.json` completo.

## Fase 4 — Features (implementar en este orden)

### 4.1 Store y persistencia (`js/store.js`)

- `getState()`, `saveState()` (throttle a cambios, no por cada render).
- `getProgress(recipeId)`, `setViewing(recipeId, n)`, `advance(recipeId)` (aplica
  semántica §4 del plan), `finishRecipe(recipeId)`, `resetRecipe(recipeId)`.
- `getRating(recipeId)`, `setStars(recipeId, n)`, `addPersonalNote(...)`.
- `exportData(): Blob` (JSON de progress+ratings+settings) e
  `importData(text)` con merge (mayor `timesCooked`/fecha gana; nunca
  sobrescribir con datos más viejos sin confirmar).

### 4.2 Biblioteca (`js/views/library.js`)

- Render de cards + buscador (normalizar acentos para buscar) + filtros
  (categoría, dificultad, estrellas ≥ n, probadas/sin probar, «con
  progreso» primero si hay receta activa).
- Badge «En curso — paso N» en cards con `status: "active"`.

### 4.3 Detalle de receta (`js/views/recipe.js`)

- Header: título, meta (porciones, tiempo, dificultad, fuente, estrellas).
- Ingredientes agrupados + «equipo necesario» derivado de los pasos (canasto
  de vapor si algún paso usa «Vapor», espátula, vaso medidor).
- Botones: «Cocinar ahora» (o «Continuar en el paso N» si hay progreso, con
  menú de 3: continuar / ver ingredientes / reiniciar) y «Valorar ★».

### 4.4 Modo guiado (`js/views/guided.js`) — el corazón

- Implementar EXACTAMENTE la semántica de doble puntero (PLAN §4). Tests
  manuales del checklist final lo verifican.
- Banner de revisión: si `viewingStep < progressStep`, mostrar arriba
  «Estás viendo un paso anterior» + botón «Volver a donde quedé (paso N)».
- Chips de `device` grandes y coloreados (§7 del plan). `function: null`
  y `text` puramente manual = paso sin chips.
- Barra de progreso fina arriba (paso n de N).
- Aviso de seguridad si `risk != null` al ENTRAR al modo guiado (pantalla
  intermedia antes del paso 1, solo la primera vez de esa receta activa).
- Al finalizar: pantalla de cierre «¡Listo!» → valoración por estrellas
  (opcional, se puede saltar) → volver a biblioteca. Marca `status: "done"`,
  `timesCooked++`, `lastCookedAt = hoy`.

### 4.5 Temporizador (`js/timer.js`)

- Por paso con `timer: true` y `timeMinutes`: botón «Iniciar temporizador
  (N min)» con cuenta regresiva en pantalla, sigue corriendo al navegar
  atrás (estado global, no por vista).
- Al terminar: sonido (Web Audio API, beep triple) + `navigator.vibrate` si
  existe. Toggle de sonido en Ajustes.
- Sobrevive recarga: guardar `timerEndsAt` (epoch) en state y recalcular al
  reabrir. (Nice-to-have v1.1 si complica: opcional, pero documentar.)

### 4.6 Historial y ajustes (`js/views/history.js`, `settings.js`)

- «Mis recetas»: probadas con estrellas, veces cocinadas, última fecha,
  nota personal editable (inline), y filtro «solo ★ 4+» para «qué repito».
- Ajustes: tamaño de texto (normal/grande), sonido on/off, export/import
  de datos, versión de corpus.

**Criterio:** recorrida completa de usuario sin errores: buscar receta →
ver ingredientes → cocinar → retroceder → volver al punto → temporizador →
terminar → valorar → ver en Mis recetas.

## Fase 5 — PWA hardening y auditoría offline

- Precache COMPLETO revisado: abrir DevTools > Application > Cache Storage
  y verificar que cada asset referenciado esté cacheado.
- **Test de desconexión:** con el servidor local corriendo, marcar DevTools
  Offline → recargar → la app debe funcionar íntegra (incluidas recetas).
- Lighthouse PWA audit: objetivo «Installable» sí; Best Practices sin
  errores graves.
- Tamaño total del bundle razonable (< 3 MB sin imágenes).
- Bump de `CACHE` y de `recipes.meta.json.compiledAt` al cambiar datos.

## Fase 6 — Despliegue e instalación en el teléfono

1. Crear repo Git (GitHub privado o público, da igual) y activar
   **GitHub Pages** en la rama main (Settings → Pages).
2. Subir; verificar `https://<user>.github.io/<repo>/manifest.webmanifest`
   responde y `sw.js` está en la RAÍZ del scope.
3. En el teléfono Android, una vez con internet: abrir la URL en Chrome →
   menú ⋮ → «Añadir a pantalla de inicio» → abrir desde el ícono (fullscreen,
   sin barra de navegador).
4. Probar en el teléfono el flujo completo en modo avión: debe funcionar
   TODO (es el test de aceptación final real).
5. Recordar al usuario: exportar sus datos desde Ajustes tras cocinar por
   primera vez (respaldo).

### Plan B — APK sin hosting (solo si el usuario lo prefiere)

Mismo código servido dentro de Capacitor (`npx cap add android`), sin
service worker necesario (assets empaquetados), instalar el APK habilitando
«fuentes desconocidas». Solo ejecutar si el usuario rechaza GitHub Pages.

---

## Checklist de aceptación final (definición de hecho)

- [ ] ≥ 40 recetas validadas, con fuente, corpus balanceado.
- [ ] Instalada en el teléfono como app propia (ícono, fullscreen).
- [ ] **Modo avión:** biblioteca, recetas, ingredientes y modo guiado 100%
      funcionales sin internet.
- [ ] Cocinar una receta hasta el paso 3, matar la app, reabrir → ofrece
      continuar exactamente en el paso 3.
- [ ] En el paso 3, apretar «Atrás» dos veces, apretar «Siguiente» dos
      veces → vuelve al paso 3 con el banner de revisión desapareciendo
      solo cuando corresponde.
- [ ] «Atrás» NUNCA reduce el punto de progreso real (verificar en storage).
- [ ] Temporizador suena y vibra; sigue corriendo si navego a otro paso.
- [ ] Terminar receta → pide estrellas → «Mis recetas» muestra 1 vez
      cocinada, fecha y valoración.
- [ ] Valorar 5★, recargar → persiste.
- [ ] Exportar datos → borrar datos del sitio → importar → todo vuelve.
- [ ] Receta con `risk: "legumbres"` muestra aviso de seguridad al iniciar.
- [ ] Recetas adaptadas muestran su nota de advertencia.
- [ ] Lighthouse: Installable OK; sin errores de consola.

## Fuera de alcance de v1 (NO implementar, aunque «sea fácil»)

Cuentas, backend, sync, compartir, iOS-específico, imágenes scraped con
derechos dudosos, escalado de porciones (v1.1).
