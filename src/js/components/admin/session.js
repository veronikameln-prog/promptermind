/* Сесія адмінки: токен і роль у sessionStorage — зникають, щойно закриєш вкладку.
   Якщо sessionStorage недоступний (приватний режим, заборонені cookies), живемо в пам'яті.
   Роль ('admin' | 'demo') потрібна лише інтерфейсу — що дозволено, вирішує сервер за підписаним токеном. */

const TOKEN_KEY = 'pm-admin-token';
const ROLE_KEY = 'pm-admin-role';

let memory = { token: null, role: null };

function read(key, fallback) {
  try { return window.sessionStorage.getItem(key); } catch { return fallback; }
}

export const session = {
  token() {
    return read(TOKEN_KEY, memory.token);
  },

  role() {
    return read(ROLE_KEY, memory.role) || 'admin';
  },

  isDemo() {
    return this.role() === 'demo';
  },

  save(token, role = 'admin') {
    memory = { token, role };
    try {
      window.sessionStorage.setItem(TOKEN_KEY, token);
      window.sessionStorage.setItem(ROLE_KEY, role);
    } catch { /* приватний режим — лишається в пам'яті */ }
  },

  clear() {
    memory = { token: null, role: null };
    try {
      window.sessionStorage.removeItem(TOKEN_KEY);
      window.sessionStorage.removeItem(ROLE_KEY);
    } catch { /* приватний режим */ }
  }
};
