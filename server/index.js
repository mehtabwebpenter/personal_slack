import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { Server } from 'socket.io';
import { loadDb, loadDbAsync, saveDb, pickAvatarColor, UPLOADS_DIR } from './store.js';

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '');
    const safeName = `${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 200 * 1024 * 1024, files: 10 }, // 200 MB per file, original quality
});

function classifyFile(mimeType = '', originalName = '') {
  const lower = originalName.toLowerCase();
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  if (
    mimeType.includes('zip') ||
    mimeType.includes('rar') ||
    mimeType.includes('7z') ||
    mimeType.includes('tar') ||
    /\.(zip|rar|7z|tar|gz|tgz)$/.test(lower)
  ) {
    return 'archive';
  }
  return 'file';
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'slack-lite-personal-secret-key';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
});

app.use(cors());
app.use(express.json());

let db = loadDb();
let dbSynced = false;

app.use(async (_req, _res, next) => {
  if (!dbSynced && (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL)) {
    db = await loadDbAsync();
    dbSynced = true;
  }
  next();
});

async function uploadToVercelBlobIfConfigured(file) {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) return null;
  const buffer = fs.readFileSync(file.path);
  const res = await fetch(`https://blob.vercel-storage.com/${encodeURIComponent(file.filename)}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': file.mimetype || 'application/octet-stream',
      'x-api-version': '7',
    },
    body: buffer,
  });
  if (!res.ok) {
    throw new Error(`Vercel Blob upload failed (${res.status})`);
  }
  const data = await res.json();
  fs.unlinkSync(file.path);
  return data.url;
}

const DEFAULT_PREFERENCES = {
  notificationsEnabled: true,
  soundEnabled: true,
  chatLayout: 'split', // 'split' (Me right, Others left) | 'classic' (All left)
  density: 'comfortable', // 'comfortable' | 'compact'
  showSignatures: true,
};

function sanitizeUser(user) {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role || 'Member',
    color: user.color,
    signature: user.signature || '',
    avatarUrl: user.avatarUrl || '',
    preferences: { ...DEFAULT_PREFERENCES, ...(user.preferences || {}) },
    createdAt: user.createdAt,
  };
}

function makeId(prefix) {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db.users.find((u) => u.id === payload.userId);
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireChannelMember(req, res, next) {
  const channel = db.channels.find((c) => c.id === req.params.id);
  if (!channel) {
    return res.status(404).json({ error: 'Channel not found' });
  }
  if (!channel.members.includes(req.user.id)) {
    return res.status(403).json({ error: 'You are not a member of this channel' });
  }
  req.channel = channel;
  next();
}

function emitChannelUpdate(channelId, event, payload) {
  io.to(`channel:${channelId}`).emit(event, payload);
}

const isProd = process.env.NODE_ENV === 'production';
const quickLoginEnabled = process.env.ENABLE_QUICK_LOGIN
  ? process.env.ENABLE_QUICK_LOGIN === 'true'
  : !isProd;
const publicSignupEnabled = process.env.ALLOW_PUBLIC_SIGNUP
  ? process.env.ALLOW_PUBLIC_SIGNUP === 'true'
  : !isProd;

app.get('/api/config', (_req, res) => {
  res.json({ quickLoginEnabled, publicSignupEnabled });
});

// --- Users list (authenticated or quick-login) ---
app.get('/api/users', (req, res) => {
  if (!quickLoginEnabled) {
    // When quick login is disabled, require auth to list workspace users
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.json([]);
    try {
      jwt.verify(token, JWT_SECRET);
    } catch {
      return res.json([]);
    }
  }
  res.json(db.users.map(sanitizeUser));
});

// --- Auth routes ---
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }
  const normalized = username.trim().toLowerCase();
  const user = db.users.find((u) => u.username.toLowerCase() === normalized);
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }
  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/register', (req, res) => {
  if (!publicSignupEnabled) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) {
      return res.status(403).json({ error: 'Public signup is disabled. Ask a workspace member to add you.' });
    }
    try {
      jwt.verify(token, JWT_SECRET);
    } catch {
      return res.status(403).json({ error: 'Public signup is disabled.' });
    }
  }
  const { username, displayName, password, role } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }
  const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  if (cleanUsername.length < 2) {
    return res.status(400).json({ error: 'Username must be at least 2 valid characters' });
  }
  if (db.users.some((u) => u.username.toLowerCase() === cleanUsername)) {
    return res.status(409).json({ error: 'Username already exists' });
  }
  const newUser = {
    id: makeId('u'),
    username: cleanUsername,
    displayName: (displayName || username).trim(),
    role: (role || 'Member').trim(),
    color: pickAvatarColor(db.users.length),
    passwordHash: bcrypt.hashSync(password, 10),
    createdAt: new Date().toISOString(),
  };
  db.users.push(newUser);
  // Automatically add new user to #general if it exists
  const general = db.channels.find((c) => c.id === 'ch_general');
  if (general && !general.members.includes(newUser.id)) {
    general.members.push(newUser.id);
  }
  saveDb(db);

  io.emit('users:updated', db.users.map(sanitizeUser));
  const token = jwt.sign({ userId: newUser.id }, JWT_SECRET, { expiresIn: '7d' });
  res.status(201).json({ token, user: sanitizeUser(newUser) });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

app.put('/api/auth/profile', authMiddleware, (req, res) => {
  const { displayName, role, signature, avatarUrl, preferences } = req.body || {};
  if (displayName !== undefined && displayName.trim()) {
    req.user.displayName = displayName.trim().slice(0, 60);
  }
  if (role !== undefined) {
    req.user.role = role.trim().slice(0, 40) || 'Member';
  }
  if (signature !== undefined) {
    req.user.signature = signature.trim().slice(0, 120);
  }
  if (avatarUrl !== undefined) {
    req.user.avatarUrl = avatarUrl;
  }
  if (preferences && typeof preferences === 'object') {
    req.user.preferences = {
      ...DEFAULT_PREFERENCES,
      ...(req.user.preferences || {}),
      ...preferences,
    };
  }
  saveDb(db);
  const safe = sanitizeUser(req.user);
  io.emit('users:updated', db.users.map(sanitizeUser));
  res.json({ user: safe });
});

app.post('/api/auth/avatar', authMiddleware, upload.single('avatar'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Image file is required' });
  }
  if (!req.file.mimetype.startsWith('image/')) {
    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: 'Only image files are allowed for profile pictures' });
  }
  try {
    const blobUrl = await uploadToVercelBlobIfConfigured(req.file);
    const localUrl = `/api/files/${encodeURIComponent(req.file.filename)}?name=${encodeURIComponent(req.file.originalname)}`;
    req.user.avatarUrl = blobUrl || localUrl;
    saveDb(db);
    const safe = sanitizeUser(req.user);
    io.emit('users:updated', db.users.map(sanitizeUser));
    res.json({ user: safe });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Avatar upload failed' });
  }
});

app.post('/api/auth/change-password', authMiddleware, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'Current password and a new password (min 6 chars) are required' });
  }
  if (!bcrypt.compareSync(currentPassword, req.user.passwordHash)) {
    return res.status(401).json({ error: 'Current password is incorrect' });
  }
  req.user.passwordHash = bcrypt.hashSync(newPassword, 10);
  saveDb(db);
  res.json({ ok: true });
});

app.get('/api/backup', authMiddleware, (req, res) => {
  const dateStr = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Disposition', `attachment; filename="slacklite-backup-${dateStr}.json"`);
  res.setHeader('Content-Type', 'application/json');
  res.send(JSON.stringify(db, null, 2));
});

// --- Channels ---
app.get('/api/channels', authMiddleware, (req, res) => {
  const userChannels = db.channels
    .filter((c) => c.members.includes(req.user.id))
    .map((c) => ({
      ...c,
      counts: {
        messages: db.messages.filter((m) => m.channelId === c.id).length,
        pins: db.pins.filter((p) => p.channelId === c.id).length,
        creds: db.creds.filter((cr) => cr.channelId === c.id).length,
        requirements: db.requirements.filter((r) => r.channelId === c.id).length,
      },
    }));
  res.json(userChannels);
});

app.post('/api/channels', authMiddleware, (req, res) => {
  const { name, description, members } = req.body || {};
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Channel name is required' });
  }
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-_]/g, '');
  if (!slug) {
    return res.status(400).json({ error: 'Invalid channel name' });
  }
  if (db.channels.some((c) => c.name === slug)) {
    return res.status(409).json({ error: `Channel #${slug} already exists` });
  }
  const memberSet = new Set([req.user.id, ...(Array.isArray(members) ? members : [])]);
  const validMembers = [...memberSet].filter((uid) => db.users.some((u) => u.id === uid));

  const channel = {
    id: makeId('ch'),
    name: slug,
    description: (description || '').trim(),
    createdBy: req.user.id,
    members: validMembers,
    createdAt: new Date().toISOString(),
  };
  db.channels.push(channel);
  saveDb(db);

  io.emit('channels:updated');
  res.status(201).json({
    ...channel,
    counts: { messages: 0, pins: 0, creds: 0, requirements: 0 },
  });
});

app.put('/api/channels/:id/members', authMiddleware, requireChannelMember, (req, res) => {
  const { members } = req.body || {};
  if (!Array.isArray(members)) {
    return res.status(400).json({ error: 'members array is required' });
  }
  const memberSet = new Set([req.channel.createdBy, ...members]);
  req.channel.members = [...memberSet].filter((uid) => db.users.some((u) => u.id === uid));
  saveDb(db);

  io.emit('channels:updated');
  emitChannelUpdate(req.channel.id, 'channel:members', {
    channelId: req.channel.id,
    members: req.channel.members,
  });
  res.json(req.channel);
});

// --- Channel Data (Messages, Pins, Creds, Requirements) ---
app.get('/api/channels/:id/data', authMiddleware, requireChannelMember, (req, res) => {
  const channelId = req.channel.id;
  res.json({
    channel: req.channel,
    messages: db.messages.filter((m) => m.channelId === channelId),
    pins: db.pins.filter((p) => p.channelId === channelId),
    creds: db.creds.filter((c) => c.channelId === channelId),
    requirements: db.requirements.filter((r) => r.channelId === channelId),
  });
});

// --- Messages (text + high-quality images, videos, zips, and files) ---
app.post(
  '/api/channels/:id/messages',
  authMiddleware,
  requireChannelMember,
  upload.array('files', 10),
  async (req, res) => {
    const text = (req.body?.text || '').trim();
    const uploadedFiles = Array.isArray(req.files) ? req.files : [];

    if (!text && uploadedFiles.length === 0) {
      return res.status(400).json({ error: 'Message text or file attachment is required' });
    }

    try {
      const attachments = [];
      for (const f of uploadedFiles) {
        const blobUrl = await uploadToVercelBlobIfConfigured(f);
        const localUrl = `/api/files/${encodeURIComponent(f.filename)}?name=${encodeURIComponent(f.originalname)}`;
        attachments.push({
          id: makeId('att'),
          originalName: f.originalname,
          storedName: f.filename,
          mimeType: f.mimetype || 'application/octet-stream',
          size: f.size,
          kind: classifyFile(f.mimetype, f.originalname),
          url: blobUrl || localUrl,
          downloadUrl: blobUrl ? `${blobUrl}?download=1` : `${localUrl}&download=1`,
        });
      }

      const msg = {
        id: makeId('m'),
        channelId: req.channel.id,
        userId: req.user.id,
        text,
        attachments,
        createdAt: new Date().toISOString(),
      };
      db.messages.push(msg);
      saveDb(db);

      emitChannelUpdate(req.channel.id, 'message:new', msg);
      res.status(201).json(msg);
    } catch (err) {
      res.status(500).json({ error: err.message || 'Upload failed' });
    }
  }
);

// --- Serve Uploaded Files (Original Quality + Range Support for Video) ---
app.get('/api/files/:storedName', (req, res) => {
  const safeStored = path.basename(req.params.storedName);
  const filePath = path.join(UPLOADS_DIR, safeStored);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File not found' });
  }
  const downloadName = req.query.name ? String(req.query.name) : safeStored;
  if (req.query.download === '1') {
    return res.download(filePath, downloadName, { dotfiles: 'allow' });
  }
  res.setHeader('Content-Disposition', `inline; filename="${downloadName.replace(/"/g, '')}"`);
  return res.sendFile(filePath, { dotfiles: 'allow' });
});

app.delete('/api/channels/:id/messages/:msgId', authMiddleware, requireChannelMember, (req, res) => {
  const idx = db.messages.findIndex(
    (m) => m.id === req.params.msgId && m.channelId === req.channel.id
  );
  if (idx === -1) {
    return res.status(404).json({ error: 'Message not found' });
  }
  const msg = db.messages[idx];
  if (msg.userId !== req.user.id) {
    return res.status(403).json({ error: 'You can only delete your own messages' });
  }
  if (Array.isArray(msg.attachments)) {
    for (const att of msg.attachments) {
      const fp = path.join(UPLOADS_DIR, path.basename(att.storedName));
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }
  }
  db.messages.splice(idx, 1);
  saveDb(db);

  emitChannelUpdate(req.channel.id, 'message:deleted', {
    channelId: req.channel.id,
    id: req.params.msgId,
  });
  res.json({ ok: true });
});

// --- Pins ---
app.post('/api/channels/:id/pins', authMiddleware, requireChannelMember, (req, res) => {
  const { title, content, messageId } = req.body || {};
  if (!content || !content.trim()) {
    return res.status(400).json({ error: 'Pin content is required' });
  }
  if (messageId && db.pins.some((p) => p.channelId === req.channel.id && p.messageId === messageId)) {
    return res.status(409).json({ error: 'Message is already pinned' });
  }
  const pin = {
    id: makeId('pin'),
    channelId: req.channel.id,
    title: (title || 'Pinned Item').trim(),
    content: content.trim(),
    messageId: messageId || null,
    pinnedBy: req.user.id,
    createdAt: new Date().toISOString(),
  };
  db.pins.unshift(pin);
  saveDb(db);

  emitChannelUpdate(req.channel.id, 'pin:new', pin);
  res.status(201).json(pin);
});

app.delete('/api/channels/:id/pins/:pinId', authMiddleware, requireChannelMember, (req, res) => {
  const idx = db.pins.findIndex(
    (p) => p.id === req.params.pinId && p.channelId === req.channel.id
  );
  if (idx === -1) {
    return res.status(404).json({ error: 'Pin not found' });
  }
  db.pins.splice(idx, 1);
  saveDb(db);

  emitChannelUpdate(req.channel.id, 'pin:deleted', {
    channelId: req.channel.id,
    id: req.params.pinId,
  });
  res.json({ ok: true });
});

// --- Creds ---
app.post('/api/channels/:id/creds', authMiddleware, requireChannelMember, (req, res) => {
  const { label, username, secret, url, notes } = req.body || {};
  if (!label || !label.trim() || !secret || !secret.trim()) {
    return res.status(400).json({ error: 'Label and password/secret are required' });
  }
  const cred = {
    id: makeId('cred'),
    channelId: req.channel.id,
    label: label.trim(),
    username: (username || '').trim(),
    secret: secret.trim(),
    url: (url || '').trim(),
    notes: (notes || '').trim(),
    createdBy: req.user.id,
    createdAt: new Date().toISOString(),
  };
  db.creds.unshift(cred);
  saveDb(db);

  emitChannelUpdate(req.channel.id, 'cred:new', cred);
  res.status(201).json(cred);
});

app.put('/api/channels/:id/creds/:credId', authMiddleware, requireChannelMember, (req, res) => {
  const cred = db.creds.find(
    (c) => c.id === req.params.credId && c.channelId === req.channel.id
  );
  if (!cred) {
    return res.status(404).json({ error: 'Credential not found' });
  }
  const { label, username, secret, url, notes } = req.body || {};
  if (label !== undefined) cred.label = label.trim();
  if (username !== undefined) cred.username = username.trim();
  if (secret !== undefined) cred.secret = secret.trim();
  if (url !== undefined) cred.url = url.trim();
  if (notes !== undefined) cred.notes = notes.trim();
  saveDb(db);

  emitChannelUpdate(req.channel.id, 'cred:updated', cred);
  res.json(cred);
});

app.delete('/api/channels/:id/creds/:credId', authMiddleware, requireChannelMember, (req, res) => {
  const idx = db.creds.findIndex(
    (c) => c.id === req.params.credId && c.channelId === req.channel.id
  );
  if (idx === -1) {
    return res.status(404).json({ error: 'Credential not found' });
  }
  db.creds.splice(idx, 1);
  saveDb(db);

  emitChannelUpdate(req.channel.id, 'cred:deleted', {
    channelId: req.channel.id,
    id: req.params.credId,
  });
  res.json({ ok: true });
});

// --- Requirements ---
app.post('/api/channels/:id/requirements', authMiddleware, requireChannelMember, (req, res) => {
  const { title, description, priority, status } = req.body || {};
  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'Requirement title is required' });
  }
  const item = {
    id: makeId('req'),
    channelId: req.channel.id,
    title: title.trim(),
    description: (description || '').trim(),
    priority: priority || 'Medium',
    status: status || 'Todo',
    createdBy: req.user.id,
    createdAt: new Date().toISOString(),
  };
  db.requirements.unshift(item);
  saveDb(db);

  emitChannelUpdate(req.channel.id, 'req:new', item);
  res.status(201).json(item);
});

app.put('/api/channels/:id/requirements/:reqId', authMiddleware, requireChannelMember, (req, res) => {
  const item = db.requirements.find(
    (r) => r.id === req.params.reqId && r.channelId === req.channel.id
  );
  if (!item) {
    return res.status(404).json({ error: 'Requirement not found' });
  }
  const { title, description, priority, status } = req.body || {};
  if (title !== undefined) item.title = title.trim();
  if (description !== undefined) item.description = description.trim();
  if (priority !== undefined) item.priority = priority;
  if (status !== undefined) item.status = status;
  saveDb(db);

  emitChannelUpdate(req.channel.id, 'req:updated', item);
  res.json(item);
});

app.delete('/api/channels/:id/requirements/:reqId', authMiddleware, requireChannelMember, (req, res) => {
  const idx = db.requirements.findIndex(
    (r) => r.id === req.params.reqId && r.channelId === req.channel.id
  );
  if (idx === -1) {
    return res.status(404).json({ error: 'Requirement not found' });
  }
  db.requirements.splice(idx, 1);
  saveDb(db);

  emitChannelUpdate(req.channel.id, 'req:deleted', {
    channelId: req.channel.id,
    id: req.params.reqId,
  });
  res.json({ ok: true });
});

// --- Socket.IO Real-time Presence & Rooms ---
const onlineSockets = new Map(); // userId -> Set<socketId>

function broadcastPresence() {
  io.emit('presence:update', [...onlineSockets.keys()]);
}

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error('Unauthorized'));
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db.users.find((u) => u.id === payload.userId);
    if (!user) return next(new Error('Unauthorized'));
    socket.user = user;
    next();
  } catch {
    next(new Error('Unauthorized'));
  }
});

io.on('connection', (socket) => {
  const uid = socket.user.id;
  if (!onlineSockets.has(uid)) onlineSockets.set(uid, new Set());
  onlineSockets.get(uid).add(socket.id);
  broadcastPresence();

  // Join all channels the user belongs to
  db.channels
    .filter((c) => c.members.includes(uid))
    .forEach((c) => socket.join(`channel:${c.id}`));

  socket.on('channel:join', (channelId) => {
    const ch = db.channels.find((c) => c.id === channelId && c.members.includes(uid));
    if (ch) socket.join(`channel:${channelId}`);
  });

  socket.on('typing:start', ({ channelId }) => {
    socket.to(`channel:${channelId}`).emit('typing:update', {
      channelId,
      userId: uid,
      displayName: socket.user.displayName,
      isTyping: true,
    });
  });

  socket.on('typing:stop', ({ channelId }) => {
    socket.to(`channel:${channelId}`).emit('typing:update', {
      channelId,
      userId: uid,
      displayName: socket.user.displayName,
      isTyping: false,
    });
  });

  socket.on('disconnect', () => {
    const set = onlineSockets.get(uid);
    if (set) {
      set.delete(socket.id);
      if (set.size === 0) onlineSockets.delete(uid);
    }
    broadcastPresence();
  });
});

// --- Serve built frontend in production ---
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(distDir, 'index.html'));
    }
  });
}

if (!process.env.VERCEL) {
  server.listen(PORT, () => {
    console.log(`SlackLite server running on http://localhost:${PORT}`);
  });
}

export default app;
