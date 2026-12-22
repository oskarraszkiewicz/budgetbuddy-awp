from calendar import monthrange
from collections import Counter
from datetime import date as Date
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException
from pydantic import AfterValidator, BaseModel, ConfigDict, Field, model_validator
from sqlmodel import select

from auth import DB, ActiveSession, router as auth_router
from database import save
from models import Budget, Category, Transaction

router = APIRouter(prefix="/api")
router.include_router(auth_router)


def validate_month(value: str) -> str:
    Date.fromisoformat(value + "-01")
    return value


Month = Annotated[str, AfterValidator(validate_month)]
Amount = Annotated[int, Field(strict=True, gt=0, le=2**63 - 1)]
Kind = Literal["income", "expense"]
CurrencyCode = Literal["PLN", "EUR", "USD"]
Id = Annotated[int, Field(gt=0, le=2**31 - 1)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class CategoryInput(Input):
    name: str = Field(min_length=1, max_length=80)


class BudgetInput(Input):
    limit_minor: Amount
    currency_code: CurrencyCode = "PLN"


class TransactionPatch(Input):
    category_id: Id | None = Field(default=None, strict=True)
    kind: Kind | None = None
    amount_minor: Amount | None = None
    currency_code: CurrencyCode | None = None
    date: Date | None = None
    note: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def check_fields(self):
        fields = self.model_fields_set
        if not fields or any(getattr(self, key) is None for key in fields - {"note"}):
            raise ValueError("Podaj zmiany. Tylko notatka może być pusta.")
        return self


class TransactionInput(TransactionPatch):
    category_id: Id = Field(strict=True)
    kind: Kind
    amount_minor: Amount
    currency_code: CurrencyCode = "PLN"
    date: Date


def owned(db, model, id, user_id):
    item = db.get(model, id)
    if not item or item.user_id != user_id:
        raise HTTPException(404, "Nie znaleziono zasobu")
    return item


@router.get("/categories")
def categories(db: DB, session: ActiveSession) -> list[Category]:
    return db.exec(select(Category).where(Category.user_id == session.user_id).order_by(Category.id)).all()


@router.post("/categories", status_code=201)
def create_category(data: CategoryInput, db: DB, session: ActiveSession) -> Category:
    return save(db, Category(user_id=session.user_id, name=data.name))


@router.patch("/categories/{id}")
def rename_category(id: Id, data: CategoryInput, db: DB, session: ActiveSession) -> Category:
    category = owned(db, Category, id, session.user_id)
    category.name = data.name
    return save(db, category)


@router.get("/transactions")
def transactions(db: DB, session: ActiveSession, category_id: Id | None = None,
                 kind: Kind | None = None, date_from: Date | None = None,
                 date_to: Date | None = None) -> list[Transaction]:
    if date_from and date_to and date_from > date_to:
        raise HTTPException(422, "Nieprawidłowy zakres dat")
    query = select(Transaction).where(Transaction.user_id == session.user_id)
    if category_id:
        query = query.where(Transaction.category_id == category_id)
    if kind:
        query = query.where(Transaction.kind == kind)
    if date_from:
        query = query.where(Transaction.date >= date_from)
    if date_to:
        query = query.where(Transaction.date <= date_to)
    return db.exec(query.order_by(Transaction.date.desc(), Transaction.id.desc())).all()


@router.post("/transactions", status_code=201)
def create_transaction(data: TransactionInput, db: DB, session: ActiveSession) -> Transaction:
    owned(db, Category, data.category_id, session.user_id)
    return save(db, Transaction(user_id=session.user_id, **data.model_dump()))


@router.get("/transactions/{id}")
def transaction(id: Id, db: DB, session: ActiveSession) -> Transaction:
    return owned(db, Transaction, id, session.user_id)


@router.patch("/transactions/{id}")
def edit_transaction(id: Id, data: TransactionPatch, db: DB, session: ActiveSession) -> Transaction:
    item = owned(db, Transaction, id, session.user_id)
    if data.category_id:
        owned(db, Category, data.category_id, session.user_id)
    item.sqlmodel_update(data.model_dump(exclude_unset=True))
    return save(db, item)


@router.delete("/transactions/{id}", status_code=204)
def delete_transaction(id: Id, db: DB, session: ActiveSession):
    db.delete(owned(db, Transaction, id, session.user_id))
    db.commit()


def find_budget(db, user_id, month):
    return db.exec(select(Budget).where(Budget.user_id == user_id, Budget.month == month)).first()


@router.get("/budgets/{month}")
def budget(month: Month, db: DB, session: ActiveSession) -> Budget:
    item = find_budget(db, session.user_id, month)
    if not item:
        raise HTTPException(404, "Brak limitu na ten miesiąc")
    return item


@router.put("/budgets/{month}")
def set_budget(month: Month, data: BudgetInput, db: DB, session: ActiveSession) -> Budget:
    item = find_budget(db, session.user_id, month) or Budget(user_id=session.user_id, month=month)
    item.sqlmodel_update(data.model_dump())
    return save(db, item)


@router.delete("/budgets/{month}", status_code=204)
def delete_budget(month: Month, db: DB, session: ActiveSession):
    db.delete(budget(month, db, session))
    db.commit()


@router.get("/summary")
def summary(month: Month, db: DB, session: ActiveSession, currency_code: CurrencyCode = "PLN"):
    start = Date.fromisoformat(month + "-01")
    end = start.replace(day=monthrange(start.year, start.month)[1])
    rows = db.exec(select(Transaction).where(
        Transaction.user_id == session.user_id, Transaction.currency_code == currency_code,
        Transaction.date.between(start, end),
    ))
    income = 0
    by_category = Counter()
    for row in rows:
        if row.kind == "income":
            income += row.amount_minor
        else:
            by_category[row.category_id] += row.amount_minor
    spent = by_category.total()
    item = find_budget(db, session.user_id, month)
    limit = item.limit_minor if item and item.currency_code == currency_code else None
    return {
        "month": month, "currency_code": currency_code, "income_minor": income,
        "expense_minor": spent, "balance_minor": income - spent, "limit_minor": limit,
        "remaining_minor": limit - spent if limit is not None else None,
        "expenses_by_category": by_category,
    }
