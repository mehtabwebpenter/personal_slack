#!/usr/bin/env bash
set -e

git pull origin main
npm install
npm run build
pm2 restart slacklite || pm2 start server/index.js --name slacklite
pm2 save
echo "SlackLite updated and restarted!"
