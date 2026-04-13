import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from app.database import Base, engine, SessionLocal
from app.models import User, Route, Stop  # noqa: importar todos para que SQLAlchemy cree tablas
from app.models.user import UserRole
from app.routers import auth, users, routes, optimization
from app.routers.auth import hash_password

load_dotenv()


def seed_admin():
    """Crea el usuario admin por defecto si no existe."""
    db = SessionLocal()
    try:
        admin_email = os.getenv("ADMIN_EMAIL", "admin@rutabuses.com")
        admin_password = os.getenv("ADMIN_PASSWORD", "Admin1234!")
        admin_name = "Administrador"

        existing = db.query(User).filter(User.email == admin_email).first()
        if not existing:
            admin = User(
                email=admin_email,
                full_name=admin_name,
                hashed_password=hash_password(admin_password),
                role=UserRole.admin,
            )
            db.add(admin)
            db.commit()
            print(f"[seed] Admin creado: {admin_email}")
        else:
            print(f"[seed] Admin ya existe: {admin_email}")
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Crear tablas y seed al arrancar
    Base.metadata.create_all(bind=engine)
    seed_admin()
    yield


app = FastAPI(
    title="RutaBuses API",
    description="Optimización de rutas de transporte de pasajeros con OR-Tools",
    version="1.0.0",
    lifespan=lifespan,
)

# ── CORS ──────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ───────────────────────────────────────────────────────────────────
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(routes.router)
app.include_router(optimization.router)


@app.get("/health")
def health():
    return {"status": "ok", "service": "RutaBuses API"}
