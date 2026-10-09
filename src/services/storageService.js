const KEYS = {
  USERS: 'aim_users',
  CURRENT_USER: 'aim_current_user',
  SESSIONS: 'aim_sessions',
  REPORTS: 'aim_reports',
};

function get(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function set(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export const storageService = {
  // ── Users ──────────────────────────────────────────────────
  getUsers: () => get(KEYS.USERS) || [],
  getUserByEmail: (email) => {
    const normalized = String(email || '').trim().toLowerCase();
    return (get(KEYS.USERS) || []).find(u => u.email?.trim().toLowerCase() === normalized) || null;
  },

  saveUser: (user) => {
    const users = get(KEYS.USERS) || [];
    const idx = users.findIndex(u => u.id === user.id || u.email?.trim().toLowerCase() === user.email?.trim().toLowerCase());
    if (idx >= 0) users[idx] = user;
    else users.push(user);
    set(KEYS.USERS, users);
  },

  updateUserPassword: (email, passwordHash, passwordSalt) => {
    const normalized = String(email || '').trim().toLowerCase();
    const users = get(KEYS.USERS) || [];
    const updated = users.map(u => {
      if (u.email?.trim().toLowerCase() !== normalized) return u;
      const copy = { ...u, passwordHash, passwordSalt };
      delete copy.password;
      return copy;
    });
    set(KEYS.USERS, updated);
  },

  // ── Current session user ───────────────────────────────────
  getUser: () => {
    const user = get(KEYS.CURRENT_USER);
    if (!user) return null;
    const copy = { ...user };
    delete copy.password;
    delete copy.passwordHash;
    delete copy.passwordSalt;
    return copy;
  },
  setCurrentUser: (user) => {
    if (!user) {
      localStorage.removeItem(KEYS.CURRENT_USER);
      return;
    }
    const copy = { ...user };
    delete copy.password;
    delete copy.passwordHash;
    delete copy.passwordSalt;
    set(KEYS.CURRENT_USER, copy);
  },
  clearCurrentUser: () => localStorage.removeItem(KEYS.CURRENT_USER),

  // ── Interview Sessions ─────────────────────────────────────
  getSessions: (userId) =>
    (get(KEYS.SESSIONS) || []).filter(s => s.userId === userId),

  getSession: (id) =>
    (get(KEYS.SESSIONS) || []).find(s => s.id === id) || null,

  saveSession: (session) => {
    const sessions = get(KEYS.SESSIONS) || [];
    const idx = sessions.findIndex(s => s.id === session.id);
    if (idx >= 0) sessions[idx] = session;
    else sessions.push(session);
    set(KEYS.SESSIONS, sessions);
  },

  // ── Reports ────────────────────────────────────────────────
  getReports: (userId) =>
    (get(KEYS.REPORTS) || []).filter(r => r.userId === userId),

  getReport: (sessionId) =>
    (get(KEYS.REPORTS) || []).find(r => r.sessionId === sessionId) || null,

  saveReport: (report) => {
    const reports = get(KEYS.REPORTS) || [];
    const idx = reports.findIndex(r => r.sessionId === report.sessionId);
    if (idx >= 0) reports[idx] = report;
    else reports.push(report);
    set(KEYS.REPORTS, reports);
  },
};
