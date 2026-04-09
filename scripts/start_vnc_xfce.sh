#!/usr/bin/env bash

set -euo pipefail

DISPLAY_NUM="${1:-1}"
GEOMETRY="${VNC_GEOMETRY:-1440x900}"
DEPTH="${VNC_DEPTH:-24}"
LOCALHOST_MODE="${VNC_LOCALHOST:-yes}"
HOME_DIR="${HOME:-/home/tiger}"
VNC_DIR="$HOME_DIR/.vnc"
XSTARTUP="$VNC_DIR/xstartup"

mkdir -p "$VNC_DIR"

cat > "$XSTARTUP" <<'EOF'
#!/usr/bin/env bash
unset SESSION_MANAGER
unset DBUS_SESSION_BUS_ADDRESS
export XDG_SESSION_TYPE=x11
export XDG_CURRENT_DESKTOP=XFCE
export XDG_CONFIG_DIRS=/etc/xdg
exec dbus-launch --exit-with-session startxfce4
EOF

chmod +x "$XSTARTUP"

vncserver -kill ":$DISPLAY_NUM" >/dev/null 2>&1 || true

exec vncserver ":$DISPLAY_NUM" \
  -geometry "$GEOMETRY" \
  -depth "$DEPTH" \
  -localhost "$LOCALHOST_MODE"
