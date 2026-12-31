"""Checks a built Zenith app on a running Android emulator:
types into every sign-in, create-account and Coach field and reports whether
the text is really painted and clear of the keyboard (React Native can keep the
text but draw nothing), then films a cold start. Pictures and the phone's log
(phone.log) go to the folder given.

Run by .github/workflows/android.yml, or here with an emulator and ffmpeg:
  python scripts/check-android.py shots
"""
import re, subprocess, sys, time, xml.etree.ElementTree as ET
from PIL import Image
out = sys.argv[1]
PKG = "com.abhiramsudharsanan.FITNESS"
def adb(*a, raw=False):
    r = subprocess.run(["adb", *a], capture_output=True, timeout=90)
    return r.stdout if raw else r.stdout.decode(errors="ignore")
def shell(c): return adb("shell", c)
def shot(n):
    open(f"{out}/{n}.png", "wb").write(adb("exec-out", "screencap -p", raw=True)); return Image.open(f"{out}/{n}.png").convert("RGB")
def nodes():
    for _ in range(4):
        shell("rm -f /sdcard/u.xml; uiautomator dump /sdcard/u.xml"); x = adb("exec-out", "cat /sdcard/u.xml")
        try: return [n.attrib for n in ET.fromstring(x[x.index("<?xml"):]).iter("node")]
        except Exception: time.sleep(2)
    return []
def box(n): return list(map(int, re.findall(r"\d+", n["bounds"])))
def edits(): return [n for n in nodes() if n["class"].endswith("EditText")]
def ime_top():
    d = shell("dumpsys window InputMethod"); m = re.findall(r"touchable region=SkRegion\(\((\d+),(\d+),(\d+),(\d+)\)", d)
    shown = "mInputShown=true" in shell("dumpsys input_method")
    return (int(m[-1][1]) if m else None) if shown else None
def ink(im, b):
    """How many columns of the field hold something drawn: letters, dots."""
    x0, y0, x1, y1 = b; y0 += (y1-y0)//5; y1 -= (y1-y0)//5
    if y1 <= y0 or x1 <= x0: return 0
    c = im.crop((x0, y0, x1, y1)); w, h = c.size; px = c.load(); bg = max(c.getcolors(w*h))[1]
    return sum(any(sum(abs(p-q) for p, q in zip(px[x, y], bg)) > 150 for y in range(0, h, 2)) for x in range(w))
bad = []
def fresh():
    """Opens the app as if just installed. Android takes about a second to clear the
    old copy away and stops a new one opened meanwhile, so give it time first."""
    shell(f"pm clear {PKG}"); time.sleep(4); shell(f"monkey -p {PKG} -c android.intent.category.LAUNCHER 1")
def pid(): return shell(f"pidof {PKG}").strip() or "none"
def stuck(mode, why, before):
    """Something expected isn't there: did the app restart, and does it clear by itself?"""
    now = pid(); shot(f"{mode}-coach-stuck"); bad.append(f"{mode} coach: {why}")
    print(mode, "STUCK", why, "| app process before", before, "now", now, "| phone time", shell("date +%H:%M:%S").strip(), flush=True)
    open(f"{out}/{mode}-stuck-windows.txt", "w", encoding="utf-8").write(shell("dumpsys window windows") + shell("dumpsys activity activities"))
    time.sleep(20); shot(f"{mode}-coach-stuck-later")
    print(mode, "20 s later: process", pid(), "| on screen", [n["text"] for n in nodes() if n["text"]][:12], flush=True)
def tap(n): b = box(n); shell(f"input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}"); time.sleep(2.5)
def run(mode):
    shell(f"cmd uimode night {'yes' if mode=='dark' else 'no'}"); fresh(); time.sleep(14); shot(f"{mode}-0-open")
    if len(edits()) < 2: time.sleep(12)
    for tabname in ("signin", "register"):
        if tabname == "register":
            shell("input keyevent 111"); time.sleep(1.5); shell("input swipe 500 900 500 1900 200"); time.sleep(1.5)
            t = [n for n in nodes() if n["text"] == "Create account" or n["content-desc"] == "Create account"]
            if not t: bad.append(f"{mode} no register tab"); return
            tap(t[0])
        count = len(edits())
        for i in range(count):
            e = edits()
            if i >= len(e): break
            # Below the fold: bring it up the way a thumb would.
            if box(e[i])[3] - box(e[i])[1] < 30: shell("input swipe 500 1500 500 900 200"); time.sleep(1.5); e = edits()
            before = ink(shot("tmp"), box(e[i])); tap(e[i])
            typed = ["Abhi", "ram@example", ".com"] if count - i == 2 else ["Abhi", "ram"] if count - i == 3 else ["Secret", "12345"]
            seen = []
            for part in typed:
                shell(f"input text '{part}'"); time.sleep(1.6)
                f = [n for n in edits() if n["focused"] == "true"]; im = shot(f"{mode}-{tabname}-{i}-{len(seen)}")
                if not f: bad.append(f"{mode} {tabname} field {i}: lost focus"); break
                b = box(f[0]); top = ime_top(); seen.append(ink(im, b)); hidden = top is not None and b[3] > top
                print(mode, tabname, "field", i, "text", repr(f[0]["text"]), "ink", seen[-1], "bottom", b[3], "keyboard", top, "HIDDEN" if hidden else "", flush=True)
                if hidden: bad.append(f"{mode} {tabname} field {i}: behind the keyboard")
            if seen and (seen[-1] < 40 or (len(seen) > 1 and seen[-1] <= seen[0])): bad.append(f"{mode} {tabname} field {i}: typed text not painted {seen}")
def coach(mode):
    """Inside the app: the message box, which has its own text field."""
    fresh(); time.sleep(14); first = pid(); shot(f"{mode}-coach-open")
    shell("input swipe 500 1700 500 500 250"); time.sleep(2)
    for want in ("Explore with sample data", "Coach"):
        t = [n for n in nodes() if want in (n["text"], n["content-desc"]) or n["content-desc"].startswith(want)]
        if not t: stuck(mode, f"no '{want}'", first); return
        tap(t[-1]); time.sleep(7)
        if want != "Coach": shot(f"{mode}-today")
    e = edits()
    if not e: stuck(mode, "no message box", first); return
    tap(e[-1]); seen = []
    for part in ("had two", "%sidli"):
        shell(f"input text '{part}'"); time.sleep(1.6); f = edits()[-1]; b = box(f); top = ime_top(); seen.append(ink(shot(f"{mode}-coach-{len(seen)}"), b))
        print(mode, "coach text", repr(f["text"]), "ink", seen[-1], "bottom", b[3], "keyboard", top, flush=True)
        if top and b[3] > top: bad.append(f"{mode} coach: behind the keyboard")
    if seen[-1] < 40 or seen[-1] <= seen[0]: bad.append(f"{mode} coach: typed text not painted {seen}")
# The phone's log for the whole run, streamed so nothing is lost when it fills up.
adb("logcat", "-c")
log = open(f"{out}/phone.log", "wb"); logcat = subprocess.Popen(["adb", "logcat", "-b", "main,system,crash,events", "-v", "threadtime"], stdout=log)
shell("settings put secure show_ime_with_hard_keyboard 1")
# The emulator's own home screen sometimes freezes; its box must not cover the app.
shell("settings put global hide_error_dialogs 1")
for n in nodes():
    if n["text"] == "Wait": tap(n)
def opening(mode):
    """Films a cold start: the splash, the sun's lap, the app."""
    shell(f"cmd uimode night {'yes' if mode=='dark' else 'no'}"); shell(f"am force-stop {PKG}"); time.sleep(2)
    rec = subprocess.Popen(["adb", "shell", "screenrecord --time-limit 12 /sdcard/o.mp4"]); time.sleep(1.5)
    shell(f"monkey -p {PKG} -c android.intent.category.LAUNCHER 1"); rec.wait(); time.sleep(1)
    adb("pull", "/sdcard/o.mp4", f"{out}/{mode}-opening.mp4"); shot(f"{mode}-after-opening")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-i", f"{out}/{mode}-opening.mp4", "-vf", "trim=start=1,fps=9,crop=iw:iw:0:(ih-iw)/2,scale=240:-1,tile=12x9", "-frames:v", "1", f"{out}/{mode}-opening.png"])
try:
    for m in ("dark", "light"): (run(m), coach(m), opening(m))
finally:
    logcat.terminate(); logcat.wait(); log.close()
    hits = [l for l in open(f"{out}/phone.log", encoding="utf-8", errors="ignore") if re.search(r"FATAL EXCEPTION|Fatal signal|ANR in|am_crash|am_anr|am_proc_died|am_kill|E ReactNativeJS", l) and (PKG in l or "ReactNativeJS" in l or "FATAL" in l or "Fatal" in l)]
    print("LOG crashes, freezes and stops:", *(h.strip()[:220] for h in hits[-40:]), sep="\n  ", flush=True)
print("RESULT", "FAIL" if bad else "PASS", *sorted(set(bad)), sep="\n  ")
sys.exit(1 if bad else 0)
