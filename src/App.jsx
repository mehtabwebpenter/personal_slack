import { useEffect, useState, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
import { Bell, X } from 'lucide-react';
import { api, getToken, setToken } from './api';
import AuthScreen from './components/AuthScreen';
import Sidebar from './components/Sidebar';
import ChannelHeader from './components/ChannelHeader';
import MessagesTab from './components/MessagesTab';
import PinsTab from './components/PinsTab';
import CredsTab from './components/CredsTab';
import RequirementsTab from './components/RequirementsTab';
import FilesTab from './components/FilesTab';
import ProfileModal from './components/ProfileModal';
import {
  CreateChannelModal,
  ManageMembersModal,
  AddPersonModal,
  ChangePasswordModal,
} from './components/Modals';

function playNotificationPing() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(780, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1040, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.23);
  } catch {
    // ignore audio autoplay restrictions
  }
}

export default function App() {
  const [users, setUsers] = useState([]);
  const [config, setConfig] = useState({ quickLoginEnabled: true, publicSignupEnabled: true });
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [channels, setChannels] = useState([]);
  const [activeChannelId, setActiveChannelId] = useState(null);
  const [activeTab, setActiveTab] = useState('messages');

  const [messages, setMessages] = useState([]);
  const [pins, setPins] = useState([]);
  const [creds, setCreds] = useState([]);
  const [requirements, setRequirements] = useState([]);
  const [loadingChannel, setLoadingChannel] = useState(false);

  const [onlineUserIds, setOnlineUserIds] = useState([]);
  const [typingUsers, setTypingUsers] = useState({});
  const [socketConnected, setSocketConnected] = useState(false);

  const [showCreateChannel, setShowCreateChannel] = useState(false);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [showAddPerson, setShowAddPerson] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  const [unreadCounts, setUnreadCounts] = useState({});
  const [toast, setToast] = useState(null);

  const socketRef = useRef(null);
  const activeChannelIdRef = useRef(activeChannelId);
  activeChannelIdRef.current = activeChannelId;
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const usersRef = useRef(users);
  usersRef.current = users;
  const channelsRef = useRef(channels);
  channelsRef.current = channels;
  const toastTimerRef = useRef(null);

  const loadUsers = useCallback(async () => {
    const list = await api('/api/users');
    setUsers(list);
  }, []);

  const loadChannels = useCallback(async () => {
    const list = await api('/api/channels');
    setChannels(list);
    if (list.length > 0 && !list.some((c) => c.id === activeChannelIdRef.current)) {
      setActiveChannelId(list[0].id);
    }
  }, []);

  const loadChannelData = useCallback(async (channelId) => {
    if (!channelId) return;
    setLoadingChannel(true);
    try {
      const data = await api(`/api/channels/${channelId}/data`);
      setMessages(data.messages);
      setPins(data.pins);
      setCreds(data.creds);
      setRequirements(data.requirements);
      setTypingUsers({});
    } finally {
      setLoadingChannel(false);
    }
  }, []);

  // Bootstrap auth & users
  useEffect(() => {
    async function init() {
      try {
        const cfg = await api('/api/config').catch(() => ({
          quickLoginEnabled: true,
          publicSignupEnabled: true,
        }));
        setConfig(cfg);
        await loadUsers();
        if (getToken()) {
          const { user } = await api('/api/auth/me');
          setCurrentUser(user);
        }
      } catch {
        setToken(null);
      } finally {
        setAuthChecked(true);
      }
    }
    init();
  }, [loadUsers]);

  // Load channels when logged in & connect Socket.IO
  useEffect(() => {
    if (!currentUser) return;
    loadChannels();

    const token = getToken();
    const sock = io({ auth: { token }, reconnectionAttempts: 3 });
    socketRef.current = sock;

    sock.on('connect', () => setSocketConnected(true));
    sock.on('disconnect', () => setSocketConnected(false));
    sock.on('connect_error', () => setSocketConnected(false));

    sock.on('presence:update', (ids) => setOnlineUserIds(ids));
    sock.on('users:updated', (list) => setUsers(list));
    sock.on('channels:updated', () => loadChannels());

    sock.on('message:new', (msg) => {
      if (msg.channelId === activeChannelIdRef.current) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      } else {
        setUnreadCounts((prev) => ({
          ...prev,
          [msg.channelId]: (prev[msg.channelId] || 0) + 1,
        }));
      }

      const me = currentUserRef.current;
      if (msg.userId !== me?.id) {
        const prefs = me?.preferences || {};
        if (prefs.notificationsEnabled ?? true) {
          if (prefs.soundEnabled ?? true) {
            playNotificationPing();
          }
          const sender = usersRef.current.find((u) => u.id === msg.userId);
          const ch = channelsRef.current.find((c) => c.id === msg.channelId);
          const senderName = sender?.displayName || 'Someone';
          const channelName = ch?.name || 'channel';
          const preview =
            msg.text ||
            (msg.attachments?.length
              ? `Sent ${msg.attachments.length} file(s)`
              : 'New message');

          setToast({
            id: msg.id,
            channelId: msg.channelId,
            channelName,
            senderName,
            text: preview,
          });
          clearTimeout(toastTimerRef.current);
          toastTimerRef.current = setTimeout(() => setToast(null), 4500);

          if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
            new Notification(`#${channelName} • ${senderName}`, { body: preview });
          }
        }
      }
    });
    sock.on('message:deleted', ({ channelId, id }) => {
      if (channelId === activeChannelIdRef.current) {
        setMessages((prev) => prev.filter((m) => m.id !== id));
      }
    });

    sock.on('pin:new', (pin) => {
      if (pin.channelId === activeChannelIdRef.current) {
        setPins((prev) => (prev.some((p) => p.id === pin.id) ? prev : [pin, ...prev]));
      }
    });
    sock.on('pin:deleted', ({ channelId, id }) => {
      if (channelId === activeChannelIdRef.current) {
        setPins((prev) => prev.filter((p) => p.id !== id));
      }
    });

    sock.on('cred:new', (cred) => {
      if (cred.channelId === activeChannelIdRef.current) {
        setCreds((prev) => (prev.some((c) => c.id === cred.id) ? prev : [cred, ...prev]));
      }
    });
    sock.on('cred:updated', (cred) => {
      if (cred.channelId === activeChannelIdRef.current) {
        setCreds((prev) => prev.map((c) => (c.id === cred.id ? cred : c)));
      }
    });
    sock.on('cred:deleted', ({ channelId, id }) => {
      if (channelId === activeChannelIdRef.current) {
        setCreds((prev) => prev.filter((c) => c.id !== id));
      }
    });

    sock.on('req:new', (reqItem) => {
      if (reqItem.channelId === activeChannelIdRef.current) {
        setRequirements((prev) =>
          prev.some((r) => r.id === reqItem.id) ? prev : [reqItem, ...prev]
        );
      }
    });
    sock.on('req:updated', (reqItem) => {
      if (reqItem.channelId === activeChannelIdRef.current) {
        setRequirements((prev) => prev.map((r) => (r.id === reqItem.id ? reqItem : r)));
      }
    });
    sock.on('req:deleted', ({ channelId, id }) => {
      if (channelId === activeChannelIdRef.current) {
        setRequirements((prev) => prev.filter((r) => r.id !== id));
      }
    });

    sock.on('typing:update', ({ channelId, userId, displayName, isTyping }) => {
      if (channelId === activeChannelIdRef.current && userId !== currentUser.id) {
        setTypingUsers((prev) => ({
          ...prev,
          [userId]: isTyping ? displayName : null,
        }));
      }
    });

    return () => {
      sock.disconnect();
      socketRef.current = null;
    };
  }, [currentUser, loadChannels]);

  // Polling fallback when Socket.IO is unavailable (e.g., on Vercel serverless)
  useEffect(() => {
    if (!currentUser || !activeChannelId || socketConnected) return;
    const id = setInterval(() => {
      loadChannelData(activeChannelId).catch(() => {});
      loadChannels().catch(() => {});
    }, 3500);
    return () => clearInterval(id);
  }, [currentUser, activeChannelId, socketConnected, loadChannelData, loadChannels]);

  // Load channel data when active channel changes
  useEffect(() => {
    if (currentUser && activeChannelId) {
      loadChannelData(activeChannelId);
      socketRef.current?.emit('channel:join', activeChannelId);
    }
  }, [currentUser, activeChannelId, loadChannelData]);

  function handleLogout() {
    setToken(null);
    setCurrentUser(null);
    setChannels([]);
    setActiveChannelId(null);
    setMessages([]);
    setPins([]);
    setCreds([]);
    setRequirements([]);
  }

  async function handleToggleNotifications() {
    if (!currentUser) return;
    const nextVal = !(currentUser.preferences?.notificationsEnabled ?? true);
    if (nextVal && 'Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission().catch(() => {});
    }
    const res = await api('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({
        preferences: { notificationsEnabled: nextVal },
      }),
    });
    setCurrentUser(res.user);
  }

  async function handleDownloadBackup() {
    const token = getToken();
    const res = await fetch('/api/backup', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `slacklite-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!authChecked) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
        Loading workspace...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <AuthScreen
        users={users}
        config={config}
        onAuthSuccess={(user) => {
          setCurrentUser(user);
          loadUsers();
        }}
      />
    );
  }

  const activeChannel = channels.find((c) => c.id === activeChannelId);

  return (
    <div className="h-screen flex overflow-hidden bg-white">
      <Sidebar
        currentUser={currentUser}
        channels={channels}
        activeChannelId={activeChannelId}
        unreadCounts={unreadCounts}
        onSelectChannel={(id) => {
          setActiveChannelId(id);
          setActiveTab('messages');
          setUnreadCounts((prev) => ({ ...prev, [id]: 0 }));
        }}
        onOpenCreateChannel={() => setShowCreateChannel(true)}
        onOpenAddPerson={() => setShowAddPerson(true)}
        onOpenProfile={() => setShowProfile(true)}
        onToggleNotifications={handleToggleNotifications}
        onOpenChangePassword={() => setShowChangePassword(true)}
        onDownloadBackup={handleDownloadBackup}
        users={users}
        onlineUserIds={onlineUserIds}
        onLogout={handleLogout}
      />

      <main className="flex-1 flex flex-col min-w-0">
        {activeChannel ? (
          <>
            <ChannelHeader
              channel={activeChannel}
              users={users}
              activeTab={activeTab}
              onSelectTab={setActiveTab}
              counts={{
                messages: messages.length,
                pins: pins.length,
                creds: creds.length,
                requirements: requirements.length,
                files: messages.reduce(
                  (sum, m) => sum + (Array.isArray(m.attachments) ? m.attachments.length : 0),
                  0
                ),
              }}
              onOpenMembers={() => setShowMembersModal(true)}
            />

            {activeTab === 'messages' && (
              <MessagesTab
                channel={activeChannel}
                messages={messages}
                pins={pins}
                users={users}
                currentUser={currentUser}
                typingUsers={typingUsers}
                socket={socketRef.current}
                loading={loadingChannel}
              />
            )}

            {activeTab === 'pins' && (
              <PinsTab channel={activeChannel} pins={pins} users={users} />
            )}

            {activeTab === 'creds' && (
              <CredsTab channel={activeChannel} creds={creds} users={users} />
            )}

            {activeTab === 'requirements' && (
              <RequirementsTab channel={activeChannel} requirements={requirements} />
            )}

            {activeTab === 'files' && (
              <FilesTab channel={activeChannel} messages={messages} users={users} />
            )}
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-500 p-8 text-center">
            <p className="text-base font-semibold text-slate-700">No channel selected</p>
            <p className="text-xs mt-1">Create a new channel from the sidebar to get started.</p>
          </div>
        )}
      </main>

      {showCreateChannel && (
        <CreateChannelModal
          users={users}
          currentUser={currentUser}
          onClose={() => setShowCreateChannel(false)}
          onCreated={(ch) => {
            setChannels((prev) => [...prev, ch]);
            setActiveChannelId(ch.id);
            setActiveTab('messages');
            setShowCreateChannel(false);
          }}
        />
      )}

      {showMembersModal && activeChannel && (
        <ManageMembersModal
          channel={activeChannel}
          users={users}
          onClose={() => setShowMembersModal(false)}
          onUpdated={(updated) => {
            setChannels((prev) =>
              prev.map((c) => (c.id === updated.id ? { ...c, members: updated.members } : c))
            );
          }}
        />
      )}

      {showAddPerson && (
        <AddPersonModal
          onClose={() => setShowAddPerson(false)}
          onAdded={(user) => {
            setUsers((prev) => [...prev, user]);
          }}
        />
      )}

      {showChangePassword && (
        <ChangePasswordModal onClose={() => setShowChangePassword(false)} />
      )}

      {showProfile && (
        <ProfileModal
          currentUser={currentUser}
          onClose={() => setShowProfile(false)}
          onUpdated={(updatedUser) => {
            setCurrentUser(updatedUser);
            setUsers((prev) =>
              prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
            );
          }}
        />
      )}

      {/* Incoming Message Notification Toast */}
      {toast && (
        <div
          onClick={() => {
            setActiveChannelId(toast.channelId);
            setActiveTab('messages');
            setUnreadCounts((prev) => ({ ...prev, [toast.channelId]: 0 }));
            setToast(null);
          }}
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#3F0E40] text-white rounded-xl shadow-2xl border border-white/15 px-4 py-3 flex items-start gap-3 cursor-pointer hover:bg-[#4A154B] transition"
        >
          <Bell className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold">
              #{toast.channelName} • {toast.senderName}
            </div>
            <div className="text-xs text-purple-100 truncate mt-0.5">{toast.text}</div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setToast(null);
            }}
            className="text-purple-200 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
