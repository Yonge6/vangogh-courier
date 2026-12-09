#!/usr/bin/env bash
set -euo pipefail

if (( EUID != 0 )); then
    echo 'Run this installer as root.' >&2
    exit 1
fi

source_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
service_user=swirlstar-lb
unit=swirlstar-lb.service
data_dir=/var/lib/swirlstar-lb
service_dir=/srv/wonderelian/services/swirlstar-lb

if [[ -e "$service_dir/current" && ! -L "$service_dir/current" ]]; then
    echo 'The current release path already exists and is not a symlink.' >&2
    exit 1
fi

if ! getent group "$service_user" >/dev/null; then
    groupadd --system "$service_user"
fi
if ! id -u "$service_user" >/dev/null 2>&1; then
    useradd --system --gid "$service_user" --home-dir "$data_dir" \
        --no-create-home --shell /sbin/nologin "$service_user"
fi
install -d -m 0700 -o "$service_user" -g "$service_user" "$data_dir"
install -d -m 0755 "$service_dir/releases"
release=$(mktemp -d "$service_dir/releases/$(date -u +%Y%m%dT%H%M%SZ)-XXXXXX")
chmod 0755 "$release"
install -m 0644 "$source_dir/lb_server.py" "$source_dir/houses.json" "$source_dir/admin.py" "$release/"
ln -s "$release" "$release/.current"
mv -Tf "$release/.current" "$service_dir/current"

install -m 0644 "$source_dir/$unit" "/etc/systemd/system/$unit"
systemctl daemon-reload
if systemctl is-active --quiet "$unit"; then
    systemctl enable "$unit"
    systemctl restart "$unit"
else
    systemctl enable --now "$unit"
fi
curl -fsS --retry 10 --retry-connrefused --retry-delay 1 --max-time 2 \
    http://127.0.0.1:8797/api/lb/health
