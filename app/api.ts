export type Category = { id: number; name: string };
export type Transaction = {
  id: number;
  category_id: number;
  kind: 'income' | 'expense';
  amount_minor: number;
  currency_code: string;
  note: string | null;
  date: string;
};

type Credentials = { email: string; password: string };
type NewTransaction = Omit<Transaction, 'id' | 'currency_code'>;

export function createApi(token: string, onExpired: () => void) {
  async function request<T>(path: string, body?: object, access = token): Promise<T> {
    const headers = new Headers();
    if (access) headers.set('Authorization', 'Bearer ' + access);
    if (body) headers.set('Content-Type', 'application/json');
    const response = await fetch('/api/' + path, {
      method: body ? 'POST' : 'GET', headers, body: JSON.stringify(body),
    });
    if (response.status === 401 && access) {
      onExpired();
      throw new Error('Sesja wygasła. Zaloguj się ponownie.');
    }
    const data = response.status === 204 ? null : await response.json();
    if (!response.ok) {
      throw new Error(typeof data.detail === 'string' ? data.detail : 'Sprawdź wprowadzone dane.');
    }
    return data;
  }

  return {
    register: (data: Credentials) => request('auth/register', data),
    login: (data: Credentials) => request<{ access_token: string }>('auth/login', data),
    logout: () => request<void>('auth/logout', {}),
    categories: (access: string) => request<Category[]>('categories', undefined, access),
    transactions: (access: string, from: string, to: string) =>
      request<Transaction[]>(`transactions?date_from=${from}&date_to=${to}`, undefined, access),
    addCategory: (name: string) => request<Category>('categories', { name }),
    addTransaction: (data: NewTransaction) => request<Transaction>('transactions', data),
  };
}
