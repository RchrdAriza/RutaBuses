"""
Motor de optimización de rutas usando Google OR-Tools.

──────────────────────────────────────────────────────────────────────────────
¿CÓMO FUNCIONA OR-Tools AQUÍ?
──────────────────────────────────────────────────────────────────────────────

OR-Tools modela el problema como un grafo donde:
  - Cada NODO es un punto (origen + pasajeros).
  - Cada ARISTA tiene un COSTO (distancia en metros o tiempo en segundos).
  - Los VEHÍCULOS salen y regresan al nodo 0 (depósito/origen).

El solver usa metaheurísticas (PATH_CHEAPEST_ARC como solución inicial +
LOCAL_SEARCH para mejorarla) para encontrar la ruta que minimiza el costo
total en un tiempo razonable.

Parámetros clave:
  - distance_matrix[i][j]: costo de ir del nodo i al nodo j.
  - depot = 0: todos los vehículos parten del nodo 0 (punto de origen).
  - num_vehicles: cuántos buses (1 = TSP, N > 1 = VRP).

TSP (un bus):
  Un único vehículo visita TODOS los nodos exactamente una vez.

VRP (múltiples buses):
  Cada pasajero es asignado a exactamente UN vehículo.
  OR-Tools equilibra la carga entre vehículos automáticamente.
──────────────────────────────────────────────────────────────────────────────
"""

from typing import List, Dict, Any, Tuple
from ortools.constraint_solver import routing_enums_pb2
from ortools.constraint_solver import pywrapcp


OptimizationResult = Dict[str, Any]


def solve_tsp_or_vrp(
    distance_matrix: List[List[int]],
    num_vehicles: int = 1,
    optimize_for: str = "distance",  # "distance" | "time"
    duration_matrix: List[List[int]] = None,
    time_limit_seconds: int = 30,
) -> OptimizationResult:
    """
    Resuelve TSP (num_vehicles=1) o VRP (num_vehicles>1).

    Args:
        distance_matrix: Matriz NxN de distancias en metros (enteros).
        num_vehicles: Número de buses.
        optimize_for: "distance" usa la matriz de distancias;
                      "time" usa la matriz de duración.
        duration_matrix: Matriz NxN de tiempos en segundos.
        time_limit_seconds: Tiempo máximo para el solver.

    Returns:
        dict con:
          - routes: lista de rutas por vehículo.
                    Cada ruta es lista de índices de nodos en orden.
          - total_distance_m: distancia total en metros.
          - total_duration_s: duración total en segundos.
          - status: "optimal" | "feasible" | "no_solution"
    """
    n = len(distance_matrix)
    if n < 2:
        raise ValueError("Se necesitan al menos 2 puntos (origen + 1 parada).")

    # ── 1. Crear el manager de routing ──────────────────────────────────────
    # pywrapcp.RoutingIndexManager(num_nodes, num_vehicles, depot_node)
    manager = pywrapcp.RoutingIndexManager(n, num_vehicles, 0)
    routing = pywrapcp.RoutingModel(manager)

    # ── 2. Definir la función de costo ────────────────────────────────────
    cost_matrix = duration_matrix if (optimize_for == "time" and duration_matrix) else distance_matrix

    def cost_callback(from_idx, to_idx):
        from_node = manager.IndexToNode(from_idx)
        to_node = manager.IndexToNode(to_idx)
        return cost_matrix[from_node][to_node]

    transit_callback_index = routing.RegisterTransitCallback(cost_callback)
    routing.SetArcCostEvaluatorOfAllVehicles(transit_callback_index)

    # ── 3. Dimensión adicional de distancia (para métricas) ───────────────
    if optimize_for == "time" and duration_matrix:
        def dist_callback(from_idx, to_idx):
            from_node = manager.IndexToNode(from_idx)
            to_node = manager.IndexToNode(to_idx)
            return distance_matrix[from_node][to_node]

        dist_cb_idx = routing.RegisterTransitCallback(dist_callback)
        routing.AddDimension(dist_cb_idx, 0, 10_000_000, True, "Distance")

    # ── 4. Parámetros del solver ──────────────────────────────────────────
    search_params = pywrapcp.DefaultRoutingSearchParameters()

    # Solución inicial: el arco más barato (greedy, rápido)
    search_params.first_solution_strategy = (
        routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
    )

    # Mejora local: GUIDED_LOCAL_SEARCH es robusto para TSP/VRP
    search_params.local_search_metaheuristic = (
        routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
    )
    search_params.time_limit.seconds = time_limit_seconds
    search_params.log_search = False

    # ── 5. Resolver ───────────────────────────────────────────────────────
    solution = routing.SolveWithParameters(search_params)

    if not solution:
        return {"status": "no_solution", "routes": [], "total_distance_m": 0, "total_duration_s": 0}

    # ── 6. Extraer rutas ──────────────────────────────────────────────────
    routes = []
    total_distance_m = 0
    total_duration_s = 0

    for vehicle_id in range(num_vehicles):
        index = routing.Start(vehicle_id)
        route_nodes = []
        route_distance = 0
        route_duration = 0

        while not routing.IsEnd(index):
            node = manager.IndexToNode(index)
            route_nodes.append(node)

            next_index = solution.Value(routing.NextVar(index))
            next_node = manager.IndexToNode(next_index)

            route_distance += distance_matrix[node][next_node]
            if duration_matrix:
                route_duration += duration_matrix[node][next_node]

            index = next_index

        # Añadir nodo final (depósito)
        route_nodes.append(manager.IndexToNode(index))

        # Solo guardar rutas con paradas (omitir vehículos sin asignación)
        if len(route_nodes) > 2:  # más que solo depot -> depot
            routes.append({
                "vehicle_id": vehicle_id,
                "nodes": route_nodes,
                "distance_m": route_distance,
                "duration_s": route_duration,
            })
            total_distance_m += route_distance
            total_duration_s += route_duration

    status = "optimal" if solution.ObjectiveValue() == routing.CostVar().Min() else "feasible"

    return {
        "status": status,
        "routes": routes,
        "total_distance_m": total_distance_m,
        "total_distance_km": round(total_distance_m / 1000, 2),
        "total_duration_s": total_duration_s,
        "total_duration_min": round(total_duration_s / 60, 1),
    }
