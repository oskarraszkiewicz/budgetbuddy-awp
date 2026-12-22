from datetime import date as Date

from sqlalchemy import BigInteger, UniqueConstraint
from sqlmodel import Field, SQLModel


class User(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    email: str = Field(unique=True)
    password_hash: str


class LoginSession(SQLModel, table=True):
    token_hash: str = Field(primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    expires_at: int = Field(sa_type=BigInteger)


class Category(SQLModel, table=True):
    __table_args__ = (UniqueConstraint("user_id", "name"),)
    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    name: str


class Currency(SQLModel, table=True):
    code: str = Field(primary_key=True)
    name: str
    decimal_places: int


class Transaction(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    category_id: int = Field(foreign_key="category.id")
    kind: str
    amount_minor: int = Field(sa_type=BigInteger)
    currency_code: str = Field(foreign_key="currency.code")
    date: Date
    note: str | None = None


class Budget(SQLModel, table=True):
    __table_args__ = (UniqueConstraint("user_id", "month"),)
    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    month: str
    limit_minor: int = Field(sa_type=BigInteger)
    currency_code: str = Field(foreign_key="currency.code")
