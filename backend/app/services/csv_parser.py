"""
Parseo y validación de archivos CSV de pasajeros.

Columnas aceptadas (case-insensitive):
  - latitud / lat / latitude
  - longitud / lng / lon / longitude
  - nombre_pasajero / nombre / name / passenger_name  (opcional)
"""

import io
import pandas as pd
from typing import List, Tuple
from fastapi import UploadFile, HTTPException


# Mapeo de nombres alternativos a nombres canónicos
COLUMN_ALIASES = {
    "latitud": "lat",
    "latitude": "lat",
    "lat": "lat",
    "longitud": "lng",
    "longitude": "lng",
    "lon": "lng",
    "lng": "lng",
    "nombre_pasajero": "name",
    "nombre": "name",
    "name": "name",
    "passenger_name": "name",
    "pasajero": "name",
}


def _normalize_columns(df: pd.DataFrame) -> pd.DataFrame:
    """Renombra columnas según aliases y convierte a minúsculas."""
    df.columns = [c.strip().lower() for c in df.columns]
    rename_map = {c: COLUMN_ALIASES[c] for c in df.columns if c in COLUMN_ALIASES}
    return df.rename(columns=rename_map)


def parse_passengers_csv(content: bytes) -> List[dict]:
    """
    Parsea el contenido binario de un CSV y retorna lista de pasajeros.

    Cada elemento: {"name": str | None, "lat": float, "lng": float}

    Lanza HTTPException 422 si el CSV es inválido.
    """
    try:
        df = pd.read_csv(io.BytesIO(content))
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"No se pudo leer el CSV: {e}")

    df = _normalize_columns(df)

    # Validar columnas requeridas
    missing = [col for col in ("lat", "lng") if col not in df.columns]
    if missing:
        raise HTTPException(
            status_code=422,
            detail=(
                f"Columnas faltantes: {missing}. "
                "El CSV debe tener columnas 'latitud'/'lat' y 'longitud'/'lng'."
            ),
        )

    # Agregar columna name si no existe
    if "name" not in df.columns:
        df["name"] = None

    # Eliminar filas con lat/lng vacíos
    df = df.dropna(subset=["lat", "lng"])

    # Convertir a numérico y detectar valores inválidos
    df["lat"] = pd.to_numeric(df["lat"], errors="coerce")
    df["lng"] = pd.to_numeric(df["lng"], errors="coerce")
    invalid = df[df["lat"].isna() | df["lng"].isna()]
    if not invalid.empty:
        rows = invalid.index.tolist()
        raise HTTPException(
            status_code=422,
            detail=f"Filas con lat/lng no numéricos: {rows}",
        )

    # Validar rangos geográficos
    out_of_range = df[(df["lat"].abs() > 90) | (df["lng"].abs() > 180)]
    if not out_of_range.empty:
        raise HTTPException(
            status_code=422,
            detail="Hay coordenadas fuera del rango válido (lat: ±90, lng: ±180).",
        )

    if len(df) == 0:
        raise HTTPException(status_code=422, detail="El CSV no contiene pasajeros válidos.")

    if len(df) > 500:
        raise HTTPException(
            status_code=422,
            detail="El CSV supera el límite de 500 pasajeros. Divide el archivo.",
        )

    return [
        {
            "name": str(row["name"]) if pd.notna(row["name"]) else None,
            "lat": float(row["lat"]),
            "lng": float(row["lng"]),
        }
        for _, row in df.iterrows()
    ]
