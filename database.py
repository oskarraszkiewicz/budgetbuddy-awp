import os

from sqlalchemy import event
from sqlmodel import SQLModel, create_engine

import models


def make_engine(url):
    if url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+psycopg://", 1)
    if not url.startswith("sqlite:"):
        return create_engine(url)
    engine = create_engine(url, connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def enable_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

    return engine


engine = make_engine(os.getenv("DATABASE_URL", "sqlite:///app.db"))


def initialize():
    SQLModel.metadata.create_all(engine)
