from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime, JSON, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class Route(Base):
    __tablename__ = "routes"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)

    # Punto de partida
    origin_lat = Column(Float, nullable=False)
    origin_lng = Column(Float, nullable=False)
    origin_name = Column(String, default="Punto de partida")

    # Métricas calculadas por OR-Tools
    total_distance_km = Column(Float, nullable=True)
    total_duration_min = Column(Float, nullable=True)

    # JSON con la secuencia ordenada de paradas
    # Formato: [{"index": 0, "name": "...", "lat": x, "lng": y, "order": 1}, ...]
    optimized_stops = Column(JSON, nullable=True)

    # Polyline de la ruta completa (para dibujar en el mapa)
    route_polyline = Column(JSON, nullable=True)  # lista de [lat, lng]

    # Conductor asignado (opcional)
    driver_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    driver = relationship("User", back_populates="assigned_routes")

    # Metadatos
    vehicle_count = Column(Integer, default=1)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    stops = relationship("Stop", back_populates="route", cascade="all, delete-orphan")


class Stop(Base):
    __tablename__ = "stops"

    id = Column(Integer, primary_key=True, index=True)
    route_id = Column(Integer, ForeignKey("routes.id"), nullable=False)
    route = relationship("Route", back_populates="stops")

    passenger_name = Column(String, nullable=True)
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)
    order = Column(Integer, nullable=False)          # Orden en la ruta optimizada
    vehicle_index = Column(Integer, default=0)       # Qué bus la atiende (VRP)
