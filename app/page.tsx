'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { Monitor, Moon, Plus, Sun, Wallet, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { createApi, type Category, type Transaction } from './api';

const currency = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN' });
const money = (amount: number) => currency.format(amount / 100);

function localDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

const themes = [
  ['auto', 'Automatyczny', Monitor],
  ['light', 'Jasny', Sun],
  ['dark', 'Ciemny', Moon],
] as const;

function ThemeSwitch() {
  const [theme, setTheme] = useState('auto');

  useEffect(() => {
    try {
      const saved = document.documentElement.dataset.theme ?? localStorage.getItem('budgetbuddy.theme');
      if (saved === 'light' || saved === 'dark') {
        document.documentElement.dataset.theme = saved;
        setTheme(saved);
      }
    } catch {}
  }, []);

  function choose(value: typeof themes[number][0]) {
    setTheme(value);
    document.documentElement.dataset.theme = value;
    try {
      localStorage.setItem('budgetbuddy.theme', value);
    } catch {}
  }

  return (
    <div role="group" aria-label="Motyw" className="flex rounded-xl border border-line bg-surface p-1">
      {themes.map(([value, label, Icon]) => (
        <button key={value} type="button" aria-label={label} title={label} aria-pressed={theme === value}
          className="rounded-lg p-2 text-muted hover:not-aria-pressed:text-brand aria-pressed:bg-brand aria-pressed:text-surface"
          onClick={() => choose(value)}>
          <Icon size={16} />
        </button>
      ))}
    </div>
  );
}

export default function Home() {
  const [token, setToken] = useState('');
  const [register, setRegister] = useState(false);
  const [entries, setEntries] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [today] = useState(() => new Date());

  const api = createApi(token, reset);

  function reset() {
    setToken('');
    setOpen(false);
    setEntries([]);
    setCategories([]);
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (error) {
      setError(error instanceof TypeError ? 'Brak połączenia z API.' : (error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const credentials = { email: String(data.get('email')), password: String(data.get('password')) };
    run(async () => {
      if (register) {
        await api.register(credentials);
        setRegister(false);
      }
      const { access_token } = await api.login(credentials);
      const month = localDate(today).slice(0, 7);
      const end = localDate(new Date(today.getFullYear(), today.getMonth() + 1, 0));
      const [list, history] = await Promise.all([
        api.categories(access_token),
        api.transactions(access_token, month + '-01', end),
      ]);
      setCategories(list);
      setEntries(history.filter(item => item.currency_code === 'PLN'));
      setToken(access_token);
    });
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get('category')).trim();
    if (!name) return setError('Wpisz nazwę kategorii.');
    run(async () => {
      let category = categories.find(item => item.name === name);
      if (!category) {
        const created = await api.addCategory(name);
        setCategories(previous => [...previous, created]);
        category = created;
      }
      const entry = await api.addTransaction({
        category_id: category.id, kind: data.get('kind') === 'income' ? 'income' : 'expense',
        date: localDate(today),
        amount_minor: Math.round(Number(data.get('amount')) * 100),
        note: String(data.get('title')).trim() || null,
      });
      setEntries(previous => [entry, ...previous]);
      setOpen(false);
    });
  }

  const income = entries.reduce((sum, t) => t.kind === 'income' ? sum + t.amount_minor : sum, 0);
  const spent = entries.reduce((sum, t) => t.kind === 'expense' ? sum + t.amount_minor : sum, 0);
  const alert = error && <p role="alert" className="text-sm text-danger">{error}</p>;
  const brand = <h1 className="flex items-center gap-2 text-xl font-bold"><Wallet className="text-brand" /> BudgetBuddy</h1>;

  if (!token) return (
    <main className="mx-auto max-w-sm px-4 py-16">
      <header className="flex flex-wrap items-center justify-between gap-2">
        {brand}
        <ThemeSwitch />
      </header>
      <form className="mt-6 grid gap-4 rounded-2xl border border-line bg-surface p-6" onSubmit={signIn}>
        <h2 className="text-xl font-semibold">{register ? 'Nowe konto' : 'Logowanie'}</h2>
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Hasło
          <input name="password" type="password" minLength={8} maxLength={128} required
            autoComplete={register ? 'new-password' : 'current-password'} />
        </label>
        {alert}
        <button className="primary" disabled={busy}>{register ? 'Załóż konto' : 'Zaloguj się'}</button>
        <button type="button" className="text-sm text-brand" disabled={busy}
          onClick={() => { setRegister(!register); setError(''); }}>
          {register ? 'Wróć do logowania' : 'Nie masz konta? Zarejestruj się'}
        </button>
      </form>
    </main>
  );

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-10">
      <header className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">{brand}</div>
        <ThemeSwitch />
        <button className="text-sm text-brand" disabled={busy}
          onClick={() => run(async () => { await api.logout(); reset(); })}>Wyloguj</button>
      </header>
      {!open && alert}
      <section className="rounded-2xl bg-brand p-6 text-surface">
        <h2>Bilans - {today.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' })}</h2>
        <strong className="text-4xl tracking-tight">{money(income - spent)}</strong>
        <div className="mt-5 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <span>Przychody: {money(income)}</span>
          <span>Wydatki: {money(spent)}</span>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Transakcje w PLN</h2>
          <Dialog.Root open={open} onOpenChange={value => {
            if (!busy) { setOpen(value); setError(''); }
          }}>
            <Dialog.Trigger className="primary" disabled={busy}><Plus size={18} /> Dodaj</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 bg-black/40" />
              <Dialog.Content className="fixed top-1/2 left-1/2 max-h-[90dvh] w-11/12 max-w-sm -translate-1/2 overflow-auto rounded-2xl bg-surface p-6">
                <div className="flex items-center justify-between">
                  <Dialog.Title className="text-lg font-semibold">Nowa transakcja</Dialog.Title>
                  <Dialog.Close aria-label="Zamknij" disabled={busy}><X size={20} /></Dialog.Close>
                </div>
                <Dialog.Description className="mt-1 text-sm text-muted">
                  Wybierz kategorię lub wpisz nową.
                </Dialog.Description>
                <form className="mt-4 grid gap-4" onSubmit={add}>
                  <label>Rodzaj
                    <select name="kind">
                      <option value="expense">Wydatek</option>
                      <option value="income">Przychód</option>
                    </select>
                  </label>
                  <label>Kategoria<input name="category" list="categories" required maxLength={80} /></label>
                  <datalist id="categories">
                    {categories.map(c => <option key={c.id} value={c.name} />)}
                  </datalist>
                  <label>Nazwa (opcjonalnie)<input name="title" maxLength={60} placeholder="np. Obiad" /></label>
                  <label>Kwota (zł)
                    <input name="amount" type="number" min="0.01" max="9999999.99" step="0.01" required />
                  </label>
                  {alert}
                  <button className="primary" disabled={busy}>Dodaj transakcję</button>
                </form>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
        <ul className="divide-y divide-line rounded-2xl border border-line bg-surface px-5">
          {!entries.length && <li className="py-5 text-muted">Brak transakcji w tym miesiącu.</li>}
          {entries.map(t => (
            <li key={t.id} className="flex justify-between gap-3 py-4">
              <span className="wrap-anywhere">{t.note || categories.find(c => c.id === t.category_id)?.name}</span>
              <b className={t.kind === 'income' ? 'text-brand' : ''}>
                {t.kind === 'income' ? '+' : '-'}{money(t.amount_minor)}
              </b>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
