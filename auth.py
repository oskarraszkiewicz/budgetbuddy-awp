import hashlib
import secrets
import time
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from pydantic import BaseModel, ConfigDict, EmailStr, Field, SecretStr
from sqlmodel import Session, select

from database import get_session, save
from models import LoginSession, User

router = APIRouter(prefix="/auth", tags=["Konto"])
DB = Annotated[Session, Depends(get_session)]
bearer = HTTPBearer()
passwords = PasswordHash.recommended()
dummy_hash = passwords.hash(secrets.token_urlsafe())


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailStr
    password: SecretStr = Field(min_length=8, max_length=128)


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def current_session(db: DB, auth: Annotated[HTTPAuthorizationCredentials, Depends(bearer)]):
    session = db.get(LoginSession, token_hash(auth.credentials))
    if not session or session.expires_at <= time.time():
        raise HTTPException(401, "Zaloguj się ponownie")
    return session


ActiveSession = Annotated[LoginSession, Depends(current_session)]


@router.post("/register", status_code=201)
def register(data: Credentials, db: DB):
    hashed = passwords.hash(data.password.get_secret_value())
    user = save(db, User(email=data.email.lower(), password_hash=hashed), "Adres email jest zajęty")
    return {"id": user.id, "email": user.email}


@router.post("/login")
def login(data: Credentials, db: DB):
    user = db.exec(select(User).where(User.email == data.email.lower())).first()
    hashed = user.password_hash if user else dummy_hash
    if not passwords.verify(data.password.get_secret_value(), hashed) or not user:
        raise HTTPException(401, "Nieprawidłowy email lub hasło")
    token = secrets.token_urlsafe(32)
    db.add(LoginSession(token_hash=token_hash(token), user_id=user.id, expires_at=int(time.time()) + 86400))
    db.commit()
    return {"access_token": token, "token_type": "bearer"}


@router.post("/logout", status_code=204)
def logout(db: DB, session: ActiveSession):
    db.delete(session)
    db.commit()
