#!/usr/bin/env python3
# DEVELOPMENT ONLY.
# Take a screenshot through the desktop portal (non-interactive). Usage: shot.py OUT.png
import sys, shutil, urllib.parse, gi
gi.require_version("Gio", "2.0")
from gi.repository import Gio, GLib
out = sys.argv[1]
bus = Gio.bus_get_sync(Gio.BusType.SESSION)
loop = GLib.MainLoop()
token = "claudeshot"
sender = bus.get_unique_name()[1:].replace(".", "_")
handle = f"/org/freedesktop/portal/desktop/request/{sender}/{token}"
result = {}
def on_resp(conn, snd, path, iface, sig, params):
    code, res = params.unpack()
    result["code"], result["uri"] = code, res.get("uri")
    loop.quit()
bus.signal_subscribe("org.freedesktop.portal.Desktop", "org.freedesktop.portal.Request", "Response", handle, None, Gio.DBusSignalFlags.NO_MATCH_RULE, on_resp)
bus.call_sync("org.freedesktop.portal.Desktop", "/org/freedesktop/portal/desktop", "org.freedesktop.portal.Screenshot", "Screenshot",
    GLib.Variant("(sa{sv})", ("", {"handle_token": GLib.Variant("s", token), "interactive": GLib.Variant("b", False)})), None, Gio.DBusCallFlags.NONE, -1, None)
GLib.timeout_add_seconds(60, loop.quit)
loop.run()
if result.get("code") != 0 or not result.get("uri"):
    sys.exit(f"failed: {result}")
src = urllib.parse.unquote(urllib.parse.urlparse(result["uri"]).path)
shutil.move(src, out)
print(out)
