# Deploying SlackLite to Vercel

This project includes `vercel.json` and `api/index.js` so you can deploy directly to Vercel (`vercel --prod` or via GitHub import).

## Making Saved Data & Images/Videos Permanent on Vercel
- **Locally (`npm run server`)**: Everything saves automatically to `data/db.json` and `data/uploads/` (up to 200 MB per file).
- **Live on Vercel**: Add these free Vercel Storage integrations in your Vercel Project Settings → Environment Variables:
  1. **Vercel Blob** (`BLOB_READ_WRITE_TOKEN`) — automatically saves all uploaded images, videos, ZIPs, and files permanently in the cloud so anyone can view and download them anytime.
  2. **Upstash Redis / Vercel KV** (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`, or `KV_REST_API_URL` + `KV_REST_API_TOKEN`) — automatically persists channels, users, messages, pins, creds, and requirements across serverless requests.

> Note: Vercel Serverless Functions have a 4.5 MB request body limit per upload. For larger videos/ZIPs over 4.5 MB, host the Node server on Render, Railway, or Fly.io where `data/uploads/` and Socket.IO work with up to 200 MB per file.
