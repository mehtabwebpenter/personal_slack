import { useState } from 'react';
import { KeyRound, Plus, Eye, EyeOff, Copy, Check, Trash2, ExternalLink, X } from 'lucide-react';
import { api } from '../api';

export default function CredsTab({ channel, creds, users }) {
  const [showForm, setShowForm] = useState(false);
  const [label, setLabel] = useState('');
  const [username, setUsername] = useState('');
  const [secret, setSecret] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [revealed, setRevealed] = useState({});
  const [copiedId, setCopiedId] = useState(null);

  async function handleAdd(e) {
    e.preventDefault();
    if (!label.trim() || !secret.trim()) return;
    setSaving(true);
    try {
      await api(`/api/channels/${channel.id}/creds`, {
        method: 'POST',
        body: JSON.stringify({ label, username, secret, url, notes }),
      });
      setLabel('');
      setUsername('');
      setSecret('');
      setUrl('');
      setNotes('');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(credId) {
    await api(`/api/channels/${channel.id}/creds/${credId}`, {
      method: 'DELETE',
    });
  }

  function copyValue(id, text) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-indigo-600 shrink-0" />
              Channel Credentials
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Store logins, API keys, and access details for #{channel.name}
            </p>
          </div>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="shrink-0 px-3.5 py-2 rounded-lg bg-[#4A154B] hover:bg-[#3F0E40] text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showForm ? 'Close' : 'Add Credential'}
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={handleAdd}
            className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-sm"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Label / Service *</label>
                <input
                  type="text"
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Production DB"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Username / Email</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. admin@app.com"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Password / Key *</label>
                <input
                  type="text"
                  required
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder="Secret value"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">URL (optional)</label>
                <input
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any extra instructions..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 bg-[#4A154B] text-white text-xs font-semibold rounded-lg hover:bg-[#3F0E40] cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Credential'}
              </button>
            </div>
          </form>
        )}

        {creds.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center">
            <KeyRound className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-600">No credentials saved</p>
            <p className="text-xs text-slate-400 mt-1">
              Keep your logins, tokens, and URLs organized right inside this channel.
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            {creds.map((cred) => {
              const isRevealed = !!revealed[cred.id];
              const author = users.find((u) => u.id === cred.createdBy);
              return (
                <div
                  key={cred.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-slate-900 text-sm">{cred.label}</h4>
                        {cred.url && (
                          <a
                            href={cred.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-indigo-600 hover:underline flex items-center gap-0.5"
                          >
                            Open <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Added by {author?.displayName || 'Member'}
                      </p>
                    </div>
                    <button
                      onClick={() => handleDelete(cred.id)}
                      title="Delete credential"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {cred.username && (
                      <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[10px] uppercase font-semibold text-slate-400">Username</div>
                          <div className="text-xs font-mono text-slate-800 truncate">{cred.username}</div>
                        </div>
                        <button
                          onClick={() => copyValue(`${cred.id}_user`, cred.username)}
                          className="p-1.5 rounded hover:bg-slate-200/70 text-slate-500 cursor-pointer"
                          title="Copy username"
                        >
                          {copiedId === `${cred.id}_user` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    )}

                    <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] uppercase font-semibold text-slate-400">Secret / Key</div>
                        <div
                          className={`text-xs font-mono text-slate-800 ${
                            isRevealed ? 'break-all' : 'truncate'
                          }`}
                        >
                          {isRevealed ? cred.secret : '••••••••••••••••'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() =>
                            setRevealed((prev) => ({ ...prev, [cred.id]: !prev[cred.id] }))
                          }
                          className="p-1.5 rounded hover:bg-slate-200/70 text-slate-500 cursor-pointer"
                          title={isRevealed ? 'Hide' : 'Show'}
                        >
                          {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          onClick={() => copyValue(`${cred.id}_sec`, cred.secret)}
                          className="p-1.5 rounded hover:bg-slate-200/70 text-slate-500 cursor-pointer"
                          title="Copy secret"
                        >
                          {copiedId === `${cred.id}_sec` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {cred.notes && <p className="text-xs text-slate-600">{cred.notes}</p>}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
