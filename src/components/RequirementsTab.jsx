import { useState } from 'react';
import { ListChecks, Plus, Trash2, CheckCircle2, Circle, Clock, X } from 'lucide-react';
import { api } from '../api';

const PRIORITY_STYLE = {
  High: 'bg-rose-50 text-rose-700 border-rose-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  Low: 'bg-slate-100 text-slate-600 border-slate-200',
};

const NEXT_STATUS = {
  Todo: 'In Progress',
  'In Progress': 'Done',
  Done: 'Todo',
};

export default function RequirementsTab({ channel, requirements }) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [filter, setFilter] = useState('All');
  const [saving, setSaving] = useState(false);

  async function handleAdd(e) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await api(`/api/channels/${channel.id}/requirements`, {
        method: 'POST',
        body: JSON.stringify({ title, description, priority, status: 'Todo' }),
      });
      setTitle('');
      setDescription('');
      setPriority('Medium');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  }

  async function cycleStatus(req) {
    const next = NEXT_STATUS[req.status] || 'Todo';
    await api(`/api/channels/${channel.id}/requirements/${req.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: next }),
    });
  }

  async function handleDelete(reqId) {
    await api(`/api/channels/${channel.id}/requirements/${reqId}`, {
      method: 'DELETE',
    });
  }

  const doneCount = requirements.filter((r) => r.status === 'Done').length;
  const pct = requirements.length ? Math.round((doneCount / requirements.length) * 100) : 0;
  const filtered =
    filter === 'All' ? requirements : requirements.filter((r) => r.status === filter);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ListChecks className="w-4 h-4 text-emerald-600" />
              Requirements
            </h3>
            <p className="text-xs text-slate-500">
              Track tasks, specs, and deliverables for #{channel.name}
            </p>
          </div>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="px-3.5 py-2 rounded-lg bg-[#4A154B] hover:bg-[#3F0E40] text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showForm ? 'Close' : 'Add Requirement'}
          </button>
        </div>

        {/* Progress + Filter Bar */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-sm">
          <div className="flex-1 min-w-[200px]">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-slate-700">Completion</span>
              <span className="text-slate-500">
                {doneCount} of {requirements.length} done ({pct}%)
              </span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            {['All', 'Todo', 'In Progress', 'Done'].map((st) => (
              <button
                key={st}
                onClick={() => setFilter(st)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                  filter === st
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {showForm && (
          <form
            onSubmit={handleAdd}
            className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-sm"
          >
            <div className="grid sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Requirement Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Add dark mode support"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white"
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Details</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Acceptance criteria or notes..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 bg-[#4A154B] text-white text-xs font-semibold rounded-lg hover:bg-[#3F0E40] cursor-pointer"
              >
                {saving ? 'Adding...' : 'Save Requirement'}
              </button>
            </div>
          </form>
        )}

        {filtered.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center">
            <ListChecks className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-600">No requirements here</p>
            <p className="text-xs text-slate-400 mt-1">
              Click &ldquo;Add Requirement&rdquo; to list what needs to be built or done.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((req) => (
              <div
                key={req.id}
                className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex items-start justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    onClick={() => cycleStatus(req)}
                    title="Click to cycle status (Todo → In Progress → Done)"
                    className="mt-0.5 shrink-0 cursor-pointer"
                  >
                    {req.status === 'Done' ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    ) : req.status === 'In Progress' ? (
                      <Clock className="w-5 h-5 text-amber-500" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-300 hover:text-slate-500" />
                    )}
                  </button>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          req.status === 'Done' ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {req.title}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                          PRIORITY_STYLE[req.priority] || PRIORITY_STYLE.Medium
                        }`}
                      >
                        {req.priority}
                      </span>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {req.status}
                      </span>
                    </div>
                    {req.description && (
                      <p className="text-xs text-slate-600 whitespace-pre-wrap">{req.description}</p>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => handleDelete(req.id)}
                  title="Delete requirement"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
