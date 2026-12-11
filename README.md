# DailyChef — recetario guiado para Midea Daily Food 5.7 L

Aplicación web instalable (PWA) de uso personal para cocinar con la olla
multicooker **Midea Daily Food 5.7 L (MY-PC6007B)**. Replica la experiencia de
cocina guiada de las Thermomix: recetas paso a paso, con los botones reales del
panel, memoria de progreso y valoración personal.

- **58 recetas** normalizadas al panel chileno, en 10 categorías, más las que
  crees tú con el formulario integrado.
- Las recetas nuevas de **Asar, Cocción Lenta y Verduras** llevan el sello
  ámbar **«Estimada»**: son plausibles, pero sus tiempos no están verificados
  en la olla.
- Funciona **100 % sin internet** después de la primera carga.
- Sin cuentas, sin backend, sin analítica: los datos viven en el teléfono.
- Probada con auditoría Lighthouse: 100 en accesibilidad, buenas prácticas y SEO.

## Qué hace

| Función | Detalle |
|---|---|
| Biblioteca | Buscador por receta/ingrediente (sin acentos), filtros por categoría, dificultad y estado. |
| Recetas propias | Formulario para crear y editar recetas: ingredientes con medidas, equipo, notas, pasos con función/tiempo/tapa/válvula/nivel, tips y temporizador. Se marcan en verde como «Mía» y entran al respaldo. |
| Confianza | Las recetas no verificadas en la olla muestran un sello ámbar «Estimada» en la biblioteca, el detalle y el modo guiado. |
| Ingredientes | Lista agrupada para preparar todo antes de encender la olla. |
| Ingredientes en cocción | Botón «Ingredientes» dentro del modo guiado: abre una hoja con todas las cantidades y resalta los ingredientes que menciona el paso actual. |
| Tiempos de la olla | El temporizador de la app es un recordatorio opcional; el tiempo real lo maneja el programa de la olla. |
| Modo guiado | Un paso por pantalla, chips de función/tiempo/válvula/nivel/tapa, tips. |
| Memoria | «Siguiente» avanza; «Atrás» revisa sin perder el avance real; «Volver a donde quedé» retoma. Sobrevive cerrar la app. |
| Temporizador | Cuenta regresiva por paso, con alarma sonora y vibración; sigue activo al navegar. |
| Historial | Recetas preparadas, veces, fecha, estrellas 1–5 y nota personal. |
| Respaldo | Exportar/importar un JSON con progreso, valoraciones y notas. |
| Seguridad | Avisos para legumbres (máx. ½ olla) y líquidos que espuman (máx. ⅓). |

## Usar en el teléfono (Android)

La app necesita **una sola conexión inicial** para instalarse. Después funciona
para siempre sin internet.

1. Abrir **https://serpretorian.github.io/dailychef-celmidea/** en **Chrome**.
2. Menú ⋮ → **«Añadir a pantalla de inicio»**.
3. Abrir desde el ícono: se ve como una app propia, en pantalla completa.
4. Probar en **modo avión**: biblioteca, recetas y modo guiado deben funcionar.
5. En Ajustes → «Exportar mis datos» conviene guardar un respaldo tras las
   primeras recetas.

> Si la URL todavía no está publicada, sigue la sección «Despliegue».

## Crear tus propias recetas

Pestaña **Crear** (o el botón «Editar receta» en las que ya son tuyas):

- Título, categoría, dificultad, porciones, tiempo total, etiquetas y advertencia
  de seguridad (legumbres / líquidos que espuman).
- Ingredientes con cantidad, unidad y nombre; lista de equipo; notas.
- Paso a paso: cada paso puede llevar **función del panel, minutos, tapa,
  válvula, nivel de presión, tip y temporizador**. Los campos que dejes vacíos
  simplemente no se muestran en el modo guiado.
- Fuente y enlace (por ejemplo, el video de YouTube donde la encontraste).
- Las recetas propias aparecen con el sello verde **«Mía»**, se pueden editar o
  eliminar, y se incluyen en «Exportar mis datos».

> Las recetas propias se guardan en el almacenamiento del navegador. Si alguna
> vez borras los datos del sitio, restáuralas desde un respaldo exportado.

## Actualizaciones

No hace falta reinstalar ni volver a descargar la app:

1. Abrila con internet. El service worker detecta la versión nueva y la
   descarga en segundo plano.
2. Cerrá y volvé a abrir (o recargá una vez). La pestaña que quedó abierta
   sigue con el código anterior hasta que se recarga.
3. Sin internet, la app sigue funcionando con la versión cacheada; se
   actualiza la próxima vez que la abras con conexión.

El ícono, la URL instalada, el progreso, las estrellas y tus recetas propias
se conservan. Si alguna vez ves algo desactualizado, cerrá la app por
completo (quítala de recientes) y volvé a abrirla.

## Recetas estimadas

Las recetas marcadas con **«Estimada»** (sello ámbar) se armaron a partir de
recetas equivalentes de ollas a presión, pero no se probaron en la Daily Food
5.7 L. Los tiempos son razonables, no definitivos: la app te avisa en el
detalle y al entrar al modo guiado. Ajustá la primera vez y, si queda bien,
anotá el cambio en «Mi nota personal».

## Cómo funcionan los tiempos

El temporizador de la app es un reloj independiente: **no controla ni detiene
la olla**. Los programas (Carne, Pollo, Sopa, Verduras, Cocción Lenta, etc.)
tienen su propio tiempo y avisan con un bip cuando terminan y pasan a
«Mantener Caliente».

- En los pasos con programa, la app muestra **«Tiempo objetivo»** y un
  **recordatorio opcional**. La olla empieza a contar cuando alcanza la
  presión, así que su bip puede llegar después del recordatorio aunque los
  minutos coincidan. Si el panel de la olla muestra otro tiempo, se ajusta con
  «+» / «−» antes de que empiece la cuenta. La cazuela de vacuno, por ejemplo,
  usa los 40 minutos que trae el programa Sopa en este modelo.
- En los pasos manuales (Saltear, Mi Receta, liberación natural de presión), la
  app funciona como temporizador de cocina normal.
- **Nunca abras la olla porque suena la app**: esperá el bip de la olla o que
  la presión haya bajado. El aviso de la app es solo para no olvidarte.

## Ingredientes durante la cocción

Dentro del modo guiado, tocá **«Ingredientes»** (arriba, junto a «Reiniciar»):
se abre una hoja con todas las cantidades por grupo. Si el paso actual menciona
ingredientes, aparecen primero en **«En este paso»**, sin salir de la pantalla
ni perder el progreso.

## Desarrollo local

No hay build step: se sirve la carpeta tal cual.

```bash
cd CelMidea
python3 -m http.server 8080
# abrir http://localhost:8080
```

`localhost` es un contexto seguro, así que el service worker funciona. Abrir
`index.html` con `file://` **no** funciona: el navegador bloquea módulos y SW.

Comprobaciones:

```bash
node tools/validate.mjs     # valida las 49 recetas contra el panel real
node tools/test-store.mjs   # 45 pruebas de progreso, valoraciones, respaldo y recetas propias
node tools/make-icons.mjs   # regenera los íconos PNG
```

## Agregar o editar recetas

La fuente de verdad es `data/recipes.json` (`{ "recipes": [...] }`). Cada receta
se valida contra el esquema de `js/schema.js` y contra las funciones reales del
panel definidas en `js/device.js`:

```
Carne, Pollo, Verduras, Legumbres, Arroz, Sopa, Caldo, Vapor, Curry,
Saltear, Asar, Cocción Lenta, Mi Receta
```

Pasos de ejemplo con sus campos:

```json
{
  "text": "Presiona «Legumbres» en nivel «A Punto» y cocina bajo presión.",
  "device": {
    "function": "Legumbres",
    "timeMinutes": 12,
    "lid": "cerrada",
    "valve": "Sealing",
    "level": "A Punto"
  },
  "tip": "Las lentejas no necesitan remojo previo.",
  "timer": true
}
```

Reglas de normalización (resumen de `EJECUCION.md`):

- Toda cocción a presión indica tapa cerrada, válvula `Sealing` y nivel.
- Las recetas adaptadas llevan `source.kind: "adaptada"` y una nota de
  advertencia.
- Legumbres → `risk: "legumbres"`; sopas cremosas/avena → `"liquidos-espumosos"`.
- Tras cambiar el corpus: actualizar `data/recipes.meta.json`, correr
  `node tools/validate.mjs` y subir la versión de `CACHE` en `sw.js`.

## Despliegue en GitHub Pages

1. Crear un repositorio y subir el contenido de esta carpeta a `main`.
2. Settings → Pages → Deploy from a branch → `main` / `/ (root)`.
3. Esperar la URL `https://<usuario>.github.io/<repo>/`.
4. Abrir esa URL en Chrome del teléfono e instalar (ver arriba).

Actualizaciones: `git push`; al abrir la app con conexión, el service worker
descarga la versión nueva y la aplica en la siguiente apertura.

## Estructura

```
index.html              shell de la app
manifest.webmanifest    metadatos PWA
sw.js                   precache offline (19 assets)
css/styles.css          tema oscuro, tipografía grande
js/device.js            funciones reales del panel (fuente de verdad)
js/schema.js            validación del corpus
js/store.js             progreso, estrellas, notas, export/import
js/timer.js             temporizador global persistente
js/ui.js                helpers de presentación
js/app.js               router hash + arranque
js/views/               library, recipe, guided, create, history, settings
data/recipes.json       58 recetas incluidas
data/recipes.meta.json  fuentes y fecha de compilación
tools/                  validación, tests e íconos (solo desarrollo)
PLAN.md                 decisiones de producto y arquitectura
EJECUCION.md            brief de implementación por fases
```

## Fuentes del recetario

- Recetario oficial Midea (Brasil), traducido y adaptado al panel chileno.
- Ebook oficial Midea Brasil para olla de presión.
- Blog oficial Midea México.
- TrendTIC Chile (recetas específicas para la Daily Food).
- Adaptaciones de recetas de ollas eléctricas a presión, siempre marcadas como
  adaptadas y con aviso de ajuste de tiempos.

Los enlaces completos por receta están en `data/recipes.json` y agrupados en
`data/recipes.meta.json`.

## Seguridad

Esta app es una guía, no un control remoto de la olla. Respeta siempre el manual
del fabricante: límites de llenado, válvula limpia, liberación de presión segura
y superficie estable. Los tiempos de las recetas adaptadas pueden requerir ajuste
la primera vez.

## Datos y privacidad

Todo el estado (progreso, estrellas, notas y recetas creadas por ti) se guarda
en `localStorage` del navegador bajo `dailychef.state.v1`. No se envía nada a
ningún servidor. Si se borran los datos del sitio, se puede restaurar desde un
respaldo exportado.
