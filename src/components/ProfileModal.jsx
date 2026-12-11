import { useState, useRef } from 'react';
import { X, Camera, User, Sliders, Bell, Check, Trash2 } from 'lucide-react';
import { api, uploadAvatar } from '../api';
import Avatar from './Avatar';

export default function ProfileModal({ currentUser, onClose, onUpdated }) {
  const [tab, setTab] = useState('profile'); // 'profile' | 'preferences'
  const [displayName, setDisplayName] = useState(currentUser.displayName || '');
  const [role, setRole] = useState(currentUser.role || 'Member');
  const [signature, setSignature] = useState(currentUser.signature || '');
  const [avatarUrl, setAvatarUrl] = useState(currentUser.avatarUrl || '');

  const prefs = currentUser.preferences || {};
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    prefs.notificationsEnabled ?? true
  );
  const [soundEnabled, setSoundEnabled] = useState(prefs.soundEnabled ?? true);
  const [chatLayout, setChatLayout] = useState(prefs.chatLayout || 'split');
  const [density, setDensity] = useState(prefs.density || 'comfortable');
  const [showSignatures, setShowSignatures] = useState(prefs.showSignatures ?? true);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const fileRef = useRef(null);

  async function handleAvatarChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingAvatar(true);
    try {
      const res = await uploadAvatar(file);
      setAvatarUrl(res.user.avatarUrl);
      onUpdated(res.user);
      setSavedMsg('Profile picture updated!');
      setTimeout(() => setSavedMsg(''), 2000);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  }

  async function handleRemoveAvatar() {
    setAvatarUrl('');
    const res = await api('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({ avatarUrl: '' }),
    });
    onUpdated(res.user);
  }

  async function requestBrowserPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (notificationsEnabled) {
        await requestBrowserPermission();
      }
      const res = await api('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          displayName,
          role,
          signature,
          avatarUrl,
          preferences: {
            notificationsEnabled,
            soundEnabled,
            chatLayout,
            density,
            showSignatures,
          },
        }),
      });
      onUpdated(res.user);
      setSavedMsg('Profile & preferences saved!');
      setTimeout(() => {
        setSavedMsg('');
        onClose();
      }, 700);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-bold text-slate-900">Profile &amp; Preferences</h3>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="px-5 pt-3 border-b border-slate-200 flex gap-2">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`pb-2.5 px-2 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition cursor-pointer ${
              tab === 'profile'
                ? 'border-[#4A154B] text-[#4A154B]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            Profile &amp; Signature
          </button>
          <button
            type="button"
            onClick={() => setTab('preferences')}
            className={`pb-2.5 px-2 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition cursor-pointer ${
              tab === 'preferences'
                ? 'border-[#4A154B] text-[#4A154B]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            Chat &amp; Notifications
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="text-xs bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-lg">
              {error}
            </div>
          )}
          {savedMsg && (
            <div className="text-xs bg-emerald-50 border border-emerald-200 text-emerald-700 px-3 py-2 rounded-lg flex items-center gap-1.5">
              <Check className="w-4 h-4" />
              {savedMsg}
            </div>
          )}

          {tab === 'profile' ? (
            <>
              {/* Profile Picture */}
              <div className="flex items-center gap-4">
                <Avatar
                  user={{ ...currentUser, displayName, avatarUrl }}
                  size="lg"
                />
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700">Profile Picture</div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleAvatarChange}
                    />
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={() => fileRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      {uploadingAvatar ? 'Uploading...' : 'Upload Photo'}
                    </button>
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={handleRemoveAvatar}
                        className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
                  <input
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="e.g. Owner, Partner"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Signature / Tagline
                </label>
                <input
                  type="text"
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  placeholder="e.g. Available 10am–7pm • Building cool stuff"
                  maxLength={120}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Shown on your profile and optionally under your chat messages.
                </p>
              </div>
            </>
          ) : (
            <>
              {/* Notifications */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#4A154B]" />
                    <div>
                      <div className="text-xs font-bold text-slate-800">Message Notifications</div>
                      <div className="text-[11px] text-slate-500">
                        Show popup &amp; browser alerts when new messages arrive
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNotificationsEnabled((v) => !v)}
                    className={`w-11 h-6 rounded-full transition relative cursor-pointer ${
                      notificationsEnabled ? 'bg-[#4A154B]' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition ${
                        notificationsEnabled ? 'left-5.5' : 'left-0.5'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                  <div>
                    <div className="text-xs font-semibold text-slate-700">Notification Sound</div>
                    <div className="text-[11px] text-slate-500">Play a gentle chime on incoming messages</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSoundEnabled((v) => !v)}
                    className={`w-11 h-6 rounded-full transition relative cursor-pointer ${
                      soundEnabled ? 'bg-[#4A154B]' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition ${
                        soundEnabled ? 'left-5.5' : 'left-0.5'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Chat Display Layout */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-800">How Chats Show on Your Side</div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setChatLayout('split')}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      chatLayout === 'split'
                        ? 'border-[#4A154B] bg-purple-50/60'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900">Split Bubbles</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      My messages on right, others on left
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setChatLayout('classic')}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      chatLayout === 'classic'
                        ? 'border-[#4A154B] bg-purple-50/60'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900">Slack Classic</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      All messages left-aligned with &ldquo;You&rdquo; tag
                    </div>
                  </button>
                </div>
              </div>

              {/* Density & Signatures */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Message Spacing
                  </label>
                  <select
                    value={density}
                    onChange={(e) => setDensity(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="comfortable">Comfortable</option>
                    <option value="compact">Compact</option>
                  </select>
                </div>
                <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 mt-5">
                  <span className="text-xs font-semibold text-slate-700">Show Signatures</span>
                  <button
                    type="button"
                    onClick={() => setShowSignatures((v) => !v)}
                    className={`w-10 h-5 rounded-full transition relative cursor-pointer ${
                      showSignatures ? 'bg-[#4A154B]' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition ${
                        showSignatures ? 'left-5' : 'left-0.5'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold bg-[#4A154B] hover:bg-[#3F0E40] text-white rounded-lg cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
