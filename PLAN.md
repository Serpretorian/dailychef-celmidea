# PLAN — «DailyChef»: Asistente de recetas guiadas para la Midea Daily Food 5.7 L

> Documento de planeación. La implementación se delega a otro modelo siguiendo
> `EJECUCION.md`. Este archivo define QUÉ y POR QUÉ; aquel define CÓMO.

## 1. Contexto

El usuario adquirió una olla multicooker **Midea Daily Food 5.7 L** (modelo
MY-PC6007B, vendida en Chile). El recetario incluido es limitado. El objetivo
es replicar en su teléfono Android la experiencia de cocina guiada tipo
**Thermomix/Cookidoo**: recetas paso a paso, en pantalla grande, sin internet,
con memoria de progreso y valoración personal.

**No es una app social ni un producto comercial.** Es una herramienta personal
de un solo usuario, instalada permanentemente en su teléfono Android.

## 2. El dispositivo (restricciones físicas de las recetas)

Todo paso de receta DEBE expresarse con los controles reales del panel del
MY-PC6007B:

| Control | Valores posibles |
|---|---|
| Funciones de menú (12) | **Carne, Pollo, Verduras, Legumbres, Arroz, Sopa, Caldo, Vapor, Curry, Saltear, Asar, Cocción Lenta** |
| Funciones extra | Mi Receta (manual con minutos), Mantener Caliente (Keep Warm), Inicio retardado |
| Nivel de presión/sabor («Mi Sabor») | Suave / A Punto / Fuerte (solo en funciones con presión) |
| Válvula | **Sealing** (presión) / **Venting** (liberar vapor) |
| Tapa | Abierta (Saltear/Asar) / Cerrada-hermética (presión) |
| Temporizador de inicio diferido | hasta 12 h |

Capacidad 5.7 L, 1000 W, olla interior inox/antiadherente, 9 sistemas de
seguridad, sin bloqueo para niños.

**Verificación Fase 0 (hecha):** datos oficiales de la ficha del producto
mideastore.cl (MY-PC6007B): funciones «Saltear / Asar / Cocción lenta / Carne,
Curry, Sopa, Caldo, Vapor, Verduras, Pollo, Legumbres, Arroz / Inicio
retardado», Keep Warm sí, temporizador 12 h. La receta de TrendTIC confirma la
tecla «Mi Receta» en el panel chileno, por lo que se incluye como función
manual adicional. Esta tabla es la fuente de verdad de `device.function`.

### Seguridad de presión (debe reflejarse en la app)

- Legumbres/granos: llenar máximo ½ olla (espuman y pueden tapar la válvula).
- Sopas/papillas/avena: máximo ⅓; mejor liberación natural de presión.
- Liberación rápida: advertir sobre el vapor al mover la válvula a Venting.
- Las recetas con `risk: "legumbres" | "liquidos-espumosos"` muestran un aviso
  de seguridad destacado al entrar al modo guiado.

## 3. Requisitos funcionales

### RF1 — Biblioteca de recetas
- Lista de todas las recetas con buscador por nombre/ingrediente y filtros por
  categoría, dificultad, valoración y estado («ya probadas» / «sin probar»).
- Cada tarjeta muestra: nombre, categoría, tiempo total, porciones,
  estrellas (si tiene), badge de «en curso» si hay progreso activo.

### RF2 — Vista de ingredientes («mise en place»)
- Antes de iniciar el modo guiado, la app muestra la lista completa de
  ingredientes (agrupados si la receta lo requiere) para verificar que todo
  está a mano, más el equipo opcional (rejuela/canasto de vapor, espátula).
- Botón «Tengo todo, empezar a cocinar».

### RF3 — Modo guiado paso a paso (núcleo de la app)
- Un paso por pantalla, texto grande y de alto contraste (manos ocupadas,
  vista a distancia).
- Cada paso muestra, como chips grandes: función del panel, tiempo, nivel
  de presión, posición de válvula y estado de la tapa — solo los que apliquen.
- **Botón «Siguiente»**: avanza al paso siguiente.
- **Botón «Atrás»**: retrocede para revisar pasos anteriores **SIN perder el
  progreso real** (ver semántica en §4).
- **Botón «Volver a donde quedé (paso N)»**: visible solo si estás revisando
  pasos anteriores; devuelve al último punto de progreso.
- **Persistencia**: cerrar la app en cualquier momento y reabrirla (incluso
  días después) retoma la receta exactamente donde quedó, tanto el punto de
  progreso como el paso que estaba viendo.
- Temporizador por paso: los pasos con tiempo de cocción ofrecen botón
  «Iniciar temporizador (N min)» con cuenta regresiva, alarma sonora y
  vibración al terminar.
- Nota/dato opcional por paso (tips) mostrada en texto secundario.
- Al pasar el último paso: la receta se marca como «cocinada hoy», sube el
  contador de veces preparada y la app pide valoración por estrellas 1–5,
  editable después.

### RF4 — Historial y valoraciones
- Vista «Mis recetas»: probadas con estrellas, veces cocinadas, última fecha,
  nota personal opcional (p. ej. «la próxima con menos sal»).
- Estrellas visibles también en la biblioteca para decidir si repetir.

### RF5 — Respaldo de datos
- «Exportar mis datos»: descarga un JSON con progreso, valoraciones y notas
  (para no depender solo del almacenamiento del navegador).
- «Importar»: fusiona un JSON exportado.

### RF6 — Offline total
- Tras la primera carga, la app funciona 100% sin internet (service worker
  precachea aplicación + recetas). Sin backend, sin cuentas, sin analítica.

## 4. Semántica de progreso (regla de oro de la app)

Dos punteros por receta activa, ambos persistidos:

- `progressStep`: el avance REAL (paso más lejano alcanzado). Solo avanza con
  «Siguiente» cuando estás en ese punto. **Nunca retrocede con «Atrás».**
- `viewingStep`: el paso mostrado en pantalla (se mueve libre con ambos botones).

Reglas:
1. «Atrás» → `viewingStep--` (progreso intacto; se asume que revisás
   instrucciones pasadas mientras la olla trabaja).
2. Si `viewingStep < progressStep` → banner «Estás viendo un paso anterior» +
   botón «Volver a donde quedé (paso progressStep+1)».
3. «Siguiente» con `viewingStep < progressStep` → solo `viewingStep++`.
4. «Siguiente» con `viewingStep == progressStep` → `viewingStep++` y
   `progressStep++` (avance real).
5. Último paso + «Siguiente» → receta terminada (RF3).
6. «Reiniciar receta» → ambos a 0 (confirmación antes).
7. Abrir una receta con progreso activo → ofrece «Continuar en el paso N» o
   «Ver ingredientes» o «Reiniciar».

## 5. Modelo de datos

### 5.1 Receta (contenido estático, incluido en la app)

```jsonc
{
  "id": "cazuela-de-vacuno",           // slug estable, nunca cambia
  "title": "Cazuela de vacuno",
  "category": "Sopas y cazuelas",
  "servings": 6,
  "difficulty": "facil",              // facil | media | dificil
  "totalMinutes": 90,                  // tiempo total estimado (prep+cocción)
  "tags": ["chilena", "carne", "verduras"],
  "risk": null,                        // "legumbres" | "liquidos-espumosos" | null
  "source": {
    "kind": "original",               // original (recetario Midea) | comunitaria | adaptada
    "name": "TrendTIC / Midea Chile",
    "url": "https://..."
  },
  "ingredients": [
    { "group": "Carne y verduras", "qty": "1", "unit": "kg", "item": "tapapecho" },
    { "group": "Carne y verduras", "qty": "6", "unit": "unidades", "item": "papas" },
    { "group": "Aliños", "qty": "1", "unit": "cucharada", "item": "sal" }
  ],
  "steps": [
    {
      "text": "Coloque la carne, el ajo y el pimentón en la olla.",
      "device": {                      // solo claves aplicables
        "function": "Saltear",
        "timeMinutes": 30,
        "lid": "abierta",
        "level": null,
        "valve": null
      },
      "tip": "Sellar la carne dorla por todos lados.",
      "timer": true                    // ofrecer temporizador
    },
    {
      "text": "Agregue verduras, caldo y arroz. Cierre la tapa.",
      "device": {
        "function": "Sopa",
        "lid": "cerrada",
        "valve": "Sealing",
        "level": "A Punto"
      },
      "tip": null,
      "timer": false
    }
  ],
  "notes": ["El perejil se agrega al final, sin presión."],
  "image": null                        // opcional, solo si hay imagen libre
}
```

Validación de `device.function`: solo nombres del panel (§2). Una receta que
use una función inexistente NO pasa el checklist de la Fase 3.

### 5.2 Estado del usuario (localStorage, clave `dailychef.state.v1`)

```jsonc
{
  "progress": {
    "<recipeId>": {
      "progressStep": 2,
      "viewingStep": 2,
      "status": "active",             // active | done
      "startedAt": "2026-12-04T20:10:00Z",
      "updatedAt": "2026-12-04T20:32:00Z"
    }
  },
  "ratings": {
    "<recipeId>": {
      "stars": 4,                      // 1..5, null si sin valorar
      "timesCooked": 2,
      "lastCookedAt": "2026-12-04",
      "personalNote": "La próxima con menos sal."
    }
  },
  "settings": { "fontSize": "grande", "soundOn": true }
}
```

## 6. Arquitectura técnica

**Decisión: PWA estática sin build step.** Vanilla JS con módulos ES, HTML y
CSS planos, recetas como JSON estático incluido en el bundle, service worker
con precache total, estado en `localStorage`.

| Decisión | Alternativa | Razón de la elegida |
|---|---|---|
| PWA instalada (Chrome → «Añadir a pantalla de inicio») | APK nativo (Capacitor) | Sin toolchain Android ni firma; se instala con un toque; offline garantizado por service worker. El APK queda como plan B si el usuario rechaza hosting (ver §8). |
| Vanilla JS + módulos ES | Framework (React/Preact+Vite) | App pequeña y estable; cero dependencias; cualquier modelo/persona puede mantenerla sin npm. Menor superficie de error para el ejecutor. |
| localStorage | IndexedDB | Volumen de estado trivial (< 50 KB); API simple y sincrónica. IndexedDB solo si el corpus creciera a miles de recetas con imágenes. |
| Recetas como JSON estático precacheado | Recetas generadas/descargadas | Offline total desde el primer día; los datos se actualizan junto con la app. |
| Un único archivo `recipes.json` | Un JSON por receta | Menos requests; precache atómico; más simple de versionar. |

Estructura lógica (sin frameworks):

```
/                       index.html (shell)
  manifest.webmanifest
  sw.js
  icons/icon-192.png, icon-512.png (máscara + sunshine)
  css/styles.css
  js/app.js             bootstrap + router hash
  js/store.js           lectura de estado, persistencia, export/import
  js/views/library.js, recipe.js, guided.js, history.js, settings.js
  js/timer.js           cuenta regresiva + alarma (Web Audio) + vibrate
  data/recipes.json     el corpus completo
  data/recipes.meta.json  índice de fuentes y fecha de compilación
```

Navegación por hash (`#/library`, `#/recipe/<id>`, `#/recipe/<id>/cook`,
`#/history`, `#/settings`) para que el botón «atrás» del teléfono no recargue
y el service worker sea trivial.

## 7. Diseño de interfaz (restricciones duras)

- Tipografía base ≥ 18 px en listas y ≥ 22 px en modo guiado; paso en ≥ 28 px.
- Alto contraste; botones «Siguiente»/«Atrás» de área táctil ≥ 64 px,
  anclados abajo, con buen thumb-reach.
- Modo guiado sin scroll (salvo tips colapsables): un vistazo = el paso.
- Chips de dispositivo con colores semánticos: función (azul), tiempo
  (naranja), válvula Sealing (rojo) / Venting (amarillo), nivel (violeta).
- Íconos y textos de UI en **español (neutro chileno)**.
- Apariencia: debe verse «premium», no genérica — espaciado generoso,
  jerarquía tipográfica clara, una paleta sobria (fondo oscuro recomendado
  para cocina: salpicaduras, brillo, lectura a distancia).

## 8. Despliegue e instalación (Android)

1. Repositorio Git + **GitHub Pages** (HTTPS gratuito, requisito para
   service worker). La subida es un paso único del desarrollador.
2. En el teléfono, una sola vez con internet: abrir la URL en Chrome →
   menú → «Añadir a pantalla de inicio» → ícono propio, abre fullscreen.
3. A partir de ahí la app es 100% offline: el SW precachea shell + recetas,
   el estado vive en localStorage.
4. Actualizaciones futuras (nuevas recetas): subir de nuevo al repo; el SW
   detecta versión nueva y refresca en segundo plano la próxima vez que haya
   conexión casual. No requiere «usar» internet.

**Trade-off honesto:** «instalada permanente» necesita UNA conexión inicial
(o cualquier hosting estático gratuito: GitHub Pages, Netlify, Cloudflare
Pages). Alternativa sin hosting: APK vía Capacitor — costo mayor de
mantención y permisos de «fuentes desconocidas». Por defecto: PWA; el APK
queda documentado como plan B en la ejecución.

## 9. Alcance por versiones

**v1.0 (obligatorio):** RF1–RF6 completos, corpus inicial ≥ 40 recetas
normalizadas y validadas, PWA instalable y auditable offline.

**v1.1 (deseable, no bloqueante):** imágenes por receta si hay licencia
libre; escalado de porciones; modo «solo ingredientes» para compra;
recordatorio de liberación natural de presión con temporizador secundario;
modo pantalla siempre encendida (Wake Lock API).

**Fuera de alcance deliberado:** cuentas, sync en la nube, compartir
recetas, iOS (la PWA funcionaría igual si algún día se quiere).

## 10. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Nomenclatura del panel chileno difiere de la asumida | Fase 0: descargar manual oficial y validar tabla §2 antes de normalizar. |
| Recetas «adaptadas» de otras ollas dan tiempos incorrectos | Regla de normalización de la Fase 3: marcar `kind: "adaptada"`, incluir nota «ajustá el tiempo a tu gusto la primera vez» y validación cruzada con recetas equivalentes del recetario oficial. |
| Borrado accidental de datos del navegador | Export/import JSON (RF5) + recordatorio amigable de respaldar tras cada receta terminada (badge discreto, no modal molesto). |
| Corpus inicial insuficiente | Fase 3 define fuentes concretas + formato de captura; el usuario puede sumar recetas a mano vía archivo JSON (documentado) o pedir otra ola de recolección. |
| Service worker stale (cambios no se ven) | Versionado explícito en `sw.js` (constante CACHE) + salto de versión en recetas.meta.json. |
