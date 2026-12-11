import { useState, useRef, useEffect } from 'react';
import {
  Send,
  Pin,
  Trash2,
  Check,
  Paperclip,
  Download,
  FileArchive,
  FileText,
  Film,
  Image as ImageIcon,
  X,
  Maximize2,
  UploadCloud,
} from 'lucide-react';
import { api, uploadChannelMessage } from '../api';
import Avatar from './Avatar';

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function MessagesTab({
  channel,
  messages,
  pins,
  users,
  currentUser,
  typingUsers,
  socket,
  loading,
}) {
  const [text, setText] = useState('');
  const [pendingFiles, setPendingFiles] = useState([]);
  const [sending, setSending] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [lightboxImg, setLightboxImg] = useState(null);

  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, channel.id]);

  function handleTyping(val) {
    setText(val);
    if (!socket) return;
    socket.emit('typing:start', { channelId: channel.id });
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing:stop', { channelId: channel.id });
    }, 1500);
  }

  function addFiles(fileList) {
    setUploadError('');
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;
    setPendingFiles((prev) => [...prev, ...incoming].slice(0, 10));
  }

  function removePending(index) {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSend(e) {
    e.preventDefault();
    if ((!text.trim() && pendingFiles.length === 0) || sending) return;
    setSending(true);
    setUploadError('');
    setUploadPct(0);
    try {
      if (socket) socket.emit('typing:stop', { channelId: channel.id });
      if (pendingFiles.length > 0) {
        await uploadChannelMessage(channel.id, text.trim(), pendingFiles, (pct) =>
          setUploadPct(pct)
        );
      } else {
        await api(`/api/channels/${channel.id}/messages`, {
          method: 'POST',
          body: JSON.stringify({ text: text.trim() }),
        });
      }
      setText('');
      setPendingFiles([]);
      setUploadPct(0);
    } catch (err) {
      setUploadError(err.message);
    } finally {
      setSending(false);
    }
  }

  async function handlePin(msg, senderName) {
    const fileSummary = msg.attachments?.length
      ? msg.attachments.map((a) => a.originalName).join(', ')
      : '';
    const pinContent = [msg.text, fileSummary ? `Files: ${fileSummary}` : '']
      .filter(Boolean)
      .join('\n');
    try {
      await api(`/api/channels/${channel.id}/pins`, {
        method: 'POST',
        body: JSON.stringify({
          title: `Pinned from ${senderName}`,
          content: pinContent,
          messageId: msg.id,
        }),
      });
    } catch {
      // already pinned
    }
  }

  async function handleDelete(msgId) {
    await api(`/api/channels/${channel.id}/messages/${msgId}`, {
      method: 'DELETE',
    });
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer?.files?.length) {
      addFiles(e.dataTransfer.files);
    }
  }

  const pinnedMessageIds = new Set(pins.map((p) => p.messageId).filter(Boolean));
  const activeTypers = Object.values(typingUsers).filter(Boolean);
  const prefs = currentUser?.preferences || {};
  const isClassicLayout = prefs.chatLayout === 'classic';
  const isCompact = prefs.density === 'compact';
  const showSignatures = prefs.showSignatures ?? true;

  return (
    <div
      className="flex-1 flex flex-col min-h-0 bg-slate-50 relative"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setIsDragging(false);
        }
      }}
      onDrop={handleDrop}
    >
      {/* Drag & Drop Overlay */}
      {isDragging && (
        <div className="absolute inset-0 z-30 bg-[#4A154B]/15 backdrop-blur-[1px] border-2 border-dashed border-[#4A154B] m-3 rounded-2xl flex flex-col items-center justify-center pointer-events-none">
          <UploadCloud className="w-12 h-12 text-[#4A154B] mb-2" />
          <p className="text-sm font-bold text-[#4A154B]">Drop images, videos, ZIPs, or files to attach</p>
          <p className="text-xs text-slate-600 mt-0.5">Original high quality preserved</p>
        </div>
      )}

      {/* Message Stream */}
      <div
        className={`flex-1 overflow-y-auto px-6 ${
          isCompact ? 'py-3 space-y-2' : 'py-5 space-y-4'
        }`}
      >
        {loading && messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-400">
            Loading messages...
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-400">
            <p className="text-sm font-medium text-slate-600">No messages in #{channel.name} yet</p>
            <p className="text-xs mt-1">
              Send a message or drop images, videos, ZIPs, and files below.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = msg.userId === currentUser.id;
            const sender = users.find((u) => u.id === msg.userId) || {
              displayName: 'Unknown',
              color: '#64748B',
            };
            const isPinned = pinnedMessageIds.has(msg.id);
            const attachments = Array.isArray(msg.attachments) ? msg.attachments : [];

            const alignRight = isMe && !isClassicLayout;

            return (
              <div
                key={msg.id}
                className={`group flex items-end gap-2.5 ${alignRight ? 'justify-end' : 'justify-start'}`}
              >
                {/* Left Avatar */}
                {!alignRight && <Avatar user={isMe ? currentUser : sender} size="md" />}

                <div
                  className={`max-w-[75%] flex flex-col ${
                    alignRight ? 'items-end' : 'items-start'
                  }`}
                >
                  {/* Sender Header */}
                  <div className="flex items-center gap-2 mb-1 px-1">
                    {alignRight ? (
                      <>
                        <span className="text-[11px] text-slate-400">{formatTime(msg.createdAt)}</span>
                        <span className="text-xs font-semibold text-[#4A154B]">
                          {sender.displayName}
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-purple-100 text-[#4A154B]">
                          You
                        </span>
                      </>
                    ) : (
                      <>
                        <span
                          className={`text-xs font-semibold ${
                            isMe ? 'text-[#4A154B]' : 'text-slate-800'
                          }`}
                        >
                          {sender.displayName}
                        </span>
                        {isMe && (
                          <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-purple-100 text-[#4A154B]">
                            You
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400">{formatTime(msg.createdAt)}</span>
                      </>
                    )}
                  </div>

                  {/* Bubble + Hover Actions */}
                  <div className={`flex items-center gap-1.5 ${alignRight ? 'flex-row-reverse' : 'flex-row'}`}>
                    <div
                      className={`${isCompact ? 'px-3 py-1.5' : 'px-4 py-2.5'} rounded-2xl text-sm leading-relaxed shadow-sm space-y-2.5 ${
                        alignRight
                          ? 'bg-[#4A154B] text-white rounded-br-sm'
                          : isMe
                          ? 'bg-purple-50 text-slate-900 border border-purple-200 rounded-bl-sm'
                          : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                      }`}
                    >
                      {msg.text && <div className="whitespace-pre-wrap">{msg.text}</div>}

                      {attachments.length > 0 && (
                        <div className="space-y-2">
                          {attachments.map((att) => {
                            const downloadUrl = `${att.url}${att.url.includes('?') ? '&' : '?'}download=1`;

                            if (att.kind === 'image') {
                              return (
                                <div
                                  key={att.id}
                                  className="rounded-xl overflow-hidden border border-black/10 bg-black/5"
                                >
                                  <div className="relative group/img">
                                    <img
                                      src={att.url}
                                      alt={att.originalName}
                                      onClick={() => setLightboxImg(att)}
                                      className="max-h-72 w-auto object-contain cursor-pointer bg-slate-900/5"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setLightboxImg(att)}
                                      title="View full quality"
                                      className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/60 text-white opacity-0 group-hover/img:opacity-100 transition cursor-pointer"
                                    >
                                      <Maximize2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                  <div
                                    className={`px-2.5 py-1.5 flex items-center justify-between gap-3 text-[11px] ${
                                      isMe ? 'bg-black/20 text-purple-100' : 'bg-slate-50 text-slate-600'
                                    }`}
                                  >
                                    <span className="truncate">
                                      {att.originalName} ({formatBytes(att.size)})
                                    </span>
                                    <a
                                      href={downloadUrl}
                                      download={att.originalName}
                                      className="inline-flex items-center gap-1 font-semibold hover:underline shrink-0"
                                    >
                                      <Download className="w-3 h-3" /> Save
                                    </a>
                                  </div>
                                </div>
                              );
                            }

                            if (att.kind === 'video') {
                              return (
                                <div
                                  key={att.id}
                                  className="rounded-xl overflow-hidden border border-black/10 bg-black"
                                >
                                  <video
                                    src={att.url}
                                    controls
                                    preload="metadata"
                                    className="max-h-72 w-full"
                                  />
                                  <div
                                    className={`px-2.5 py-1.5 flex items-center justify-between gap-3 text-[11px] ${
                                      isMe ? 'bg-[#350d36] text-purple-100' : 'bg-slate-100 text-slate-700'
                                    }`}
                                  >
                                    <span className="truncate">
                                      {att.originalName} ({formatBytes(att.size)})
                                    </span>
                                    <a
                                      href={downloadUrl}
                                      download={att.originalName}
                                      className="inline-flex items-center gap-1 font-semibold hover:underline shrink-0"
                                    >
                                      <Download className="w-3 h-3" /> Save
                                    </a>
                                  </div>
                                </div>
                              );
                            }

                            return (
                              <div
                                key={att.id}
                                className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border ${
                                  isMe
                                    ? 'bg-white/10 border-white/20 text-white'
                                    : 'bg-slate-50 border-slate-200 text-slate-800'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div
                                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                                      isMe ? 'bg-white/15' : 'bg-purple-100 text-[#4A154B]'
                                    }`}
                                  >
                                    {att.kind === 'archive' ? (
                                      <FileArchive className="w-5 h-5" />
                                    ) : (
                                      <FileText className="w-5 h-5" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold truncate">
                                      {att.originalName}
                                    </div>
                                    <div
                                      className={`text-[11px] ${
                                        isMe ? 'text-purple-200' : 'text-slate-500'
                                      }`}
                                    >
                                      {att.kind === 'archive' ? 'ZIP / Archive' : 'File'} •{' '}
                                      {formatBytes(att.size)}
                                    </div>
                                  </div>
                                </div>
                                <a
                                  href={downloadUrl}
                                  download={att.originalName}
                                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 shrink-0 transition ${
                                    isMe
                                      ? 'bg-white text-[#4A154B] hover:bg-purple-50'
                                      : 'bg-[#4A154B] text-white hover:bg-[#3F0E40]'
                                  }`}
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  Save
                                </a>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Quick Actions */}
                    <div className="opacity-0 group-hover:opacity-100 transition flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handlePin(msg, sender.displayName)}
                        disabled={isPinned}
                        title={isPinned ? 'Pinned' : 'Pin to Pins tab'}
                        className={`p-1.5 rounded-lg border text-xs transition cursor-pointer ${
                          isPinned
                            ? 'bg-amber-50 border-amber-200 text-amber-600'
                            : 'bg-white border-slate-200 text-slate-400 hover:text-amber-600 hover:border-amber-300'
                        }`}
                      >
                        {isPinned ? <Check className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                      </button>

                      {isMe && (
                        <button
                          type="button"
                          onClick={() => handleDelete(msg.id)}
                          title="Delete message"
                          className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-300 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  {showSignatures && sender.signature && (
                    <div className="text-[10px] italic text-slate-400 mt-0.5 px-1">
                      — {sender.signature}
                    </div>
                  )}
                </div>

                {/* Right Avatar for Me (in split layout) */}
                {alignRight && <Avatar user={currentUser} size="md" />}
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Typing indicator */}
      <div className="px-6 h-5 text-xs text-slate-500 flex items-center">
        {activeTypers.length > 0 && (
          <span className="italic">
            {activeTypers.join(', ')} {activeTypers.length === 1 ? 'is' : 'are'} typing...
          </span>
        )}
      </div>

      {/* Pending Files & Upload Progress */}
      {(pendingFiles.length > 0 || uploadError || (sending && uploadPct > 0)) && (
        <div className="px-6 pb-2 space-y-2">
          {uploadError && (
            <div className="text-xs bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-lg">
              {uploadError}
            </div>
          )}

          {sending && uploadPct > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
              <div className="flex justify-between text-[11px] font-medium text-slate-600 mb-1">
                <span>Uploading high-quality files...</span>
                <span>{uploadPct}%</span>
              </div>
              <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#4A154B] transition-all duration-150"
                  style={{ width: `${uploadPct}%` }}
                />
              </div>
            </div>
          )}

          {pendingFiles.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {pendingFiles.map((file, i) => {
                const isImg = file.type.startsWith('image/');
                const isVid = file.type.startsWith('video/');
                const isZip = /\.(zip|rar|7z|tar|gz)$/i.test(file.name);
                return (
                  <div
                    key={`${file.name}-${i}`}
                    className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs shadow-sm"
                  >
                    {isImg ? (
                      <ImageIcon className="w-4 h-4 text-purple-600 shrink-0" />
                    ) : isVid ? (
                      <Film className="w-4 h-4 text-indigo-600 shrink-0" />
                    ) : isZip ? (
                      <FileArchive className="w-4 h-4 text-amber-600 shrink-0" />
                    ) : (
                      <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                    )}
                    <span className="max-w-[160px] truncate font-medium text-slate-700">
                      {file.name}
                    </span>
                    <span className="text-[10px] text-slate-400">{formatBytes(file.size)}</span>
                    <button
                      type="button"
                      onClick={() => removePending(i)}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Message Composer */}
      <form onSubmit={handleSend} className="px-6 pb-5 pt-1">
        <div className="bg-white border border-slate-300 focus-within:border-[#4A154B] focus-within:ring-2 focus-within:ring-purple-100 rounded-xl p-2 flex items-center gap-2 shadow-sm transition">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Attach high-quality images, videos, ZIP, or files"
            className="p-2 rounded-lg text-slate-500 hover:text-[#4A154B] hover:bg-purple-50 transition cursor-pointer"
          >
            <Paperclip className="w-5 h-5" />
          </button>

          <input
            type="text"
            value={text}
            onChange={(e) => handleTyping(e.target.value)}
            placeholder={`Message #${channel.name} or attach images, video, ZIP...`}
            className="flex-1 px-2 py-1.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />

          <button
            type="submit"
            disabled={(!text.trim() && pendingFiles.length === 0) || sending}
            className="px-3.5 py-2 rounded-lg bg-[#4A154B] hover:bg-[#3F0E40] text-white text-sm font-medium flex items-center gap-1.5 disabled:opacity-40 transition cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{sending ? 'Sending...' : 'Send'}</span>
          </button>
        </div>
      </form>

      {/* High-Quality Image Lightbox */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxImg(null)}
        >
          <div
            className="w-full max-w-4xl flex items-center justify-between text-white mb-3"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-sm font-medium truncate">{lightboxImg.originalName}</span>
            <div className="flex items-center gap-2">
              <a
                href={`${lightboxImg.url}&download=1`}
                download={lightboxImg.originalName}
                className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Download Original
              </a>
              <button
                onClick={() => setLightboxImg(null)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
          <img
            src={lightboxImg.url}
            alt={lightboxImg.originalName}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-full object-contain rounded-lg shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
