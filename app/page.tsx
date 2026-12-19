'use client';

import { Plus, Wallet, X } from 'lucide-react';
import { useRef, useState } from 'react';

const demo = [
  { title: 'Zakupy spożywcze', amount: -14890 },
  { title: 'Czynsz', amount: -145000 },
  { title: 'Wynagrodzenie', amount: 520000 },
];

const currency = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN' });
const money = (amount: number) => currency.format(amount / 100).replace(/\s/g, ' ');

export default function Home() {
  const [entries, setEntries] = useState(demo);
  const dialog = useRef<HTMLDialogElement>(null);
  const income = entries.reduce((sum, item) => sum + Math.max(item.amount, 0), 0);
  const spent = entries.reduce((sum, item) => sum - Math.min(item.amount, 0), 0);

  function add(data: FormData) {
    const title = String(data.get('title')).trim();
    const cents = Math.round(Number(data.get('amount')) * 100);
    const amount = data.get('kind') === 'income' ? cents : -cents;
    setEntries(previous => [{ title, amount }, ...previous]);
    dialog.current?.close();
  }

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-10">
      <header className="flex items-center gap-2">
        <Wallet className="text-brand" />
        <h1 className="text-xl font-bold">BudgetBuddy</h1>
        <span className="ml-auto text-sm text-muted">Demo</span>
      </header>

      <section className="rounded-2xl bg-brand p-6 text-white">
        <h2>Bilans - Grudzień 2026</h2>
        <strong className="text-4xl tracking-tight">{money(income - spent)}</strong>
        <div className="mt-5 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <span>Przychody: {money(income)}</span>
          <span>Wydatki: {money(spent)}</span>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Transakcje</h2>
          <button className="primary" onClick={() => dialog.current?.showModal()}>
            <Plus size={18} /> Dodaj
          </button>
        </div>
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white px-5">
          {entries.map(({ title, amount }, index) => (
            <li key={index} className="flex justify-between gap-3 py-4">
              <span className="wrap-anywhere">{title}</span>
              <b className={amount > 0 ? 'text-brand' : ''}>{amount > 0 && '+'}{money(amount)}</b>
            </li>
          ))}
        </ul>
      </section>

      <dialog ref={dialog} aria-labelledby="dialog-title"
        className="m-auto w-11/12 max-w-sm rounded-2xl p-6 text-inherit backdrop:bg-black/40">
        <form className="grid gap-4" action={add}>
          <div className="flex items-center justify-between">
            <h2 id="dialog-title" className="text-lg font-semibold">Nowa transakcja</h2>
            <button type="button" aria-label="Zamknij" onClick={() => dialog.current?.close()}>
              <X size={20} />
            </button>
          </div>
          <label>Rodzaj
            <select name="kind">
              <option value="expense">Wydatek</option>
              <option value="income">Przychód</option>
            </select>
          </label>
          <label>Nazwa<input name="title" required pattern=".*\S.*" maxLength={60} placeholder="np. Obiad" /></label>
          <label>Kwota (zł)
            <input name="amount" type="number" min="0.01" max="9999999.99" step="0.01" required />
          </label>
          <p className="text-sm text-muted">Wpisy znikną po odświeżeniu strony.</p>
          <button className="primary">Dodaj transakcję</button>
        </form>
      </dialog>
    </main>
  );
}
