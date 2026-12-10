import { useEffect, useState, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
import { api, getToken, setToken } from './api';
import AuthScreen from './components/AuthScreen';
import Sidebar from './components/Sidebar';
import ChannelHeader from './components/ChannelHeader';
import MessagesTab from './components/MessagesTab';
import PinsTab from './components/PinsTab';
import CredsTab from './components/CredsTab';
import RequirementsTab from './components/RequirementsTab';
import FilesTab from './components/FilesTab';
import {
  CreateChannelModal,
  ManageMembersModal,
  AddPersonModal,
  ChangePasswordModal,
} from './components/Modals';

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

  const socketRef = useRef(null);
  const activeChannelIdRef = useRef(activeChannelId);
  activeChannelIdRef.current = activeChannelId;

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
        onSelectChannel={(id) => {
          setActiveChannelId(id);
          setActiveTab('messages');
        }}
        onOpenCreateChannel={() => setShowCreateChannel(true)}
        onOpenAddPerson={() => setShowAddPerson(true)}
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
    </div>
  );
}
