import { useState } from 'react';
import { Pin, Plus, Trash2, X } from 'lucide-react';
import { api } from '../api';

export default function PinsTab({ channel, pins, users }) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleAdd(e) {
    e.preventDefault();
    if (!content.trim()) return;
    setSaving(true);
    try {
      await api(`/api/channels/${channel.id}/pins`, {
        method: 'POST',
        body: JSON.stringify({ title: title.trim() || 'Pinned Note', content: content.trim() }),
      });
      setTitle('');
      setContent('');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(pinId) {
    await api(`/api/channels/${channel.id}/pins/${pinId}`, {
      method: 'DELETE',
    });
  }

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Pin className="w-4 h-4 text-amber-600" />
              Pinned Items
            </h3>
            <p className="text-xs text-slate-500">
              Important messages and notes pinned in #{channel.name}
            </p>
          </div>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="px-3.5 py-2 rounded-lg bg-[#4A154B] hover:bg-[#3F0E40] text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showForm ? 'Close' : 'Add Pin'}
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={handleAdd}
            className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-sm"
          >
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Pin title (e.g. Deploy Checklist, Important Link)"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <textarea
              required
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write what you want to pin..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 bg-[#4A154B] text-white text-xs font-semibold rounded-lg hover:bg-[#3F0E40] cursor-pointer"
              >
                {saving ? 'Pinning...' : 'Save Pin'}
              </button>
            </div>
          </form>
        )}

        {pins.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center">
            <Pin className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-600">No pins yet</p>
            <p className="text-xs text-slate-400 mt-1">
              Hover any message in chat to pin it, or click &ldquo;Add Pin&rdquo; above.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {pins.map((pin) => {
              const author = users.find((u) => u.id === pin.pinnedBy);
              return (
                <div
                  key={pin.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex items-start justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md">
                        <Pin className="w-3 h-3" />
                        {pin.title}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Pinned by {author?.displayName || 'Member'} •{' '}
                        {new Date(pin.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800 whitespace-pre-wrap">{pin.content}</p>
                  </div>
                  <button
                    onClick={() => handleRemove(pin.id)}
                    title="Unpin"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
