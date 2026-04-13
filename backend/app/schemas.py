from pydantic import BaseModel, EmailStr, field_validator
from typing import List, Optional, Any
from datetime import datetime
from app.models.user import UserRole


# ── Users ─────────────────────────────────────────────────────────────────────

class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    role: UserRole
    is_active: bool

    model_config = {"from_attributes": True}


class UserCreate(BaseModel):
    email: EmailStr
    full_name: str
    password: str
    role: UserRole = UserRole.driver

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("La contraseña debe tener al menos 8 caracteres.")
        return v


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[EmailStr] = None
    role: Optional[UserRole] = None
    is_active: Optional[bool] = None
    password: Optional[str] = None


# ── Auth ─────────────────────────────────────────────────────────────────────

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


# ── Optimization ──────────────────────────────────────────────────────────────

class OptimizeRequest(BaseModel):
    origin_lat: float
    origin_lng: float
    origin_name: str = "Punto de partida"
    route_name: str = "Ruta sin nombre"
    num_vehicles: int = 1
    optimize_for: str = "distance"   # "distance" | "time"
    use_osrm: bool = True
    time_limit_seconds: int = 30


class StopOut(BaseModel):
    order: int
    passenger_name: Optional[str]
    lat: float
    lng: float
    vehicle_index: int

    model_config = {"from_attributes": True}


# ── Routes ────────────────────────────────────────────────────────────────────

class RouteOut(BaseModel):
    id: int
    name: str
    origin_lat: float
    origin_lng: float
    origin_name: str
    total_distance_km: Optional[float]
    total_duration_min: Optional[float]
    optimized_stops: Optional[Any]
    route_polyline: Optional[Any]
    vehicle_count: int
    driver_id: Optional[int]
    driver: Optional[UserOut]
    created_at: Optional[datetime]

    model_config = {"from_attributes": True}


class RouteAssign(BaseModel):
    driver_id: int
