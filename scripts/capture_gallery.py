"""Photograph the real app on the connected phone (UNDERSTORY-SURFACES-R044).

The app is a build for ``stand_in_arbora.py``, which answers on this computer with made-up
data. ``adb reverse`` carries its address to the phone. Needs ``adb`` and Pillow.

  python scripts/capture_gallery.py DIR [PICTURE ...]   DIR holds the made certificate
"""

from __future__ import annotations

import hashlib
import io
import json
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
PICTURES = HERE.parent / "docs" / "assets" / "screenshots"
PACKAGE = "io.github.knucklesteam.understory"
PORT = 18443
#: The presses that lead to each picture, from a fresh start of the app.
WAYS: dict[str, list[str]] = {
    "start": ["New conversation"],
    "conversations": ["Conversations"],
    "chat": ["Conversations", "Late orders"],
    "approvals": ["Approvals"],
    "runs": ["Runs"],
    "settings": ["Settings"],
    "everything": ["Everything arbora can do"],
    "telegram": ["Settings", "Link Telegram", "Get a code"],
    "stop-agents": ["Settings", "Stop all my agents"],
    "memories": ["Settings", "What arbora remembers"],
    "schedules": ["Settings", "Schedules"],
    "usage": ["Settings", "Usage"],
    "models": ["Settings", "Models"],
    "light-start": ["New conversation"],
    "light-chat": ["Conversations", "Late orders"],
    "light-approvals": ["Approvals"],
    "light-runs": ["Runs"],
}
#: The same on the open inner display of a folding phone.
WIDE: dict[str, list[str]] = {
    "wide-chat": ["Late orders"],
    "wide-approvals": ["Approvals"],
    "wide-runs": ["Runs"],
    "wide-light-chat": ["Late orders"],
}


def adb(*words: str) -> bytes:
    return subprocess.run(["adb", *words], check=True, capture_output=True).stdout


def nodes() -> list[ET.Element]:
    adb("shell", "uiautomator", "dump", "/sdcard/understory.xml")
    text = adb("exec-out", "cat", "/sdcard/understory.xml").decode("utf-8")
    return list(ET.fromstring(text).iter("node"))


def press(name: str) -> None:
    """Press what a person who hears the screen would find under this name."""
    for _ in range(20):
        for node in nodes():
            if name in (node.get("content-desc", "").split(",")[0], node.get("text")):
                box = [int(one) for one in re.findall(r"\d+", node.get("bounds", ""))]
                middle = (box[0] + box[2]) // 2, (box[1] + box[3]) // 2
                adb("shell", "input", "tap", *map(str, middle))
                return
        time.sleep(1)
    raise SystemExit(f"nothing on the screen is called {name}")


def screen() -> Image.Image:
    """The display that is on; a folding phone has two and shows one."""
    found = re.findall(rb"^Display (\d+)", adb("shell", "dumpsys", "SurfaceFlinger", "--display-id"), re.M)
    for display in found or [b""]:
        named = ("-d", display.decode()) if len(found) > 1 else ()
        picture = Image.open(io.BytesIO(adb("exec-out", "screencap", "-p", *named))).convert("RGB")
        if picture.getbbox():
            return picture
    raise SystemExit("the display of the phone is off")


def photograph(name: str) -> None:
    """The app without the bars of the phone, which can tell about its owner."""
    picture = screen()
    bars = adb("shell", "dumpsys", "window").decode()
    top = re.search(r"type=statusBars frame=\[0,0\]\[\d+,(\d+)\]", bars)
    foot = re.search(r"type=navigationBars frame=\[0,(\d+)\]", bars)
    first = int(top.group(1)) if top else 0
    last = int(foot.group(1)) if foot else picture.height
    PICTURES.mkdir(parents=True, exist_ok=True)
    shown = picture.crop((0, first, picture.width, last))
    half = shown.resize((shown.width * 2 // 3, shown.height * 2 // 3), Image.Resampling.LANCZOS)
    half.save(PICTURES / f"{name}.png", optimize=True)


def main() -> None:
    folder, wanted = sys.argv[1], sys.argv[2:] or list(WAYS)
    command = [sys.executable, str(HERE / "stand_in_arbora.py"), "serve", folder]
    server = subprocess.Popen(command)
    before = adb("shell", "cmd", "uimode", "night").decode().split()[-1]
    try:
        adb("reverse", f"tcp:{PORT}", f"tcp:{PORT}")
        adb("shell", "input", "keyevent", "KEYCODE_WAKEUP")
        for name in wanted:
            adb("shell", "cmd", "uimode", "night", "no" if "light" in name else "yes")
            adb("shell", "am", "force-stop", PACKAGE)
            adb("shell", "monkey", "-p", PACKAGE, "-c", "android.intent.category.LAUNCHER", "1")
            time.sleep(6)
            for step in (WAYS | WIDE)[name]:
                press(step)
                time.sleep(2)
            photograph(name)
            print(name, flush=True)
    finally:
        adb("shell", "cmd", "uimode", "night", before)
        adb("reverse", "--remove", f"tcp:{PORT}")
        server.terminate()
    kept = {path.stem: path for path in sorted(PICTURES.glob("*.png"))}
    noted = {name: hashlib.sha256(path.read_bytes()).hexdigest() for name, path in kept.items()}
    text = json.dumps({"data": "made up", "pictures": noted}, indent=2)
    (PICTURES / "manifest.json").write_text(text + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
