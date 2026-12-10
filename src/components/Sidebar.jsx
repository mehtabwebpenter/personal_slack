import { Hash, Plus, LogOut, UserPlus, Circle, Lock, Download } from 'lucide-react';

export default function Sidebar({
  currentUser,
  channels,
  activeChannelId,
  onSelectChannel,
  onOpenCreateChannel,
  onOpenAddPerson,
  onOpenChangePassword,
  onDownloadBackup,
  users,
  onlineUserIds,
  onLogout,
}) {
  return (
    <aside className="w-64 bg-[#3F0E40] text-purple-100 flex flex-col shrink-0 select-none">
      {/* Workspace Header */}
      <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between">
        <div>
          <h1 className="text-white font-bold text-base tracking-tight flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
            Personal Space
          </h1>
          <p className="text-[11px] text-purple-200/80">SlackLite Workspace</p>
        </div>
      </div>

      {/* Channels & People */}
      <div className="flex-1 overflow-y-auto px-2.5 py-4 space-y-6">
        {/* Channels Section */}
        <div>
          <div className="px-2 mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-purple-200/75">
              Channels
            </span>
            <button
              onClick={onOpenCreateChannel}
              title="Create a channel"
              className="p-1 rounded hover:bg-white/15 text-purple-200 hover:text-white transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-0.5">
            {channels.map((ch) => {
              const isActive = ch.id === activeChannelId;
              return (
                <button
                  key={ch.id}
                  onClick={() => onSelectChannel(ch.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-sm transition cursor-pointer ${
                    isActive
                      ? 'bg-[#1164A3] text-white font-semibold shadow-sm'
                      : 'text-purple-100/85 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Hash className="w-4 h-4 shrink-0 opacity-80" />
                    <span className="truncate">{ch.name}</span>
                  </span>
                  <span className="text-[11px] opacity-65 ml-1">{ch.members.length}</span>
                </button>
              );
            })}
          </div>

          <button
            onClick={onOpenCreateChannel}
            className="mt-2 w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-purple-200/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <span className="w-4 h-4 rounded bg-white/15 flex items-center justify-center">
              <Plus className="w-3 h-3" />
            </span>
            Create Channel
          </button>
        </div>

        {/* People Section */}
        <div>
          <div className="px-2 mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-purple-200/75">
              People ({users.length})
            </span>
            <button
              onClick={onOpenAddPerson}
              title="Add new person account"
              className="p-1 rounded hover:bg-white/15 text-purple-200 hover:text-white transition cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1">
            {users.map((u) => {
              const isOnline = onlineUserIds.includes(u.id);
              const isMe = u.id === currentUser.id;
              return (
                <div
                  key={u.id}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-sm text-purple-100/90"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="relative shrink-0">
                      <div
                        className="w-6 h-6 rounded-md text-white text-xs font-bold flex items-center justify-center"
                        style={{ backgroundColor: u.color }}
                      >
                        {u.displayName.charAt(0).toUpperCase()}
                      </div>
                      <Circle
                        className={`w-2.5 h-2.5 absolute -bottom-0.5 -right-0.5 rounded-full ${
                          isOnline ? 'fill-emerald-400 text-[#3F0E40]' : 'fill-slate-400 text-[#3F0E40]'
                        }`}
                      />
                    </div>
                    <span className="truncate text-xs font-medium">
                      {u.displayName} {isMe && <span className="text-purple-300">(you)</span>}
                    </span>
                  </div>
                  <span className="text-[10px] text-purple-200/60 shrink-0">{u.role}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Logged-in User Footer */}
      <div className="p-3 border-t border-white/10 bg-black/15 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-lg text-white font-bold text-sm flex items-center justify-center shrink-0"
            style={{ backgroundColor: currentUser.color }}
          >
            {currentUser.displayName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">{currentUser.displayName}</div>
            <div className="text-[11px] text-emerald-300 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
              Active
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onDownloadBackup}
            title="Download Workspace Backup (.json)"
            className="p-2 rounded-lg text-purple-200 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            onClick={onOpenChangePassword}
            title="Change Password"
            className="p-2 rounded-lg text-purple-200 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <Lock className="w-4 h-4" />
          </button>
          <button
            onClick={onLogout}
            title="Switch User / Sign Out"
            className="p-2 rounded-lg text-purple-200 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
