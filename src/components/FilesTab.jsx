import { useState } from 'react';
import {
  FolderOpen,
  Image as ImageIcon,
  Film,
  FileArchive,
  FileText,
  Download,
  Eye,
  X,
} from 'lucide-react';

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function FilesTab({ channel, messages, users }) {
  const [filter, setFilter] = useState('all'); // 'all' | 'image' | 'video' | 'other'
  const [previewItem, setPreviewItem] = useState(null);

  // Collect all saved attachments from messages in this channel (newest first)
  const allFiles = [];
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (!Array.isArray(msg.attachments)) continue;
    const sender = users.find((u) => u.id === msg.userId);
    for (const att of msg.attachments) {
      allFiles.push({
        ...att,
        senderName: sender?.displayName || 'Member',
        createdAt: msg.createdAt,
        downloadHref:
          att.downloadUrl || `${att.url}${att.url.includes('?') ? '&' : '?'}download=1`,
      });
    }
  }

  const filtered = allFiles.filter((f) => {
    if (filter === 'all') return true;
    if (filter === 'image') return f.kind === 'image';
    if (filter === 'video') return f.kind === 'video';
    return f.kind !== 'image' && f.kind !== 'video';
  });

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-[#4A154B]" />
              Saved Media &amp; Files
            </h3>
            <p className="text-xs text-slate-500">
              All images, videos, ZIPs, and files shared in #{channel.name} — view or download anytime
            </p>
          </div>

          <div className="flex items-center gap-1 bg-white border border-slate-200 p-1 rounded-lg">
            {[
              { id: 'all', label: `All (${allFiles.length})` },
              {
                id: 'image',
                label: `Images (${allFiles.filter((f) => f.kind === 'image').length})`,
              },
              {
                id: 'video',
                label: `Videos (${allFiles.filter((f) => f.kind === 'video').length})`,
              },
              {
                id: 'other',
                label: `ZIP & Files (${
                  allFiles.filter((f) => f.kind !== 'image' && f.kind !== 'video').length
                })`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[#4A154B] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center">
            <FolderOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-600">No saved files here yet</p>
            <p className="text-xs text-slate-400 mt-1">
              Send images, videos, or ZIP files in the Messages tab and they will appear here.
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm flex flex-col"
              >
                {/* Preview Area */}
                <div className="h-40 bg-slate-100 flex items-center justify-center relative overflow-hidden">
                  {item.kind === 'image' ? (
                    <img
                      src={item.url}
                      alt={item.originalName}
                      onClick={() => setPreviewItem(item)}
                      className="w-full h-full object-cover cursor-pointer hover:scale-105 transition"
                    />
                  ) : item.kind === 'video' ? (
                    <video
                      src={item.url}
                      preload="metadata"
                      className="w-full h-full object-cover bg-black cursor-pointer"
                      onClick={() => setPreviewItem(item)}
                    />
                  ) : item.kind === 'archive' ? (
                    <FileArchive className="w-12 h-12 text-amber-500" />
                  ) : (
                    <FileText className="w-12 h-12 text-slate-400" />
                  )}

                  <span className="absolute top-2 left-2 text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-black/60 text-white flex items-center gap-1">
                    {item.kind === 'image' && <ImageIcon className="w-3 h-3" />}
                    {item.kind === 'video' && <Film className="w-3 h-3" />}
                    {item.kind === 'archive' && <FileArchive className="w-3 h-3" />}
                    {item.kind === 'file' && <FileText className="w-3 h-3" />}
                    {item.kind}
                  </span>
                </div>

                {/* Details & Actions */}
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div className="min-w-0">
                    <div
                      className="text-xs font-bold text-slate-900 truncate"
                      title={item.originalName}
                    >
                      {item.originalName}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {formatBytes(item.size)} • {item.senderName} •{' '}
                      {new Date(item.createdAt).toLocaleDateString()}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {(item.kind === 'image' || item.kind === 'video') && (
                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        className="flex-1 py-1.5 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </button>
                    )}
                    <a
                      href={item.downloadHref}
                      download={item.originalName}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#4A154B] hover:bg-[#3F0E40] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* In-Site Media Viewer Modal (Images & Videos) */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="w-full max-w-4xl flex items-center justify-between text-white mb-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{previewItem.originalName}</div>
              <div className="text-xs text-slate-300">
                {formatBytes(previewItem.size)} • Shared by {previewItem.senderName}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={previewItem.downloadHref}
                download={previewItem.originalName}
                className="px-3 py-1.5 rounded-lg bg-[#4A154B] hover:bg-[#3F0E40] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Download Original
              </a>
              <button
                onClick={() => setPreviewItem(null)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div onClick={(e) => e.stopPropagation()} className="max-w-4xl w-full flex justify-center">
            {previewItem.kind === 'image' ? (
              <img
                src={previewItem.url}
                alt={previewItem.originalName}
                className="max-h-[82vh] max-w-full object-contain rounded-lg shadow-2xl"
              />
            ) : (
              <video
                src={previewItem.url}
                controls
                autoPlay
                className="max-h-[82vh] max-w-full rounded-lg shadow-2xl bg-black"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
