import { Hash, MessageSquare, Pin, KeyRound, ListChecks, FolderOpen, Users } from 'lucide-react';

export default function ChannelHeader({
  channel,
  users,
  activeTab,
  onSelectTab,
  counts,
  onOpenMembers,
}) {
  const channelMembers = users.filter((u) => channel.members.includes(u.id));

  const tabs = [
    { id: 'messages', label: 'Messages', icon: MessageSquare, count: counts.messages },
    { id: 'pins', label: 'Pins', icon: Pin, count: counts.pins },
    { id: 'creds', label: 'Creds', icon: KeyRound, count: counts.creds },
    { id: 'requirements', label: 'Requirements', icon: ListChecks, count: counts.requirements },
    { id: 'files', label: 'Files', icon: FolderOpen, count: counts.files },
  ];

  return (
    <header className="bg-white border-b border-slate-200 shrink-0">
      {/* Top Row: Channel Info & Members */}
      <div className="px-6 py-3 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Hash className="w-5 h-5 text-slate-700 shrink-0" />
            <h2 className="text-lg font-bold text-slate-900 truncate">{channel.name}</h2>
          </div>
          {channel.description && (
            <p className="text-xs text-slate-500 truncate mt-0.5">{channel.description}</p>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Member Avatars */}
          <div className="flex items-center -space-x-1.5">
            {channelMembers.map((m) => (
              <div
                key={m.id}
                title={`${m.displayName} (${m.role})`}
                className="w-7 h-7 rounded-lg text-white text-xs font-bold flex items-center justify-center ring-2 ring-white"
                style={{ backgroundColor: m.color }}
              >
                {m.displayName.charAt(0).toUpperCase()}
              </div>
            ))}
          </div>

          <button
            onClick={onOpenMembers}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700 transition cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            Members ({channelMembers.length})
          </button>
        </div>
      </div>

      {/* Bottom Row: Slack-style Channel Tabs */}
      <nav className="px-4 sm:px-6 flex items-center gap-1 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2.5 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap shrink-0 transition cursor-pointer ${
                isActive
                  ? 'border-[#4A154B] text-[#4A154B]'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              <span
                className={`text-[11px] px-1.5 py-0.5 rounded-full font-semibold ${
                  isActive ? 'bg-purple-100 text-[#4A154B]' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
