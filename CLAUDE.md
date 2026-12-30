# GIM — Gestor de Información Meteorológica del Parque Nacional Lanín

## Descripción del proyecto

Webapp interactiva para visualizar y explorar datos del índice FWI (Fire Weather Index) provenientes de distintas estaciones meteorológicas. El objetivo es ofrecer una interfaz cómoda que permita:

- Ver los datos actuales e históricos de cada estación
- Navegar entre estaciones
- Comparar datos entre estaciones y/o fechas distintas

## Stack

- **Framework:** React + Vite + TypeScript
- **Estilos:** Tailwind CSS

## Convenciones

- Componentes en **PascalCase**
- Todo el código, variables, comentarios y UI en **español**

## Notas

- No modificar archivos en `/public`

---

## Actualización de historiales

Se completan y corrigen los historiales de cada estación en el servidor, a partir de las planillas Excel del usuario.

### Estado
- **Aluminé (IALUMI4): terminada el 29/12/2026.** Se cargaron 40 días faltantes y se recalcularon índices y acumulado desde el 25/03/2025.
- **Resto de las estaciones:** pendientes. El usuario avisa cuándo cargarlas; no proponerlo antes. Conviene empezar por **Quillén (IALUMI6)**, sin datos desde el 14/11/2026.
- **Sin resolver en Aluminé:** viento de 71 km/h el 03/10/2025 (FWI 314) sin confirmar, y acumulado en 0 en 2023 y 2024.
- **El historial de Aluminé vale desde el 08/09/2023** (decisión del usuario, 30/12/2026). Lo anterior no tendría que haberse cargado: no corregirlo ni completarlo, incluidas las 90 fechas repetidas de 2022 y 2023. Sus gráficos no muestran las temporadas 2021-22 y 2022-23.

### Procedimiento
1. Comparar la planilla con el historial del servidor y mostrarle al usuario qué falta y qué difiere. No escribir nada sin su visto bueno.
2. Preparar un script de PowerShell con simulación, `-Prueba` (una fila) y `-Cargar`. Tiene que guardar un respaldo antes y controlar el resultado al final.
3. El script lo corre el usuario y escribe la clave en su terminal. **Nunca pedir la clave en el chat ni guardarla en un archivo.**
4. Bajar de nuevo el historial y verificarlo contra el respaldo y lo preparado.

Los scripts y respaldos de Aluminé están en `dev/carga_alumine`, fuera de este repo. Sirven de modelo, pero no hay que volver a correrlos: tienen fijos el ID, las fechas y las excepciones de esa estación. El historial original es `respaldo_20261229_140027.csv`.

### A tener en cuenta
- Se escribe con `POST /api/estacion/<estacion_id>/editar` y el header `X-API-Key`. Crea la fila o reemplaza la de esa fecha.
- No cargar entre las 11:30 y las 12:30: el servidor guarda el dato del día a las 12:00. Las estaciones SMN lo guardan a las 13:00.
- El servidor exige las 16 columnas completas. La dirección del viento va en mayúsculas y en español (`SO`, no `SW`), y `-` es calma.
- El servidor no recalcula los días siguientes: si cambia la meteorología de un día, hay que recalcular la serie desde ahí.
- Al guardar, el servidor ordena el archivo por fecha. Como puede haber fechas repetidas, comparar por fecha y número de aparición.
- Para recalcular se usan las fórmulas de `FWIFunctions.py` del backend (`dev/backend-ref`). Validar antes que reproduzcan las filas existentes.
- `W 10` es `WS` por el factor de viento de la estación (1,48 en Aluminé; revisarlo en cada una). El acumulado vuelve a 0 el 1 de enero.

---

## API

- **IP pública del servidor:** `181.114.143.184`
- **Base URL:** `http://181.114.143.184:4102/api`
- **Puerto:** `4102`

### Endpoints

#### 1. Listar todas las estaciones
- **GET** `/api/estaciones`
- Retorna todas las estaciones con su último registro.

**Respuesta:**
```json
[
  {
    "id": "87761",
    "nombre": "Nombre Estación",
    "fecha": "2025-04-09",
    "hora": "12:00",
    "estado_fwi": "SEVERO",
    "fwi": "95.5",
    "temperatura": "28.5",
    "humedad": "35",
    "viento": "12",
    "ppt": "0.0",
    "api": "WU"
  }
]
```

---

#### 2. Obtener datos de una estación específica
- **GET** `/api/estacion/<estacion_id>`
- Retorna el último registro de una estación.

**Respuesta:**
```json
{
  "Date": "2025-04-09",
  "Hora": "12:00",
  "Temp": "28.5",
  "HR": "35",
  "WS": "12",
  "W 10": "10.5",
  "WD": "N",
  "PPT": "0.0",
  "Acum": "100",
  "FFMC": "85.2",
  "DMC": "125.3",
  "DC": "250.1",
  "ISI": "8.5",
  "BUI": "178.9",
  "FWI": "95.5",
  "Estado FWI": "SEVERO",
  "nombre": "Nombre Estación",
  "api": "WU"
}
```

---

#### 3. Configuración de todas las estaciones
- **GET** `/api/estaciones/config`
- Retorna la configuración de todas las estaciones activas.

**Respuesta:**
```json
{
  "87761": {
    "nombre": "La Consulta",
    "latitud": "-34.123",
    "longitud": "-68.456",
    "api": "WU",
    "calculo_viento": 1.0,
    "precipitaciones": "tipo1",
    "activa": true
  }
}
```

---

#### 4. Información completa de una estación
- **GET** `/api/estacion/<estacion_id>/info`
- Retorna config + último registro de una estación.

**Respuesta:**
```json
{
  "nombre": "La Consulta",
  "latitud": "-34.123",
  "longitud": "-68.456",
  "api": "WU",
  "calculo_viento": 1.0,
  "precipitaciones": "tipo1",
  "activa": true,
  "ultimo_registro": {
    "Date": "2025-04-09",
    "Hora": "12:00",
    "Temp": "28.5"
  }
}
```

---

#### 5. Configuración agrupada de estaciones
- **GET** `/api/configuracion/estaciones`
- Configuración agrupada por tipo de API (WU / SMN) con resumen.

**Respuesta:**
```json
{
  "status": "success",
  "data": {
    "resumen": {
      "total_estaciones": 10,
      "estaciones_activas": 9,
      "estaciones_wu": 5,
      "estaciones_smn": 4
    },
    "estaciones_wu": [],
    "estaciones_smn": [],
    "horarios": {
      "weather_underground": "12:00 (backup: 12:05)",
      "smn": "13:00 (backup: 13:10)",
      "limpieza": "00:01"
    }
  }
}
```

---

#### 6. Vista de datos meteorológicos (tabla amarilla)
- **GET** `/api/vista_datos_meteorologicos`
- Datos meteorológicos de todas las estaciones en un único reporte.

**Respuesta:**
```json
{
  "status": "success",
  "fecha_reporte": { "fecha": "2025-04-09", "hora": "12:00" },
  "data": [
    {
      "estacion": "La Consulta",
      "estacion_id": "87761",
      "temperatura": 28.5,
      "humedad": 35,
      "viento_kmh": 12,
      "viento_10m": 10,
      "direccion": "N",
      "lluvia_ayer": 0.0,
      "acumulado": 100,
      "fecha": "2025-04-09",
      "hora": "12:00"
    }
  ]
}
```

---

#### 7. Vista de índices FWI (tabla morada)
- **GET** `/api/vista_fwi`
- Índices FWI de todas las estaciones en un único reporte.

**Respuesta:**
```json
{
  "status": "success",
  "fecha_reporte": { "fecha": "2025-04-09", "hora": "12:00" },
  "data": [
    {
      "estacion": "La Consulta",
      "estacion_id": "87761",
      "ffmc": 85,
      "dmc": 125,
      "dc": 250,
      "isi": 8,
      "bui": 178,
      "fwi": 95,
      "fecha": "2025-04-09",
      "hora": "12:00"
    }
  ]
}
```

---

#### 8. Historial completo de una estación
- **GET** `/api/estacion/<estacion_id>/historial`
- Retorna todos los registros históricos de una estación.

**Respuesta:**
```json
{
  "status": "success",
  "estacion_id": "87761",
  "nombre_estacion": "La Consulta",
  "total_registros": 1250,
  "primer_registro": "2024-06-01",
  "ultimo_registro": "2025-04-09",
  "datos": []
}
```

---

#### 9. Historial por rango de fechas
- **GET** `/api/estacion/<estacion_id>/historial/rango`
- Parámetros query: `fecha_inicio` y `fecha_fin` en formato `YYYYMMDD`

**Ejemplo:**
```
/api/estacion/87761/historial/rango?fecha_inicio=20250401&fecha_fin=20250409
```

**Respuesta:**
```json
{
  "status": "success",
  "estacion_id": "87761",
  "nombre_estacion": "La Consulta",
  "fecha_inicio": "20250401",
  "fecha_fin": "20250409",
  "total_registros": 45,
  "datos": []
}
```

---

#### 10. Descargar CSV de una estación
- **GET** `/api/estacion/<estacion_id>/descargar`
- Descarga el historial completo como archivo CSV.
- Nombre del archivo: `historial_<nombre>_<id>.csv`

---

#### 11. Datos climáticos en tiempo real (estaciones WU)
- **GET** `/api/clima_actual_wu`
- Consulta en vivo la API de Weather Underground para todas las estaciones WU activas. Puede tardar unos segundos.
- Las estaciones con error aparecen en el campo `errores` sin interrumpir la respuesta.
- `precipitaciones_total`: lluvia de 24 hs hasta las 9:00 (la del cálculo FWI), no la del día.
- `precipitacion_actual`: intensidad de lluvia del momento en mm/h (`precipRate` de WU). Lo agrega la rama `precipitacion-actual-wu` del backend (`bitcotesma/apps-moviles-fwi`); mientras el servidor no la tenga, no viene.

**Respuesta:**
```json
{
  "status": "success",
  "timestamp": "2026-06-12 14:30:00",
  "total": 5,
  "errores": [],
  "data": [
    {
      "estacion": "IALUMI4",
      "nombre": "Alumine",
      "temperatura": 12.5,
      "humedad": 68,
      "velocidad_viento": 8,
      "precipitaciones_total": 1.4,
      "precipitacion_actual": 0.0,
      "direccion_viento": "SO",
      "latitud": -38.9,
      "mes": 6
    }
  ]
}
```

---

#### 12. Políticas de privacidad
- **GET** `/api/politicas-privacidad`
- Retorna el texto de políticas de privacidad (texto plano).

---

## Códigos de respuesta

| Código | Significado |
|--------|-------------|
| 200 | OK — datos obtenidos exitosamente |
| 400 | Bad Request — parámetro inválido |
| 404 | Not Found — estación o datos no encontrados |
| 500 | Error interno del servidor |
