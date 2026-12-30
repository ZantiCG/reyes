# 👑 Un regalo de los Reyes Magos — Entrada sorpresa

Web app móvil e interactiva creada para revelar de forma divertida (con vacile incluido) una entrada de concierto como regalo de Reyes Magos:

- **Evento:** Paulo Londra — *entre CIELOS* Tour (en directo en Madrid)
- **Fecha:** Domingo 21 de marzo de 2027 · 20:30 h
- **Recinto:** Movistar Arena, Madrid
- **Flujo sorpresa v2.0 (7 capítulos):** Inicio *Reyes Wrapped* con audio ambiental → Resumen cinético de estadísticas → **Caja Real 3D** interactiva (Three.js) → **Cubo Espejado 3D** con 3 precintos → **Sobre lacrado 3D** con sello de cera → Tarjeta *Rasca y Gana* metálica de doble cara con chispas (truco frontal y premio en la cara B) → **Entrada VIP *entre CIELOS*** con portada oficial, mini reproductor con 3 previews oficiales (`angelical`, `hIGhLIGhTS`, `me asfixia LA CIUDAD`), cuenta atrás en vivo y descarga `.ics` para el calendario.
- **Sin spoilers:** tanto el `<title>` como los metadatos Open Graph evitan revelar el concierto antes de abrir la sorpresa.

---

## 🔗 URLs cortas para QR impresos en 3D

Las rutas usan un parámetro `?p=` ultracorto para minimizar la densidad de módulos del código QR y facilitar una impresión 3D nítida y fácil de escanear incluso a tamaños pequeños:

| Persona | Rey Mago | URL corta | Archivos QR |
| :--- | :--- | :--- | :--- |
| **Gabi** | Gaspar | `https://zanticg.github.io/reyes/?p=g` | [`qr/qr-gabi.png`](qr/qr-gabi.png) · [`qr/qr-gabi.svg`](qr/qr-gabi.svg) |
| **Santiago** | Melchor | `https://zanticg.github.io/reyes/?p=s` | [`qr/qr-santi.png`](qr/qr-santi.png) · [`qr/qr-santi.svg`](qr/qr-santi.svg) |
| **Gabriela** | Gaspar | `https://zanticg.github.io/reyes/?p=ga` | [`qr/qr-gabriela.png`](qr/qr-gabriela.png) · [`qr/qr-gabriela.svg`](qr/qr-gabriela.svg) |

> **Nota:** En `https://zanticg.github.io/reyes/` sin parámetro, la app carga el perfil por defecto (`?p=g`).

---

## 🖨️ Guía práctica para imprimir los QR en 3D

Los archivos de la carpeta `qr/` están generados específicamente para ser robustos en impresión 3D:

- **Corrección de errores:** Nivel **M** (~15 % de recuperación). Equilibra tolerancia a pequeñas imperfecciones del filamento sin aumentar innecesariamente el número de módulos.
- **Zona de silencio (*quiet zone*):** Margen blanco de **4 módulos** en todos los lados. **No recortes este borde** al generar el modelo STL; los lectores móviles lo necesitan para detectar el código.
- **Contraste de dos colores (clave para el escaneo):**
  - **Base blanca** (o color muy claro y opaco, preferiblemente mate para evitar reflejos) + **relieve negro/oscuro** para los módulos del QR.
  - **Opción A — Cambio de filamento (*filament swap*):** Inserta una pausa en el laminador (PrusaSlicer / Bambu Studio / OrcaSlicer) justo al terminar la base blanca e imprime las últimas capas en filamento negro.
  - **Opción B — Rotulador permanente negro:** Si imprimes todo en blanco, pinta con cuidado la cara superior del relieve elevado usando un rotulador permanente negro de punta fina o media (los bordes elevados ayudan a no manchar el fondo).
  - Evita el negro brillante sobre colores oscuros o translúcidos: si el fondo no refleja bien la luz, la cámara del móvil tardará en enfocar o no lo leerá.

### Parámetros recomendados

| Parámetro | Recomendación |
| :--- | :--- |
| **Tamaño final** | 40 × 40 mm mínimo (ideal **50–60 × 50–60 mm** para llaveros o tarjetas) |
| **Grosor de base (blanca)** | 2,0 mm |
| **Altura de relieve (negra)** | 0,8 – 1,2 mm (4–6 capas a 0,2 mm para negro opaco total) |
| **Altura de capa** | 0,20 mm (o 0,16 mm para mayor nitidez) |
| **Planchado (*ironing*)** | Opcional en la cara superior blanca para dejar la base lisa y sin brillos raros |
| **Ancho de línea** | 0,40 mm (boquilla estándar de 0,4 mm) |

### Herramientas recomendadas para pasar de QR a STL / 3MF

1. **[MakerWorld — Parametric QR Code Generator](https://makerworld.com/)** (o *QR Code Keychain Generator*): ideal si usas Bambu Lab / OrcaSlicer para exportar directamente en `.3mf` bicolor.
2. **[QR2STL](https://printer.tools/qrcode2stl/)**: herramienta web rápida y sencilla para convertir el texto de la URL o la configuración del QR en un archivo `.stl` listo para laminar con cambio de color.
3. **Importar el SVG directamente** (`qr/*.svg`) en Tinkercad, Fusion 360 o Blender si prefieres diseñar una etiqueta, caja o moneda personalizada respetando el margen de 4 módulos.

### Comprobación antes de envolver

Prueba a escanear cada pieza impresa con **al menos dos móviles distintos** (iOS y Android) con iluminación interior normal antes de meterla en el regalo.

---

## 📁 Estructura del proyecto

```text
reyes/
├── index.html          # Estructura semántica de los 7 capítulos y metadatos sin spoilers
├── styles.css          # Estilos móviles, barra de historia, overlays 3D y tema entre CIELOS
├── app.js              # Perfiles (?p=g, ?p=s, ?p=ga), estado, rasca y gana, reproductor y .ics
├── scene3d.js          # Motor 3D Three.js (caja real, cubo espejado y sobre lacrado)
├── audio.js            # Ambiente misterioso, SFX Web Audio y 3 previews de entre CIELOS
├── assets/
│   └── entre-cielos.jpg # Portada oficial del álbum entre CIELOS (Paulo Londra)
├── qr/                 # Códigos QR (PNG + SVG, ECC M, borde 4 módulos — sin cambios)
│   ├── qr-gabi.png
│   ├── qr-gabi.svg
│   ├── qr-santi.png
│   ├── qr-santi.svg
│   ├── qr-gabriela.png
│   └── qr-gabriela.svg
└── README.md           # Documentación y guía de impresión 3D
```

## 🚀 Despliegue

El sitio es 100 % estático y se publica mediante **GitHub Pages** desde la rama `main` (`/`).
