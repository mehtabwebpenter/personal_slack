import { useState } from 'react';
import { Hash, LogIn, UserPlus, Sparkles } from 'lucide-react';
import { api, setToken } from '../api';

export default function AuthScreen({ users, config, onAuthSuccess }) {
  const quickLoginEnabled = config?.quickLoginEnabled ?? true;
  const publicSignupEnabled = config?.publicSignupEnabled ?? true;
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { username, password }
          : { username, displayName: displayName || username, role: role || 'Member', password };
      const data = await api(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setToken(data.token);
      onAuthSuccess(data.user, data.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function quickLogin(u) {
    setError('');
    setLoading(true);
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: u.username, password: '123456' }),
      });
      setToken(data.token);
      onAuthSuccess(data.user, data.token);
    } catch (err) {
      setUsername(u.username);
      setMode('login');
      setError('Enter password for ' + u.displayName + ' (' + err.message + ')');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#3F0E40] via-[#2c092d] to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="bg-[#3F0E40] px-6 py-5 text-white flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
            <Hash className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">SlackLite</h1>
            <p className="text-xs text-purple-200">Personal Workspace • Chat, Pins, Creds & Requirements</p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Quick Login for existing workspace members (dev/local only) */}
          {quickLoginEnabled && users.length > 0 && mode === 'login' && (
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                Quick Login (Demo Password: 123456)
              </div>
              <div className="grid grid-cols-3 gap-2">
                {users.slice(0, 6).map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    disabled={loading}
                    onClick={() => quickLogin(u)}
                    className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl border border-slate-200 hover:border-purple-400 hover:bg-purple-50/50 transition text-center cursor-pointer"
                  >
                    <div
                      className="w-9 h-9 rounded-lg text-white font-bold flex items-center justify-center text-sm shadow-sm"
                      style={{ backgroundColor: u.color }}
                    >
                      {u.displayName.charAt(0).toUpperCase()}
                    </div>
                    <div className="text-xs font-semibold text-slate-800 truncate w-full">
                      {u.displayName}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate w-full">{u.role}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Toggle tabs (only when public signup is enabled) */}
          {publicSignupEnabled && (
            <div className="flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); }}
                className={`flex-1 py-1.5 text-sm font-medium rounded-md transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <LogIn className="w-4 h-4" /> Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setError(''); }}
                className={`flex-1 py-1.5 text-sm font-medium rounded-md transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <UserPlus className="w-4 h-4" /> New Account
              </button>
            </div>
          )}

          {error && (
            <div className="text-xs bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-lg">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Username</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. mehtab"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {mode === 'register' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Display Name</label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Mehtab"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Role (optional)</label>
                  <input
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="e.g. Developer"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-[#4A154B] hover:bg-[#3F0E40] text-white text-sm font-semibold rounded-lg transition shadow-sm disabled:opacity-60 cursor-pointer"
            >
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In to Workspace' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
