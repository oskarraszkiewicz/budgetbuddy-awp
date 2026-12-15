# BudgetBuddy (temat 1)

BudgetBuddy pomaga śledzić przychody i wydatki oraz sprawdzić ile można jeszcze wydać w danym miesiącu.

**Zespół:** Oskar Raszkiewicz, Mateusz Wiszowaty, Mateusz Półtorak

## Dla kogo?

- Młodzież i studenci chcą zaplanować wydatki przy nieregularnych wpływach.
- Osoby pracujące chcą sprawdzić, ile z wypłaty zostaje po opłaceniu rachunków i zakupach.
- Osoby oszczędzające chcą znaleźć wydatki, które mogą ograniczyć, żeby odłożyć pieniądze na konkretny cel.

## Funkcje

**Wersja podstawowa:**

- Rejestracja i logowanie. Każdy użytkownik widzi tylko swoje dane.
- Dodawanie, edycja i usuwanie przychodów oraz wydatków.
- Tworzenie własnych kategorii i filtrowanie historii według daty, kategorii i rodzaju transakcji.
- Miesięczny limit wydatków i informacja o tym, ile z niego zostało.
- Podsumowanie miesiąca: przychody, wydatki, bilans i podział wydatków na kategorie.

**Rozszerzenia:** cele oszczędnościowe, transakcje cykliczne, limity i powiadomienia dla poszczególnych kategorii oraz wskazówki na podstawie porównania wydatków z poprzednich miesięcy.

## Technologie

Backend: **FastAPI**

Frontend: **Next.js (static)**

ORM: **SQLModel**. Lokalnie użyjemy **SQLite**, a na produkcji **PostgreSQL** jako osobnej usługi.

## Baza danych

| Model | Pola |
| --- | --- |
| `User` | `id`, `email`, `password_hash` |
| `Category` | `id`, `user_id`, `name` |
| `Currency` | `code`, `name`, `decimal_places` |
| `Transaction` | `id`, `user_id`, `category_id`, `kind`, `amount_minor`, `currency_code`, `date`, `note` |
| `Budget` | `id`, `user_id`, `month`, `limit_minor`, `currency_code` |

Kluczem głównym tabeli `Currency` jest kod waluty (`code`). Odwołują się do niego pola `currency_code` w transakcjach i budżetach. Pole `decimal_places` określa liczbę miejsc po przecinku, np. 2 dla większości walut.

Kwoty i limity zapisujemy w najmniejszej jednostce danej waluty, np. w groszach dla PLN lub centach dla EUR i USD. Nie używamy floatów, bo mają problem z dokładnością obliczeń.

Każda transakcja to przychód (`income`) lub wydatek (`expense`) przypisany do jednej z kategorii użytkownika. Na każdy miesiąc użytkownik może ustawić jeden limit wydatków.

## Podstawowe endpointy API

| Metoda | Ścieżka | Zastosowanie |
| --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | Rejestracja, logowanie i wylogowanie |
| GET, POST | `/api/categories` | Lista kategorii i dodawanie nowych |
| PATCH | `/api/categories/{id}` | Zmiana nazwy kategorii |
| GET, POST | `/api/transactions` | Historia i dodawanie transakcji |
| GET, PATCH, DELETE | `/api/transactions/{id}` | Podgląd, edycja i usuwanie transakcji |
| GET, PUT, DELETE | `/api/budgets/{month}` | Odczyt, ustawienie i usunięcie limitu |
| GET | `/api/summary?month=YYYY-MM` | Podsumowanie miesiąca |
