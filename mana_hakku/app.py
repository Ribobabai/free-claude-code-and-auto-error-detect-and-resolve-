"""Mana Hakku FastAPI application factory and static mount."""

from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from .auth import AuthService
from .database import Database
from .routes import router


def init_mana_hakku(app: FastAPI, database_url: str | None = None) -> None:
    database = Database(database_url)
    database.initialize()
    app.state.mana_hakku_db = database
    app.state.mana_hakku_auth = AuthService(database)
    app.include_router(router, prefix="/api/mana-hakku")


def mount_mana_hakku_frontend(app: FastAPI) -> None:
    frontend = Path(__file__).resolve().parent.parent / "palasa"
    app.mount("/palasa", StaticFiles(directory=frontend, html=True), name="palasa")


def create_mana_hakku_app(database_url: str | None = None) -> FastAPI:
    app = FastAPI(title="Mana Hakku", version="2.0.0")
    init_mana_hakku(app, database_url)
    mount_mana_hakku_frontend(app)
    return app
