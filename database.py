import os

from fastapi import HTTPException
from sqlalchemy import event
from sqlalchemy.exc import IntegrityError
from sqlmodel import SQLModel, Session, create_engine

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
    with Session(engine) as db:
        for code, name in [("PLN", "Złoty"), ("EUR", "Euro"), ("USD", "Dolar amerykański")]:
            if not db.get(models.Currency, code):
                db.add(models.Currency(code=code, name=name, decimal_places=2))
        db.commit()


def get_session():
    with Session(engine) as db:
        yield db


def save(db: Session, item, conflict="Konflikt z istniejącym wpisem"):
    db.add(item)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, conflict) from None
    db.refresh(item)
    return item
