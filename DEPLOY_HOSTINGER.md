# Hosting SlackLite Live on Hostinger (Zero Data Loss + Secure)

> **Important:** Standard Hostinger *Shared Web Hosting* only runs PHP/static sites. To run SlackLite's Node.js backend, real-time Socket.IO chat, and 200 MB file uploads, use **Hostinger VPS** (recommended) or **Hostinger Node.js Web App** hosting.

## 1. Setup on Hostinger VPS (Ubuntu)
1. **SSH into your Hostinger VPS** and install Node.js 22+ and PM2:
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
   sudo apt-get install -y nodejs git nginx
   sudo npm install -g pm2
   ```
2. **Clone your repository and build**:
   ```bash
   git clone https://github.com/mehtab414/personal_slack.git
   cd personal_slack
   npm install
   npm run build
   ```
3. **Create a `.env` file (or export environment variables)** with a strong random `JWT_SECRET` and production lock-down:
   ```env
   PORT=3001
   NODE_ENV=production
   JWT_SECRET=replace-this-with-a-long-random-64-char-secret
   ENABLE_QUICK_LOGIN=false
   ALLOW_PUBLIC_SIGNUP=false
   ```
   - `ENABLE_QUICK_LOGIN=false` hides the 1-click demo login cards on your live URL.
   - `ALLOW_PUBLIC_SIGNUP=false` prevents strangers on the internet from registering accounts. Only logged-in members can add new people from the sidebar.
4. **Start 24/7 with PM2**:
   ```bash
   set -a; source .env; set +a
   pm2 start server/index.js --name slacklite
   pm2 save
   pm2 startup
   ```
5. **Point your domain + Free HTTPS (Nginx + Certbot)**:
   Configure Nginx to proxy your domain to `http://127.0.0.1:3001` (with `client_max_body_size 200M;` and WebSocket headers for `/socket.io/`), then run `sudo certbot --nginx -d yourdomain.com` for HTTPS.

## 2. First-Time Security Checklist After Going Live
1. Log in as `mehtab` (initial password `123456`) and immediately click the **Lock icon (Change Password)** in the bottom-left sidebar to set a strong password.
2. Log in as `alex` and `sara` (or change their passwords / create your own team accounts).

## 3. How Your Data Is Protected Against Loss
- **Atomic writes**: `data/db.json` is written to a temporary file and atomically renamed so crashes never corrupt your database.
- **Automatic daily backups**: Every day on save, SlackLite keeps a rolling 14-day snapshot in `data/backups/db-YYYY-MM-DD.json`.
- **1-click manual backup**: Click the **Download icon** in the bottom-left sidebar anytime to download a full JSON backup of all channels, messages, pins, creds, and requirements.
- **Uploaded media**: Original-quality images, videos, and ZIPs are stored in `data/uploads/`. Back up the `data/` folder regularly (or enable Hostinger VPS Weekly/Daily Backups).
