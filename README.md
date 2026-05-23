# Virtual Tour 360°

## Cómo usar

Requiere servir los archivos por HTTP (no `file://`).

```bash
cd virtual-tour-360
npx serve .
# o:
python -m http.server 8080
```

Luego abre:
- **Viewer:** `http://localhost:3000/viewer/`
- **POI Editor:** `http://localhost:3000/poi-editor/`

## Flujo de trabajo

1. Grabar video 360° equirectangular
2. Abrir **POI Editor** → cargar video → scrubear → agregar POIs → exportar `tour-config.json`
3. Editar `tour-config.json` para agregar overlays (price tags, info cards) con coords esféricas
4. Colocar `tour-config.json` en la raíz y el video donde apunta la config
5. Abrir **Viewer** → tour listo

## Estructura de tour-config.json

```json
{
  "title": "Nombre del tour",
  "video": "ruta/al/video_360.mp4",
  "pois": [
    {
      "id":           "sala-1",
      "label":        "Sala Principal",
      "timestamp":    12.5,
      "cameraAngle":  { "lon": 45, "lat": 0 },
      "description":  "Texto opcional"
    }
  ],
  "overlays": [
    {
      "id":        "precio-sofa",
      "type":      "price",
      "lon":       30,
      "lat":       5,
      "timeStart": 10.0,
      "timeEnd":   20.0,
      "data": {
        "title":       "Sofá Milano",
        "price":       "$12,500",
        "description": "Disponible en 3 colores",
        "action":      "Ver detalles"
      }
    }
  ]
}
```

### Tipos de overlay
- `"type": "info"` — título + descripción + acción
- `"type": "price"` — título + precio + descripción + acción

### Coords esféricas (lon/lat)
- `lon`: grados horizontales desde la dirección inicial de la cámara (-180 a 180)
- `lat`: grados verticales, 0 = horizonte, + arriba, - abajo (-85 a 85)
- Usa el **POI Editor** para orientar la cámara y leer los valores de lon/lat mostrados
