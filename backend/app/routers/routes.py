from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from typing import List

from app.database import get_db
from app.models.route import Route
from app.models.user import User, UserRole
from app.schemas import RouteOut, RouteAssign
from app.routers.auth import get_current_user, require_admin

router = APIRouter(prefix="/routes", tags=["routes"])


@router.get("/", response_model=List[RouteOut])
def list_routes(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    - Admin: ve todas las rutas.
    - Conductor: ve solo sus rutas asignadas.
    """
    query = db.query(Route).options(joinedload(Route.driver))

    if current_user.role == UserRole.driver:
        query = query.filter(Route.driver_id == current_user.id)

    return query.filter(Route.is_active == True).order_by(Route.created_at.desc()).all()


@router.get("/{route_id}", response_model=RouteOut)
def get_route(
    route_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Obtiene una ruta por ID (conductores solo ven sus propias rutas)."""
    route = (
        db.query(Route)
        .options(joinedload(Route.driver))
        .filter(Route.id == route_id, Route.is_active == True)
        .first()
    )
    if not route:
        raise HTTPException(status_code=404, detail="Ruta no encontrada.")

    if current_user.role == UserRole.driver and route.driver_id != current_user.id:
        raise HTTPException(status_code=403, detail="No tienes acceso a esta ruta.")

    return route


@router.post("/{route_id}/assign", response_model=RouteOut)
def assign_driver(
    route_id: int,
    payload: RouteAssign,
    db: Session = Depends(get_db),
    _admin=Depends(require_admin),
):
    """Asigna un conductor a una ruta (solo admin)."""
    route = db.query(Route).filter(Route.id == route_id).first()
    if not route:
        raise HTTPException(status_code=404, detail="Ruta no encontrada.")

    driver = db.query(User).filter(User.id == payload.driver_id, User.role == UserRole.driver).first()
    if not driver:
        raise HTTPException(status_code=404, detail="Conductor no encontrado.")

    route.driver_id = driver.id
    db.commit()
    db.refresh(route)
    return route


@router.delete("/{route_id}", status_code=204)
def delete_route(
    route_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(require_admin),
):
    """Elimina (soft delete) una ruta."""
    route = db.query(Route).filter(Route.id == route_id).first()
    if not route:
        raise HTTPException(status_code=404, detail="Ruta no encontrada.")
    route.is_active = False
    db.commit()
