#!/usr/bin/env bash
# Publish the built site (the gh-pages branch) to https://star.wonderelian.com on the shared wonderelian.com server.
# Usage on the server (Aliyun console 命令助手):  bash server-deploy.sh <gh-pages commit sha> [main commit sha]
# With the main commit, the leaderboard service (server/leaderboard) is installed or updated from it too.
# Safe to run again: it only touches star.wonderelian.com files; other sites' nginx configs are never changed.
set -euo pipefail
D=star.wonderelian.com
SHA=${1:?gh-pages commit sha}
case "$SHA" in *[!0-9a-f]*|'') echo "bad sha"; exit 1;; esac
MAIN=${2:-}
case "$MAIN" in *[!0-9a-f]*) echo "bad main sha"; exit 1;; esac
REL=/srv/wonderelian/releases/star-$(date +%Y%m%d%H%M)-${SHA:0:7}
CONF=/etc/nginx/conf.d/$D.conf
WEBROOT=/var/www/letsencrypt
CERT=/etc/letsencrypt/live/$D/fullchain.pem

# 0. the leaderboard service (its own user, data in /var/lib/swirlstar-lb; see server/leaderboard/install.sh)
if [ -n "$MAIN" ]; then
  LB=$(mktemp -d)
  curl -fsSL --retry 3 "https://codeload.github.com/Yonge6/vangogh-courier/tar.gz/$MAIN" | tar xz -C "$LB" --strip-components=1 --wildcards '*/server/leaderboard/*'
  bash "$LB/server/leaderboard/install.sh"
  rm -rf "$LB"
fi

# 1. files: a fresh release dir, then switch the symlink
TMP=$(mktemp -d)
curl -fsSL --retry 3 "https://codeload.github.com/Yonge6/vangogh-courier/tar.gz/$SHA" -o "$TMP/site.tgz"
mkdir -p "$REL"
tar xzf "$TMP/site.tgz" -C "$REL" --strip-components=1
rm -rf "$TMP" "$REL/classic"
for f in index.html game3d.js fonts/fonts.css assets/icons/share.jpg; do test -f "$REL/$f" || { echo "missing $f"; exit 1; }; done
test -d "$REL/assets/paintings" || { echo "missing assets/paintings"; exit 1; }
chmod -R a+rX "$REL"
ln -sfn "$REL" "/srv/wonderelian/$D"

# the leaderboard route only while its service runs (no access log there: the privacy policy promises no stored IPs)
LB_ROUTE=""
if systemctl is-active --quiet swirlstar-lb; then LB_ROUTE="    location ^~ /api/lb/ { proxy_pass http://127.0.0.1:8797; proxy_set_header Host \$host; proxy_set_header X-Real-IP \$remote_addr; access_log off; client_max_body_size 16k; proxy_connect_timeout 3s; proxy_read_timeout 10s; }"; fi

# 2. nginx: plain http first (for the certificate challenge), https once the certificate exists
http_block="server {
    listen 80;
    server_name $D;
    location /.well-known/acme-challenge/ { root $WEBROOT; }
    location / { return 301 https://\$host\$request_uri; }
}"
https_block="server {
    listen 443 ssl http2;
    server_name $D;
    ssl_certificate /etc/letsencrypt/live/$D/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$D/privkey.pem;
    root /srv/wonderelian/$D;
    index index.html;
    charset utf-8;
    gzip on;
    gzip_comp_level 6;
    gzip_min_length 1024;
    gzip_vary on;
    gzip_types text/css text/javascript application/javascript application/json image/svg+xml model/gltf-binary application/octet-stream;
    add_header X-Content-Type-Options nosniff always;
    location / { try_files \$uri \$uri/ =404; }
$LB_ROUTE
    location ~* \\.(js|css|html)\$ { add_header Cache-Control \"no-cache\"; add_header X-Content-Type-Options nosniff always; }
    location ^~ /assets/ { expires 7d; }
    location ^~ /vendor/ { expires 30d; }
    location ^~ /fonts/ { expires 30d; add_header X-Content-Type-Options nosniff always; }
}"
reload() { nginx -t && systemctl reload nginx; }
if [ ! -f "$CERT" ]; then
  mkdir -p "$WEBROOT"
  printf '%s\n' "$http_block" > "$CONF"
  reload
  certbot certonly --webroot -w "$WEBROOT" -d "$D" -n --agree-tos --keep-until-expiring
fi
printf '%s\n\n%s\n' "$http_block" "$https_block" > "$CONF"
reload

# 3. check what visitors get
# (checked from outside: the server's own resolver/CA bundle made a local curl check fail with exit 60 on the first run)
curl -sS -o /dev/null -w "https %{http_code}\n" "https://$D/" || echo "https check skipped: open https://$D/ in a browser"
if [ -n "$LB_ROUTE" ]; then curl -sS -o /dev/null -w "leaderboard %{http_code}\n" "https://$D/api/lb/health" || echo "leaderboard check skipped"; else echo "leaderboard: not installed (pass the main commit to install it)"; fi
echo "live: $REL"
ls -1d /srv/wonderelian/releases/star-* | tail -5
df -h / | tail -1
