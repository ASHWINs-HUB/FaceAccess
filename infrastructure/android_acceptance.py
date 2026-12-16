"""Exercise an isolated Android test emulator without participant data."""
import re
import subprocess
import time
from pathlib import Path
from xml.etree import ElementTree

OUT = Path("android-evidence")
OUT.mkdir(exist_ok=True)


def adb(*args):
    return subprocess.check_output(["adb", *args], timeout=35)


def screen(name):
    (OUT / (name + ".png")).write_bytes(adb("exec-out", "screencap", "-p"))


def find(text, tap=False):
    deadline = time.monotonic() + 75
    while time.monotonic() < deadline:
        time.sleep(1)
        try:
            adb("shell", "uiautomator", "dump", "/sdcard/faceaccess.xml")
            root = ElementTree.fromstring(adb("exec-out", "cat", "/sdcard/faceaccess.xml"))
        except (subprocess.SubprocessError, ElementTree.ParseError):
            continue
        for node in root.iter("node"):
            if any(text in node.get(k, "") for k in ("text", "content-desc")):
                if tap:
                    x, y, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
                    adb("shell", "input", "tap", str((x+x2)//2), str((y+y2)//2))
                return
    screen("failure")
    raise AssertionError("Android did not display " + text)


apk, = Path("apk").glob("*.apk")
adb("install", "-r", str(apk))
adb("shell", "am", "start", "-W", "-n", "app.faceaccess.mobile/.MainActivity")
find("Open an invitation")
screen("welcome")
find("Open an invitation", True)
find("Use sample code", True)
screen("invite")
find("Review privacy notice", True)
find("Before your face check")
screen("consent")
find("Decline and exit", True)
find("Create an account", True)
find("Email")
screen("registration")
print("Android launch, invitation, consent decline and registration navigation passed")
