import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = process.env.VERCEL
  ? '/tmp/slack-lite-data'
  : path.join(__dirname, '..', 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'db.json');

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
const REDIS_KEY = 'slack_lite_db_v1';

const AVATAR_COLORS = [
  '#4A154B',
  '#1264A3',
  '#2BAC76',
  '#E01E5A',
  '#ECB22E',
  '#6366F1',
  '#0D9488',
];

function createSeedData() {
  const passwordHash = bcrypt.hashSync('123456', 10);
  const now = new Date().toISOString();

  const users = [
    {
      id: 'u_mehtab',
      username: 'mehtab',
      displayName: 'Mehtab',
      role: 'Owner',
      color: '#4A154B',
      passwordHash,
      createdAt: now,
    },
    {
      id: 'u_alex',
      username: 'alex',
      displayName: 'Alex',
      role: 'Developer',
      color: '#1264A3',
      passwordHash,
      createdAt: now,
    },
    {
      id: 'u_sara',
      username: 'sara',
      displayName: 'Sara',
      role: 'Designer',
      color: '#2BAC76',
      passwordHash,
      createdAt: now,
    },
  ];

  const channels = [
    {
      id: 'ch_general',
      name: 'general',
      description: 'Main personal workspace channel for quick updates & notes',
      createdBy: 'u_mehtab',
      members: ['u_mehtab', 'u_alex', 'u_sara'],
      createdAt: now,
    },
    {
      id: 'ch_project',
      name: 'app-launch',
      description: 'Tracking launch credentials, pins, and requirements',
      createdBy: 'u_mehtab',
      members: ['u_mehtab', 'u_alex'],
      createdAt: now,
    },
  ];

  const messages = [
    {
      id: 'm_1',
      channelId: 'ch_general',
      userId: 'u_alex',
      text: 'Hey Mehtab! I logged into the workspace. Everything looks super clean.',
      createdAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
    },
    {
      id: 'm_2',
      channelId: 'ch_general',
      userId: 'u_mehtab',
      text: 'Awesome! Use the tabs above for Pins, Creds, Requirements, and Files so nothing gets lost.',
      createdAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    },
    {
      id: 'm_3',
      channelId: 'ch_project',
      userId: 'u_alex',
      text: 'I added the staging server credentials in the Creds tab.',
      createdAt: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
    },
  ];

  const pins = [
    {
      id: 'pin_1',
      channelId: 'ch_general',
      title: 'Workspace Rule',
      content: 'Keep all API keys in the Creds tab and feature specs in Requirements.',
      messageId: 'm_2',
      pinnedBy: 'u_mehtab',
      createdAt: now,
    },
  ];

  const creds = [
    {
      id: 'cred_1',
      channelId: 'ch_project',
      label: 'Staging Admin',
      username: 'admin@staging.local',
      secret: 'stg_9f82a7c1_demo_key',
      url: 'https://staging.example.com',
      notes: 'Used for staging deployment checks',
      createdBy: 'u_alex',
      createdAt: now,
    },
  ];

  const requirements = [
    {
      id: 'req_1',
      channelId: 'ch_project',
      title: 'Set up custom domain & SSL',
      description: 'Point DNS records and verify HTTPS certificate.',
      priority: 'High',
      status: 'In Progress',
      createdBy: 'u_mehtab',
      createdAt: now,
    },
    {
      id: 'req_2',
      channelId: 'ch_project',
      title: 'Finalize onboarding copy',
      description: 'Review welcome screen text with Sara.',
      priority: 'Medium',
      status: 'Todo',
      createdBy: 'u_mehtab',
      createdAt: now,
    },
  ];

  return { users, channels, messages, pins, creds, requirements };
}

export function loadDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeedData();
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  const raw = fs.readFileSync(DB_PATH, 'utf-8');
  return JSON.parse(raw);
}

export async function loadDbAsync() {
  if (REDIS_URL && REDIS_TOKEN) {
    try {
      const res = await fetch(`${REDIS_URL}/get/${REDIS_KEY}`, {
        headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
      });
      const json = await res.json();
      if (json?.result) {
        return JSON.parse(json.result);
      }
      const seed = createSeedData();
      await saveDbAsync(seed);
      return seed;
    } catch (err) {
      console.error('Redis load fallback to local:', err.message);
    }
  }
  return loadDb();
}

export function saveDb(db) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);

  // Keep an automatic daily backup snapshot (last 14 days)
  try {
    const backupsDir = path.join(DATA_DIR, 'backups');
    if (!fs.existsSync(backupsDir)) {
      fs.mkdirSync(backupsDir, { recursive: true });
    }
    const today = new Date().toISOString().slice(0, 10);
    const dailyPath = path.join(backupsDir, `db-${today}.json`);
    if (!fs.existsSync(dailyPath)) {
      fs.copyFileSync(DB_PATH, dailyPath);
      const files = fs.readdirSync(backupsDir).sort();
      while (files.length > 14) {
        const oldest = files.shift();
        if (oldest) fs.unlinkSync(path.join(backupsDir, oldest));
      }
    }
  } catch (err) {
    console.error('Daily backup warning:', err.message);
  }

  if (REDIS_URL && REDIS_TOKEN) {
    saveDbAsync(db).catch((err) => console.error('Redis background save error:', err.message));
  }
}

export async function saveDbAsync(db) {
  if (REDIS_URL && REDIS_TOKEN) {
    await fetch(`${REDIS_URL}/set/${REDIS_KEY}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${REDIS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(JSON.stringify(db)),
    });
  }
}

export function pickAvatarColor(index) {
  return AVATAR_COLORS[index % AVATAR_COLORS.length];
}
