"""Exercise an isolated Android test emulator without participant data."""
import os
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


def find(text, tap=False, *, field=False):
    print("Locating", text, flush=True)
    deadline = time.monotonic() + (150 if text == "Check your email and password." else 60)
    scrolled = False
    last = None
    while time.monotonic() < deadline:
        time.sleep(1)
        try:
            adb("shell", "uiautomator", "dump", "/sdcard/faceaccess.xml")
            root = ElementTree.fromstring(adb("exec-out", "cat", "/sdcard/faceaccess.xml"))
        except (subprocess.SubprocessError, ElementTree.ParseError):
            continue
        labels = [(n.get("class", "").split(".")[-1], n.get("text") or n.get("content-desc"))
                  for n in root.iter("node") if n.get("password") != "true"
                  and n.get("class") != "android.widget.EditText" and (n.get("text") or n.get("content-desc"))]
        if labels != last:
            print("Visible controls", str(labels)[:900], flush=True)
            last = labels
        # Android may overlay the freshly booted test device with a launcher ANR.
        # Only dismiss that specific system overlay. Fail on any FaceAccess ANR.
        if any(label == "Pixel Launcher isn't responding" for _, label in labels):
            wait = next((node for node in root.iter("node") if node.get("text") == "Wait"), None)
            if wait is not None:
                x, y, x2, y2 = map(int, re.findall(r"\d+", wait.get("bounds")))
                adb("shell", "input", "tap", str((x+x2)//2), str((y+y2)//2))
                continue
        fields = [n for n in root.iter("node") if n.get("class") == "android.widget.EditText"]
        for node in root.iter("node"):
            if field and node.get("class") != "android.widget.EditText":
                continue
            if (field and fields.index(node) == int(text == "Password")) or any(
                text.casefold() in node.get(k, "").strip().casefold() for k in ("text", "content-desc", "hint")
            ):
                x, y, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
                if x2 <= x or y2 <= y or (tap and node.get("enabled") == "false"):
                    continue
                if tap:
                    adb("shell", "input", "tap", str((x+x2)//2), str((y+y2)//2))
                return
        if not scrolled and text in {"Decline and exit", "Create account", "Review privacy notice", "Capture and protect", "Scan to see my photos"}:
            width, height = map(int, re.findall(rb"(\d+)x(\d+)", adb("shell", "wm", "size"))[-1])
            mid = str(width//2)
            adb("shell", "input", "swipe", mid, str(height*3//4), mid, str(height//3), "400")
            scrolled = True
    screen("failure")
    print(adb("logcat", "-d", "-t", "120", "AndroidRuntime:E", "ReactNativeJS:E", "*:S").decode(errors="replace")[-6000:])

    raise AssertionError("Android did not display " + text)


def fill(label, value):
    find(label, True, field=True)
    time.sleep(0.6)
    adb("shell", "input", "text", value)
    keyboard = adb("shell", "dumpsys", "input_method")
    if b"mInputShown=true" in keyboard or b"isInputViewShown=true" in keyboard:
        adb("shell", "input", "keyevent", "KEYCODE_BACK")
    time.sleep(0.5)


apk, = Path("apk").glob("*.apk")
time.sleep(12)
adb("shell", "input", "keyevent", "KEYCODE_WAKEUP")
adb("shell", "wm", "dismiss-keyguard")
if os.getenv("FACEACCESS_ONLINE") == "yes":
    # Use the public HTTPS connection without a local server or USB tunnel.
    adb("install", "-r", str(apk))
    adb("shell", "am", "start", "-W", "-n",
        "app.faceaccess.mobile.online/app.faceaccess.mobile.MainActivity")
    find("Private albums for one test account")
    screen("welcome")
    find("Create an account", True)
    find("Use the test email assigned")
    screen("registration")
    find("Go to sign in", True)
    find("Welcome back")
    screen("login")
    fill("Email", "synthetic-preview@example.com")
    fill("Password", "InvalidTestPassword123")
    find("Sign in", True)
    find("Check your email and password.")
    print("HTTPS sign-in correctly refused an unknown account on Android")
    raise SystemExit(0)

adb("reverse", "tcp:8080", "tcp:8080")
adb("install", "-r", str(apk))
print(adb("shell", "am", "start", "-W", "-n", "app.faceaccess.mobile/.MainActivity"))
find("Open an invitation")
screen("welcome")
find("Open an invitation", True)
find("Use sample code", True)
time.sleep(0.5)
screen("invite")
find("Review privacy notice", True)
find("Before your face check")
screen("consent")
find("Decline and exit", True)
find("Create an account", True)
find("Email")
screen("registration")
print("Android launch, invitation, consent decline and registration navigation passed")


fill("Email", "android@example.com")
fill("Password", "SampleAndroid51234")
find("Create account", True)
find("Manage albums")
screen("home")
adb("shell", "am", "force-stop", "app.faceaccess.mobile")
print(adb("shell", "am", "start", "-W", "-n", "app.faceaccess.mobile/.MainActivity"))
find("Manage albums", True)
find("Create private album")
screen("albums")
fill("New album name", "Graduation")
find("Create private album", True)
find("Add photos")
find("Graduation")
screen("detail")
print("Registration, secure session restoration and private album creation passed")
find("Take a photo", True)
find("Protect each photo")
find("Cancel", True)
find("Scan to see my photos")
print("Camera consent cancellation and face-gated gallery controls passed")
