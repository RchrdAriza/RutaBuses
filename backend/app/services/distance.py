"""
Módulo de cálculo de distancias.

Estrategia:
1. Intentar OSRM para distancias reales de carretera (gratis, sin API key).
2. Si OSRM falla o está deshabilitado, usar Haversine (distancia euclidiana en esfera).

OSRM Table API:
  GET /table/v1/driving/{coords}?annotations=distance,duration
  coords: lng,lat;lng,lat;...
  Devuelve matrices NxN de durations (segundos) y distances (metros).
"""

import math
import os
import httpx
import asyncio
from typing import List, Tuple

OSRM_BASE = os.getenv("OSRM_BASE_URL", "http://router.project-osrm.org")


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Distancia en kilómetros entre dos coordenadas usando la fórmula de Haversine."""
    R = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def build_haversine_matrix(coords: List[Tuple[float, float]]) -> List[List[int]]:
    """
    Construye una matriz de distancias NxN usando Haversine.
    Los valores están en metros (enteros), como requiere OR-Tools.
    """
    n = len(coords)
    matrix = [[0] * n for _ in range(n)]
    for i in range(n):
        for j in range(n):
            if i != j:
                km = haversine_km(coords[i][0], coords[i][1], coords[j][0], coords[j][1])
                matrix[i][j] = int(km * 1000)  # metros
    return matrix


async def build_osrm_matrix(
    coords: List[Tuple[float, float]],
) -> Tuple[List[List[int]], List[List[int]]]:
    """
    Construye matrices de distancia (metros) y duración (segundos) usando OSRM Table API.
    Retorna (distance_matrix, duration_matrix).
    Lanza excepción si OSRM no está disponible.

    Limitación: la API pública de OSRM tiene un límite de ~100 puntos.
    """
    # OSRM espera lng,lat (¡orden invertido respecto a lat,lng!)
    coords_str = ";".join(f"{lng},{lat}" for lat, lng in coords)
    url = f"{OSRM_BASE}/table/v1/driving/{coords_str}?annotations=distance,duration"

    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.get(url)
        resp.raise_for_status()
        data = resp.json()

    if data.get("code") != "Ok":
        raise ValueError(f"OSRM error: {data.get('message', 'Unknown')}")

    # Convertir a enteros (OR-Tools necesita int)
    dist_matrix = [[int(v) for v in row] for row in data["distances"]]
    dur_matrix = [[int(v) for v in row] for row in data["durations"]]
    return dist_matrix, dur_matrix


async def get_distance_matrix(
    coords: List[Tuple[float, float]],
    use_osrm: bool = True,
) -> Tuple[List[List[int]], List[List[int]], str]:
    """
    Punto de entrada principal.
    Retorna (distance_matrix_metros, duration_matrix_segundos, fuente).
    fuente es "osrm" o "haversine".
    """
    if use_osrm:
        try:
            dist, dur = await build_osrm_matrix(coords)
            return dist, dur, "osrm"
        except Exception as e:
            print(f"[OSRM] No disponible, usando Haversine. Error: {e}")

    # Fallback: Haversine. Estimamos duración con velocidad promedio de 40 km/h.
    dist = build_haversine_matrix(coords)
    # duration[i][j] = distancia_metros / (40 km/h en m/s) = dist / 11.11
    dur = [[int(v / 11.11) for v in row] for row in dist]
    return dist, dur, "haversine"


async def get_osrm_route_polyline(
    ordered_coords: List[Tuple[float, float]],
) -> List[Tuple[float, float]]:
    """
    Obtiene la polyline real de carretera para una secuencia de puntos usando OSRM Route API.
    Retorna lista de [lat, lng].
    """
    coords_str = ";".join(f"{lng},{lat}" for lat, lng in ordered_coords)
    url = f"{OSRM_BASE}/route/v1/driving/{coords_str}?overview=full&geometries=geojson"

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.get(url)
            resp.raise_for_status()
            data = resp.json()

        coords_geojson = data["routes"][0]["geometry"]["coordinates"]
        # GeoJSON es [lng, lat], convertimos a [lat, lng] para Leaflet
        return [[c[1], c[0]] for c in coords_geojson]
    except Exception as e:
        print(f"[OSRM Route] Error al obtener polyline: {e}")
        # Fallback: línea recta entre puntos
        return [[lat, lng] for lat, lng in ordered_coords]
