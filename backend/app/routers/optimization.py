"""
Router de optimización de rutas.

Flujo:
  POST /optimize/upload
    1. Recibe CSV + parámetros de configuración (origen, num_buses, etc.)
    2. Parsea y valida el CSV.
    3. Construye la matriz de distancias (OSRM o Haversine).
    4. Ejecuta OR-Tools TSP/VRP.
    5. Obtiene la polyline real de la ruta (OSRM Route API).
    6. Persiste la ruta en DB.
    7. Retorna la ruta optimizada con todos los datos para el frontend.
"""

import asyncio
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from typing import Optional

from app.database import get_db
from app.models.route import Route, Stop
from app.models.user import User
from app.schemas import RouteOut, RouteAssign
from app.routers.auth import get_current_user, require_admin
from app.services.csv_parser import parse_passengers_csv
from app.services.distance import get_distance_matrix, get_osrm_route_polyline
from app.services.optimizer import solve_tsp_or_vrp

router = APIRouter(prefix="/optimize", tags=["optimization"])


@router.post("/upload", response_model=RouteOut)
async def upload_and_optimize(
    file: UploadFile = File(..., description="CSV con columnas lat, lng, nombre_pasajero (opcional)"),
    origin_lat: float = Form(...),
    origin_lng: float = Form(...),
    origin_name: str = Form("Punto de partida"),
    route_name: str = Form("Ruta sin nombre"),
    num_vehicles: int = Form(1),
    optimize_for: str = Form("distance"),
    use_osrm: bool = Form(True),
    time_limit_seconds: int = Form(30),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """
    Sube un CSV, optimiza la ruta con OR-Tools y la persiste.
    Solo accesible para administradores.
    """
    # ── Validar tipo de archivo ────────────────────────────────────────────
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=422, detail="Solo se aceptan archivos .csv")

    # ── Parsear CSV ────────────────────────────────────────────────────────
    content = await file.read()
    passengers = parse_passengers_csv(content)

    # ── Construir lista de coordenadas: [origen] + [pasajeros] ────────────
    # Nodo 0 = origen (depósito para OR-Tools)
    coords = [(origin_lat, origin_lng)] + [(p["lat"], p["lng"]) for p in passengers]

    # ── Obtener matriz de distancias ───────────────────────────────────────
    dist_matrix, dur_matrix, matrix_source = await get_distance_matrix(coords, use_osrm=use_osrm)

    # ── Ejecutar OR-Tools ──────────────────────────────────────────────────
    result = solve_tsp_or_vrp(
        distance_matrix=dist_matrix,
        num_vehicles=min(num_vehicles, len(passengers)),
        optimize_for=optimize_for,
        duration_matrix=dur_matrix,
        time_limit_seconds=time_limit_seconds,
    )

    if result["status"] == "no_solution":
        raise HTTPException(
            status_code=422,
            detail="OR-Tools no encontró una solución factible. Revisa los datos.",
        )

    # ── Construir lista ordenada de paradas ────────────────────────────────
    optimized_stops = []
    order_counter = 0

    for vehicle_route in result["routes"]:
        vehicle_id = vehicle_route["vehicle_id"]
        for node_idx in vehicle_route["nodes"]:
            if node_idx == 0:
                continue  # omitir depósito en paradas
            passenger = passengers[node_idx - 1]  # -1 porque nodo 0 es el origen
            optimized_stops.append({
                "order": order_counter,
                "passenger_name": passenger["name"],
                "lat": passenger["lat"],
                "lng": passenger["lng"],
                "vehicle_index": vehicle_id,
                "node_index": node_idx,
            })
            order_counter += 1

    # ── Obtener polyline real para cada vehículo ───────────────────────────
    all_polylines = {}
    for vehicle_route in result["routes"]:
        ordered_coords = [coords[node] for node in vehicle_route["nodes"]]
        polyline = await get_osrm_route_polyline(ordered_coords) if use_osrm else [
            [lat, lng] for lat, lng in ordered_coords
        ]
        all_polylines[vehicle_route["vehicle_id"]] = polyline

    # ── Persistir en DB ────────────────────────────────────────────────────
    route = Route(
        name=route_name,
        origin_lat=origin_lat,
        origin_lng=origin_lng,
        origin_name=origin_name,
        total_distance_km=result["total_distance_km"],
        total_duration_min=result["total_duration_min"],
        optimized_stops=optimized_stops,
        route_polyline=all_polylines,
        vehicle_count=len(result["routes"]),
    )
    db.add(route)
    db.flush()

    for stop_data in optimized_stops:
        stop = Stop(
            route_id=route.id,
            passenger_name=stop_data["passenger_name"],
            lat=stop_data["lat"],
            lng=stop_data["lng"],
            order=stop_data["order"],
            vehicle_index=stop_data["vehicle_index"],
        )
        db.add(stop)

    db.commit()
    db.refresh(route)
    return route
