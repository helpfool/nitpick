#!/usr/bin/env python3
"""
Nitpick - network and PC diagnostics for gamers.

Runs on macOS, Windows and Linux. The Windows build is one file with nothing
to install. Its window is drawn by the web engine Windows already has - the
Edge WebView2 runtime - so nothing is bundled and no browser is borrowed.

    python3 nitpick.py

From source the window needs pywebview, once:  python3 -m pip install --user pywebview
"""

import hashlib, json, os, platform, random, re, shutil, signal, socket, struct, subprocess
import sys, threading, time
from collections import deque
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
from urllib.error import HTTPError
from urllib.request import urlopen, Request

PORT = 8787
# --port <n>: a second copy beside a running one, for testing
if "--port" in sys.argv and sys.argv.index("--port") + 1 < len(sys.argv):
    PORT = int(sys.argv[sys.argv.index("--port") + 1])
# Packed into an exe, bundled files live in the unpacked archive while anything
# we write belongs next to the exe. Unpacked, both are the folder we are in.
BUNDLE = getattr(sys, "_MEIPASS", None) or os.path.dirname(os.path.abspath(__file__))
HERE = (os.path.dirname(os.path.abspath(sys.executable)) if getattr(sys, "frozen", False)
        else os.path.dirname(os.path.abspath(__file__)))
IS_MAC = platform.system() == "Darwin"
IS_WIN = platform.system() == "Windows"


def _data_dir():
    r"""Everything we write lives in the per-user app data folder, never beside
    the exe. Windows: %LOCALAPPDATA%\Nitpick."""
    if IS_WIN:
        base = os.environ.get("LOCALAPPDATA") or os.path.expanduser(r"~\AppData\Local")
    elif IS_MAC:
        base = os.path.expanduser("~/Library/Application Support")
    else:
        base = os.environ.get("XDG_DATA_HOME") or os.path.expanduser("~/.local/share")
    d = os.path.join(base, "Nitpick")
    try:
        os.makedirs(d, exist_ok=True)
        return d
    except OSError:
        return HERE            # nowhere to write: better beside the exe than nowhere


DATA = _data_dir()
SETTINGS = os.path.join(DATA, "settings.json")
HOURLY = os.path.join(DATA, "hourly.json")     # Last 24 Hours, kept across restarts

# What a stranger gets when the welcome is skipped. Nothing here is anyone's own
# address: the router and the provider are found on the machine itself ("dyn"),
# and the rest answer from everywhere through anycast.
DEFAULT_TARGETS = [
    {"name": "Your Router",            "host": "", "dyn": "gateway", "group": "LOCAL",    "highMs": 50,  "probe": "icmp", "port": 0},
    {"name": "Your Internet Provider", "host": "", "dyn": "isp",     "group": "NEARBY",   "highMs": 150, "probe": "icmp", "port": 0},
    {"name": "Cloudflare",             "host": "1.1.1.1",            "group": "INTERNET", "highMs": 250, "probe": "icmp", "port": 0},
    {"name": "Google",                 "host": "8.8.8.8",            "group": "INTERNET", "highMs": 250, "probe": "icmp", "port": 0},
    {"name": "Steam",                  "host": "api.steampowered.com", "group": "STEAM",  "highMs": 400, "probe": "tcp",  "port": 443},
]
# renamed in 2.17.0, and the first two in Title Case in 2.22.0
OLD_NAMES = {"Closest Valve Relay": "Your Steam Relay", "Your router": "Your Router", "Your internet provider": "Your Internet Provider"}
NEVER_AFTER = 10        # probes with no answer at all before a box is "never answered", not down
MAX_BOXES = 9           # the board never grows past this; a longer board from an older version is kept

SITE = "https://helpfool.dev/nitpick"   # where the download page lives
# --site <url> points the updater somewhere else. Only for testing a release
# against a stand-in of the real site before it is live.
if "--site" in sys.argv:
    _i = sys.argv.index("--site")
    if _i + 1 < len(sys.argv):
        SITE = sys.argv[_i + 1].rstrip("/")


def _my_version():
    """Read from the VERSION file, bundled beside the app. One source, no copy."""
    for base in (BUNDLE, HERE, os.path.dirname(os.path.abspath(__file__))):
        try:
            with open(os.path.join(base, "VERSION")) as f:
                v = f.read().strip()
                if v:
                    return v
        except OSError:
            pass
    return "0.0.0"


VERSION = _my_version()

NOFLASH = 0x08000000 if IS_WIN else 0     # CREATE_NO_WINDOW: no console flash on Windows
LOG = os.path.join(DATA, "nitpick-errors.log")
WINDOWLESS = sys.stdout is None or sys.stderr is None   # started by pythonw.exe
CHILDREN = set()                          # processes we started, stopped on the way out


def _tidy_exe_folder():
    """Older builds wrote beside the exe. Carry the settings over, then clear
    every trace, so the folder the user sees holds only the app itself."""
    if DATA == HERE:
        return
    old = os.path.join(HERE, "settings.json")
    try:
        if os.path.isfile(old):
            if not os.path.exists(SETTINGS):
                shutil.copyfile(old, SETTINGS)
            os.remove(old)
    except OSError:
        pass
    for junk in ("nitpick-errors.log", "frametimes.csv"):
        try:
            os.remove(os.path.join(HERE, junk))
        except OSError:
            pass
    try:
        os.remove(os.path.join(DATA, "frametimes.csv"))   # older builds left it here
    except OSError:
        pass
    try:
        shutil.rmtree(os.path.join(HERE, ".window"), ignore_errors=True)
    except OSError:
        pass


_tidy_exe_folder()

def _carry_window_data():
    """Older builds borrowed a browser and kept what the page saves - the
    theme, the alert choices, where Nit is parked - in a profile folder of
    ours. The window is our own now, so that comes with us rather than being
    thrown away. Same Chromium layout on Windows, one folder deeper."""
    old = os.path.join(DATA, "window")
    if not os.path.isdir(old):
        return
    try:
        if IS_WIN:
            dest = os.path.join(DATA, "webdata", "EBWebView", "Default", "Local Storage")
            if not os.path.exists(dest):
                best = None
                for name in os.listdir(old):
                    src = os.path.join(old, name, "Default", "Local Storage")
                    if os.path.isdir(src):
                        age = os.path.getmtime(src)
                        if not best or age > best[0]:
                            best = (age, src)
                if best:
                    os.makedirs(os.path.dirname(dest), exist_ok=True)
                    shutil.copytree(best[1], dest)
                    log("carried your saved settings over from the old window")
        shutil.rmtree(old, ignore_errors=True)
    except OSError as e:
        log("could not carry the old window data over: %s" % e)


def log(msg):
    """Errors go to nitpick-errors.log in the app data folder, the only place
    visible when there is no console."""
    line = "%s  %s\n" % (datetime.now().strftime("%Y-%m-%d %H:%M:%S"), msg)
    try:
        if os.path.exists(LOG) and os.path.getsize(LOG) > 512 * 1024:
            os.remove(LOG)
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(line)
    except Exception:
        pass
    if not WINDOWLESS:
        try:
            sys.stderr.write(line)
        except Exception:
            pass


_carry_window_data()


NEWGROUP = {} if IS_WIN else {"start_new_session": True}


def end(pr, wait=4):
    """Stop a child and everything it started. Chromium alone runs a dozen
       helper processes; killing only the one we hold leaves the rest behind."""
    if pr is None:
        return
    try:
        if pr.poll() is not None:
            return
    except Exception:
        return
    gid = None
    if not IS_WIN:
        try:
            gid = os.getpgid(pr.pid)     # read it before the process is reaped
        except Exception:
            gid = None
    def sweep(hard):
        try:
            if IS_WIN:
                subprocess.run(["taskkill", "/f", "/t", "/pid", str(pr.pid)],
                               capture_output=True, timeout=wait, creationflags=NOFLASH)
            elif gid is not None:
                os.killpg(gid, signal.SIGKILL if hard else signal.SIGTERM)
            else:
                pr.kill() if hard else pr.terminate()
        except Exception:
            pass
    sweep(False)
    try:
        pr.wait(timeout=wait)
    except Exception:
        pass
    sweep(True)


def run(cmd, timeout=8):
    """Run a command quietly and return its output, or '' if anything goes wrong."""
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout,
                              creationflags=NOFLASH).stdout
    except Exception:
        return ""


# ---------------------------------------------------------------------------
# probes
#
# A probe waits LOST_MS for its answer, the same four seconds Windows' own ping
# waits, so a slow reply is counted as slow and never as lost. On Windows a
# ping goes through the system's ICMP API, which pairs each reply with its own
# request and reports the time itself: no ping.exe to start, no output to read
# in whatever language Windows speaks.
# ---------------------------------------------------------------------------
LOST_MS = 4000
PING_RE = re.compile(r"time[=<]\s*([\d.]+)\s*ms", re.I)

# what came back, in words, for the raw log behind a card
WHY = {
    "reply": "answered",
    "lost": "no answer within 4 seconds",
    "name": "could not look the name up",
    "unreach": "the network said it cannot get there",
    "refused": "turned the connection away",
    "error": "the system could not send it",
}

if IS_WIN:
    import ctypes
    from ctypes import wintypes

    _icmp = ctypes.WinDLL("iphlpapi", use_last_error=True)
    _icmp.IcmpCreateFile.restype = wintypes.HANDLE
    _icmp.IcmpCloseHandle.argtypes = [wintypes.HANDLE]
    _icmp.IcmpSendEcho.argtypes = [wintypes.HANDLE, ctypes.c_uint32, ctypes.c_void_p, ctypes.c_uint16,
                                   ctypes.c_void_p, ctypes.c_void_p, ctypes.c_uint32, ctypes.c_uint32]
    _icmp.IcmpSendEcho.restype = ctypes.c_uint32

    class _IpOptions(ctypes.Structure):
        _fields_ = [("Ttl", ctypes.c_ubyte), ("Tos", ctypes.c_ubyte), ("Flags", ctypes.c_ubyte),
                    ("OptionsSize", ctypes.c_ubyte), ("OptionsData", ctypes.c_void_p)]

    _ECHO = threading.local()               # the last reply's TTL, on the thread that asked

    def icmp_echo(ip, timeout_ms=LOST_MS, size=32, df=False, ttl=128):
        """One echo through the ICMP API. (ms, outcome, answered_by). The reply's
        own TTL is left in _ECHO.ttl, for the raw view."""
        _ECHO.ttl = 0
        h = _icmp.IcmpCreateFile()
        if not h or h == wintypes.HANDLE(-1).value:
            return -1, "error", ""
        try:
            data = (b"abcdefghijklmnopqrstuvwabcdefghi" * (size // 32 + 1))[:size]
            buf = ctypes.create_string_buffer(64 + size + 64)
            opt = _IpOptions(ttl, 0, 2 if df else 0, 0, None)
            dest = struct.unpack("<I", socket.inet_aton(ip))[0]
            n = _icmp.IcmpSendEcho(h, dest, data, len(data), ctypes.byref(opt),
                                   buf, len(buf), int(timeout_ms))
            if not n:
                err = ctypes.get_last_error()
                return -1, ("big" if err == 11009 else "lost" if err in (11010, 0) else "error"), ""
            addr, status, rtt = struct.unpack("<III", buf.raw[:12])
            who = socket.inet_ntoa(struct.pack("<I", addr))
            # ICMP_ECHO_REPLY: the options, and their Ttl first, follow the data pointer
            _ECHO.ttl = buf.raw[24 if ctypes.sizeof(ctypes.c_void_p) == 8 else 20]
            if status == 0:
                return rtt, "reply", who                    # 0 is under a millisecond, as ping says <1ms
            if status == 11013:                             # time to live ran out on the way
                return rtt, "ttl", who
            if status == 11009:                             # too big to pass unbroken
                return -1, "big", who
            if status == 11010:
                return -1, "lost", ""
            return -1, "unreach", who
        finally:
            _icmp.IcmpCloseHandle(h)

    def _no_throttle():
        """Keep Windows from slowing the engine down when the window is not in
        front: power throttling stretches timers, and a late timer is a late probe."""
        try:
            class _Throttle(ctypes.Structure):
                _fields_ = [("Version", ctypes.c_ulong), ("ControlMask", ctypes.c_ulong),
                            ("StateMask", ctypes.c_ulong)]
            k = ctypes.WinDLL("kernel32", use_last_error=True)
            k.GetCurrentProcess.restype = wintypes.HANDLE
            k.SetProcessInformation.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD]
            k.SetProcessInformation.restype = wintypes.BOOL
            st = _Throttle(1, 0x1 | 0x4, 0)      # execution speed + timer resolution: never throttle
            if not k.SetProcessInformation(k.GetCurrentProcess(), 4, ctypes.byref(st), ctypes.sizeof(st)):
                log("could not opt out of power throttling: error %d" % ctypes.get_last_error())
        except Exception as e:
            log("could not opt out of power throttling: %s" % e)


def resolve(host):
    """The IPv4 address for a name, or '' if it has none."""
    try:
        socket.inet_aton(host)
        if host.count(".") == 3:
            return host
    except OSError:
        pass
    try:
        return socket.getaddrinfo(host, None, socket.AF_INET)[0][4][0]
    except Exception:
        return ""


def ping_detail(host, timeout_ms=LOST_MS, ip=None):
    """One ICMP ping: (milliseconds or -1, outcome)."""
    if IS_WIN:
        ip = ip or resolve(host)
        if not ip:
            return -1, "name"
        ms, how, _ = icmp_echo(ip, timeout_ms)
        return ms, how
    if IS_MAC:
        cmd = ["ping", "-c", "1", "-W", str(timeout_ms), "-t", str(max(1, timeout_ms // 1000)), ip or host]
    else:
        cmd = ["ping", "-c", "1", "-W", str(max(1, timeout_ms // 1000)), ip or host]
    try:
        out = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout_ms / 1000.0 + 2,
                             env=dict(os.environ, LC_ALL="C")).stdout
    except Exception:
        return -1, "lost"
    m = PING_RE.search(out)
    if m:
        return int(round(float(m.group(1)))), "reply"
    return -1, "lost"


def ping_once(host, timeout_ms=LOST_MS):
    """One ICMP ping. Returns milliseconds, or -1 for no reply."""
    return ping_detail(host, timeout_ms)[0]


def tcp_detail(host, port, timeout_ms=LOST_MS, ip=None):
    """Time a real TCP handshake, closer to what a game does. The name is
    looked up first, so the lookup is never counted as ping."""
    ip = ip or resolve(host)
    if not ip:
        return -1, "name"
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.settimeout(timeout_ms / 1000.0)
    t0 = time.perf_counter()
    try:
        s.connect((ip, int(port)))
        took = (time.perf_counter() - t0) * 1000
        # the handshake's own round trip, as the system measured it, so the time
        # this program takes to notice the answer is never counted as ping
        rtt = tcp_rtt(s)
        return int(round(rtt if rtt is not None else took)), "reply"
    except socket.timeout:
        return -1, "lost"
    except ConnectionRefusedError:
        return -1, "refused"
    except OSError:
        return -1, "unreach"
    finally:
        s.close()


# ---------------------------------------------------------------------------
# a tiny DNS client, so we can race resolvers against each other
# ---------------------------------------------------------------------------
def dns_query(host, server, timeout=2.0):
    """Ask one specific DNS server for A records. Returns (ms, [ips])."""
    tid = random.randint(0, 65535)
    header = struct.pack(">HHHHHH", tid, 0x0100, 1, 0, 0, 0)
    q = b"".join(bytes([len(p)]) + p.encode() for p in host.split(".")) + b"\x00"
    packet = header + q + struct.pack(">HH", 1, 1)
    t0 = time.time()
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.settimeout(timeout)
        s.sendto(packet, (server, 53))
        data, _ = s.recvfrom(2048)
        s.close()
    except Exception:
        return -1, []
    ms = int((time.time() - t0) * 1000)
    try:
        ancount = struct.unpack(">H", data[6:8])[0]
        i = 12
        while data[i] != 0:
            i += data[i] + 1
        i += 5
        ips = []
        for _ in range(ancount):
            if data[i] & 0xC0 == 0xC0:
                i += 2
            else:
                while data[i] != 0:
                    i += data[i] + 1
                i += 1
            rtype, _, _, rdlen = struct.unpack(">HHIH", data[i:i + 10])
            i += 10
            if rtype == 1 and rdlen == 4:
                ips.append(".".join(str(b) for b in data[i:i + 4]))
            i += rdlen
        return ms, ips
    except Exception:
        return ms, []


RESOLVERS = [
    ("System",     None),
    ("Cloudflare", "1.1.1.1"),
    ("Google",     "8.8.8.8"),
    ("Quad9",      "9.9.9.9"),
    ("AdGuard",    "94.140.14.14"),
]


# ---------------------------------------------------------------------------
# per-target statistics
# ---------------------------------------------------------------------------
RAW_KEEP = 900          # probes kept behind each card for the raw view: 15 minutes
RESOLVE_EVERY = 60      # seconds between fresh name lookups
GONE_KEEP = 60          # seconds a removed watch is kept, history and all, so it can be put back


class Target:
    """One card. Every second a probe is sent on its own thread into its own
    slot; slots are settled strictly in the order they were sent, so a slow
    reply lands in its own second and can never be blamed on another."""

    def __init__(self, cfg):
        self.cfg = cfg
        self.samples = deque(maxlen=3600)      # -1 means lost; the statistics read this hour
        self.long = deque(maxlen=14400)        # the same, four hours, for the chart
        self.longt = deque(maxlen=14400)       # when each of those was sent, for the saved log
        self.history = deque(maxlen=60)
        self.raw = deque(maxlen=RAW_KEEP)
        self.inflight = deque()                # [seq, sent, ms or None, outcome, ttl]
        self.hourly = {}
        self.status = "ONLINE"
        self.now = None
        self.misses = 0
        self.timeouts = 0
        self.seq = 0                           # probes sent
        self.n = 0                             # probes settled
        self.down_since = None
        self.ip = ""
        self.ip_at = 0.0
        self.ever = False                      # has it answered even once

    @property
    def key(self):
        c = self.cfg
        host = c["host"] or "@" + c.get("dyn", "")
        return "%s|%s|%s" % (host, c.get("probe", "icmp"), c.get("port", 0))

    def address(self):
        """The name looked up at most once a minute, never on every probe."""
        now = time.monotonic()
        if not self.ip or now - self.ip_at > RESOLVE_EVERY:
            ip = resolve(self.cfg["host"])
            self.ip_at = now
            if ip or not self.ip:
                self.ip = ip
        return self.ip

    def send(self):
        """Called with S.lock held, once a second. A box still waiting to learn
        its address sends nothing."""
        if not self.cfg["host"]:
            return
        slot = [self.seq, time.time(), None, "", 0]
        self.seq += 1
        self.inflight.append(slot)
        threading.Thread(target=self._probe, args=(slot,), daemon=True).start()

    def _probe(self, slot):
        c = self.cfg
        try:
            ip = self.address()
            if c.get("probe") == "tcp":
                ms, how = tcp_detail(c["host"], c.get("port") or 443, LOST_MS, ip)
            else:
                ms, how = ping_detail(c["host"], LOST_MS, ip)
                slot[4] = getattr(_ECHO, "ttl", 0) if IS_WIN else 0
            if how == "name":
                self.ip_at = 0.0                       # look again next time
        except Exception as e:
            log("probe %s: %s" % (c.get("host"), e))
            ms, how = -1, "error"
        slot[3] = how
        slot[2] = ms
        with S.lock:
            self.settle()

    def settle(self):
        """Record every finished probe at the front of the queue, in order."""
        while self.inflight and self.inflight[0][2] is not None:
            seq, sent, ms, how, ttl = self.inflight.popleft()
            self.record(ms, sent, how, ttl)

    def record(self, v, sent, how, ttl=0):
        was, was_misses = self.status, self.misses
        self.add(v)
        self.n += 1
        self.longt.append(sent)
        self.raw.append((sent, v, how, ttl))
        self.stat()
        name = self.cfg["name"]
        if not self.ever:          # never answered: blocked or wrong, not an outage
            if self.own() and self.n == NEVER_AFTER:
                S.event("%s has never answered" % name, "bad")
            return
        if v >= 0 and was == "UNREACHABLE" and self.own():
            S.event("%s answered for the first time" % name, "good")
        if v < 0 and was_misses == 0:
            S.event("%s timeout" % name, "bad")
        if self.misses == 3:
            S.event("%s is down (3 in a row)" % name, "bad")
            self.down_since = time.time()
        if v >= 0 and was in ("DOWN", "TIMEOUT") and was_misses > 0:
            S.event("%s came back after %d missed %s" % (name, was_misses, "check" if was_misses == 1 else "checks"), "good")

    def own(self):
        """An address typed in by hand: never answering is most likely a slip in it.
        Before 2.21.0 those came in as group OTHER, which nothing else uses."""
        c = self.cfg
        return bool(c.get("own")) or (c.get("group") == "OTHER" and not c.get("dyn"))

    def add(self, v):
        self.samples.append(v)
        self.long.append(v)
        self.history.append(v)
        at = datetime.now()
        hr, day = at.hour, at.toordinal()
        b = self.hourly.get(hr)
        if not b or b.get("day") != day:
            # the same hour yesterday makes way for today's
            b = self.hourly[hr] = {"sum": 0, "n": 0, "lost": 0, "tot": 0, "max": 0, "day": day}
        b["tot"] += 1
        if v < 0:
            b["lost"] += 1
        else:
            b["sum"] += v
            b["n"] += 1
            b["max"] = max(b["max"], v)
        self.now = None if v < 0 else v
        if v >= 0:
            self.ever = True
        if v < 0:
            self.misses += 1
            self.timeouts += 1
        else:
            self.misses = 0

    def raw_rows(self, limit=RAW_KEEP):
        """The probes behind the numbers, newest first, for the raw view."""
        out = []
        for r in list(self.raw)[-limit:][::-1]:
            sent, v, how = r[0], r[1], r[2]
            out.append({"t": datetime.fromtimestamp(sent).strftime("%H:%M:%S.%f")[:-3],
                        "ms": v, "how": WHY.get(how, how), "kind": how, "ttl": r[3] if len(r) > 3 else 0})
        return out

    def stat(self):
        good = [x for x in self.samples if x >= 0]
        good_s = sorted(good)
        n = len(good_s)
        def pct(p):
            if not n:
                return -1
            return good_s[min(n - 1, int(n * p))]
        last60 = list(self.samples)[-60:]
        lost60 = sum(1 for x in last60 if x < 0)
        lost_all = sum(1 for x in self.samples if x < 0)
        avg = int(sum(good) / n) if n else 0
        jit = 0
        if len(good) > 1:
            diffs = [abs(good[i] - good[i - 1]) for i in range(1, len(good))]
            jit = int(sum(diffs) / len(diffs))
        spikes = 0
        if avg:
            last600 = [x for x in list(self.samples)[-600:] if x >= 0]
            spikes = sum(1 for x in last600 if x > avg * 2)
        hi = self.cfg.get("highMs", 300)
        # DOWN: three in a row with no answer inside 4 seconds each.
        # HIGH: the last three answers all over the line, so one slow reply
        # is a spike on the graph, not a change of state.
        last3 = list(self.samples)[-3:]
        if not self.cfg["host"] or (not self.ever and self.n < NEVER_AFTER):
            st = "WAITING"
        elif not self.ever:
            st = "UNREACHABLE"
        elif self.misses >= 3:
            st = "DOWN"
        elif self.now is None and self.n:
            st = "TIMEOUT"
        elif len(last60) >= 10 and (lost60 / max(1, len(last60))) >= 0.05:
            st = "UNSTABLE"
        elif len(last3) == 3 and all(x > hi for x in last3):
            st = "HIGH"
        else:
            st = "ONLINE"
        self.status = st
        c = self.cfg
        return {
            "key": self.key, "name": c["name"], "host": c["host"], "group": c["group"], "dyn": c.get("dyn", ""), "own": self.own(),
            "highMs": hi, "probe": c.get("probe", "icmp"), "port": c.get("port", 0),
            "status": st, "now": self.now, "avg": avg,
            "min": good_s[0] if n else -1, "max": good_s[-1] if n else -1,
            "p95": pct(0.95), "p99": pct(0.99), "jitter": jit,
            "loss60": int(round(lost60 * 100 / max(1, len(last60)))),
            "lossHour": int(round(lost_all * 100 / max(1, len(self.samples)))),
            "spikes10": spikes, "timeouts": self.timeouts,
            "n": self.n, "waiting": len(self.inflight),
            "history": list(self.history),
        }


# ---------------------------------------------------------------------------
# shared state
# ---------------------------------------------------------------------------
def load_hourly(targets):
    """Each watch's hours of the last day, as they were when Nitpick last saved them."""
    try:
        with open(HOURLY, encoding="utf-8") as f:
            saved = json.load(f)
    except Exception:
        return
    for t in targets:
        for h, b in (saved.get(t.key) or {}).items():
            try:
                t.hourly[int(h)] = {k: b[k] for k in ("sum", "n", "lost", "tot", "max", "day")}
            except Exception:
                pass


def save_hourly():
    try:
        with S.lock:
            data = {t.key: {str(h): dict(b) for h, b in t.hourly.items()} for t in S.targets}
        tmp = HOURLY + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(data, f)
        os.replace(tmp, HOURLY)
    except Exception as e:
        log("hourly record not saved: %s" % e)


class State:
    def __init__(self):
        self.lock = threading.Lock()
        self.targets = []
        self.sample = 0
        self.started = time.time()
        self.paused = False
        self.events = deque(maxlen=1000)
        self.event_id = 0
        self.dns = {"host": "cm0.steampowered.com", "current": [], "seen": []}
        self.dns_race = {"rows": [], "disagree": False}
        self.relays = {"status": "idle", "scanned": 0, "total": 0, "updated": "", "best": []}
        self.relays_all = []
        self.world = {"updated": "", "rows": [], "busy": False}
        self.blocks = {"rows": [], "verdict": ""}
        self.link = {}
        self.path = {"host": "", "status": "idle", "hops": []}
        self.mtu = {"host": "", "status": "idle", "value": 0, "text": ""}
        self.conns = {"updated": "", "rows": [], "udp": []}
        self.rig = {"updated": "", "checks": []}
        self.trace = {}
        self.cmd = {"path": "", "mtu": "", "conns": 0, "relayscan": 0, "rig": 0, "world": 0}
        self.netinfo = {"gateway": "", "resolvers": [], "isp": "", "ready": False}
        self.seen_ips = {}
        self.meta = {}                    # skipped version, last version run
        self.gone = {}                    # key -> (Target, when): a watch just removed, kept for an undo
        self.load()

    def load(self):
        cfg = None
        try:
            with open(SETTINGS) as f:
                cfg = json.load(f)
        except Exception:
            pass
        cfg = cfg or {}
        # an emptied board stays empty; only a first run gets the defaults
        self.fresh = "targets" not in cfg
        items = cfg["targets"] if not self.fresh else DEFAULT_TARGETS
        for t in items:
            if t.get("dyn") and t.get("name") in OLD_NAMES:
                t["name"] = OLD_NAMES[t["name"]]
        self.targets = [Target(dict(t)) for t in items]
        self.meta = cfg.get("meta") or {}
        load_hourly(self.targets)

    def save(self):
        try:
            with open(SETTINGS, "w") as f:
                json.dump({"targets": [t.cfg for t in self.targets], "meta": self.meta},
                          f, indent=2)
        except Exception:
            pass

    def event(self, msg, kind="info"):
        self.event_id += 1
        at = datetime.now()
        self.events.appendleft({"id": self.event_id, "t": at.strftime("%H:%M:%S"),
                                "at": at.isoformat(timespec="seconds"), "m": msg, "k": kind})


S = State()


# ---------------------------------------------------------------------------
# updating
#
# Once per launch, never on a schedule, never in the foreground. The download
# page already publishes the version, the size, a hash and the release notes,
# so that is what we read. Nothing installs itself: Nit asks, the user decides.
# ---------------------------------------------------------------------------
UPDIR = os.path.join(DATA, "update")


def vkey(v):
    return tuple(int(x) for x in (re.findall(r"\d+", v or "") + ["0", "0", "0"])[:3])


def _get(url, timeout=12, headers=None):
    req = Request(url, headers=dict({"User-Agent": "Nitpick/%s" % VERSION,
                                     "Cache-Control": "no-cache"}, **(headers or {})))
    return urlopen(req, timeout=timeout)


UPLOG = os.path.join(DATA, "update.log")
JOB = os.path.join(UPDIR, "swap.json")         # what the old version asks the new one to do
STATUS = os.path.join(UPDIR, "swap-status.json")
RESULT = os.path.join(UPDIR, "swap-result.json")
RESPAWN = os.path.join(DATA, "respawn.json")      # where a restart onto the other chip puts the window


def ulog(msg):
    """Every step of an update, from both sides of the swap, in one file."""
    line = "%s  [%s pid %d]  %s\n" % (datetime.now().strftime("%Y-%m-%d %H:%M:%S.%f")[:-3],
                                      VERSION, os.getpid(), msg)
    try:
        if os.path.exists(UPLOG) and os.path.getsize(UPLOG) > 256 * 1024:
            os.replace(UPLOG, UPLOG + ".1")
        with open(UPLOG, "a", encoding="utf-8") as f:
            f.write(line)
    except Exception:
        pass


def _jwrite(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f)
    os.replace(tmp, path)


def _jread(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


def _rm(path):
    try:
        os.remove(path)
        return True
    except FileNotFoundError:
        return True
    except OSError:
        return False


def _win_image(pid):
    """Full path of a running process's exe, or ''."""
    import ctypes
    k = ctypes.windll.kernel32
    k.OpenProcess.restype = ctypes.c_void_p
    k.CloseHandle.argtypes = (ctypes.c_void_p,)
    k.QueryFullProcessImageNameW.argtypes = (ctypes.c_void_p, ctypes.c_ulong, ctypes.c_wchar_p,
                                             ctypes.POINTER(ctypes.c_ulong))
    h = k.OpenProcess(0x1000, False, pid)
    if not h:
        return ""
    try:
        buf = ctypes.create_unicode_buffer(32768)
        n = ctypes.c_ulong(len(buf))
        return buf.value if k.QueryFullProcessImageNameW(h, 0, buf, ctypes.byref(n)) else ""
    finally:
        k.CloseHandle(h)


def _my_pids():
    """Us, and the one-file launcher above us that holds the exe open until we exit."""
    pids = [os.getpid()]
    if IS_WIN and getattr(sys, "frozen", False):
        pp = os.getppid()
        if os.path.normcase(_win_image(pp)) == os.path.normcase(os.path.abspath(sys.executable)):
            pids.append(pp)
    return pids


def _job_flags():
    """Limit flags of the Windows job we run in, 0 if none."""
    if not IS_WIN:
        return 0
    try:
        import ctypes
        buf = (ctypes.c_byte * 144)()                    # JOBOBJECT_EXTENDED_LIMIT_INFORMATION
        if not ctypes.windll.kernel32.QueryInformationJobObject(None, 9, buf, 144, None):
            return 0
        flags = int.from_bytes(bytes(buf[16:20]), "little")
        ulog("job limits 0x%x" % flags)
        return flags
    except Exception as e:
        ulog("could not read job limits: %s" % e)
        return 0


def _breakaway():
    """CREATE_BREAKAWAY_FROM_JOB when our job would kill a child the moment we exit."""
    f = _job_flags()
    return 0x01000000 if f & 0x2000 and f & 0x1800 else 0


def _spawn(args, cwd):
    """Starts a process that must outlive us: no console, no handles of ours.
    A copy of the one-file exe unpacks itself afresh: inheriting our unpack
    folder, it loads files that go when we exit and dies in an error box."""
    flags = 0x00000200 | _breakaway() if IS_WIN else 0   # CREATE_NEW_PROCESS_GROUP
    kw = {"creationflags": flags} if IS_WIN else {"start_new_session": True}
    return subprocess.Popen(args, cwd=cwd, close_fds=True, stdin=subprocess.DEVNULL,
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                            env=dict(os.environ, NITPICK_SPAWNED="1", PYINSTALLER_RESET_ENVIRONMENT="1"), **kw)


class _BadFile(ValueError):
    """What arrived is not what the site published."""


class Updater:
    """state: idle | checking | available | downloading | ready | installing | error | current"""

    def __init__(self):
        self.lock = threading.Lock()
        self.state = "idle"
        self.latest = ""
        self.size = ""
        self.bytes = 0
        self.sha = ""
        self.error = ""
        self.pct = 0
        self.file = ""
        self.note = ""
        self.tries = 0
        self.retry_at = 0
        self.last = 0                     # when the last bytes arrived
        self.checked = False
        self.asked = 0                    # when the site was last asked
        self.failed = ""                  # why the last swap did not happen, said once
        self.notes = self._cached_notes()

    # ---- what the dashboard sees ----
    def payload(self):
        skipped = S.meta.get("skipped", "")
        newer = bool(self.latest) and vkey(self.latest) > vkey(VERSION)
        return {
            "version": VERSION,
            "latest": self.latest,
            "state": self.state,
            "newer": newer,
            "skipped": skipped,
            "hidden": bool(newer and skipped and vkey(skipped) >= vkey(self.latest)),
            "pct": self.pct,
            "note": self._say(),
            "size": self.size,
            "error": self.error,
            "can": bool(getattr(sys, "frozen", False)),
            "fresh": S.meta.get("seen") not in ("", None, VERSION),
            "failed": self.failed,
            "auto": self.auto(),
        }

    # ---- at startup, then every few hours while it runs ----
    # Asked once at launch only, a copy left open for days never heard of a release.
    EVERY = 3 * 3600
    RETRY = 15 * 60                       # after a failed check or download

    def start(self):
        if self.checked:
            return
        self.checked = True
        self._after_swap()
        threading.Thread(target=self._loop, daemon=True).start()

    def auto(self):
        return bool(S.meta.get("autoupdate")) and bool(getattr(sys, "frozen", False))

    def set_auto(self, on):
        S.meta["autoupdate"] = bool(on)
        S.save()
        ulog("update by itself: %s" % ("on" if on else "off"))
        self.asked = 0                    # the loop looks again now

    def _loop(self):
        while True:
            now = time.time()
            if self.state in ("idle", "current", "error", "available") and now - self.asked >= (
                    self.RETRY if self.state == "error" else self.EVERY):
                self.asked = now
                self._check()
            if self.auto():
                self._by_itself()
            time.sleep(20)

    def _by_itself(self):
        """Update by itself: no question, no notice, no restart. It downloads
        now and goes in when Nitpick closes (at_exit); the next launch is it."""
        newer = bool(self.latest) and vkey(self.latest) > vkey(VERSION)
        if self.state == "available" or (self.state == "error" and newer and time.time() - self.asked >= self.RETRY):
            self.asked = time.time()
            self.download()

    def at_exit(self):
        if not (self.auto() and self.state == "ready" and self.file and os.path.isfile(self.file)):
            return
        cur = os.path.abspath(sys.executable)
        f = _job_flags()
        if f & 0x2000 and not f & 0x1800:
            ulog("not installed at exit: our job closes everything we start (0x%x)" % f)
            return
        probe = os.path.join(os.path.dirname(cur), ".nitpick-write-test")
        with open(probe, "w") as fh:
            fh.write("x")
        os.remove(probe)
        _rm(STATUS)
        _rm(RESULT)
        _jwrite(JOB, {"cur": cur, "new": self.file, "pids": _my_pids(), "port": PORT, "from": VERSION,
                      "to": self.latest, "args": sys.argv[1:], "quiet": True})
        S.meta["seen"] = VERSION
        S.save()
        p = _spawn([self.file, "--finish-update", JOB], os.path.dirname(self.file))
        ulog("Nitpick is closing: %s goes in quietly, pid %d; nothing starts after it" % (self.latest, p.pid))

    def _after_swap(self):
        """Reads how the last swap ended, then clears what it left behind."""
        r = _jread(RESULT)
        if r:
            ulog("started from %s after a swap %s -> %s: %s" % (
                sys.executable, r.get("from"), r.get("to"), "ok" if r.get("ok") else r.get("message")))
            if not r.get("ok"):
                self.failed = r.get("message") or "The update did not go through."
            _rm(RESULT)

        old = [os.path.join(UPDIR, f) for f in (os.listdir(UPDIR) if os.path.isdir(UPDIR) else [])
               if f.endswith((".exe", ".cmd", ".sh", ".tmp")) or f in ("swap.json", "swap-status.json")]
        if getattr(sys, "frozen", False):
            old.append(sys.executable + ".old")

        def tidy():
            for i in range(30):                          # a swap still running needs its backup
                try:
                    if time.time() - os.path.getmtime(JOB) > 600:
                        break
                except OSError:
                    break
                time.sleep(10)
            left = old
            for i in range(12):                          # the new copy may still be on its way out
                left = [f for f in left if not _rm(f)]
                if not left:
                    return
                time.sleep(10)
            ulog("could not clear %s" % ", ".join(left))
        threading.Thread(target=tidy, daemon=True).start()

    def _check(self):
        self.state = "checking"
        try:
            raw = _get(SITE + "/version.js").read().decode("utf-8", "replace")
        except Exception as e:
            self.state = "error"
            self.error = self._why(e)
            log("update check failed: %s" % e)
            ulog("check %s failed: %s" % (SITE, e))
            return
        if not self._read_version(raw):
            self.state = "error"
            self.error = "The download page did not say which version is current."
            return
        self.state = "available" if vkey(self.latest) > vkey(VERSION) else "current"
        ulog("check %s: latest %s (%d bytes), this is %s, %s" % (
            SITE, self.latest, self.bytes, VERSION, self.state))
        if self.state == "current":
            self._drop_parts()
        self._fetch_notes()

    def _read_version(self, raw):
        m = re.search(r'NIT_VERSION\s*=\s*"([^"]+)"', raw)
        if not m:
            return False
        self.latest = m.group(1)
        b = re.search(r"NIT_BYTES\s*=\s*(\d+)", raw)
        self.bytes = int(b.group(1)) if b else 0
        h = re.search(r'NIT_SHA256\s*=\s*"([0-9a-f]{64})"', raw)
        self.sha = h.group(1) if h else ""
        sz = re.search(r'NIT_SIZE\s*=\s*"([^"]+)"', raw)
        self.size = sz.group(1) if sz else ""
        return True

    def _why(self, e):
        t = str(e).lower()
        if "name or service" in t or "nodename" in t or "getaddrinfo" in t:
            return "No internet, so there was nothing to ask."
        if "timed out" in t or "timeout" in t:
            return "The download site did not answer in time."
        return "Could not reach the download site."

    # ---- release notes, cached so the list works offline afterwards ----
    def _cache(self):
        return os.path.join(DATA, "notes.json")

    def _cached_notes(self):
        try:
            with open(self._cache(), encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return {"latest": "", "releases": []}

    def _fetch_notes(self):
        try:
            data = json.loads(_get(SITE + "/notes.json").read().decode("utf-8", "replace"))
            if isinstance(data.get("releases"), list):
                self.notes = data
                with open(self._cache(), "w", encoding="utf-8") as f:
                    json.dump(data, f)
        except Exception as e:
            log("release notes unavailable: %s" % e)
            self.notes = dict(self.notes or {}, unreachable=True)

    # ---- the download ----
    # A cut-off download is kept and continued with a Range request. If-Range
    # makes the site send the whole file instead when it changed meanwhile.
    TRIES = 5
    STALL = 5                             # seconds without bytes before saying so

    def download(self):
        with self.lock:
            if self.state in ("downloading", "ready"):
                return
            if not (self.state == "available" or self.state == "error" and self.latest
                    and vkey(self.latest) > vkey(VERSION)):
                return
            self.state = "downloading"
            self.pct = 0
            self.error = self.note = ""
            self.retry_at = self.last = 0
        threading.Thread(target=self._download, daemon=True).start()

    def _say(self):
        """What the download is doing right now, in words."""
        if self.state != "downloading":
            return ""
        if self.retry_at:
            s = max(1, int(self.retry_at - time.time() + 0.999))
            return "The connection dropped at %d%%. Trying again in %d second%s (try %d of %d)." % (
                self.pct, s, "" if s == 1 else "s", self.tries + 1, self.TRIES)
        if self.last and time.time() - self.last > self.STALL:
            return "Waiting for the site to send the rest, %d%% so far." % self.pct
        return "Getting it, %d%%. %s" % (self.pct, self.note) if self.note else ""

    def _parts(self):
        base = os.path.join(UPDIR, "Nitpick-%s.part" % self.latest)
        return base, base + ".json"

    def _drop_parts(self, keep=""):
        """Partial downloads, except those of version `keep`."""
        mine = ("Nitpick-%s.part" % keep, "Nitpick-%s.part.json" % keep) if keep else ()
        for f in (os.listdir(UPDIR) if os.path.isdir(UPDIR) else []):
            if f.endswith((".part", ".part.json")) and f not in mine and _rm(os.path.join(UPDIR, f)):
                ulog("dropped %s" % f)

    def _download(self):
        try:
            os.makedirs(UPDIR, exist_ok=True)
            self._drop_parts(keep=self.latest)
            self.tries = 0
            while True:
                try:
                    part = self._fetch()
                    break
                except Exception as e:
                    if isinstance(e, HTTPError) and 400 <= e.code < 500 and e.code not in (408, 416, 429):
                        raise
                    self.tries += 1
                    ulog("download try %d of %d stopped at %d%%: %s" % (self.tries, self.TRIES, self.pct, e))
                    if self.tries >= self.TRIES:
                        raise
                    wait = 3 * 2 ** (self.tries - 1)                 # 3, 6, 12, 24 s
                    self.retry_at = time.time() + wait
                    time.sleep(wait)
                    self.retry_at = 0
            self._verify(part)
        except Exception as e:
            self.retry_at = 0
            if isinstance(e, _BadFile):
                self._drop_parts()
            self.state = "error"
            self.error = self._dlwhy(e)
            log("update download failed: %s" % e)
            ulog("download failed: %s" % e)

    def _fetch(self):
        """Gets what the part file is missing. Returns its path once it is all there."""
        part, meta = self._parts()
        m = _jread(meta) or {}
        have = os.path.getsize(part) if os.path.isfile(part) else 0
        if not m.get("etag") or self.bytes and have > self.bytes:
            have = 0                                                 # nothing to prove it is the same file
        if have and have == self.bytes:
            return part
        if have and self.bytes:
            self.pct = min(99, int(have * 100 / self.bytes))
        ulog("download %s/Nitpick.exe from byte %d" % (SITE, have))
        try:
            r = _get(SITE + "/Nitpick.exe", timeout=20,
                     headers={"Range": "bytes=%d-" % have, "If-Range": m["etag"]} if have else None)
        except HTTPError as e:
            if e.code == 416:
                _rm(part)
                _rm(meta)
            raise
        with r:
            etag = r.headers.get("ETag") or ""
            cr = re.match(r"bytes (\d+)-\d+/(\d+)", r.headers.get("Content-Range") or "")
            if r.status == 206:
                if not (have and cr and int(cr.group(1)) == have and etag == m.get("etag")):
                    _rm(part)
                    _rm(meta)
                    raise ConnectionError("the site sent a piece that does not fit (%s)" % r.headers.get("Content-Range"))
                mode, total = "ab", int(cr.group(2))
            else:
                if have and etag != m.get("etag"):
                    ulog("the file on the site changed (ETag %s, was %s): starting over" % (etag, m.get("etag")))
                    self.note = "The file on the site changed, so it started over."
                    self._reread()
                    part, meta = self._parts()
                    self._drop_parts(keep=self.latest)
                have, mode = 0, "wb"
                total = int(r.headers.get("Content-Length") or 0)
                self.pct = 0
            _jwrite(meta, {"etag": etag, "version": self.latest})
            with open(part, mode) as f:
                self.last = time.time()
                while True:
                    chunk = r.read(262144)
                    if not chunk:
                        break
                    f.write(chunk)
                    have += len(chunk)
                    self.last = time.time()
                    if total:
                        self.pct = min(99, int(have * 100 / total))
        if total and have < total:
            raise ConnectionError("the connection closed at %d of %d bytes" % (have, total))
        return part

    def _reread(self):
        """The file changed under us, so a newer version may be out: ask again."""
        old = self.latest
        try:
            if self._read_version(_get(SITE + "/version.js").read().decode("utf-8", "replace")):
                if self.latest != old:
                    ulog("the site moved on from %s to %s" % (old, self.latest))
        except Exception as e:
            ulog("could not re-read the version: %s" % e)

    def _verify(self, part):
        if not self.sha:
            raise _BadFile("the site did not publish a checksum")
        h, n = hashlib.sha256(), 0
        with open(part, "rb") as f:
            head = f.read(2)
            f.seek(0)
            for chunk in iter(lambda: f.read(1048576), b""):
                h.update(chunk)
                n += len(chunk)
        if self.bytes and n != self.bytes:
            raise _BadFile("the file arrived incomplete (%d of %d bytes)" % (n, self.bytes))
        if h.hexdigest() != self.sha:
            raise _BadFile("the file does not match what the site said it would be")
        if IS_WIN and head != b"MZ":
            raise _BadFile("what arrived is not a Windows program")
        out = os.path.join(UPDIR, "Nitpick-%s.exe" % self.latest)
        os.replace(part, out)
        _rm(part + ".json")
        self.file = out
        self.pct = 100
        self.state = "ready"
        ulog("downloaded %d bytes, sha256 %s, matches the site" % (n, self.sha))

    def _dlwhy(self, e):
        if "checksum" in str(e):
            return "The download page did not publish a checksum, so the file could not be checked and was not kept."
        if isinstance(e, _BadFile):
            return ("What arrived is not the file the site said it would be, so it was thrown away. "
                    "Nothing was changed. Trying again gets a fresh copy.")
        if isinstance(e, HTTPError) and e.code not in (408, 416, 429):
            return "The download site would not hand over the file (error %d). Nothing was changed." % e.code
        if self.pct:
            return ("The download kept dropping, so Nitpick stopped after %d tries. The %d%% that arrived "
                    "is kept, so trying again carries on from there." % (self.tries, self.pct))
        return ("Could not reach the download site after %d tries. Nothing was changed. "
                "Check the internet connection and try again." % self.tries)

    # ---- swap and restart ----
    # The new download does the swap itself (finish_update). A script cannot:
    # started without a console, cmd.exe quits at its first pipe, which is how
    # 1.5.0 and earlier vanish without updating.
    def apply(self):
        if self.state != "ready" or not self.file:
            return False
        if not getattr(sys, "frozen", False):
            self.state = "error"
            self.error = "This copy runs from source, so there is no program file to replace."
            return False
        cur = os.path.abspath(sys.executable)
        ulog("restart into %s asked: replace %s with %s" % (self.latest, cur, self.file))
        folder = os.path.dirname(cur)
        probe = os.path.join(folder, ".nitpick-write-test")
        try:
            with open(probe, "w") as f:
                f.write("x")
            os.remove(probe)
        except OSError as e:
            return self._fail("Windows will not let Nitpick change files in %s, so it cannot replace "
                              "itself there. You are still on %s. Download version %s from %s and put "
                              "it there yourself, or keep Nitpick in a folder of your own, like Desktop "
                              "or Documents." % (folder, VERSION, self.latest, SITE), e)
        f = _job_flags()
        if f & 0x2000 and not f & 0x1800:                # kill on close, no way out
            return self._fail("Nitpick was opened by another program that closes everything Nitpick "
                              "starts, so the update could not finish. You are still on %s. Open "
                              "Nitpick from its own icon and try again." % VERSION, "job 0x%x" % f)
        self.state = "installing"
        self.error = self.failed = ""
        threading.Thread(target=self._handover, args=(cur,), daemon=True).start()
        return True

    def _fail(self, msg, detail=""):
        self.state = "ready" if self.file and os.path.isfile(self.file) else "error"
        self.error = self.failed = msg
        _rm(JOB)
        ulog("not swapped: %s%s" % (msg, " (%s)" % detail if detail else ""))
        return False

    def _handover(self, cur):
        """Starts the new version as the swapper and closes only once it has taken over."""
        new = self.file
        _rm(STATUS)
        _rm(RESULT)
        job = {"cur": cur, "new": new, "pids": _my_pids(), "port": PORT, "from": VERSION,
               "to": self.latest, "args": sys.argv[1:], "asked": True}
        try:
            _jwrite(JOB, job)
            if not IS_WIN:
                os.chmod(new, 0o755)
            S.meta["seen"] = VERSION
            S.save()
            p = _spawn([new, "--finish-update", JOB], os.path.dirname(new))
        except Exception as e:
            return self._fail("Version %s could not be started, so nothing was changed. You are still "
                              "on %s." % (self.latest, VERSION), e)
        ulog("started %s --finish-update as pid %d; our pids %s" % (new, p.pid, job["pids"]))
        end_at = time.time() + 60
        while time.time() < end_at:
            if (_jread(STATUS) or {}).get("ready"):
                ulog("version %s is running and waiting for us; closing" % self.latest)
                time.sleep(0.2)
                shutdown(0)
            if p.poll() is not None:
                return self._fail("Version %s closed as soon as it started, so nothing was changed. "
                                  "You are still on %s. Antivirus software is the usual reason."
                                  % (self.latest, VERSION), "exit code %s" % p.returncode)
            time.sleep(0.2)
        end(p)
        return self._fail("Version %s did not start within a minute, so nothing was changed. You are "
                          "still on %s." % (self.latest, VERSION), "no word from pid %d" % p.pid)

    # ---- the user's answers ----
    def skip(self):
        if self.latest:
            S.meta["skipped"] = self.latest
            S.save()

    def recheck(self):
        """Asked from About."""
        self.asked = time.time()
        self.state = "checking"
        self.error = ""
        threading.Thread(target=self._check, daemon=True).start()


UP = Updater()


class _Waiter:
    """Handles to the old version's processes, opened while they are still
    alive, so a reused pid cannot pass for them."""

    def __init__(self, pids):
        self.pids, self.h = list(pids), []
        if IS_WIN:
            import ctypes
            k = ctypes.windll.kernel32
            k.OpenProcess.restype = ctypes.c_void_p
            for pid in self.pids:
                h = k.OpenProcess(0x00100000, False, pid)        # SYNCHRONIZE
                if h:
                    self.h.append(h)
                else:
                    ulog("pid %d already gone" % pid)

    def gone(self, secs):
        end_at = time.time() + secs
        if IS_WIN:
            import ctypes
            k = ctypes.windll.kernel32
            k.WaitForSingleObject.argtypes = (ctypes.c_void_p, ctypes.c_ulong)
            for h in self.h:
                if k.WaitForSingleObject(h, max(0, int((end_at - time.time()) * 1000))) != 0:
                    return False
            return True
        while time.time() < end_at:                       # os.kill(pid, 0) kills on Windows
            try:
                for pid in self.pids:
                    os.kill(pid, 0)
            except OSError:
                return True
            time.sleep(0.1)
        return False


def _retry(what, fn, secs):
    """Tries until it works or time runs out. '' on success, else the last error."""
    end_at, tries, err = time.time() + secs, 0, ""
    while True:
        tries += 1
        try:
            fn()
            if tries > 1:
                ulog("%s worked on try %d" % (what, tries))
            return ""
        except OSError as e:
            if not err:
                ulog("%s failed, retrying: %s" % (what, e))
            err = str(e)
        if time.time() > end_at:
            ulog("%s gave up after %d tries: %s" % (what, tries, err))
            return err
        time.sleep(0.5)


def _came_up(p, port, want, exe, secs):
    """'' once the started copy answers as the version and file we expect."""
    import http.client
    t0 = time.time()
    while time.time() - t0 < secs:
        if p.poll() is not None:
            if p.returncode == 3:              # it found the port taken by another copy
                return "another copy of Nitpick is open. Close that copy, then choose Restart into it again"
            return "it closed by itself %.1f s after starting (exit code %s)" % (time.time() - t0, p.returncode)
        try:
            c = http.client.HTTPConnection("127.0.0.1", port, timeout=2)
            c.request("GET", "/version")
            got = json.loads(c.getresponse().read().decode("utf-8"))
            c.close()
            if got.get("version") == want and os.path.normcase(got.get("exe", "")) == os.path.normcase(exe):
                ulog("%s answers on port %d as %s after %.1f s" % (exe, port, want, time.time() - t0))
                return ""
            other = got.get("exe") or "somewhere else"
            # a second copy holds the port: the new one cannot start beside it
            if p.poll() is not None or time.time() - t0 > 10:
                return ("another copy of Nitpick is open, from %s. Close that copy, then choose Restart "
                        "into it again" % other)
        except (OSError, ValueError, http.client.HTTPException):
            pass
        time.sleep(0.5)
    return "it did not answer within %d s" % secs


def finish_update(path):
    """--finish-update <job>: runs from the new download. Waits for the old
    version to close, puts this exe in its place, starts it and checks it runs.
    On any failure the old exe goes back and is started, with the reason.
    Every future version must keep this flag: the version before it calls it."""
    job = _jread(path) or {}
    me = os.path.abspath(sys.executable)
    cur, frm = job.get("cur", ""), job.get("from", "?")
    args = job.get("args") or []
    # Update By Itself: nothing is started afterwards. 2.14.0 sends no "quiet",
    # so a swap it did not ask the user about counts as quiet too.
    quiet = bool(job.get("quiet")) or (bool(S.meta.get("autoupdate")) and not job.get("asked"))
    ulog("swap helper running from %s: %s -> %s, target %s%s" % (me, frm, VERSION, cur, ", quietly" if quiet else ""))
    if not cur or not getattr(sys, "frozen", False):
        ulog("nothing to do: no target, or not a packed exe")
        return
    old = _Waiter(job.get("pids") or [])
    _jwrite(STATUS, {"ready": True, "pid": os.getpid()})
    bak = cur + ".old"
    try:
        ok, msg, start = _swap(old, me, cur, bak, job.get("port", PORT), frm, args, quiet)
    except Exception as e:
        ulog("swap helper crashed: %r" % e)
        if os.path.exists(bak):
            _retry("putting the old version back", lambda: os.replace(bak, cur), 30)
        ok, msg, start = False, "The update hit an unexpected error (%s), so you are still on %s." % (e, frm), cur
    _jwrite(RESULT, {"ok": ok, "message": msg, "from": frm, "to": VERSION})
    _rm(STATUS)
    _rm(JOB)
    ulog(("swap done: %s" % msg) if ok else ("swap failed: %s" % msg))
    if start and not quiet:
        try:
            p = _spawn([start] + args, os.path.dirname(start))
            ulog("started %s as pid %d" % (start, p.pid))
        except OSError as e:
            ulog("could not start %s: %s" % (start, e))


def _swap(old, me, cur, bak, port, frm, args, quiet=False):
    """(ok, message, exe to start afterwards). Quiet, the new version is
    checked without a window and closed again."""
    to = VERSION
    if not old.gone(60):
        return False, "Version %s did not close within a minute, so nothing was changed." % frm, None
    ulog("the old version has closed")
    _rm(bak)
    err = _retry("moving the old version aside", lambda: os.replace(cur, bak), 30)
    if err:
        return False, ("Another program kept %s open, so it could not be replaced. Antivirus or "
                       "backup software checking the file is the usual reason. Nothing was changed; "
                       "you are still on %s. Try again in a minute." % (cur, frm)), cur
    ulog("moved the old version aside to %s" % bak)
    err = _retry("copying version %s into place" % to, lambda: shutil.copy(me, cur), 10)
    if err:
        _rm(cur)
        back = _retry("putting the old version back", lambda: os.replace(bak, cur), 30)
        return False, ("Version %s could not be written to %s, so you are still on %s."
                       % (to, cur, frm)), bak if back else cur
    ulog("copied %s over %s (%d bytes)" % (me, cur, os.path.getsize(cur)))
    p = None
    try:
        p = _spawn([cur] + (["--no-window", "--port", str(port)] if quiet else args), os.path.dirname(cur))
        ulog("started %s as pid %d%s" % (cur, p.pid, " without a window, to check it" if quiet else ""))
        why = _came_up(p, port, to, cur, 60)
    except OSError as e:
        why = "it could not be started (%s)" % e
    if not why:
        if quiet:
            end(p)
        _retry("removing the old copy", lambda: _rm(bak) or os.remove(bak), 10)
        return True, "now on %s" % to, None
    ulog("version %s is not working: %s" % (to, why))
    end(p)
    back = _retry("putting the old version back", lambda: os.replace(bak, cur), 30)
    return False, ("Version %s was installed but %s, so Nitpick put %s back. Nothing else was "
                   "changed." % (to, why, frm)), bak if back else cur


# ---------------------------------------------------------------------------
# the one-second loop
# ---------------------------------------------------------------------------
def ping_loop():
    """Sends; never waits for answers. Each probe settles itself when its
    reply arrives or its four seconds run out. The probes of one second are
    spread evenly across it, one at a time, the way each would go if it were
    pinged on its own: sent all at once they queue behind each other on the
    line and every reading but the first comes back late."""
    if IS_WIN:
        _no_throttle()
    due = time.monotonic()
    while True:
        if not S.paused:
            with S.lock:
                S.sample += 1
                ts = list(S.targets)
            for i, t in enumerate(ts):
                wait = due + i / float(len(ts)) - time.monotonic()
                if wait > 0:
                    time.sleep(wait)
                with S.lock:
                    if t in S.targets and not S.paused:
                        t.send()
        due += 1.0
        late = time.monotonic() - due
        if late > 2.0:              # we were held up: carry on from now, never send a burst
            due = time.monotonic()
            late = 0
        time.sleep(max(0.0, -late))


# ---------------------------------------------------------------------------
# the background worker: everything slow, a little at a time
# ---------------------------------------------------------------------------
def steam_probe(name, url):
    t0 = time.time()
    try:
        req = Request(url, headers={"User-Agent": "Mozilla/5.0"})
        r = urlopen(req, timeout=6)
        body = r.read(4096).decode("utf-8", "ignore").lower()
        ms = int((time.time() - t0) * 1000)
        title = re.search(r"<title>(.*?)</title>", body, re.S)
        title = title.group(1) if title else ""
        if re.search(r"access denied|blocked|forbidden|filtered", title):
            return {"name": name, "state": "filtered", "code": r.status, "ms": ms}
        return {"name": name, "state": "ok", "code": r.status, "ms": ms}
    except Exception as e:
        ms = int((time.time() - t0) * 1000)
        code = getattr(e, "code", 0)
        if code == 403:
            return {"name": name, "state": "forbidden", "code": 403, "ms": ms}
        if code:
            return {"name": name, "state": "error", "code": code, "ms": ms}
        return {"name": name, "state": "unreachable", "code": 0, "ms": -1}


def mac_link():
    """What are we physically connected with, on a Mac."""
    info = {"type": "", "name": "", "speed": "", "signal": -1, "band": ""}
    dev = ""
    out = run(["route", "-n", "get", "default"], 4)
    m = re.search(r"interface:\s*(\S+)", out)
    if m:
        dev = m.group(1)
    info["name"] = dev
    ports = run(["networksetup", "-listallhardwareports"], 5)
    kind = ""
    blocks = ports.split("Hardware Port:")
    for b in blocks:
        if "Device: " + dev in b:
            kind = b.strip().splitlines()[0].strip()
            break
    info["name"] = kind or dev
    if "wi-fi" in kind.lower() or "airport" in kind.lower():
        info["type"] = "Wi-Fi"
        air = run(["/System/Library/PrivateFrameworks/Apple80211.framework/Versions/Current/Resources/airport", "-I"], 4)
        r = re.search(r"agrCtlRSSI:\s*(-?\d+)", air)
        if r:
            rssi = int(r.group(1))
            info["signal"] = max(0, min(100, int(2 * (rssi + 100))))
        ch = re.search(r"channel:\s*(\d+)", air)
        if ch:
            info["band"] = "5 GHz" if int(ch.group(1)) > 14 else "2.4 GHz"
    elif kind:
        info["type"] = "Cable"
    if dev:
        sp = run(["ifconfig", dev], 4)
        m = re.search(r"media:.*?\((\d+baseT?[^,)]*)", sp)
        if m:
            info["speed"] = m.group(1)
    return info


# Which adapter the internet actually goes through, and the real one under it
# when that is a VPN. PowerShell is slow to start, so this runs every couple
# of minutes; the Wi-Fi signal is read every time, from netsh, which is quick.
WINLINK_PS = r"""
$ErrorActionPreference = 'SilentlyContinue'
$hop = (Find-NetRoute -RemoteIPAddress 1.1.1.1 | Where-Object InterfaceIndex | Select-Object -First 1).InterfaceIndex
$up = Get-NetAdapter | Where-Object Status -eq 'Up'
$use = $up | Where-Object ifIndex -eq $hop | Select-Object -First 1
$phys = $up | Where-Object { $_.PhysicalMediaType -match '802' -and (Get-NetRoute -InterfaceIndex $_.ifIndex -DestinationPrefix '0.0.0.0/0') } |
  Sort-Object { (Get-NetRoute -InterfaceIndex $_.ifIndex -DestinationPrefix '0.0.0.0/0' | Select-Object -First 1).RouteMetric } | Select-Object -First 1
foreach ($a in @($use, $phys)) { if ($a) { '{0}|{1}|{2}' -f $a.InterfaceDescription, $a.LinkSpeed, $a.PhysicalMediaType } else { '-' } }
"""
VPN_NAMES = re.compile(r"tap-windows|wintun|wireguard|openvpn|tailscale|zerotier|vpn|anyconnect|fortinet|"
                       r"nordlynx|proton|mullvad|expressvpn|surfshark|\btun\b", re.I)
_WINLINK = {"at": 0.0, "phys": None, "vpn": "", "busy": False}
VPN_BRANDS = [("openvpn", "OpenVPN"), ("wireguard", "WireGuard"), ("tailscale", "Tailscale"), ("zerotier", "ZeroTier"),
              ("nordlynx", "NordVPN"), ("nordvpn", "NordVPN"), ("proton", "Proton VPN"), ("mullvad", "Mullvad"),
              ("expressvpn", "ExpressVPN"), ("surfshark", "Surfshark"), ("anyconnect", "Cisco AnyConnect"),
              ("fortinet", "FortiClient"), ("wintun", "a VPN"), ("tap-windows", "a VPN")]


def vpn_brand(desc):
    """'TAP-Windows Adapter V9 for OpenVPN Connect' -> 'OpenVPN'"""
    d = desc.lower()
    for key, name in VPN_BRANDS:
        if key in d:
            return name
    return "a VPN"


def _win_adapters():
    out = run(["powershell", "-NoProfile", "-NonInteractive", "-Command", WINLINK_PS], 20)
    rows = []
    for line in out.splitlines()[:2]:
        p = line.strip().split("|")
        rows.append({"desc": p[0].strip(), "speed": p[1].strip(), "media": p[2].strip()} if len(p) == 3 else None)
    while len(rows) < 2:
        rows.append(None)
    use, phys = rows
    vpn = ""
    if use and (use["media"].lower() == "unspecified" or VPN_NAMES.search(use["desc"])):
        vpn = use["desc"]
    elif use:
        phys = use
    _WINLINK.update(at=time.time(), phys=phys, vpn=vpn_brand(vpn) if vpn else "", busy=False)


def win_link():
    if not _WINLINK["at"]:
        _win_adapters()                    # the first time, wait for it
    elif time.time() - _WINLINK["at"] > 120 and not _WINLINK["busy"]:
        _WINLINK["busy"] = True            # after that, never hold up the engine for it
        threading.Thread(target=_win_adapters, daemon=True).start()
    phys = _WINLINK["phys"] or {}
    media = phys.get("media", "").lower()
    wifi = "802.11" in media or "wireless" in media
    info = {"type": "Wi-Fi" if wifi else ("Cable" if phys else ""), "name": phys.get("desc", ""),
            "speed": phys.get("speed", ""), "signal": -1, "band": "", "ssid": "", "vpn": _WINLINK["vpn"]}
    if wifi or not phys:
        out = run(["netsh", "wlan", "show", "interfaces"], 5)
        if "SSID" in out:
            info["type"] = "Wi-Fi"
            m = re.search(r"Signal\s*:\s*(\d+)%", out)
            if m:
                info["signal"] = int(m.group(1))
            m = re.search(r"^\s*SSID\s*:\s*(.+)$", out, re.M)
            if m:
                info["ssid"] = m.group(1).strip()
            m = re.search(r"Band\s*:\s*([\d.]+\s*GHz)", out)
            ch = re.search(r"Channel\s*:\s*(\d+)", out)
            if m:
                info["band"] = m.group(1)
            elif ch:
                info["band"] = "5 GHz" if int(ch.group(1)) > 14 else "2.4 GHz"
            if not info["speed"]:
                m = re.search(r"Receive rate \(Mbps\)\s*:\s*([\d.]+)", out)
                if m:
                    info["speed"] = m.group(1) + " Mbps"
        elif not phys:
            info["type"] = "Cable"
    return info


def linux_link():
    info = {"type": "Cable", "name": "", "speed": "", "signal": -1, "band": ""}
    out = run(["ip", "route", "get", "1.1.1.1"], 4)
    m = re.search(r"dev\s+(\S+)", out)
    if m:
        info["name"] = m.group(1)
        if info["name"].startswith("wl"):
            info["type"] = "Wi-Fi"
    return info


def rig_checks():
    """Read-only health checks. Nothing here changes a single setting."""
    out = []
    # free space
    try:
        root = "C:\\" if IS_WIN else "/"
        total, used, free = shutil.disk_usage(root)
        pct = int(free * 100 / total)
        state = "bad" if pct < 10 else ("warn" if pct < 15 else "ok")
        out.append({
            "name": "Free space on " + root, "state": state,
            "value": "%d GB free, %d percent" % (free // (1024 ** 3), pct),
            "why": "A nearly full drive slows down writes, and the system uses the drive constantly while a game runs.",
            "fix": ["1. Delete what you are not using, or move large files to another drive.",
                    "2. In Steam: Steam - Settings - Storage lists every installed game by size. Your saves stay in the cloud.",
                    "3. Empty the Recycle Bin." if IS_WIN else "3. Empty the Trash.",
                    "",
                    "Aim to keep at least 15 percent free. SSDs slow down noticeably when they get close to full."]})
    except Exception:
        pass

    if IS_MAC:
        # memory
        try:
            sp = run(["system_profiler", "SPMemoryDataType"], 12)
            speed = re.search(r"Speed:\s*(\d+)\s*MHz", sp)
            typ = re.search(r"Type:\s*(\S+)", sp)
            size = run(["sysctl", "-n", "hw.memsize"], 4).strip()
            gb = int(int(size) / (1024 ** 3)) if size.isdigit() else 0
            if speed:
                val = "%s MHz %s, %d GB" % (speed.group(1), typ.group(1) if typ else "", gb)
            else:
                val = "%d GB unified memory" % gb
            out.append({
                "name": "Memory", "state": "ok", "value": val,
                "why": "On Apple silicon the memory runs at its designed speed and cannot be misconfigured, so the "
                       "slow-RAM problem that plagues PC builds does not apply here. Nothing to do.",
                "fix": []})
        except Exception:
            pass
        # power
        try:
            pm = run(["pmset", "-g"], 5)
            low = "lowpowermode" in pm and re.search(r"lowpowermode\s+1", pm)
            state = "warn" if low else "ok"
            out.append({
                "name": "Power mode", "state": state,
                "value": "Low Power Mode on" if low else "Normal",
                "why": "Low Power Mode caps the CPU and GPU to save battery. It is the single easiest cause of stutter to miss.",
                "fix": ["1. Open System Settings.", "2. Go to Battery.",
                        "3. Set Low Power Mode to Never, or to Only on Battery.",
                        "", "Also plug the Mac in. On battery it throttles no matter what the setting says."]})
        except Exception:
            pass
        # overlays
        try:
            ps = run(["ps", "-Ao", "comm"], 6)
            watch = {"Discord": "Discord", "OBS": "OBS", "Steam": "Steam",
                     "Zoom": "zoom.us", "Dropbox": "Dropbox", "Backblaze": "backblaze"}
            found = [k for k, v in watch.items() if v.lower() in ps.lower()]
            state = "warn" if len(found) >= 3 else "ok"
            out.append({
                "name": "Background apps", "state": state,
                "value": ", ".join(found) if found else "none detected",
                "why": "Overlays and sync clients hook into your games or steal disk and network bandwidth "
                       "while you play. One is fine. Several together cause frame hitching.",
                "fix": ["Discord: Settings - Game Overlay - turn the in-game overlay off.",
                        "Steam: Steam - Settings - In Game - untick the overlay.",
                        "Dropbox, Backblaze and similar: pause syncing while you play.",
                        "", "Keep one overlay if you want an FPS counter. Running four at once is the problem."]})
        except Exception:
            pass
        # gpu
        try:
            gp = run(["system_profiler", "SPDisplaysDataType"], 12)
            m = re.search(r"Chipset Model:\s*(.+)", gp)
            if m:
                out.append({
                    "name": "Graphics", "state": "ok", "value": m.group(1).strip(),
                    "why": "On a Mac the graphics driver ships with the operating system, so there is no separate "
                           "driver to update or roll back.",
                    "fix": ["Keep macOS up to date and the graphics stack comes with it.",
                            "", "After any macOS update, games rebuild their shader caches, so the first "
                            "20 to 30 minutes in each game will stutter. That is expected."]})
        except Exception:
            pass
    elif IS_WIN:
        for check in (win_memory, win_apps, win_power, win_shaders):
            try:
                c = check()
                if c:
                    out.append(c)
            except Exception:
                pass
        # free space last, as the sidebar lists it
        out.sort(key=lambda c: c["name"].startswith("Free space"))
    return out


def win_memory():
    """Each stick's rated speed against the speed it runs at, and how many there are."""
    js = run(["powershell", "-NoProfile", "-Command",
              "Get-CimInstance Win32_PhysicalMemory | Select-Object Speed,ConfiguredClockSpeed,Capacity | ConvertTo-Json -Compress"], 15)
    sticks = json.loads(js) if js.strip() else []
    if isinstance(sticks, dict):
        sticks = [sticks]
    if not sticks:
        return None
    rated = max(int(x.get("Speed") or 0) for x in sticks)
    runs = min(int(x.get("ConfiguredClockSpeed") or 0) for x in sticks) or rated
    gb = int(round(sum(int(x.get("Capacity") or 0) for x in sticks) / 1024 ** 3))
    slow = bool(rated) and runs < rated * 0.95
    one = len(sticks) == 1
    val = "%d MT/s%s, %d %s, %d GB" % (runs, (" of %d rated" % rated) if slow else "", len(sticks),
                                         "stick" if one else "sticks", gb)
    single = "One stick runs on a single channel. A second, matching stick doubles how fast the processor can reach memory."
    fix = []
    if slow:
        fix += ["1. Restart into your BIOS: press Delete or F2 while the PC starts.",
                "2. Find XMP (Intel) or EXPO (AMD), often on the first page or under Overclocking.",
                "3. Turn it on, pick the first profile, save and restart."]
    if one:
        fix += (["", single] if fix else [single])
    if slow:
        why = ("Your memory runs below the speed it reports it can do. Most kits only reach their rated speed "
               "once a profile is turned on in the BIOS, and slow memory is a common cause of stutter.")
    elif one:
        why = ("Your memory runs on one channel, which halves how fast the processor can reach it. Games that "
               "stream a lot of data stutter more.")
    else:
        why = ("Your memory runs at the speed it reports. If the box it came in says faster, that speed is a "
               "profile (XMP or EXPO) Windows cannot see; it is turned on in the BIOS.")
    return {"name": "Memory speed", "state": "warn" if slow or one else "ok", "value": val, "why": why, "fix": fix}


# overlays hook into every frame; sync apps take disk and line while you play
WIN_APPS = [("Discord", ("discord.exe",)), ("OBS", ("obs64.exe", "obs32.exe")), ("Steam overlay", ("gameoverlayui.exe", "gameoverlayui64.exe")),
            ("NVIDIA overlay", ("nvidia overlay.exe",)), ("Xbox Game Bar", ("gamebar.exe",)),
            ("MSI Afterburner", ("msiafterburner.exe",)), ("RivaTuner", ("rtss.exe",)),
            ("Overwolf", ("overwolf.exe",)), ("Medal", ("medal.exe",)), ("AMD Adrenalin", ("radeonsoftware.exe",)),
            ("OneDrive", ("onedrive.exe",)), ("Dropbox", ("dropbox.exe",)), ("Google Drive", ("googledrivefs.exe",)),
            ("Backblaze", ("bztray.exe", "bzbui.exe"))]


def win_apps():
    names = {ln.split(",")[0].strip('"').lower() for ln in run(["tasklist", "/fo", "csv", "/nh"], 10).splitlines() if ln}
    if not names:
        return None
    found = [n for n, exes in WIN_APPS if any(e in names for e in exes)]
    return {"name": "Background apps", "state": "warn" if len(found) >= 3 else "ok",
            "value": ", ".join(found) if found else "none running",
            "why": "Overlays and sync apps hook into your games or take disk and line while you play. One is fine. "
                   "Several together cause frame hitching.",
            "fix": ["Discord: Settings - Game Overlay - turn the in-game overlay off.",
                    "Steam: Steam - Settings - In Game - untick the overlay.",
                    "Xbox Game Bar: Windows Settings - Gaming - Xbox Game Bar - off.",
                    "NVIDIA: the NVIDIA app - Settings - turn the overlay off.",
                    "OneDrive, Dropbox and the like: pause syncing while you play.",
                    "", "Keep one overlay if you want an FPS counter. Running several at once is the problem."]
                   if len(found) >= 3 else []}


POWER_SAVER = "a1841308-3541-4fab-bc81-f71556f20b4a"
POWER_MODES = {"961cc777-2547-4f9d-8174-7d86181b8a7a": "Best power efficiency",
               "ded574b5-45a0-4f42-8737-46345c09c238": "Best performance"}


def win_power():
    """The power plan, Windows 11's power mode, and whether it is on battery."""
    import ctypes
    import uuid
    pp, pr = ctypes.c_void_p(), ctypes.windll.powrprof
    if pr.PowerGetActiveScheme(None, ctypes.byref(pp)) or not pp.value:
        return None
    plan = str(uuid.UUID(bytes_le=ctypes.string_at(pp.value, 16)))
    ctypes.windll.kernel32.LocalFree(pp)
    m = re.search(r"\(([^)]+)\)\s*$", run(["powercfg", "/getactivescheme"], 5).strip())
    name = m.group(1) if m else ("Power saver" if plan == POWER_SAVER else "Custom plan")
    g = (ctypes.c_ubyte * 16)()
    mode = ""
    try:
        if not pr.PowerGetActualOverlayScheme(ctypes.byref(g)):
            mode = POWER_MODES.get(str(uuid.UUID(bytes_le=bytes(g))), "Balanced")
    except Exception:
        pass
    mains = on_mains()
    saver, frugal = plan == POWER_SAVER, mode == "Best power efficiency"
    state = "bad" if saver else "warn" if frugal or not mains else "ok"
    val = ", ".join(x for x in (name, mode, "" if mains else "on battery") if x)
    fix = [] if state == "ok" else ["1. Open Windows Settings - System - Power & battery.",
                                    "2. Set Power mode to Best performance, or at least Balanced.",
                                    "3. Plug the laptop in while you play."]
    if saver:
        fix += ["", "Your plan is Power saver: Control Panel - Power Options - pick Balanced or High performance."]
    return {"name": "Power plan", "state": state, "value": val,
            "why": "Power saving caps the processor and the graphics card, the easiest cause of stutter to miss. "
                   "On battery a laptop holds back whatever the setting says.",
            "fix": fix}


def win_shaders():
    """Whether the graphics driver keeps compiled shaders on disk, and how much."""
    home = os.path.join(os.path.expanduser("~"), "AppData")     # the drivers' folders, wherever Nitpick keeps its own
    la, low = os.path.join(home, "Local"), os.path.join(home, "LocalLow")
    spots = [("NVIDIA", [os.path.join(la, "NVIDIA", d) for d in ("DXCache", "GLCache")]),
             ("AMD", [os.path.join(la, "AMD", d) for d in ("DxCache", "DxcCache", "GLCache", "VkCache")]),
             ("Intel", [os.path.join(low, "Intel", "ShaderCache")]),
             ("DirectX", [os.path.join(la, "D3DSCache")])]
    t0, have = time.time(), []
    for who, dirs in spots:
        size = 0
        for d in dirs:
            if not os.path.isdir(d):
                continue
            for base, _, files in os.walk(d):
                for f in files:
                    try:
                        size += os.path.getsize(os.path.join(base, f))
                    except OSError:
                        pass
                if time.time() - t0 > 5:
                    break
        if size:
            have.append((who, size))
    if have:
        val = ", ".join("%s %s" % (w, ("%.1f GB" % (n / 1024 ** 3)) if n >= 1024 ** 3 else "%d MB" % max(1, n // 1024 ** 2))
                        for w, n in have)
        return {"name": "Shader cache", "state": "ok", "value": val,
                "why": "Games build their shaders the first time you play, and that stutters. The cache keeps them on "
                       "disk, so it happens once. After a driver update it starts again, so the first match stutters; "
                       "that is normal.",
                "fix": []}
    return {"name": "Shader cache", "state": "warn", "value": "none found",
            "why": "No shader cache was found on this PC, so games may build their shaders again every time they "
                   "start, and stutter while they do.",
            "fix": ["NVIDIA: NVIDIA Control Panel - Manage 3D Settings - Shader Cache Size - Driver Default.",
                    "AMD: AMD Software - Gaming - Graphics - Shader Cache - On.",
                    "Keep about 10 GB free on the drive Windows is on, so the cache has room."]}


def worker():
    tick = 0
    while True:
        tick += 1
        try:
            # Last 24 Hours to disk, once a minute
            if tick % 60 == 30:
                save_hourly()

            # link, every 20s
            if tick % 20 == 1:
                if IS_MAC:
                    S.link = mac_link()
                elif IS_WIN:
                    S.link = win_link()
                else:
                    S.link = linux_link()

            # dns, every 5s
            if tick % 5 == 2:
                try:
                    ips = sorted({ai[4][0] for ai in socket.getaddrinfo(S.dns["host"], None, socket.AF_INET)})
                except Exception:
                    ips = []
                if ips:
                    if S.dns["current"] and set(ips) != set(S.dns["current"]):
                        S.event("DNS answer changed for %s" % S.dns["host"], "info")
                    S.dns["current"] = ips
                    for ip in ips:
                        if ip not in S.seen_ips:
                            S.seen_ips[ip] = True
                            if len(S.seen_ips) > 1:
                                S.event("New Steam IP seen: %s" % ip, "info")
                    hosts = [t.cfg["host"] for t in S.targets]
                    S.dns["seen"] = [{"ip": ip, "monitored": ip in hosts} for ip in S.seen_ips]
                elif S.dns["current"]:
                    S.event("DNS lookup failed for %s" % S.dns["host"], "bad")

            # resolver race, every 30s
            if tick % 30 == 5:
                rows, answers = [], []
                for name, server in RESOLVERS:
                    if server is None:
                        t0 = time.time()
                        try:
                            ips = sorted({ai[4][0] for ai in socket.getaddrinfo(S.dns["host"], None, socket.AF_INET)})
                            ms = int((time.time() - t0) * 1000)
                        except Exception:
                            ms, ips = -1, []
                    else:
                        ms, ips = dns_query(S.dns["host"], server)
                    ok = bool(ips)
                    if ok:
                        answers.append(frozenset(ips))
                    rows.append({"name": name, "server": server or "", "ok": ok,
                                 "ms": ms, "ips": ", ".join(ips) if ips else "-"})
                S.dns_race = {"rows": rows, "disagree": len(set(answers)) > 1}

            # steam access, every 60s
            if tick % 60 == 9:
                rows = [
                    steam_probe("Steam Store", "https://store.steampowered.com/"),
                    steam_probe("Steam API", "https://api.steampowered.com/ISteamWebAPIUtil/GetServerInfo/v1/"),
                    steam_probe("Community", "https://steamcommunity.com/"),
                    steam_probe("Steam CDN", "https://cdn.cloudflare.steamstatic.com/"),
                ]
                bad = [r for r in rows if r["state"] != "ok"]
                if not bad:
                    verdict = "Every Steam service answered normally."
                elif all(r["state"] in ("forbidden", "filtered") for r in bad):
                    verdict = "Steam is reachable but something is refusing the connection - that is a filter, not a fault on your line."
                else:
                    verdict = "Some Steam services did not answer at all. That is a routing problem between you and Steam."
                S.blocks = {"rows": rows, "verdict": verdict}

            # the router at once, then resolver and ISP edge
            if tick == 1:
                S.netinfo["gateway"] = default_gateway()
                fill_dyn()
            if tick == 4:
                scan_netinfo()
                fill_dyn()

            # relays, on demand and once at startup
            if S.cmd["relayscan"] or tick == 12:
                S.cmd["relayscan"] = 0
                scan_relays()
                fill_dyn()

            # rig, on demand and every 5 minutes
            if S.cmd["rig"] or tick % 300 == 15:
                S.cmd["rig"] = 0
                S.rig = {"updated": datetime.now().strftime("%H:%M:%S"), "checks": rig_checks()}

            # the world's game services, on demand
            if S.cmd["world"] and not S.world.get("busy"):
                S.cmd["world"] = 0
                threading.Thread(target=scan_world, daemon=True).start()

            # connections, on demand
            if S.cmd["conns"]:
                S.cmd["conns"] = 0
                scan_conns()

            # live path, continuously once started
            if S.cmd["path"] == "stop":
                S.cmd["path"] = ""
                S.path = {"host": "", "status": "idle", "hops": []}
            elif S.cmd["path"]:
                host = S.cmd["path"]
                S.cmd["path"] = ""
                threading.Thread(target=discover_path, args=(host,), daemon=True).start()
            if S.path.get("status") == "live":
                ping_hops()

            if S.cmd["mtu"]:
                host = S.cmd["mtu"]
                S.cmd["mtu"] = ""
                threading.Thread(target=find_mtu, args=(host,), daemon=True).start()
        except Exception:
            pass
        time.sleep(1)


def scan_relays():
    S.relays["status"] = "scanning"
    try:
        req = Request("https://api.steampowered.com/ISteamApps/GetSDRConfig/v1?appid=730",
                      headers={"User-Agent": "Mozilla/5.0"})
        cfg = json.loads(urlopen(req, timeout=12).read().decode())
        pops = cfg.get("pops", {})
        items = []
        for code, p in pops.items():
            addrs = p.get("relays") or []
            if addrs:
                items.append({"code": code, "desc": p.get("desc", code), "ip": addrs[0].get("ipv4", "")})
        S.relays["total"] = len(items)
        best = []
        for i, it in enumerate(items):
            S.relays["scanned"] = i + 1
            ms = ping_once(it["ip"], 1500)
            best.append({"code": it["code"], "desc": it["desc"], "ip": it["ip"], "ms": ms})
        best = [b for b in best if b["ms"] >= 0] + [b for b in best if b["ms"] < 0]
        best.sort(key=lambda b: b["ms"] if b["ms"] >= 0 else 99999)
        S.relays_all = best
        S.relays = {"status": "done", "scanned": len(items), "total": len(items),
                    "updated": datetime.now().strftime("%H:%M:%S"), "best": best[:12]}
    except Exception:
        S.relays = {"status": "done", "scanned": 0, "total": 0,
                    "updated": datetime.now().strftime("%H:%M:%S"), "best": []}


# The big game services, each by an address its own client talks to. Measured
# from here: does it answer, and how long does a connection take.
WORLD = [
    ("Steam", "Valve", "api.steampowered.com"),
    ("Steam Store", "Valve", "store.steampowered.com"),
    ("Steam Community", "Valve", "steamcommunity.com"),
    ("Epic Games", "Epic", "account-public-service-prod.ol.epicgames.com"),
    ("Fortnite", "Epic", "fortnite-public-service-prod11.ol.epicgames.com"),
    ("Riot", "Riot", "auth.riotgames.com"),
    ("Valorant", "Riot", "clientconfig.rpg.riotgames.com"),
    ("Battle.net Americas", "Blizzard", "us.actual.battle.net:1119"),
    ("Battle.net Europe", "Blizzard", "eu.actual.battle.net:1119"),
    ("Battle.net Asia", "Blizzard", "kr.actual.battle.net:1119"),
    ("Xbox Network", "Microsoft", "title.mgt.xboxlive.com"),
    ("PlayStation Network", "Sony", "auth.api.sonyentertainmentnetwork.com"),
    ("EA", "EA", "signin.ea.com"),
    ("Ubisoft Connect", "Ubisoft", "public-ubiservices.ubi.com"),
    ("Rockstar", "Rockstar", "prod.ros.rockstargames.com"),
    ("Minecraft", "Mojang", "sessionserver.mojang.com"),
    ("Roblox", "Roblox", "gamejoin.roblox.com"),
    ("PUBG", "Krafton", "api.pubg.com"),
    ("Call of Duty", "Activision", "my.callofduty.com"),
    ("Discord", "Discord", "gateway.discord.gg"),
]


def scan_world():
    """Three connections to each, all at once; the middle time is its time."""
    S.world["busy"] = True
    rows = [None] * len(WORLD)

    def one(i, name, who, host):
        host, _, port = host.partition(":")            # Battle.net answers on its own port
        ip = resolve(host)
        times = []
        for _ in range(3):
            ms, how = tcp_detail(host, int(port or 443), 3000, ip) if ip else (-1, "name")
            times.append(ms)
        good = sorted(t for t in times if t >= 0)
        rows[i] = {"name": name, "who": who, "host": host,
                   "ms": good[len(good) // 2] if good else -1,
                   "lost": len(times) - len(good), "state": "ok" if good else ("name" if not ip else "down")}
    ths = [threading.Thread(target=one, args=(i,) + w, daemon=True) for i, w in enumerate(WORLD)]
    for t in ths:
        t.start()
    for t in ths:
        t.join(15)
    S.world = {"updated": datetime.now().strftime("%H:%M:%S"), "busy": False,
               "rows": [r for r in rows if r], "relays": S.relays_all}


# What a program is called, who an address belongs to, and what a port is for.
# Everything the user sees on the connections screen comes from these three.
PROGRAMS = {
    "steam": "Steam", "steamwebhelper": "Steam", "steamservice": "Steam",
    "gameoverlayui": "Steam", "steamerrorreporter": "Steam",
    "discord": "Discord", "discordptb": "Discord", "discordcanary": "Discord",
    "epicgameslauncher": "Epic Games", "epicwebhelper": "Epic Games",
    "battle.net": "Battle.net", "agent": "Battle.net",
    "riotclientservices": "Riot Games", "riotclientux": "Riot Games",
    "eadesktop": "EA app", "origin": "EA app", "ubisoftconnect": "Ubisoft Connect",
    "upc": "Ubisoft Connect", "gog galaxy": "GOG Galaxy", "galaxyclient": "GOG Galaxy",
    "nvcontainer": "your graphics driver", "nvidia share": "GeForce Experience",
    "radeonsoftware": "your graphics driver", "amddvr": "your graphics driver",
    "obs64": "OBS", "obs32": "OBS", "spotify": "Spotify",
}
# these are the machine itself or a web browser, not a game
SYSTEM = {
    "svchost", "system", "services", "lsass", "wininit", "smss", "csrss", "spoolsv",
    "searchapp", "searchhost", "searchindexer", "explorer", "taskhostw", "sihost",
    "runtimebroker", "backgroundtaskhost", "onedrive", "wuauclt", "usoclient",
    "trustedinstaller", "msmpeng", "securityhealthservice", "widgets", "widgetservice",
    "phoneexperiencehost", "startmenuexperiencehost", "shellexperiencehost",
    "dllhost", "conhost", "ctfmon", "wermgr", "compattelrunner", "officeclicktorun",
    "chrome", "msedge", "firefox", "opera", "brave", "vivaldi", "iexplore",
    "msedgewebview2", "nitpick", "python", "pythonw",
}
SYSTEM_LABEL = {
    "svchost": "Windows", "system": "Windows", "services": "Windows",
    "searchapp": "Windows search", "searchhost": "Windows search",
    "explorer": "Windows", "onedrive": "OneDrive", "wuauclt": "Windows Update",
    "usoclient": "Windows Update", "msmpeng": "Windows Defender",
    "chrome": "Chrome", "msedge": "Edge", "firefox": "Firefox", "opera": "Opera",
    "brave": "Brave", "vivaldi": "Vivaldi", "nitpick": "Nitpick",
}
# who an address belongs to, matched on the name it answers to
OWNERS = [
    ("steamserver.net", "Steam"), ("steampowered.com", "Steam"),
    ("steamcommunity.com", "Steam"), ("valve.net", "Steam"), ("valvesoftware", "Steam"),
    ("discord", "Discord"), ("discordapp", "Discord"),
    ("epicgames", "Epic Games"), ("unrealengine", "Epic Games"),
    ("riotgames", "Riot Games"), ("blizzard", "Battle.net"), ("battle.net", "Battle.net"),
    ("ea.com", "EA"), ("ubisoft", "Ubisoft"), ("gog.com", "GOG"),
    ("cloudflare", "Cloudflare, who host a lot of the internet"),
    ("amazonaws", "Amazon's servers, who host a lot of games"),
    ("akamai", "Akamai, who deliver game downloads"),
    ("azure", "Microsoft"), ("microsoft", "Microsoft"), ("windowsupdate", "Windows Update"),
    ("msedge.net", "Microsoft"), ("1e100.net", "Google"), ("google", "Google"),
    ("googlevideo", "YouTube"), ("youtube", "YouTube"),
    ("nvidia", "NVIDIA"), ("spotify", "Spotify"), ("apple", "Apple"),
    ("fastly", "Fastly, who deliver game downloads"),
    ("digitalocean", "a hosting company"), ("hetzner", "a hosting company"),
    ("ovh", "a hosting company"), ("linode", "a hosting company"),
]
# what a port is for, in words. ranges first, then exact numbers
PORT_RANGES = [
    (27014, 27050, "a Steam game connection"),
    (27060, 27075, "a Steam download"),
    (3478, 3481, "a voice or matchmaking connection"),
    (7000, 9000, "a game connection"),
    (30000, 45000, "a game connection"),
]
PORTS = {
    443: "a secure web connection", 80: "an ordinary web connection",
    53: "a name lookup", 123: "a clock check", 993: "email", 465: "email",
    22: "a remote login", 1935: "a video stream", 8080: "a web connection",
    5222: "a chat connection", 6667: "a chat connection",
}


def port_means(n):
    if n in PORTS:
        return PORTS[n]
    for lo, hi, what in PORT_RANGES:
        if lo <= n <= hi:
            return what
    return "a game or app connection"


# the launchers, stores and voice chat games run beside
SERVICES = {"Steam", "Discord", "Epic Games", "Battle.net", "Riot Games", "EA app", "Ubisoft Connect", "GOG Galaxy"}


def program_kind(image, name):
    """A game, a game service, or anything else on the PC."""
    exe = (image or "").strip().lower()
    if exe in GAME_EXES or exe.endswith("-win64-shipping.exe"):
        return "game"
    return "service" if name in SERVICES else "other"


def program_name(image):
    """steam.exe -> Steam. Unknown ones keep their own name, tidied up."""
    base = re.sub(r"\.exe$", "", (image or "").strip(), flags=re.I).lower()
    if not base:
        return "", False
    if (image or "").strip().lower() in GAME_EXES:
        return GAME_EXES[image.strip().lower()], False
    if base in PROGRAMS:
        return PROGRAMS[base], False
    if base in SYSTEM:
        return SYSTEM_LABEL.get(base, image.rsplit(".", 1)[0]), True
    return image.rsplit(".", 1)[0], False


OWNER_CACHE = {}


def _lookup(ip):
    name = ""
    try:
        socket.setdefaulttimeout(1.5)
        name = socket.gethostbyaddr(ip)[0].lower()
    except Exception:
        pass
    who = ""
    for needle, label in OWNERS:
        if needle in name:
            who = label
            break
    if not who and ip in (S.dns.get("seen") or []):
        who = "Steam"
    OWNER_CACHE[ip] = (who, name)


def resolve_owners(ips):
    """Ask who each address belongs to, all at once. Cached between scans."""
    todo = [ip for ip in dict.fromkeys(ips) if ip not in OWNER_CACHE]
    for i in range(0, len(todo), 16):
        batch = [threading.Thread(target=_lookup, args=(ip,), daemon=True)
                 for ip in todo[i:i + 16]]
        for t in batch:
            t.start()
        for t in batch:
            t.join(2.0)
    for ip in todo:
        OWNER_CACHE.setdefault(ip, ("", ""))


def owner_of(ip):
    return OWNER_CACHE.get(ip, ("", ""))


def pid_names():
    """pid -> program image name, from the system's own list."""
    out = {}
    try:
        if IS_WIN:
            for line in run(["tasklist", "/fo", "csv", "/nh"], 10).splitlines():
                parts = [x.strip('"') for x in line.split('","')]
                if len(parts) >= 2:
                    out[parts[1].strip('"')] = parts[0].strip('"')
    except Exception:
        pass
    return out


def scan_conns():
    rows = []
    udp = []
    try:
        if IS_WIN:
            names = pid_names()
            out = run(["netstat", "-ano"], 10)
            for line in out.splitlines():
                p = line.split()
                if len(p) >= 5 and p[0] == "TCP" and ":" in p[2]:
                    ip, _, port = p[2].rpartition(":")
                    if ip.startswith(("127.", "0.0", "[", "169.254.")) or p[4] == "0":
                        continue                       # pid 0: a connection already closed, owned by nothing
                    image = names.get(p[4], "")
                    who, system = program_name(image)
                    rows.append({"app": who, "system": system, "kind": program_kind(image, who), "pid": p[4],
                                 "ip": ip, "port": int(port or 0)})
        else:
            out = run(["lsof", "-i", "-n", "-P", "+c", "0"], 12)
            for line in out.splitlines():
                m = re.search(r"^(\S+)\s+\d+.*?(TCP|UDP)\s+\S*?->([\d.]+):(\d+)", line)
                if m and m.group(2) == "TCP":
                    who, system = program_name(m.group(1))
                    rows.append({"app": who, "system": system, "kind": program_kind(m.group(1), who), "pid": "",
                                 "ip": m.group(3), "port": int(m.group(4))})
                elif "UDP" in line:
                    u = re.search(r":(\d+)", line)
                    if u:
                        udp.append(u.group(1))
    except Exception:
        pass

    resolve_owners([r["ip"] for r in rows][:80])
    seen, uniq = set(), []
    for r in rows:
        k = (r["ip"], r["port"])
        if k in seen:
            continue
        seen.add(k)
        who, host = owner_of(r["ip"])
        r["who"] = who
        r["host"] = host
        r["what"] = port_means(r["port"])
        if not r["app"]:
            r["app"] = "a program that has since closed"
            r["unknown"] = True
        uniq.append(r)
        if len(uniq) >= 60:
            break
    games = sum(1 for r in uniq if r.get("kind") in ("game", "service"))
    S.conns = {"updated": datetime.now().strftime("%H:%M:%S"), "rows": uniq,
               "udp": sorted(set(udp))[:14], "games": games, "total": len(uniq)}


def default_gateway():
    """The router this machine sends traffic through."""
    try:
        if IS_WIN:
            out = run(["route", "print", "-4", "0.0.0.0"], timeout=6)
            m = re.findall(r"0\.0\.0\.0\s+0\.0\.0\.0\s+(\d+\.\d+\.\d+\.\d+)", out)
            return m[0] if m else ""
        if IS_MAC:
            m = re.search(r"gateway:\s*(\d+\.\d+\.\d+\.\d+)", run(["route", "-n", "get", "default"], timeout=6))
            return m.group(1) if m else ""
        if os.path.exists("/proc/net/route"):          # no external command needed
            with open("/proc/net/route") as f:
                for line in f.readlines()[1:]:
                    c = line.split()
                    if len(c) > 2 and c[1] == "00000000":
                        g = int(c[2], 16)
                        return "%d.%d.%d.%d" % (g & 255, (g >> 8) & 255, (g >> 16) & 255, (g >> 24) & 255)
        out = run(["ip", "route", "show", "default"], timeout=6)
        m = re.search(r"default via (\d+\.\d+\.\d+\.\d+)", out)
        if m:
            return m.group(1)
        m = re.search(r"^0\.0\.0\.0\s+(\d+\.\d+\.\d+\.\d+)", run(["route", "-n"], timeout=6), re.M)
        return m.group(1) if m else ""
    except Exception:
        return ""


def system_resolvers():
    """The DNS servers this machine was handed, most likely by the router."""
    found = []
    try:
        if IS_WIN:
            out = run(["nslookup", "127.0.0.1"], timeout=6)
            found = re.findall(r"Address:\s*(\d+\.\d+\.\d+\.\d+)", out)
        else:
            if os.path.exists("/etc/resolv.conf"):
                with open("/etc/resolv.conf") as f:
                    found = re.findall(r"^nameserver\s+(\d+\.\d+\.\d+\.\d+)", f.read(), re.M)
            if IS_MAC and not found:
                found = re.findall(r"nameserver\[\d+\] : (\d+\.\d+\.\d+\.\d+)",
                                   run(["scutil", "--dns"], timeout=6))
    except Exception:
        pass
    out = []
    for ip in found:
        if ip not in out and not ip.startswith("127."):
            out.append(ip)
    return out[:3]


def is_private(ip):
    try:
        a, b = int(ip.split(".")[0]), int(ip.split(".")[1])
    except Exception:
        return True
    return (a == 10 or a == 127 or (a == 172 and 16 <= b <= 31) or (a == 192 and b == 168)
            or (a == 169 and b == 254) or (a == 100 and 64 <= b <= 127))


def isp_gateway():
    """First hop outside the house - the ISP's own edge."""
    try:
        cmd = ["tracert", "-d", "-h", "6", "-w", "900", "1.1.1.1"] if IS_WIN else \
              ["traceroute", "-n", "-m", "6", "-w", "1", "1.1.1.1"]
        for line in run(cmd, timeout=40).splitlines():
            for ip in re.findall(r"(\d+\.\d+\.\d+\.\d+)", line):
                if not is_private(ip) and ip != "1.1.1.1":
                    return ip
    except Exception:
        pass
    return ""


def scan_netinfo():
    S.netinfo = {"gateway": default_gateway(), "resolvers": system_resolvers(),
                 "isp": isp_gateway(), "ready": True}


def fill_dyn():
    """Boxes that stand for this machine's own router or provider, or its
    closest Valve relay, learn their address here, the moment it is known."""
    found = {"gateway": S.netinfo.get("gateway"), "isp": S.netinfo.get("isp"),
             "resolver": (S.netinfo.get("resolvers") or [""])[0],
             "relay": next((r["ip"] for r in S.relays.get("best") or [] if r.get("ms", -1) >= 0), "")}
    changed = False
    with S.lock:
        for t in list(S.targets):
            d = t.cfg.get("dyn")
            if d in found and found[d] and not t.cfg["host"]:
                # an address another box already watches is never watched twice
                if any(o is not t and (o.cfg.get("host") or "").lower() == found[d].lower() for o in S.targets):
                    S.targets.remove(t)
                else:
                    t.cfg["host"] = found[d]
                    t.ip = ""
                changed = True
        if changed:
            S.save()


MAX_TTL = 24


def route_round(ip, max_ttl=MAX_TTL):
    """One look at every step to ip at once: [(ttl, router or '', ms or -1, reached)].
    Windows asks each step through the ICMP API with a short time to live;
    elsewhere it reads traceroute."""
    if IS_WIN:
        got = {}

        def one(ttl):
            ms, how, who = icmp_echo(ip, 2000, ttl=ttl)
            got[ttl] = (ttl, who if how in ("ttl", "reply") else "", ms if how in ("ttl", "reply") else -1,
                        how == "reply")

        ths = [threading.Thread(target=one, args=(t,), daemon=True) for t in range(1, max_ttl + 1)]
        for th in ths:
            th.start()
        for th in ths:
            th.join(3)
        rows = [got.get(t, (t, "", -1, False)) for t in range(1, max_ttl + 1)]
    else:
        out = run(["traceroute", "-n", "-q", "1", "-m", str(max_ttl), "-w", "2", ip], timeout=90)
        rows = []
        for line in out.splitlines():
            m = re.match(r"\s*(\d+)\s+(\S+)(?:\s+([\d.]+)\s*ms)?", line)
            if m:
                who = m.group(2) if re.match(r"\d+\.\d+\.\d+\.\d+$", m.group(2)) else ""
                ms = int(round(float(m.group(3)))) if m.group(3) else -1
                rows.append((int(m.group(1)), who, ms, who == ip))
    # everything after the first step that is the destination is the destination again
    for i, r in enumerate(rows):
        if r[3]:
            return rows[:i + 1]
    return rows


def hop_rows(rounds):
    """Several rounds folded into one row per step."""
    by = {}
    for rnd in rounds:
        for ttl, who, ms, reached in rnd:
            h = by.setdefault(ttl, {"ttl": ttl, "ip": "", "ms": [], "reached": False})
            if who and not h["ip"]:
                h["ip"] = who
            h["ms"].append(ms)
            h["reached"] = h["reached"] or reached
    out = []
    for ttl in sorted(by):
        h = by[ttl]
        good = [x for x in h["ms"] if x >= 0]
        out.append({"ttl": ttl, "ip": h["ip"] or "*", "reached": h["reached"],
                    "avg": int(sum(good) / len(good)) if good else -1,
                    "best": min(good) if good else -1,
                    "loss": int(round((len(h["ms"]) - len(good)) * 100 / max(1, len(h["ms"])))),
                    "sent": len(h["ms"]), "who": owner_of(h["ip"])[0] if h["ip"] else "",
                    "private": bool(h["ip"]) and is_private(h["ip"])})
    # a run of silent steps at the very end, past the last one that answered, is noise
    while len(out) > 1 and out[-1]["ip"] == "*" and not any(x["reached"] for x in out):
        out.pop()
    return out


def discover_path(host):
    S.path = {"host": host, "status": "discovering", "hops": []}
    hops = []
    try:
        ip = resolve(host)
        rows = hop_rows([route_round(ip)]) if ip else []
        resolve_owners([h["ip"] for h in rows if h["ip"] != "*" and not h["private"]])
        for h in rows:
            hops.append({"ttl": h["ttl"], "ip": h["ip"], "last": -1, "avg": 0, "loss": 0,
                         "sent": 0, "recv": 0, "hist": [], "who": owner_of(h["ip"])[0],
                         "private": h["private"], "reached": h["reached"]})
    except Exception as e:
        log("path %s: %s" % (host, e))
    S.path = {"host": host, "status": "live", "hops": hops}


def ping_hops():
    hops = [h for h in (S.path.get("hops") or []) if h["ip"] != "*"]
    got = {}
    ths = [threading.Thread(target=lambda h=h: got.__setitem__(id(h), ping_once(h["ip"], 2000)),
                            daemon=True) for h in hops]
    for th in ths:
        th.start()
    for th in ths:
        th.join(3)
    for h in hops:
        ms = got.get(id(h), -1)
        h["sent"] += 1
        h["last"] = ms
        if ms >= 0:
            h["recv"] += 1
            ok = [x for x in h["hist"] if x >= 0] + [ms]
            h["avg"] = int(sum(ok) / len(ok))
        h["loss"] = int(round((h["sent"] - h["recv"]) * 100 / max(1, h["sent"])))
        h["hist"] = (h["hist"] + [ms])[-40:]


def find_mtu(host):
    S.mtu = {"host": host, "status": "testing", "value": 0, "text": ""}
    lo, hi, best = 1200, 1500, 0
    ip = resolve(host) if IS_WIN else ""
    while lo <= hi:
        mid = (lo + hi) // 2
        if IS_WIN:
            ok = bool(ip) and icmp_echo(ip, 2000, size=mid, df=True)[1] == "reply"
            if ok:
                best = mid
                lo = mid + 1
            else:
                hi = mid - 1
            continue
        if IS_MAC:
            cmd = ["ping", "-c", "1", "-D", "-s", str(mid), "-W", "1200", host]
        else:
            cmd = ["ping", "-c", "1", "-M", "do", "-s", str(mid), "-W", "2", host]
        out = run(cmd, timeout=6).lower()
        ok = ("time=" in out) and ("too long" not in out) and ("fragment" not in out)
        if ok:
            best = mid
            lo = mid + 1
        else:
            hi = mid - 1
    total = best + 28 if best else 0
    if total >= 1500:
        text = "Full size packets get through. Nothing is shrinking your traffic."
    elif total > 0:
        text = ("The biggest packet that reaches this host is %d bytes, below the normal 1500. "
                "That usually means a VPN or a PPPoE connection in the path. It costs a little "
                "speed and can break some game traffic." % total)
    else:
        text = "Could not measure. The host may be ignoring the oversized pings used for this test."
    S.mtu = {"host": host, "status": "done", "value": total, "text": text}


def diagnose():
    by_group = {}
    for t in S.targets:
        by_group.setdefault(t.cfg["group"], []).append(t.status)
    for t in S.targets:
        if t.status in ("WAITING", "UNREACHABLE"):     # no say in the verdict
            by_group[t.cfg["group"]].remove(t.status)
    by_group["NEARBY"] = by_group.get("NEARBY", []) + by_group.pop("DOMESTIC", [])
    def bad(g):
        v = by_group.get(g, [])
        return bool(v) and all(s in ("DOWN", "TIMEOUT") for s in v)
    def shaky(g):
        return any(s in ("UNSTABLE", "HIGH") for s in by_group.get(g, []))
    if bad("LOCAL"):
        return {"text": "Your own router is not answering. The problem is inside your house.", "level": "bad"}
    if bad("INTERNET") and bad("STEAM"):
        return {"text": "Nothing outside your house is reachable. The line itself is down.", "level": "bad"}
    if bad("STEAM") and not bad("INTERNET"):
        return {"text": "The internet is fine but Steam is unreachable - the fault is between you and Steam.", "level": "bad"}
    if bad("INTERNET") and by_group.get("NEARBY") and not bad("NEARBY"):
        return {"text": "Servers near you answer but distant ones do not. That is the long path out, not your line.", "level": "bad"}
    # nothing above catches a dead internet on its own, and the board no longer
    # ships a nearby server to contrast it against
    if bad("INTERNET"):
        return {"text": "The landmarks out on the internet have stopped answering. Whatever is wrong is past your router.", "level": "bad"}
    if shaky("INTERNET") or shaky("STEAM"):
        return {"text": "Internet is unstable - packet loss or high latency on the way out.", "level": "warn"}
    # the board says something is wrong; the line must not say all is well
    down = [t.cfg["name"] for t in S.targets if t.status == "DOWN"]
    if len(down) == 1:
        return {"text": "%s is not answering. Everything else is." % down[0], "level": "bad"}
    if down:
        return {"text": "%d watches are not answering. The rest are fine." % len(down), "level": "bad"}
    if any(t.status in ("UNSTABLE", "HIGH", "TIMEOUT") for t in S.targets):
        return {"text": "Something is slow or dropping a few checks. The rest is fine.", "level": "warn"}
    never = [t.cfg["name"] for t in S.targets if t.status == "UNREACHABLE"]
    if never:
        return {"text": "Everything is answering, except %s, which has never answered from here - it may be blocked "
                        "where you are." % (never[0] if len(never) == 1 else "%d watches" % len(never)), "level": "ok"}
    return {"text": "Everything is answering normally.", "level": "ok"}


def windows_geo():
    """The country Windows is set to, as two lower-case letters, or nothing."""
    if not IS_WIN:
        return ""
    try:
        import ctypes
        buf = ctypes.create_unicode_buffer(16)
        if ctypes.windll.kernel32.GetUserDefaultGeoName(buf, 16) and len(buf.value) == 2:
            return buf.value.lower()
    except Exception:
        pass
    return ""


GEO = windows_geo()


def payload():
    with S.lock:
        targets = [t.stat() for t in S.targets]
    statuses = [t["status"] for t in targets]
    if any(s == "DOWN" for s in statuses):
        health = "OUTAGE"
    elif any(s in ("UNSTABLE", "HIGH", "TIMEOUT") for s in statuses):
        health = "DEGRADED"
    else:
        health = "ALL CLEAR"
    up = int(time.time() - S.started)
    return {
        "sample": S.sample,
        "runtime": "%02d:%02d:%02d" % (up // 3600, (up % 3600) // 60, up % 60),
        "paused": S.paused,
        "geo": GEO,
        "health": health,
        "diag": diagnose(),
        "targets": targets,
        "events": list(S.events)[:200],
        "fresh": S.fresh,
        "link": S.link,
        "dns": S.dns,
        "dnsRace": S.dns_race,
        "relays": S.relays,
        "blocks": S.blocks,
        "path": S.path,
        "conns": S.conns,
        "rig": S.rig,
        "netinfo": S.netinfo,
        "frames": FC.payload(),
        "session": {"game": FC.game, "active": FC.state == "live"},
        "update": UP.payload(),
    }


# ---------------------------------------------------------------------------
# frametime - Windows only, via Intel PresentMon
#
# PresentMon writes one CSV row per presented frame. Columns and their meaning
# come from its own documentation:
# https://github.com/GameTechDev/PresentMon/blob/main/README-ConsoleApplication.md
# We use the default metric set, which is the richest - passing --v1_metrics or
# --v2_metrics would drop most of what we need.
# ---------------------------------------------------------------------------

PM_DIR = os.path.join(BUNDLE, "tools", "presentmon")
REPLAY = ""                          # --replay <csv>: analyse a recorded capture
FRAME_WINDOW = 1800                 # frames kept for the rolling statistics
GRAPH_POINTS = 240                  # frames drawn on the live graph

# Games we look for, by executable name. Matching is case-insensitive.
GAME_EXES = {
    "cs2.exe": "Counter-Strike 2", "dota2.exe": "Dota 2",
    "tslgame.exe": "PUBG", "rustclient.exe": "Rust",
    "r5apex.exe": "Apex Legends", "marvel-win64-shipping.exe": "Marvel Rivals",
    "deadbydaylight-win64-shipping.exe": "Dead by Daylight",
    "arcraiders.exe": "ARC Raiders", "fortniteclient-win64-shipping.exe": "Fortnite",
    "valorant-win64-shipping.exe": "Valorant", "league of legends.exe": "League of Legends",
    "javaw.exe": "Minecraft", "robloxplayerbeta.exe": "Roblox",
    "cod.exe": "Call of Duty", "modernwarfare.exe": "Call of Duty",
    "gta5.exe": "GTA V", "gta5_enhanced.exe": "GTA V", "fivem.exe": "FiveM",
    "cyberpunk2077.exe": "Cyberpunk 2077", "eldenring.exe": "Elden Ring",
    "helldivers2.exe": "Helldivers 2", "overwatch.exe": "Overwatch 2",
    "destiny2.exe": "Destiny 2", "starfield.exe": "Starfield",
    "baldursgate3.exe": "Baldur's Gate 3", "hogwartslegacy.exe": "Hogwarts Legacy",
    "rocketleague.exe": "Rocket League", "warframe.x64.exe": "Warframe",
}


def pm_exe():
    """The bundled PresentMon, or '' if it is not there."""
    if not IS_WIN:
        return ""
    for name in sorted(os.listdir(PM_DIR) if os.path.isdir(PM_DIR) else []):
        if name.lower().startswith("presentmon") and name.lower().endswith(".exe"):
            return os.path.join(PM_DIR, name)
    return ""


def is_admin():
    try:
        import ctypes
        return bool(ctypes.windll.shell32.IsUserAnAdmin())
    except Exception:
        return False


def running_games():
    """Every known game executable currently running."""
    if not IS_WIN:
        return []
    out = run(["tasklist", "/fo", "csv", "/nh"], timeout=10)
    found = []
    for line in out.splitlines():
        m = re.match(r'"([^"]+)","(\d+)"', line.strip())
        if not m:
            continue
        exe, pid = m.group(1), int(m.group(2))
        nice = GAME_EXES.get(exe.lower())
        if nice:
            found.append({"exe": exe, "pid": pid, "name": nice})
    return found


def pct(values, p):
    """The p-th percentile of an already-sorted list."""
    if not values:
        return 0.0
    i = min(len(values) - 1, max(0, int(round(p / 100.0 * (len(values) - 1)))))
    return values[i]


class FrameCapture:
    """Reads PresentMon's rows as they arrive and keeps rolling statistics."""

    def __init__(self):
        self.reset()

    def reset(self):
        self.state = "idle"          # idle | consent | starting | live | stopped | error
        self.game = ""
        self.exe = ""
        self.started = 0.0
        self.ended = 0.0
        self.error = ""
        self.token = ""
        self.elevated = False
        self.start_ms = False
        self.cols = {}
        self.frames = deque(maxlen=FRAME_WINDOW)   # (cpuStart, frametime, gpuBusy, cpuBusy)
        self.all_ft = []             # every frametime this session - the lows need all of them
        self.last_start = 0.0
        self._med = 0.0              # median is refreshed periodically, not per frame
        self._med_at = 0
        self._sorted = []            # cached sort of all_ft, for the lows
        self._sorted_at = -1
        self.total = 0
        self.dropped = 0
        self.stutters = 0
        self.stutter_times = []
        self.net_before = None

    # -- parsing ----------------------------------------------------------
    def header(self, line):
        self.cols = {name.strip(): i for i, name in enumerate(line.split(","))}
        # PresentMon 2.5 names it in milliseconds; older ones in seconds
        self.start_ms = "CPUStartTime" not in self.cols and "CPUStartTimeInMs" in self.cols
        if self.start_ms:
            self.cols["CPUStartTime"] = self.cols["CPUStartTimeInMs"]

    def row(self, line):
        c = self.cols
        if not c:
            return
        p = line.rstrip("\n").split(",")
        need = ("MsBetweenPresents", "CPUStartTime")
        if any(k not in c or c[k] >= len(p) for k in need):
            return
        try:
            ft = float(p[c["MsBetweenPresents"]])
            start = float(p[c["CPUStartTime"]])
            if self.start_ms:
                start /= 1000.0
        except ValueError:
            return
        if ft <= 0:
            return

        def num(key):
            i = c.get(key, -1)
            if i < 0 or i >= len(p):
                return -1.0
            try:
                return float(p[i])
            except ValueError:
                return -1.0

        gpu = num("MsGPUBusy")
        cpu = num("MsCPUBusy")
        if not self.game:
            i = c.get("Application", -1)
            if 0 <= i < len(p) and p[i]:
                self.exe = p[i]
                self.game = GAME_EXES.get(p[i].lower(), p[i])

        i = c.get("DisplayedTime", -1)
        if 0 <= i < len(p) and p[i].strip().upper() == "NA":
            self.dropped += 1

        # a stutter is any frame taking more than twice the rolling median
        med = self.median()
        if med > 0 and ft > med * 2:
            self.stutters += 1
            self.stutter_times.append(start)

        self.frames.append((start, ft, gpu, cpu))
        self.all_ft.append(ft)
        self.last_start = start
        self.total += 1

    def median(self):
        """Refreshed every 60 frames - sorting the window per frame is not free."""
        if len(self.frames) < 30:
            return 0.0
        if self.total - self._med_at >= 60 or not self._med:
            vals = sorted(f[1] for f in self.frames)
            self._med = vals[len(vals) // 2]
            self._med_at = self.total
        return self._med

    # -- statistics -------------------------------------------------------
    def stats(self):
        fr = list(self.frames)
        if not fr:
            return None
        fts = sorted(f[1] for f in fr)
        mean = sum(fts) / len(fts)
        gpus = [f[2] for f in fr if f[2] >= 0]
        cpus = [f[3] for f in fr if f[3] >= 0]
        gpu_mean = sum(gpus) / len(gpus) if gpus else -1.0
        cpu_mean = sum(cpus) / len(cpus) if cpus else -1.0
        # lows are the slow frames of the whole session, not just the last few seconds
        if self._sorted_at != self.total:
            self._sorted = sorted(self.all_ft)
            self._sorted_at = self.total
        allft = self._sorted
        p99, p999 = pct(allft, 99), pct(allft, 99.9)
        graph = [round(f[1], 2) for f in fr[-GRAPH_POINTS:]]
        return {
            "fps": round(1000.0 / mean, 1) if mean else 0,
            "low1": round(1000.0 / p99, 1) if p99 else 0,
            "low01": round(1000.0 / p999, 1) if p999 else 0,
            "ft": round(fr[-1][1], 2),
            "ftAvg": round(mean, 2),
            "ftMedian": round(self.median(), 2),
            "gpuBusy": round(gpu_mean, 2) if gpu_mean >= 0 else -1,
            "cpuBusy": round(cpu_mean, 2) if cpu_mean >= 0 else -1,
            "graph": graph,
            "window": len(fr),
        }

    def bound(self, st):
        """How much of each frame the GPU is actually busy for."""
        if not st or st["gpuBusy"] < 0 or st["ftAvg"] <= 0:
            return "", 0.0
        share = st["gpuBusy"] / st["ftAvg"]
        if share >= 0.85:
            return "gpu", share
        if share <= 0.65:
            return "cpu", share
        return "mixed", share

    def payload(self):
        st = self.stats()
        kind, share = self.bound(st)
        dur = self.last_start or ((self.ended or time.time()) - self.started if self.started else 0)
        return {
            "supported": IS_WIN or bool(REPLAY),
            "why": "" if (IS_WIN or REPLAY) else
                   "Frametimes come from Windows event tracing, which only Windows has. "
                   "macOS and Linux have no equivalent an app can read.",
            "state": self.state,
            "hasTool": bool(pm_exe()) or bool(REPLAY) or not IS_WIN,
            "admin": is_admin() if IS_WIN else False,
            "game": self.game,
            "exe": self.exe,
            "seconds": int(dur),
            "total": self.total,
            "dropped": self.dropped,
            "stutters": self.stutters,
            "error": self.error,
            "stats": st,
            "bound": kind,
            "gpuShare": round(share * 100) if share else 0,
            "verdict": self.verdict(st, kind, share),
            "games": running_games() if (IS_WIN and self.state == "idle") else [],
            "replay": bool(REPLAY),
        }

    # -- the plain sentence at the end ------------------------------------
    def verdict(self, st, kind, share):
        if not st or self.total < 200:
            return {"text": "", "cause": ""}
        rig = {c["name"]: c for c in (S.rig.get("checks") or [])}

        def flagged(name):
            c = rig.get(name)
            return c and c.get("state") in ("warn", "bad")

        span = self.last_start
        early = len([t for t in self.stutter_times if t < 180])
        late = self.stutters - early
        # only a session that ran well past the first three minutes can show clustering
        early_rate = early / 180.0 if span >= 180 else 0.0
        late_rate = late / (span - 180.0) if span > 240 else -1.0
        rate = self.stutters / max(1.0, self.total / 1000.0)

        if flagged("Memory") or flagged("Memory speed"):
            c = rig.get("Memory speed") or rig.get("Memory")
            return {"cause": "memory", "text":
                    "Your memory is the most likely cause. The RIG tab already flags it: %s. "
                    "Memory below its rated speed starves the CPU, and that shows up as exactly "
                    "this kind of uneven frame pacing." % c.get("value", "see the RIG tab")}

        if self.stutters >= 8 and late_rate >= 0 and early_rate > max(0.05, late_rate * 4):
            return {"cause": "shader", "text":
                    "This looks like shader compilation. %d of your %d stutters happened in the "
                    "first three minutes and it settled after that. Games build a shader cache the "
                    "first time you play a level; play on and it should stop. If it comes back after "
                    "every driver update, that is normal - the cache is thrown away each time."
                    % (early, self.stutters)}

        if rate >= 3 and (flagged("Background apps") or flagged("Graphics")):
            c = rig.get("Background apps")
            return {"cause": "background", "text":
                    "Something else on your PC is getting in the way. You are stuttering %.0f times "
                    "every thousand frames, and the RIG tab flags %s. Overlays hook into the game "
                    "every single frame, which is why they show up here."
                    % (rate, (c or {}).get("value", "background apps"))}

        if kind == "cpu":
            return {"cause": "cpu", "text":
                    "You are CPU bound. Your GPU is only busy for %.1fms of each %.1fms frame - %d "
                    "percent of it - so it is waiting on the processor. A lower resolution will not "
                    "help. Lower the settings that cost CPU: crowd density, draw distance, shadows "
                    "and physics." % (st["gpuBusy"], st["ftAvg"], round(share * 100))}

        if kind == "gpu":
            return {"cause": "gpu", "text":
                    "You are GPU bound. Your GPU is busy for %.1fms of each %.1fms frame - %d percent "
                    "of it - so the graphics card is the limit. That is the healthy way to be limited. "
                    "To gain frames, drop resolution or the settings that cost GPU: textures, ray "
                    "tracing, anti-aliasing." % (st["gpuBusy"], st["ftAvg"], round(share * 100))}

        return {"cause": "ok", "text":
                "Nothing stands out. Frame pacing is even, the GPU and CPU are sharing the work, and "
                "%d stutters across %d frames is normal." % (self.stutters, self.total)}

    # -- session report ---------------------------------------------------
    def report(self):
        st = self.stats()
        if not st:
            return None
        kind, share = self.bound(st)
        net = self.net_summary()
        v = self.verdict(st, kind, share)
        bad_net = net["worst"] and (net["worstLoss"] >= 2 or net["spikes"] >= 5)
        bad_frames = v["cause"] in ("shader", "background", "memory") or st["low1"] < st["fps"] * 0.5
        if bad_net and bad_frames:
            blame = ("Both halves were bad. %s And your connection was not healthy either: %s. "
                     "Fix the PC side first - it is the one you can see." % (v["text"], net["text"]))
        elif bad_net:
            blame = ("Your PC was fine. Your connection was not: %s. What you felt was the network, "
                     "not your frames." % net["text"])
        elif bad_frames:
            blame = ("Your connection held up: %s. The problem was on this PC. %s" % (net["text"], v["text"]))
        else:
            blame = ("Both halves held up. %s Connection: %s." % (v["text"], net["text"]))
        return {
            "game": self.game, "seconds": int(self.last_start or 0),
            "frames": self.total, "dropped": self.dropped, "stutters": self.stutters,
            "stats": st, "bound": kind, "gpuShare": round(share * 100) if share else 0,
            "net": net, "verdict": v, "blame": blame,
        }

    def net_summary(self):
        """What the network did while the game was running."""
        worst, worst_loss, spikes = "", 0, 0
        with S.lock:
            for t in S.targets:
                s = t.stat()
                loss = s.get("loss60", 0) or 0
                spikes += s.get("spikes10", 0) or 0
                if loss > worst_loss:
                    worst, worst_loss = s["name"], loss
        if worst_loss >= 2:
            text = "%s was losing %d percent of its packets" % (worst, worst_loss)
        elif spikes >= 5:
            text = "%d ping spikes across your targets" % spikes
        else:
            text = "no packet loss and no unusual spikes"
        return {"worst": worst, "worstLoss": worst_loss, "spikes": spikes, "text": text}


FC = FrameCapture()


# PresentMon's rows never touch the disk. It writes to its standard output
# and that is read as it arrives. When Nitpick is not an administrator, Windows
# elevates a small helper copy of Nitpick instead; the helper runs PresentMon
# and posts the rows to the engine, and it ends PresentMon itself when told
# to stop or when the engine is gone. Nothing is left running, nothing is left
# on disk.
def pm_args(exe_name):
    args = [pm_exe(), "--output_stdout", "--no_console_stats", "--stop_existing_session",
            "--session_name", "Nitpick", "--terminate_on_proc_exit"]
    if exe_name:
        args += ["--process_name", exe_name]
    return args


def pm_pump(args, sink, stop):
    """Run PresentMon, hand its rows to sink(lines) as they come, and end it
    the moment stop() says so. Returns when PresentMon has gone."""
    proc = subprocess.Popen(args, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                            creationflags=NOFLASH, **NEWGROUP)
    CHILDREN.add(proc)
    got = []
    lock = threading.Lock()

    def read():
        dec, rest = None, ""
        for chunk in iter(lambda: proc.stdout.read1(65536), b""):
            if dec is None:             # standard output is UTF-16 with a mark, or UTF-8
                utf16 = chunk[:2] in (b"\xff\xfe", b"\xfe\xff") or chunk[1:2] == b"\x00"
                dec = __import__("codecs").getincrementaldecoder("utf-16" if utf16 else "utf-8")("replace")
            text = rest + dec.decode(chunk)
            lines = text.split("\n")
            rest = lines.pop()
            with lock:
                got.extend(x.rstrip("\r").lstrip("\ufeff") for x in lines if x.strip())

    th = threading.Thread(target=read, daemon=True)
    th.start()
    try:
        while True:
            time.sleep(0.25)
            with lock:
                batch, got[:] = got[:], []
            if batch:
                sink(batch)
            if stop() or (proc.poll() is not None and not th.is_alive()):
                break
    finally:
        end(proc, wait=2)
        CHILDREN.discard(proc)
        th.join(1)
        with lock:
            if got:
                sink(got[:])


def feed(lines):
    """Rows from PresentMon, wherever they ran."""
    for line in lines:
        if not FC.cols:
            FC.header(line)
        else:
            FC.row(line)


def run_local(exe_name):
    """Already an administrator: PresentMon is our own child."""
    FC.state = "live"
    try:
        pm_pump(pm_args(exe_name), feed, lambda: FC.state != "live")
    except Exception as e:
        FC.state = "error"
        FC.error = "Could not start PresentMon: %s" % e
        log("frames: %s" % e)
        return
    if FC.state == "live":
        FC.state = "stopped"
        FC.ended = time.time()


def helper_main(argv):
    """--frames-helper <port> <token> [exe]: the elevated half."""
    port, token = argv[0], argv[1]
    exe_name = argv[2] if len(argv) > 2 else ""
    url = "http://127.0.0.1:%s/frames/feed" % port
    state = {"stop": False, "fails": 0}

    def post(body):
        try:
            req = Request(url, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
            state["stop"] = bool(json.loads(urlopen(req, timeout=3).read().decode()).get("stop"))
            state["fails"] = 0
        except Exception:
            state["fails"] += 1
            state["stop"] = state["fails"] >= 3       # the engine is gone: so are we

    last = [time.time()]

    def sink(lines):
        post({"token": token, "lines": lines})
        last[0] = time.time()

    def stop():
        if time.time() - last[0] > 1.0:               # nothing to send: still ask
            post({"token": token, "lines": []})
            last[0] = time.time()
        return state["stop"]

    try:
        pm_pump(pm_args(exe_name), sink, stop)
    finally:
        post({"token": token, "lines": [], "done": True})


def start_capture(exe_name, replay=""):
    """Start measuring frames, or replay a capture we already have."""
    FC.reset()
    FC.started = time.time()
    FC.state = "starting"
    replay = replay or REPLAY
    if replay:
        FC.state = "live"
        threading.Thread(target=replay_capture, args=(replay,), daemon=True).start()
        return True
    if not pm_exe():
        FC.state = "error"
        FC.error = ("PresentMon is not in tools/presentmon. Drop PresentMon-<version>-x64.exe in "
                    "there and try again.")
        return False
    if is_admin():
        threading.Thread(target=run_local, args=(exe_name,), daemon=True).start()
        return True
    # Hands the request to Windows. The user sees the real UAC prompt and
    # answers it themselves - we never elevate behind their back.
    FC.token = "%032x" % random.getrandbits(128)
    me = [sys.executable] if getattr(sys, "frozen", False) else [sys.executable, os.path.abspath(__file__)]
    args = me[1:] + ["--frames-helper", str(PORT), FC.token] + ([exe_name] if exe_name else [])
    try:
        import ctypes
        params = " ".join('"%s"' % a for a in args)
        os.environ["PYINSTALLER_RESET_ENVIRONMENT"] = "1"   # the helper unpacks its own copy (_spawn)
        rc = ctypes.windll.shell32.ShellExecuteW(None, "runas", me[0], params, None, 0)
    except Exception as e:
        rc = 0
        log("start_capture: %s" % e)
    if rc <= 32:
        FC.state = "error"
        FC.error = ("Windows did not grant administrator rights, so nothing was started. "
                    "Nothing has changed on your machine.")
        return False
    FC.elevated = True
    threading.Thread(target=helper_watch, daemon=True).start()
    return True


def helper_watch():
    """No word from the helper for long enough means it never started."""
    t0 = time.time()
    while FC.state == "starting" and time.time() - t0 < 20:
        time.sleep(0.25)
    if FC.state == "starting":
        FC.state = "error"
        FC.error = ("PresentMon started but never sent anything. That almost always means it was "
                    "not given administrator rights.")


def helper_feed(body):
    """The elevated helper's rows. Answers whether it should stop."""
    if not FC.token or body.get("token") != FC.token:
        return {"stop": True}
    if FC.state == "starting":
        FC.state = "live"
    if FC.state == "live":
        feed(body.get("lines") or [])
        if body.get("done"):
            FC.state = "stopped"
            FC.ended = time.time()
    return {"stop": FC.state != "live"}


REPLAY_SPEED = 8.0                   # a recording is analysed faster than it was played


def replay_capture(path):
    """Feed a recorded PresentMon CSV through the live parser, fast-forwarded."""
    try:
        with open(path, "r", encoding="utf-8", errors="replace") as f:
            FC.header(f.readline())
            clock = time.time()
            for line in f:
                if FC.state != "live":
                    return
                FC.row(line)
                if FC.frames and FC.total % 120 == 0:
                    ahead = FC.frames[-1][0] / REPLAY_SPEED - (time.time() - clock)
                    if ahead > 0:
                        time.sleep(min(0.4, ahead))
    except Exception as e:
        FC.state = "error"
        FC.error = str(e)
        return
    FC.state = "stopped"
    FC.ended = time.time()


def stop_capture():
    """Whoever runs PresentMon sees this and ends it: our own pump at once,
    the elevated helper on its next word with the engine."""
    if FC.state in ("live", "starting"):
        FC.state = "stopped"
        FC.ended = time.time()
    FC.elevated = False


def shutdown(code=0, install=True):
    """The one way out. Stops every child process we started, then leaves -
       nothing on screen, nothing in Task Manager. With Update By Itself on, a
       version that is ready goes in now, and nothing is started after it."""
    try:
        stop_capture()
    except Exception:
        pass
    save_hourly()
    for pr in list(CHILDREN):
        end(pr, wait=2)
    if install:
        try:
            UP.at_exit()
        except Exception as e:
            ulog("not installed at exit: %s" % e)
    os._exit(code)


# ---------------------------------------------------------------------------
# the speed test, and the quiet monitor
#
# Throughput and latency come from Cloudflare's public speed test at
# speed.cloudflare.com, which needs no account. Latency is the time to the
# first byte of an empty download, less the time Cloudflare's own server says
# it spent (Server-Timing), as Cloudflare's own test does.
#
# Packet loss: Cloudflare's public TURN server, which its test used for this,
# is being retired. Instead two public STUN servers are asked "who am I" -
# they answer every request, so a request with no answer is a packet lost,
# on the way out or on the way back. No free public server can say which.
# Each direction on its own comes from TCP: how much Cloudflare had to resend
# to this PC (the cfL4 counters it reports on every answer) and how much this
# PC had to resend to Cloudflare (Windows' TCP_INFO for the connection).
# ---------------------------------------------------------------------------
import http.client
SPEED_HOST = "speed.cloudflare.com"
SPEED_HDR = {"User-Agent": "Nitpick/%s" % VERSION, "Referer": "https://speed.cloudflare.com/",
             "Cache-Control": "no-cache"}
STUNS = [("stun.cloudflare.com", 3478), ("stun.l.google.com", 19302)]
SPEED_RAMP = 0.3                    # the share of each direction's run left out as its ramp
UPCHUNK = b"0" * 262144


def server_timing(resp):
    """(ms Cloudflare spent, {cfL4 counters}) from a response's Server-Timing."""
    spent, l4 = 0.0, {}
    for h in resp.msg.get_all("Server-Timing") or []:
        for part in h.split(","):
            part = part.strip()
            name = part.split(";")[0]
            m = re.search(r"dur=([\d.]+)", part)
            if m and (name.startswith("cfSpeed") or re.match(r"cfReq(uest)?Dur", name)):
                spent += float(m.group(1))
            if name == "cfL4":
                for k, v in re.findall(r"(\w+)=([\w.]+)", part.split("desc=", 1)[-1]):
                    l4[k] = v
    return spent, l4


def speed_conn():
    c = http.client.HTTPSConnection(SPEED_HOST, timeout=15)
    c.connect()
    return c


def speed_ping(conn):
    """One empty download: milliseconds, less the server's own time. (Adding
    Cloudflare's own during= tag makes it close the connection every time.)"""
    t0 = time.perf_counter()
    conn.request("GET", "/__down?bytes=0", headers=SPEED_HDR)
    r = conn.getresponse()
    t1 = time.perf_counter()
    r.read()
    spent, _ = server_timing(r)
    return max(0.5, (t1 - t0) * 1000 - spent), r


if IS_WIN:
    class _TcpInfo0(ctypes.Structure):
        _fields_ = [("State", ctypes.c_int), ("Mss", ctypes.c_ulong), ("ConnectionTimeMs", ctypes.c_uint64),
                    ("TimestampsEnabled", ctypes.c_ubyte), ("RttUs", ctypes.c_ulong), ("MinRttUs", ctypes.c_ulong),
                    ("BytesInFlight", ctypes.c_ulong), ("Cwnd", ctypes.c_ulong), ("SndWnd", ctypes.c_ulong),
                    ("RcvWnd", ctypes.c_ulong), ("RcvBuf", ctypes.c_ulong), ("BytesOut", ctypes.c_uint64),
                    ("BytesIn", ctypes.c_uint64), ("BytesReordered", ctypes.c_ulong), ("BytesRetrans", ctypes.c_ulong),
                    ("FastRetrans", ctypes.c_ulong), ("DupAcksIn", ctypes.c_ulong), ("TimeoutEpisodes", ctypes.c_ulong),
                    ("SynRetrans", ctypes.c_ubyte)]
    _ws2 = ctypes.WinDLL("ws2_32")
    _ws2.WSAIoctl.argtypes = [ctypes.c_size_t, wintypes.DWORD, ctypes.c_void_p, wintypes.DWORD, ctypes.c_void_p,
                              wintypes.DWORD, ctypes.POINTER(wintypes.DWORD), ctypes.c_void_p, ctypes.c_void_p]


def tcp_rtt(sock):
    """The round trip of a just-made connection's handshake, in ms, from Windows'
    TCP_INFO, or None where the system does not say."""
    if not IS_WIN:
        return None
    try:
        ver, out, got = wintypes.DWORD(0), _TcpInfo0(), wintypes.DWORD(0)
        if _ws2.WSAIoctl(sock.fileno(), 0xD8000027, ctypes.byref(ver), 4, ctypes.byref(out),
                         ctypes.sizeof(out), ctypes.byref(got), None, None) == 0 and out.RttUs:
            return (out.MinRttUs or out.RttUs) / 1000.0
    except Exception:
        pass
    return None


def sent_resent(sock):
    """(bytes this PC sent, bytes it had to send again) on one connection, or None."""
    if not IS_WIN or sock is None:
        return None
    try:
        ver, out, got = wintypes.DWORD(0), _TcpInfo0(), wintypes.DWORD(0)
        if _ws2.WSAIoctl(sock.fileno(), 0xD8000027, ctypes.byref(ver), 4, ctypes.byref(out),
                         ctypes.sizeof(out), ctypes.byref(got), None, None) == 0:
            return out.BytesOut, out.BytesRetrans
    except Exception:
        pass
    return None


class Stun:
    """Asks the STUN servers in turn, at a steady rate, and counts the answers."""

    def __init__(self, rate):
        self.gap = 1.0 / rate
        self.sent = self.got = 0
        self.rtts = []
        self.stop = threading.Event()
        self.th = None

    def start(self):
        self.th = threading.Thread(target=self._run, daemon=True)
        self.th.start()

    def _run(self):
        import select
        addrs = []
        for h, p in STUNS:
            try:
                addrs.append((socket.gethostbyname(h), p))
            except OSError:
                pass
        if not addrs:
            return
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        pending, i, nxt, tail = {}, 0, time.perf_counter(), None
        try:
            while True:
                now = time.perf_counter()
                if self.stop.is_set() and tail is None:
                    tail = now + 1.5                      # wait for stragglers
                if tail is not None and now > tail:
                    break
                if tail is None and now >= nxt:
                    tid = os.urandom(12)
                    s.sendto(struct.pack("!HHI", 1, 0, 0x2112A442) + tid, addrs[i % len(addrs)])
                    pending[tid] = now
                    self.sent += 1
                    i += 1
                    nxt += self.gap
                    if nxt < now:
                        nxt = now + self.gap
                wait = max(0.0, min((nxt if tail is None else tail) - time.perf_counter(), 0.25))
                if select.select([s], [], [], wait)[0]:
                    d = s.recv(2048)
                    t = pending.pop(d[8:20], None)
                    if t is not None:
                        self.got += 1
                        self.rtts.append((time.perf_counter() - t) * 1000)
        finally:
            s.close()

    def finish(self):
        self.stop.set()
        if self.th:
            self.th.join(3)
        return self.sent, self.got


def median(v):
    v = sorted(v)
    return v[len(v) // 2] if v else -1


def jitter_of(v):
    return sum(abs(v[i] - v[i - 1]) for i in range(1, len(v))) / (len(v) - 1) if len(v) > 1 else 0


# Every finished test is kept, in the app's own folder, one line each, and
# never trimmed: a record is tiny, and a line getting slower over a year is
# what the history is for. Only the measurements: no address, no names.
SPEED_HIST = os.path.join(DATA, "speed-history.jsonl")
SPEED_KEEP = ("finished", "seconds", "downMbps", "upMbps", "pingIdle", "pingDownMs", "pingUpMs",
              "jitterIdle", "jitterLoaded", "loss", "city", "colo", "downloadSecs", "uploadSecs",
              "down", "up", "idle", "pingDown", "pingUp")


def speed_keep(s):
    rec = {k: s.get(k) for k in SPEED_KEEP}
    if not rec.get("downMbps") and not rec.get("upMbps"):
        return
    try:
        with open(SPEED_HIST, "a", encoding="utf-8") as f:
            f.write(json.dumps(rec) + "\n")
    except Exception as e:
        log("could not keep the speed test: %s" % e)


def speed_history():
    out = []
    try:
        with open(SPEED_HIST, encoding="utf-8") as f:
            for line in f:
                try:
                    out.append(json.loads(line))
                except ValueError:
                    pass
    except FileNotFoundError:
        pass
    except Exception as e:
        log("could not read the speed history: %s" % e)
    return out


class SpeedTest:
    """One test, start to finish, in the background. The page reads state().
    Each run keeps its own state and its own stop switch, so Stop takes
    effect at once: the page sees the test stopped straight away, and a run
    still winding down can never write into the next one."""

    def __init__(self):
        self.lock = threading.Lock()
        self.st = {"state": "idle"}
        self.cancel = threading.Event()

    def state(self):
        with self.lock:
            return dict(self.st)

    def _copy(self, st):
        with self.lock:
            return dict(st)

    def _put(self, st, **kw):
        with self.lock:
            st.update(kw)

    def start(self, seconds):
        with self.lock:
            if self.st.get("state") == "running":
                return
            seconds = seconds if seconds in (10, 20, 30, 60) else 10
            self.cancel = cancel = threading.Event()
            self.st = st = {"state": "running", "phase": "latency", "seconds": seconds, "started": time.time(),
                            "progress": 0.0, "idle": [], "down": [], "up": [], "pingDown": [], "pingUp": []}
        threading.Thread(target=self._run, args=(seconds, st, cancel), daemon=True).start()

    def stop(self):
        with self.lock:
            self.cancel.set()
            if self.st.get("state") == "running":
                self.st = {"state": "idle", "stopped": True}

    def _run(self, seconds, st, cancel):
        stun = Stun(20)
        try:
            stun.start()
            self._latency(seconds, st, cancel)
            rest = max(6.0, seconds - (time.time() - st["started"]))
            if not cancel.is_set():
                self._phase("download", rest / 2.0, seconds, st, cancel)
            if not cancel.is_set():
                self._phase("upload", max(3.0, st["started"] + seconds - time.time()), seconds, st, cancel)
            sent, got = stun.finish()
            if cancel.is_set():
                return self._put(st, state="idle", phase="")
            s = self._copy(st)
            idle = s["idle"]
            self._put(st, state="done", phase="done", progress=1.0, finished=time.time(),
                      pingIdle=round(median(idle), 1), jitterIdle=round(jitter_of(idle), 1),
                      pingDownMs=round(median(s["pingDown"]), 1), pingUpMs=round(median(s["pingUp"]), 1),
                      jitterLoaded=round(jitter_of(s["pingDown"] + s["pingUp"]), 1),
                      lossSent=sent, lossGot=got,
                      loss=round((sent - got) * 100.0 / sent, 2) if sent else -1)
            speed_keep(self._copy(st))
        except Exception as e:
            stun.finish()
            log("speed test: %s" % e)
            self._put(st, state="error", phase="", error="The test could not reach Cloudflare's speed test. "
                      "Check that the internet works, then try again.")

    def _latency(self, seconds, st, cancel):
        c = speed_conn()
        try:
            speed_ping(c)                                   # opens the connection; not counted
            try:
                c.request("GET", "/meta", headers=SPEED_HDR)
                m = json.loads(c.getresponse().read().decode("utf-8", "replace"))
                self._put(st, colo=(m.get("colo") or {}).get("iata", ""), city=(m.get("colo") or {}).get("city", "") or m.get("city", ""))
            except Exception:
                c.close()
                c = speed_conn()
            for i in range(20):
                if cancel.is_set():
                    return
                ms, r = speed_ping(c)
                with self.lock:
                    st["idle"].append(round(ms, 1))
                    st["progress"] = (i + 1) / 20.0 * 0.12
        finally:
            c.close()

    def _phase(self, kind, secs, total, st, cancel):
        self._put(st, **{"phase": kind, kind + "Secs": round(secs, 2)})
        end = time.time() + secs
        moved = [0]
        mlock = threading.Lock()
        resent = {"a": 0, "b": 0}          # segments sent and resent (down) or bytes (up)
        lat = "pingDown" if kind == "download" else "pingUp"
        base = 0.12 if kind == "download" else 0.56

        def worker():
            size = 1000000
            try:
                c = speed_conn()
            except Exception:
                return
            first = None
            try:
                while time.time() < end and not cancel.is_set():
                    t0 = time.perf_counter()
                    if kind == "download":
                        c.request("GET", "/__down?bytes=%d" % size, headers=SPEED_HDR)
                        r = c.getresponse()
                        _, l4 = server_timing(r)
                        if l4.get("sent"):
                            now = (int(l4["sent"]), int(l4.get("retrans", 0)))
                            first = first or now
                            last = now
                        while True:
                            b = r.read(262144)
                            if not b:
                                break
                            with mlock:
                                moved[0] += len(b)
                            if time.time() > end or cancel.is_set():
                                c.close()
                                raise EOFError
                    else:
                        c.putrequest("POST", "/__up")
                        for k, v in SPEED_HDR.items():
                            c.putheader(k, v)
                        c.putheader("Content-Type", "text/plain;charset=UTF-8")
                        c.putheader("Content-Length", str(size))
                        c.endheaders()
                        chunk, left = UPCHUNK, size
                        while left > 0:
                            n = min(left, len(chunk))
                            c.send(chunk[:n])
                            left -= n
                            with mlock:
                                moved[0] += n
                            if time.time() > end or cancel.is_set():
                                c.close()
                                raise EOFError
                        r = c.getresponse()
                        r.read()
                        now = sent_resent(c.sock)
                        if now:
                            first = first or now
                            last = now
                    if time.perf_counter() - t0 < 0.5:
                        size = min(size * 2, 200000000 if kind == "download" else 50000000)
            except Exception:
                pass
            finally:
                try:
                    if first:
                        with mlock:
                            resent["a"] += last[0] - first[0]
                            resent["b"] += last[1] - first[1]
                except Exception:
                    pass
                c.close()

        def pinger():
            try:
                c = speed_conn()
                speed_ping(c)
                while time.time() < end and not cancel.is_set():
                    t0 = time.time()
                    ms, _ = speed_ping(c)
                    with self.lock:
                        st[lat].append(round(ms, 1))
                    time.sleep(max(0.0, 0.4 - (time.time() - t0)))
                c.close()
            except Exception:
                pass

        conns = 6 if kind == "download" else 4
        ths = [threading.Thread(target=worker, daemon=True) for _ in range(conns)] + [threading.Thread(target=pinger, daemon=True)]
        for t in ths:
            t.start()
        # (seconds since the start, bytes so far), four times a second
        marks, t_start = [(0.0, 0)], time.time()
        series = []
        while time.time() < end and not cancel.is_set():
            time.sleep(0.25)
            with mlock:
                got = moved[0]
            now = time.time() - t_start
            marks.append((now, got))
            # the chart: the last second's rate, so it reads as a line, not as bursts
            back = next(m for m in marks if m[0] >= now - 1.0 - 1e-6)
            if now > back[0]:
                series.append(round((got - back[1]) * 8 / (now - back[0]) / 1e6, 2))
            with self.lock:
                st["down" if kind == "download" else "up"] = list(series)
                st["progress"] = base + 0.44 * min(1.0, now / secs)
        # a request still running is left to finish on its own; it no longer counts
        stop_at = time.time() + 0.6
        for t in ths:
            t.join(max(0.0, stop_at - time.time()))
        # The speed is the average over the steady part: the opening ramp
        # (TCP slow start, requests still growing) is left out, as every
        # speed test does, and nothing is a peak.
        rate = 0.0
        if len(marks) > 2:
            skip = max(1.0, marks[-1][0] * SPEED_RAMP)
            m0 = next((m for m in marks if m[0] >= skip), marks[0])
            m1 = marks[-1]
            if m1[0] - m0[0] >= 0.5:
                rate = (m1[1] - m0[1]) * 8 / (m1[0] - m0[0]) / 1e6
            else:
                rate = m1[1] * 8 / max(0.25, m1[0]) / 1e6
        ratio = round(resent["b"] * 100.0 / resent["a"], 2) if resent["a"] else -1
        if kind == "download":
            self._put(st, downMbps=round(rate, 1), resentDown=ratio)
        else:
            self._put(st, upMbps=round(rate, 1), resentUp=ratio)


SPEED = SpeedTest()


def aim_points(lat, jit, loss):
    """Cloudflare's AIM bands for gaming, with jitter standing in for the
    loaded-latency rise a quiet monitor cannot measure. 0 to 100."""
    def band(v, edges, pts):
        for e, p in zip(edges, pts):
            if v < e:
                return p
        return pts[-1]
    p = band(lat, [10, 20, 50, 100, 500], [20, 10, 5, 0, -10, -20])
    p += band(jit, [10, 20, 100, 500], [10, 5, 0, -10, -20])
    p += band(loss / 100.0, [0.01, 0.05, 0.25, 0.5], [10, 5, 0, -10, -20])
    return max(0, min(100, int(round(p * 2.5))))


class Monitor:
    """Measures all the time, on almost nothing: one tiny question a second,
    and one 14 KB download and one 14 KB upload every six seconds, each small
    enough to go out in a single burst and never queue behind a game."""
    TINY = 14000

    def __init__(self):
        self.lock = threading.Lock()
        self.on = False
        self.since = 0.0
        self.stopped = 0.0
        self.raw = deque(maxlen=600)             # (t, ms or -1), the last ten minutes
        self.buckets = deque(maxlen=1440)        # ten seconds each, four hours
        self.cur = None
        self.down = deque(maxlen=60)             # (segments sent, resent) per probe
        self.up = deque(maxlen=60)               # (bytes sent, resent) per probe
        self.th = None

    def set(self, on):
        with self.lock:
            if on and not self.on:
                self.on, self.since = True, time.time()
                self.th = threading.Thread(target=self._run, daemon=True)
                self.th.start()
            elif not on and self.on:
                self.on, self.stopped = False, time.time()

    def _bucket(self, t):
        k = int(t // 10) * 10
        if not self.cur or self.cur["t"] != k:
            if self.cur:
                self._close(self.cur)
            self.cur = {"t": k, "ms": [], "lost": 0, "n": 0}
        return self.cur

    def _close(self, b):
        good = [x for x in b["ms"]]
        recent = [ms for t, ms in list(self.raw)[-60:]]
        rg = [x for x in recent if x >= 0]
        loss = (len(recent) - len(rg)) * 100.0 / len(recent) if recent else 0
        dn = self._ratio(self.down)
        up = self._ratio(self.up)
        self.buckets.append({"t": b["t"], "delay": round(median(good), 1) if good else -1,
                             "jitter": round(jitter_of(good), 1), "loss": round(b["lost"] * 100.0 / max(1, b["n"]), 1),
                             "down": dn, "up": up,
                             "score": aim_points(median(rg) if rg else 999, jitter_of(rg), loss) if rg else 0})

    def _ratio(self, q):
        rows = list(q)[-10:]
        a, b = sum(r[0] for r in rows), sum(r[1] for r in rows)
        return round(b * 100.0 / a, 2) if a else -1

    def _run(self):
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.settimeout(1.0)
        addrs, dc, uc, i, l4 = [], None, None, 0, None
        while self.on:
            t0 = time.time()
            if not addrs:
                for h, p in STUNS:
                    try:
                        addrs.append((socket.gethostbyname(h), p))
                    except OSError:
                        pass
            ms = -1
            if addrs:
                tid = os.urandom(12)
                try:
                    p0 = time.perf_counter()
                    s.sendto(struct.pack("!HHI", 1, 0, 0x2112A442) + tid, addrs[i % len(addrs)])
                    while True:
                        d = s.recv(2048)
                        if d[8:20] == tid:
                            ms = round((time.perf_counter() - p0) * 1000, 1)
                            break
                except OSError:
                    ms = -1
            with self.lock:
                self.raw.append((t0, ms))
                b = self._bucket(t0)
                b["n"] += 1
                if ms >= 0:
                    b["ms"].append(ms)
                else:
                    b["lost"] += 1
            if i % 6 == 2:                                       # down: what Cloudflare resent
                try:
                    dc = dc or speed_conn()
                    dc.request("GET", "/__down?bytes=%d" % self.TINY, headers=SPEED_HDR)
                    r = dc.getresponse()
                    _, now = server_timing(r)
                    r.read()
                    if now.get("sent") and l4 and l4.get("cid") == now.get("cid"):
                        ds = int(now["sent"]) - int(l4["sent"])
                        dr = int(now.get("retrans", 0)) - int(l4.get("retrans", 0))
                        if ds > 0:
                            with self.lock:
                                self.down.append((ds, max(0, dr)))
                    l4 = now
                except Exception:
                    dc, l4 = None, None
            if i % 6 == 5 and IS_WIN:                           # up: what this PC resent
                try:
                    uc = uc or speed_conn()
                    before = sent_resent(uc.sock)
                    uc.request("POST", "/__up", body=b"0" * self.TINY,
                               headers=dict(SPEED_HDR, **{"Content-Type": "text/plain;charset=UTF-8"}))
                    uc.getresponse().read()
                    after = sent_resent(uc.sock)
                    if before and after and after[0] > before[0]:
                        with self.lock:
                            self.up.append((after[0] - before[0], max(0, after[1] - before[1])))
                except Exception:
                    uc = None
            i += 1
            time.sleep(max(0.0, 1.0 - (time.time() - t0)))
        for c in (dc, uc):
            try:
                c and c.close()
            except Exception:
                pass
        s.close()

    def payload(self):
        with self.lock:
            raw = list(self.raw)
            buckets = list(self.buckets)
            recent = [ms for t, ms in raw[-60:]]
            rg = [x for x in recent if x >= 0]
            loss = (len(recent) - len(rg)) * 100.0 / len(recent) if recent else -1
            now = {"delay": round(median(rg), 1) if rg else -1, "jitter": round(jitter_of(rg), 1),
                   "loss": round(loss, 1), "down": self._ratio(self.down), "up": self._ratio(self.up),
                   "score": aim_points(median(rg), jitter_of(rg), loss) if rg else (0 if recent else -1)}
            return {"on": self.on, "since": self.since, "stopped": self.stopped, "win": IS_WIN, "now": now,
                    "raw": [[round(t, 1), ms] for t, ms in raw], "buckets": buckets}


MON = Monitor()


# ---------------------------------------------------------------------------
# http
# ---------------------------------------------------------------------------
# --- static files (build.py swaps this region for the embedded UI) ---
WEB = os.path.join(BUNDLE, "web")
ASSETS = os.path.join(BUNDLE, "assets")     # the logo, shared with the download page

STATIC = {
    "/":            ("index.html", "text/html; charset=utf-8"),
    "/index.html":  ("index.html", "text/html; charset=utf-8"),
    "/tokens.css":  ("tokens.css", "text/css; charset=utf-8"),
    "/style.css":   ("style.css",  "text/css; charset=utf-8"),
    # the design system page; repo only, not in the packed single file
    "/design-system.html": ("design-system.html", "text/html; charset=utf-8"),
    "/design-system.js":   ("design-system.js",   "application/javascript; charset=utf-8"),
    "/app.js":      ("app.js",     "application/javascript; charset=utf-8"),
    "/robot.js":    ("robot.js",   "application/javascript; charset=utf-8"),
    "/nit-say.js":  ("nit-say.js", "application/javascript; charset=utf-8"),
    "/nit-shape.js": ("nit-shape.js","application/javascript; charset=utf-8"),
    "/nit-core.js": ("nit-core.js","application/javascript; charset=utf-8"),
    "/nit-eyes.js": ("nit-eyes.js","application/javascript; charset=utf-8"),
    "/catalog.js":  ("catalog.js", "application/javascript; charset=utf-8"),
    "/motion.js":   ("motion.js",  "application/javascript; charset=utf-8"),
    "/burn.js":     ("burn.js",    "application/javascript; charset=utf-8"),
    "/export.js":   ("export.js",  "application/javascript; charset=utf-8"),
    "/flags.js":    ("flags.js",   "application/javascript; charset=utf-8"),
    "/welcome.js":  ("welcome.js", "application/javascript; charset=utf-8"),
    "/speed.js":    ("speed.js",   "application/javascript; charset=utf-8"),
    "/rough.js":    ("rough.js",   "application/javascript; charset=utf-8"),
    "/skins.js":    ("skins.js",   "application/javascript; charset=utf-8"),
    "/logo.svg":    ("logo.svg",   "image/svg+xml"),
    "/icon.svg":    ("icon.svg",   "image/svg+xml"),
}


FONTS = "/fonts/"          # one prefix, so a new font file needs no code change


def font_route(path):
    """('fonts/<name>.woff2', ctype) for a font request, else None."""
    if not path.startswith(FONTS):
        return None
    name = path[len(FONTS):]
    if not name or "/" in name or not name.endswith(".woff2"):
        return None
    if os.path.basename(name) != name or name.startswith("."):
        return None
    return "fonts/" + name, "font/woff2"


IMGS = "/img/planets/"


def img_route(path):
    """('img/planets/<name>.webp', ctype) for a picture of a planet, else None."""
    if not path.startswith(IMGS):
        return None
    name = path[len(IMGS):]
    if not re.match(r"^[a-z]+\.webp$", name):
        return None
    return "img/planets/" + name, "image/webp"


SOUNDS = "/sounds/"


def sound_route(path):
    """('sounds/<name>.ogg', ctype) for one of the interface sounds, else None."""
    if not path.startswith(SOUNDS):
        return None
    name = path[len(SOUNDS):]
    if not re.match(r"^[a-z-]+\.ogg$", name):
        return None
    return "sounds/" + name, "audio/ogg"


SKINPICS = "/skins/"


def skin_route(path):
    """('skins/[backgrounds/]<name>.webp', ctype) for a character or its background, else None."""
    if not path.startswith(SKINPICS):
        return None
    name = path[len(SKINPICS):]
    if not re.match(r"^(backgrounds/)?[a-z-]+\.webp$", name):
        return None
    return "skins/" + name, "image/webp"


def read_web(name):
    """Read off disk on every request, so editing a file and refreshing is enough."""
    folder = ASSETS if name.endswith(".svg") or name.startswith("skins/") else WEB
    with open(os.path.join(folder, name), "rb") as f:
        return f.read()
# --- end static files ---


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def send(self, body, ctype="application/json; charset=utf-8", code=200):
        data = body.encode("utf-8") if isinstance(body, str) else body
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        try:
            self.wfile.write(data)
        except Exception:
            pass

    def do_GET(self):
        u = urlparse(self.path)
        q = parse_qs(u.query)
        LIFE.touch((q.get("id") or [""])[0])
        p = u.path
        # --- serve static (build.py swaps this region for the embedded UI) ---
        hit = STATIC.get(p) or font_route(p) or img_route(p) or sound_route(p) or skin_route(p)
        if hit:
            name, ctype = hit
            try:
                return self.send(read_web(name), ctype)
            except OSError:
                return self.send("missing web/%s" % name, "text/plain", 404)
        # --- end serve static ---
        if p == "/data.json":
            return self.send(json.dumps(payload()))
        if p == "/version":
            return self.send(json.dumps({"version": VERSION, "exe": os.path.abspath(sys.executable)}))
        if p == "/history.json":
            key = (q.get("key") or [""])[0]
            mins = min(240, int((q.get("mins") or ["10"])[0]))
            with S.lock:
                for t in S.targets:
                    if t.key == key:
                        return self.send(json.dumps({"values": list(t.long)[-mins * 60:], "n": t.n}))
            return self.send(json.dumps({"values": []}))
        if p == "/raw.json":
            key = (q.get("key") or [""])[0]
            with S.lock:
                for t in S.targets:
                    if t.key == key:
                        return self.send(json.dumps({
                            "rows": t.raw_rows(), "waiting": len(t.inflight),
                            "address": t.ip, "lostMs": LOST_MS,
                            "how": "ICMP API" if (IS_WIN and t.cfg.get("probe") != "tcp")
                                   else "TCP handshake" if t.cfg.get("probe") == "tcp" else "ping"}))
            return self.send(json.dumps({"rows": []}))
        if p == "/memory.json":
            return self.send(json.dumps({"every": MEMEVERY, "samples": memory_read(float((q.get("hours") or ["24"])[0]))}))
        if p == "/log.json":
            return self.send(json.dumps(log_file((q.get("key") or [""])[0]), indent=1))
        if p == "/heatmap.json":
            rows = []
            at = datetime.now()
            today, hr = at.toordinal(), at.hour
            with S.lock:
                for t in S.targets:
                    hours = []
                    for h in range(24):
                        b = t.hourly.get(h)
                        # only the last 24 hours: today's, and yesterday's later than this hour
                        if b and b["tot"] and (b.get("day") == today or (b.get("day") == today - 1 and h > hr)):
                            hours.append({"n": b["tot"], "avg": int(b["sum"] / max(1, b["n"])), "max": b.get("max", 0),
                                          "lost": b["lost"], "loss": round(b["lost"] * 100 / b["tot"], 1)})
                        else:
                            hours.append({"n": 0, "avg": 0, "max": 0, "lost": 0, "loss": 0})
                    rows.append({"name": t.cfg["name"], "high": t.cfg.get("highMs", 300), "hours": hours})
            return self.send(json.dumps({"rows": rows, "hour": hr}))
        if p == "/path.json":
            return self.send(json.dumps(S.path))
        if p == "/mtu.json":
            return self.send(json.dumps(S.mtu))
        if p == "/trace.json":
            host = (q.get("host") or [""])[0]
            return self.send(json.dumps(S.trace.get(host, {"running": False, "hops": [], "round": 0, "rounds": 3})))
        if p == "/world.json":
            return self.send(json.dumps(S.world))
        if p == "/speed.json":
            return self.send(json.dumps(SPEED.state()))
        if p == "/speedhist.json":
            return self.send(json.dumps({"tests": speed_history()}))
        if p == "/monitor.json":
            return self.send(json.dumps(MON.payload()))
        if p == "/gamesearch":
            return self.send(json.dumps({"items": game_search((q.get("q") or [""])[0])}))
        if p == "/notes.json":
            return self.send(json.dumps(UP.notes))
        if p == "/report.json":
            return self.send(json.dumps(FC.report() or {}))
        return self.send("not found", "text/plain", 404)

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        try:
            body = json.loads(self.rfile.read(n).decode() or "{}")
        except Exception:
            body = {}
        p = urlparse(self.path).path
        if p == "/frames/feed":
            return self.send(json.dumps(helper_feed(body)))
        if p == "/bye":
            LIFE.bye(body.get("id", ""))
            return self.send('{"ok":true}')
        if p == "/memlog":
            MEM["page"] = body
            return self.send('{"ok":true}')
        if p == "/away":
            LIFE.away(body.get("id", ""), body.get("hidden"))
            return self.send('{"ok":true}')
        if p == "/win":
            a = body.get("action", "")
            if not IS_WIN:
                return self.send(json.dumps({"framed": False}))
            if a == "glass":
                frame_glass(body.get("on"), body.get("bg"))
            elif a == "hole":
                frame_hole(body.get("rect"))
            elif a != "state":
                frame_cmd(a, body.get("edge", ""), body.get("at"))
            return self.send(json.dumps(frame_state()))
        LIFE.touch(body.get("id", ""))
        if p == "/targets":
            items = body.get("targets") or []
            with S.lock:
                old = {t.key: t for t in S.targets}
                before = set(old)
                fresh, seen, addrs = [], set(), set()
                for cfg in items:
                    t = Target(dict(cfg))
                    # the same box twice is one box: one address, or one thing found on this PC
                    same = (cfg.get("host") or "").strip().lower() or "@" + cfg.get("dyn", "")
                    if t.key in seen or same in addrs:
                        continue
                    seen.add(t.key)
                    addrs.add(same)
                    if t.key in old:
                        # the same object, so probes still in flight land on it
                        t = old.pop(t.key)
                        if t.cfg.get("host") != cfg.get("host"):
                            t.ip = ""
                        t.cfg = dict(cfg)
                    elif t.key in S.gone:
                        # put back moments after it went: the same watch, its history with it
                        t = S.gone.pop(t.key)[0]
                        t.cfg = dict(cfg)
                    fresh.append(t)
                # past the limit, the newest additions are the ones left out; an edit is never one
                cap = max(MAX_BOXES, len(before))
                while len(fresh) > cap:
                    extra = [x for x in fresh if x.key not in before]
                    if not extra:
                        break
                    fresh.remove(extra[-1])
                S.targets = fresh
                now = time.monotonic()
                for k, t in old.items():
                    S.gone[k] = (t, now)
                S.gone = {k: v for k, v in S.gone.items() if now - v[1] < GONE_KEEP}
                S.fresh = False
                S.save()
            fill_dyn()
            # a rename or a new order is not news; a box coming or going is
            if seen != before:
                S.event("Now watching %d address%s" % (len(fresh), "" if len(fresh) == 1 else "es"), "info")
            return self.send('{"ok":true}')
        if p == "/control":
            a = body.get("action")
            if a == "pause":
                S.paused = True
                S.event("Monitoring paused", "info")
            elif a == "resume":
                S.paused = False
                S.event("Monitoring resumed", "info")
            elif a == "reset":
                with S.lock:
                    for t in S.targets:
                        t.samples.clear(); t.long.clear(); t.longt.clear(); t.history.clear(); t.raw.clear()
                        t.timeouts = 0; t.misses = 0; t.now = None
                    S.sample = 0
                    S.started = time.time()
                S.event("Statistics reset", "info")
            elif a == "quit":
                # through shutdown(), so PresentMon and the window go too
                threading.Thread(target=lambda: (time.sleep(0.4), shutdown()), daemon=True).start()
            return self.send('{"ok":true}')
        if p == "/update":
            a = (body or {}).get("action")
            if a == "check":
                UP.recheck()
            elif a == "download":
                UP.download()
            elif a == "apply":
                return self.send(json.dumps({"ok": UP.apply(), "update": UP.payload()}))
            elif a == "skip":
                UP.skip()
            elif a == "seen":
                S.meta["seen"] = VERSION
                S.save()
            elif a == "failseen":
                UP.failed = ""
            elif a == "auto":
                UP.set_auto(body.get("on"))
            return self.send(json.dumps({"ok": True, "update": UP.payload()}))
        if p == "/speed":
            if body.get("action") == "start":
                SPEED.start(int(body.get("seconds") or 10))
            else:
                SPEED.stop()
            return self.send(json.dumps(SPEED.state()))
        if p == "/monitor":
            MON.set(bool(body.get("on")))
            return self.send(json.dumps({"ok": True}))
        if p == "/desktop":
            return self.send(json.dumps(save_desktop(body)))
        if p == "/snap":
            return self.send(json.dumps(snap_window()))
        if p == "/path":
            S.cmd["path"] = body.get("host", "")
            return self.send('{"ok":true}')
        if p == "/mtu":
            S.cmd["mtu"] = body.get("host", "")
            return self.send('{"ok":true}')
        if p == "/conns":
            S.cmd["conns"] = 1
            return self.send('{"ok":true}')
        if p == "/world":
            S.cmd["world"] = 1
            return self.send('{"ok":true}')
        if p == "/relayscan":
            S.cmd["relayscan"] = 1
            return self.send('{"ok":true}')
        if p == "/frames":
            a = body.get("action")
            if a == "start":
                start_capture(body.get("exe", ""), body.get("replay", ""))
            elif a == "stop":
                stop_capture()
            elif a == "reset":
                FC.reset()
            return self.send(json.dumps({"ok": True, "frames": FC.payload()}))
        if p == "/rig":
            S.cmd["rig"] = 1
            return self.send('{"ok":true}')
        if p == "/trace":
            host = body.get("host", "")
            threading.Thread(target=run_trace, args=(host,), daemon=True).start()
            return self.send('{"ok":true}')
        return self.send("not found", "text/plain", 404)


def log_file(key=""):
    """Everything Nitpick has noted, or one watch's part of it, as a file to keep or send."""
    stamp = lambda t: datetime.fromtimestamp(t).isoformat(timespec="milliseconds")
    with S.lock:
        out = {"app": "Nitpick", "version": VERSION, "saved": datetime.now().isoformat(timespec="seconds"),
               "running_since": datetime.fromtimestamp(S.started).isoformat(timespec="seconds")}
        events = [{"time": e.get("at") or e["t"], "kind": e["k"], "what": e["m"]} for e in S.events]
        t = next((x for x in S.targets if x.key == key), None) if key else None
        if not t:
            out["events"] = events
            return out
        c, st = t.cfg, t.stat()
        name = c["name"]
        out["watch"] = {"name": name, "address": c["host"] or t.ip, "group": c["group"],
                        "tested_by": "TCP connect, port %s" % c.get("port") if c.get("probe") == "tcp" else "ping",
                        "slow_above_ms": c.get("highMs", 300)}
        out["now"] = {k: st[k] for k in ("status", "now", "avg", "min", "max", "p95", "p99", "jitter",
                                         "loss60", "lossHour", "spikes10", "timeouts", "n")}
        out["events"] = [e for e in events if e["what"].startswith(name)]
        out["every_second"] = [{"time": stamp(a), "ms": None if v < 0 else v}
                               for a, v in zip(list(t.longt), list(t.long))]
        out["last_checks"] = t.raw_rows()
        return out


def game_search(term):
    """Steam's own store search, for the welcome. The page cannot ask Steam
    directly: the store sends no CORS header."""
    term = term.strip()[:60]
    if len(term) < 2:
        return []
    try:
        from urllib.parse import quote
        # the user's own Steam store; with no Windows region, Steam picks by IP
        cc = "&cc=%s" % GEO.upper() if GEO else ""
        raw = _get("https://store.steampowered.com/api/storesearch/?term=%s&l=english%s" % (quote(term), cc), 8).read()
        items = json.loads(raw.decode("utf-8", "replace")).get("items") or []
    except Exception as e:
        log("game search: %s" % e)
        return []
    return [{"id": it.get("id"), "name": it.get("name", ""), "img": it.get("tiny_image", "")}
            for it in items if it.get("type") == "app"][:8]


def run_trace(host):
    """Three looks at the route, each one shown as it lands."""
    S.trace[host] = {"running": True, "round": 0, "rounds": 3, "hops": [], "error": ""}
    try:
        ip = resolve(host)
        if not ip:
            S.trace[host] = {"running": False, "round": 0, "rounds": 3, "hops": [],
                             "error": "Could not look up %s, so there is no route to follow." % host}
            return
        rounds = []
        for i in range(3):
            rounds.append(route_round(ip))
            S.trace[host] = {"running": i < 2, "round": i + 1, "rounds": 3,
                             "hops": hop_rows(rounds), "error": "", "address": ip}
            if i == 0:          # who owns each step, while the next rounds run
                public = [r[1] for r in rounds[0] if r[1] and not is_private(r[1])]
                threading.Thread(target=resolve_owners, args=(public,), daemon=True).start()
    except Exception as e:
        log("route %s: %s" % (host, e))
        S.trace[host] = {"running": False, "round": 0, "rounds": 3, "hops": [],
                         "error": "The route could not be followed this time."}


# ---------------------------------------------------------------------------
# the window
# ---------------------------------------------------------------------------
# Nitpick draws its own window, but it does not carry an engine to draw it
# with: it uses the one Windows already has, the Edge WebView2 runtime, which
# is Chromium. Nothing is bundled and no browser is started, borrowed, focused
# or closed. pywebview is the thin layer between that and Python.

def _appbg():
    """The page colour, read from tokens.css, so the window opens on it with no
    white flash and the value lives in one place."""
    try:
        css = globals().get("UI") or read_web("tokens.css").decode("utf-8")
        name = re.search(r"--bg:var\(--([\w-]+)\)", css).group(1)
        return re.search(r"--%s:(#[0-9a-fA-F]{6})" % re.escape(name), css).group(1)
    except Exception:
        return "#000000"


APPBG = _appbg()
WEBVIEW2_GET = "https://go.microsoft.com/fwlink/p/?LinkId=2124703"


def window_icon():
    """The same mark as the executable and the favicons."""
    for name in ("nitpick.ico", "icon.svg"):
        path = os.path.join(ASSETS, name) if ASSETS else ""
        if path and os.path.exists(path):
            return path
    return None


def engine_build():
    """The Edge WebView2 runtime's version, or "" if this PC has not got it.
       The keys Microsoft documents for exactly this question."""
    if not IS_WIN:
        return "n/a"
    import winreg
    clients = ("{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}",     # the runtime
               "{2CD8A007-E189-409D-A2C8-9AF4EF3C72AA}",     # beta
               "{0D50BFEC-CD6A-4F9A-964C-C7416E3ACB10}",     # dev
               "{65C35B14-6C1D-4122-AC46-7148CC9D6497}")     # canary
    wide = platform.machine().lower() not in ("x86", "i386", "i686")
    for guid in clients:
        for root, wow in ((winreg.HKEY_CURRENT_USER, ""),
                          (winreg.HKEY_LOCAL_MACHINE, "WOW6432Node\\" if wide else "")):
            path = "SOFTWARE\\%sMicrosoft\\EdgeUpdate\\Clients\\%s" % (wow, guid)
            try:
                with winreg.OpenKey(root, path) as key:
                    build = str(winreg.QueryValueEx(key, "pv")[0] or "")
                    if build and build != "0.0.0.0":
                        return build
            except OSError:
                pass
            except Exception as e:
                log("checking for the web engine: %s" % e)
    return ""


def engine_missing_text():
    """Said to someone who has never heard of a web engine and does not need to."""
    return ("Nitpick needs one free thing from Microsoft to draw its window, and\n"
            "this PC has not got it yet. It is called Microsoft Edge WebView2.\n"
            "\n"
            "Windows 11 comes with it. Some Windows 10 PCs do not.\n"
            "\n"
            "Install it from here, then start Nitpick again:\n"
            "\n"
            "    " + WEBVIEW2_GET + "\n"
            "\n"
            "It is made by Microsoft, it takes about a minute, and nothing else\n"
            "on your PC changes. You will not be asked again.")


def say_engine_missing():
    """There is no console on Windows, so this has to be a window of its own."""
    text = engine_missing_text()
    log("Edge WebView2 is not installed, so there is no window")
    if IS_WIN:
        try:
            import ctypes
            answer = ctypes.windll.user32.MessageBoxW(
                None, text + "\n\nOpen that page now?", "Nitpick", 0x4 | 0x40)
            if answer == 6:                      # yes
                import webbrowser
                webbrowser.open(WEBVIEW2_GET)
            return
        except Exception as e:
            log("could not show the message box: %s" % e)
    print("\n" + text + "\n")


def no_autofill():
    """The engine's own form memory off: no list of what was typed before and
    no autofill colours. The page keeps its own history, drawn as Nitpick."""
    if not IS_WIN:
        return
    try:
        from webview.platforms import edgechromium
    except Exception as e:
        log("could not reach the engine's settings: %s" % e)
        return
    ready = edgechromium.EdgeChrome.on_webview_ready
    if getattr(ready, "_no_autofill", False):
        return

    def on_ready(self, sender, args):
        if args.IsSuccess:
            try:
                s = sender.CoreWebView2.Settings
                s.IsGeneralAutofillEnabled = False
                s.IsPasswordAutosaveEnabled = False
            except Exception as e:
                log("could not turn the engine's autofill off: %s" % e)
        return ready(self, sender, args)
    on_ready._no_autofill = True
    edgechromium.EdgeChrome.on_webview_ready = on_ready


# ---------------------------------------------------------------------------
# the frame
#
# Windows draws no title bar and no frame: the page fills the window edge to
# edge and the board's header is the bar. The window keeps every system style
# a framed window has, so dragging to an edge, Win+arrows, the system menu, the
# shadow, the round corners and the minimise and maximise animations stay
# Windows' own; only the frame's area is taken back (WM_NCCALCSIZE). The page
# says where its bar or an edge was pressed, and Windows' own move or size loop
# takes the mouse from there, so dragging to an edge snaps and every edge resizes.
# ---------------------------------------------------------------------------
FRAME = {"hwnd": 0, "form": None, "proc": None, "old": None, "glass": False, "hole": 0, "hover": False, "away": 0}
GLASS_BUILD = 22621        # acrylic that keeps up with the window
GLASS_TINT = 0x40           # how much of the page's dark the acrylic carries


def can_glass():
    try:
        return IS_WIN and sys.getwindowsversion().build >= GLASS_BUILD
    except Exception:
        return False


if IS_WIN:
    import ctypes as _c
    from ctypes import wintypes as _w
    _u32 = _c.WinDLL("user32", use_last_error=True)
    _LRESULT = _c.c_ssize_t
    _WNDPROC = _c.WINFUNCTYPE(_LRESULT, _w.HWND, _w.UINT, _w.WPARAM, _w.LPARAM)
    _u32.CallWindowProcW.argtypes = [_c.c_void_p, _w.HWND, _w.UINT, _w.WPARAM, _w.LPARAM]
    _u32.CallWindowProcW.restype = _LRESULT
    _u32.DefWindowProcW.argtypes = [_w.HWND, _w.UINT, _w.WPARAM, _w.LPARAM]
    _u32.DefWindowProcW.restype = _LRESULT
    _u32.SetWindowLongPtrW.argtypes = [_w.HWND, _c.c_int, _c.c_void_p]
    _u32.SetWindowLongPtrW.restype = _c.c_void_p
    _u32.PostMessageW.argtypes = [_w.HWND, _w.UINT, _w.WPARAM, _w.LPARAM]
    _u32.SendMessageW.argtypes = [_w.HWND, _w.UINT, _w.WPARAM, _w.LPARAM]
    _u32.SendMessageW.restype = _LRESULT
    _u32.SetWindowPos.argtypes = [_w.HWND, _w.HWND, _c.c_int, _c.c_int, _c.c_int, _c.c_int, _w.UINT]
    _u32.IsZoomed.argtypes = [_w.HWND]
    _u32.GetDpiForWindow.argtypes = [_w.HWND]
    _u32.GetWindowRect.argtypes = [_w.HWND, _c.POINTER(_w.RECT)]

    class _TME(_c.Structure):
        _fields_ = [("size", _w.DWORD), ("flags", _w.DWORD), ("hwnd", _w.HWND), ("hover", _w.DWORD)]

    class _MARGINS(_c.Structure):
        _fields_ = [("l", _c.c_int), ("r", _c.c_int), ("t", _c.c_int), ("b", _c.c_int)]


def _dwm_set(hwnd, attr, value):
    v = _c.c_int(value)
    return _c.windll.dwmapi.DwmSetWindowAttribute(_w.HWND(hwnd), attr, _c.byref(v), 4)


def _frame_px(hwnd):
    """The resize border Windows keeps round a maximised window, off the screen."""
    dpi = _u32.GetDpiForWindow(hwnd) or 96
    m = _u32.GetSystemMetricsForDpi
    return m(33, dpi) + m(92, dpi)          # SM_CYFRAME + SM_CXPADDEDBORDER


def _frame_proc(hwnd, msg, wp, lp):
    old = FRAME["old"]
    if msg == 0x0083 and wp:                                  # WM_NCCALCSIZE
        r = _c.cast(lp, _c.POINTER(_w.RECT)).contents
        whole = (r.left, r.top, r.right, r.bottom)
        # Windows' own pass first: it also says where the old client was, so
        # the page is not moved by the distance the window travelled
        _u32.CallWindowProcW(old, hwnd, msg, wp, lp)
        if _u32.IsZoomed(hwnd):
            # maximised, the window hangs past the screen by its border
            r.top = whole[1] + _frame_px(hwnd)
        else:
            # no frame: the page is the whole window
            r.left, r.top, r.right, r.bottom = whole
        return 0
    if msg == WM_GRAB:
        # on the window's own thread: the page lets go of the mouse, and
        # Windows' own move or size loop takes it from here
        _u32.ReleaseCapture()
        pt = _w.POINT()
        _u32.GetCursorPos(_c.byref(pt))
        if lp and wp == 2 and not _u32.IsZoomed(hwnd):
            # the pointer has gone a few pixels while the page made sure it
            # was a drag: the window catches up, so the spot pressed stays under it
            at = _w.POINT(_c.c_short(lp & 0xFFFF).value, _c.c_short((lp >> 16) & 0xFFFF).value)
            _u32.ClientToScreen(hwnd, _c.byref(at))
            r = _w.RECT()
            _u32.GetWindowRect(hwnd, _c.byref(r))
            _u32.SetWindowPos(hwnd, None, r.left + pt.x - at.x, r.top + pt.y - at.y, 0, 0, 0x0001 | 0x0004 | 0x0010)
        _u32.SendMessageW(hwnd, 0x00A1, wp, (pt.y & 0xFFFF) << 16 | (pt.x & 0xFFFF))   # WM_NCLBUTTONDOWN
        return 0
    if msg == 0x0005:                                          # WM_SIZE
        if wp in (1, 2):                                       # minimised or maximised: what it comes back to
            r = _normal_rect(hwnd)
            FRAME["normal"] = (r.right - r.left, r.bottom - r.top)
        elif wp == 0:
            _u32.PostMessageW(hwnd, WM_FIXSIZE, 0, 0)
        _memory_low(bool(_u32.IsIconic(hwnd)) or FRAME.get("behind", False))
        if FRAME.get("sizing"):
            _page_follow(hwnd)
    if msg == 0x0113 and wp == FIT_TIMER:                      # WM_TIMER: the last size of a drag
        _u32.KillTimer(hwnd, FIT_TIMER)
        _page_fit()
        return 0
    if msg == 0x0113 and wp == SETTLE_TIMER:
        _page_settle(hwnd)
        return 0
    if msg in (0x0231, 0x0232):                               # WM_ENTERSIZEMOVE, WM_EXITSIZEMOVE
        _page_drag(hwnd, msg == 0x0231)
        _page_sizing(msg == 0x0231)
    if msg == WM_FIXSIZE:
        _redock(hwnd)
        # WinForms puts the size back as if a frame were still round it: the
        # window would come back a frame larger each time
        want, FRAME["normal"] = FRAME.get("normal"), None
        r = _w.RECT()
        _u32.GetWindowRect(hwnd, _c.byref(r))
        dw, dh = (r.right - r.left - want[0], r.bottom - r.top - want[1]) if want else (0, 0)
        most = 64 * (_u32.GetDpiForWindow(hwnd) or 96) // 96
        if want and not _u32.IsZoomed(hwnd) and 0 <= dw <= most and 0 <= dh <= most and (dw or dh):
            _u32.SetWindowPos(hwnd, None, 0, 0, want[0], want[1], 0x0002 | 0x0004 | 0x0010)
        return 0
    if msg == WM_MENU:
        _sys_menu(hwnd)
        return 0
    if msg == WM_BEHIND:
        FRAME["behind"] = bool(wp)
        _memory_low(bool(_u32.IsIconic(hwnd)) or FRAME["behind"])
        return 0
    if msg == WM_NUDGE:
        try:
            _nudge()
        except Exception:
            pass
        return 0
    if msg == 0x0086:                                          # WM_NCACTIVATE
        return _u32.CallWindowProcW(old, hwnd, msg, wp, -1)    # no caption to repaint
    return _u32.CallWindowProcW(old, hwnd, msg, wp, lp)


# Every size the engine is given costs its own window ~15 ms at 4K: handed one
# per mouse move, it falls behind and drops nearly every frame. While the
# window is dragged to size, the engine is made as large as the screen once and
# the page is told the window's size instead (DevTools device metrics), which
# costs the page a layout and the engine nothing. Let go, it fits exactly again.
FIT_EVERY = 0.008
FIT_TIMER = 7
SETTLE_TIMER = 8


def _page_drag(hwnd, on):
    """Nothing is done to the engine until the window's size actually changes:
    a plain move leaves it exactly as it is (see _page_fit)."""
    try:
        form = FRAME["form"]
        wv = form.browser.webview
        FRAME["sizing"] = on
        if on:
            cs = form.ClientSize
            FRAME.update(fit=0.0, grown=False, held=False, size0=(cs.Width, cs.Height), emu=None)
        else:
            if FRAME["glass"]:
                frame_backdrop()                       # the blur, set again at the size let go at
            _u32.KillTimer(hwnd, FIT_TIMER)
            if FRAME.get("held"):
                FRAME["held"] = False
                form.ResumeLayout(True)                        # docked again: it fills the window
            if FRAME.get("emu") is not None:
                FRAME["settle"] = wv.CoreWebView2.CallDevToolsProtocolMethodAsync("Emulation.clearDeviceMetricsOverride", "{}")
                _u32.SetTimer(hwnd, SETTLE_TIMER, 16, None)
            FRAME["emu"] = None
    except Exception as e:
        FRAME["sizing"] = False
        log("drag sizing: %s" % e)


def _page_settle(hwnd):
    """Cleared, the engine keeps the page at the size it had when the window
    was resized under the override (a Windows snap does that), until it is
    told its size again: once the clear has landed, it is."""
    t = FRAME.get("settle")
    if t is not None and not t.IsCompleted:
        return
    _u32.KillTimer(hwnd, SETTLE_TIMER)
    FRAME["settle"] = None
    if FRAME.get("sizing"):
        return
    cs = FRAME["form"].ClientSize
    if FRAME.get("grown") or (cs.Width, cs.Height) != FRAME.get("size0"):
        _nudge()


SIZE_LEAD = 96          # css px the page runs on past the window's edge while dragged to size (app.js, winLead)


def _page_metrics(size):
    """The page laid out a little past the window's edge, whatever size the
    engine is, and told the window's own size in its screen size: it keeps
    to the window, and its glass covers whatever the window grows into before
    the page has caught up with it."""
    k = (_u32.GetDpiForWindow(FRAME["hwnd"]) or 96) / 96.0
    w, h = max(1, round(size.Width / k)), max(1, round(size.Height / k))
    lead = SIZE_LEAD if FRAME["glass"] else 0
    return FRAME["form"].browser.webview.CoreWebView2.CallDevToolsProtocolMethodAsync(
        "Emulation.setDeviceMetricsOverride",
        json.dumps({"width": w + lead, "height": h + lead, "screenWidth": w, "screenHeight": h,
                    "deviceScaleFactor": 0, "mobile": False}))


def _page_fit():
    try:
        from System.Drawing import Size
        form = FRAME["form"]
        wv, cs, emu = form.browser.webview, form.ClientSize, FRAME.get("emu")
        if not FRAME.get("held"):
            # the first size of the drag: the window's layout holds the engine where it is
            FRAME["held"] = True
            form.SuspendLayout()
            FRAME["emu"] = _page_metrics(cs)
        elif emu is not None and emu.IsCompleted:
            if not FRAME["grown"]:
                FRAME["grown"] = True
                wa = _work_area(FRAME["hwnd"])
                wv.Size = Size(max(wa[0], cs.Width), max(wa[1], cs.Height))
            elif cs.Width > wv.Width or cs.Height > wv.Height:
                wv.Size = Size(max(wv.Width, cs.Width), max(wv.Height, cs.Height))
            FRAME["emu"] = _page_metrics(cs)
        elif emu is None and wv.Size != cs:
            wv.Size = cs
        else:
            _u32.SetTimer(FRAME["hwnd"], FIT_TIMER, 4, None)       # the page has not taken the last one yet
    except Exception as e:
        log("page fit: %s" % e)
    FRAME["fit"] = time.perf_counter()


def _work_area(hwnd):
    class MI(_c.Structure):
        _fields_ = [("size", _w.DWORD), ("mon", _w.RECT), ("work", _w.RECT), ("flags", _w.DWORD)]
    mi = MI(); mi.size = _c.sizeof(MI)
    _u32.MonitorFromWindow.restype = _c.c_void_p
    _u32.GetMonitorInfoW.argtypes = [_c.c_void_p, _c.c_void_p]
    _u32.GetMonitorInfoW(_u32.MonitorFromWindow(_w.HWND(hwnd), 2), _c.byref(mi))
    return mi.work.right - mi.work.left, mi.work.bottom - mi.work.top


def _page_follow(hwnd):
    wait = FRAME.get("fit", 0.0) + FIT_EVERY - time.perf_counter()
    if wait <= 0:
        _u32.KillTimer(hwnd, FIT_TIMER)
        _page_fit()
    else:
        _u32.SetTimer(hwnd, FIT_TIMER, max(1, int(wait * 1000)), None)


def _page_sizing(on):
    """Windows' move or size loop: the page holds its never-ending motion and
    its redrawing to size until the mouse is let go."""
    try:
        FRAME["form"].browser.webview.CoreWebView2.ExecuteScriptAsync(
            "window.winSizing && winSizing(%s)" % ("true" if on else "false"))
    except Exception as e:
        log("sizing: %s" % e)


def _behind_watch():
    """Once a second: is another app filling the whole screen Nitpick is on,
    in front of it (a game, fullscreen or borderless)? Then nothing of Nitpick
    can be seen, and its engine may give its memory back until that ends. Read
    from what is in front, never from activation messages (see _memory_low)."""
    class MI(_c.Structure):
        _fields_ = [("size", _w.DWORD), ("mon", _w.RECT), ("work", _w.RECT), ("flags", _w.DWORD)]
    _u32.GetForegroundWindow.restype = _w.HWND
    _u32.MonitorFromWindow.restype = _c.c_void_p
    _u32.MonitorFromWindow.argtypes = [_w.HWND, _w.DWORD]
    _u32.GetMonitorInfoW.argtypes = [_c.c_void_p, _c.c_void_p]
    _u32.GetClassNameW.argtypes = [_w.HWND, _c.c_wchar_p, _c.c_int]
    was = False
    while FRAME["hwnd"]:
        now = False
        try:
            me, fg = FRAME["hwnd"], _u32.GetForegroundWindow()
            if fg and fg != me and not _u32.IsIconic(me):
                pid = _w.DWORD()
                _u32.GetWindowThreadProcessId(fg, _c.byref(pid))
                name = _c.create_unicode_buffer(64)
                _u32.GetClassNameW(fg, name, 64)
                mon = _u32.MonitorFromWindow(fg, 2)
                if pid.value != os.getpid() and name.value not in ("Progman", "WorkerW", "Shell_TrayWnd") and mon == _u32.MonitorFromWindow(me, 2):
                    mi, r = MI(), _w.RECT()
                    mi.size = _c.sizeof(MI)
                    _u32.GetMonitorInfoW(mon, _c.byref(mi))
                    _u32.GetWindowRect(fg, _c.byref(r))
                    now = (r.left <= mi.mon.left and r.top <= mi.mon.top and r.right >= mi.mon.right and r.bottom >= mi.mon.bottom)
        except Exception:
            now = False
        if now != was:
            was = now
            _u32.PostMessageW(FRAME["hwnd"], WM_BEHIND, 1 if now else 0, 0)
        time.sleep(1)


# ---------------------------------------------------------------------------
# memory, recorded
#
# Once a minute, every process of Nitpick and its engine: what Windows holds
# for it (the private working set Task Manager shows, and what it has
# committed), the graphics memory Windows counts for it, the engine's own DOM
# counts and the page's own counts. Appended to memory.jsonl in the data
# folder, the last few days kept; /memory.json?hours=N reads it back.
# ---------------------------------------------------------------------------
MEMLOG = os.path.join(DATA, "memory.jsonl")
MEMEVERY = 60
MEMKEEP = 6 * 1024 * 1024
MEM = {"page": {}, "t0": time.time(), "pdh": None}


def _mem_tree():
    """(pid, exe) for this process and everything it started."""
    class PE(_c.Structure):
        _fields_ = [("size", _w.DWORD), ("usage", _w.DWORD), ("pid", _w.DWORD), ("heap", _c.c_void_p), ("mod", _w.DWORD),
                    ("threads", _w.DWORD), ("ppid", _w.DWORD), ("pri", _c.c_long), ("flags", _w.DWORD), ("exe", _c.c_wchar * 260)]
    k = _c.windll.kernel32
    k.CreateToolhelp32Snapshot.restype = _c.c_void_p
    k.Process32FirstW.argtypes = k.Process32NextW.argtypes = [_c.c_void_p, _c.c_void_p]
    k.CloseHandle.argtypes = [_c.c_void_p]
    snap, kids, names = k.CreateToolhelp32Snapshot(2, 0), {}, {}
    e = PE()
    e.size = _c.sizeof(PE)
    ok = k.Process32FirstW(snap, _c.byref(e))
    while ok:
        kids.setdefault(e.ppid, []).append(e.pid)
        names[e.pid] = e.exe
        ok = k.Process32NextW(snap, _c.byref(e))
    k.CloseHandle(snap)
    out, todo = [os.getpid()], [os.getpid()]
    while todo:
        for c in kids.get(todo.pop(), []):
            if c not in out:
                out.append(c)
                todo.append(c)
    return [(p, names.get(p, "")) for p in out]


def _mem_of(pid):
    """(private working set, committed) in MB, as Task Manager counts them."""
    class PMC(_c.Structure):
        _fields_ = [("cb", _w.DWORD), ("faults", _w.DWORD)] + [(n, _c.c_size_t) for n in (
            "peakws", "ws", "qppeak", "qp", "qnppeak", "qnp", "pf", "pfpeak", "private", "privws", "sharedcommit")]
    k = _c.windll.kernel32
    k.OpenProcess.restype = _c.c_void_p
    h = k.OpenProcess(0x1000, False, pid)
    if not h:
        return None
    try:
        m = PMC()
        m.cb = _c.sizeof(PMC)
        if not k.K32GetProcessMemoryInfo(_c.c_void_p(h), _c.byref(m), m.cb):
            return None
        return round(m.privws / 1048576, 1), round(m.private / 1048576, 1)
    finally:
        k.CloseHandle(_c.c_void_p(h))


def _mem_gpu():
    """pid -> (dedicated, shared) graphics memory in MB, from Windows' GPU counters."""
    pdh = _c.windll.pdh
    if MEM["pdh"] is None:
        q, cs = _c.c_void_p(), []
        if pdh.PdhOpenQueryW(None, 0, _c.byref(q)) != 0:
            MEM["pdh"] = False
            return {}
        for name in ("Dedicated Usage", "Shared Usage"):
            c = _c.c_void_p()
            pdh.PdhAddEnglishCounterW(q, "\\GPU Process Memory(*)\\" + name, 0, _c.byref(c))
            cs.append(c)
        MEM["pdh"] = (q, cs)
    if not MEM["pdh"]:
        return {}
    q, cs = MEM["pdh"]

    class ITEM(_c.Structure):
        _fields_ = [("name", _c.c_wchar_p), ("status", _w.DWORD), ("pad", _w.DWORD), ("value", _c.c_longlong)]
    out = {}
    if pdh.PdhCollectQueryData(q) != 0:
        return out
    for i, c in enumerate(cs):
        size, count = _w.DWORD(0), _w.DWORD(0)
        pdh.PdhGetFormattedCounterArrayW(c, 0x400, _c.byref(size), _c.byref(count), None)
        if not size.value:
            continue
        buf = (_c.c_byte * size.value)()
        if pdh.PdhGetFormattedCounterArrayW(c, 0x400, _c.byref(size), _c.byref(count), buf) != 0:
            continue
        for it in _c.cast(buf, _c.POINTER(ITEM))[:count.value]:
            m = re.match(r"pid_(\d+)_", it.name or "")
            if m:
                d = out.setdefault(int(m.group(1)), [0.0, 0.0])
                d[i] += it.value / 1048576
    return {p: (round(v[0], 1), round(v[1], 1)) for p, v in out.items()}


def _mem_engine():
    """The engine's own view: which kind each process is, and its DOM counts."""
    kinds, dom, task = {}, {}, []
    form = FRAME.get("form")
    if form is None:
        return kinds, dom
    try:
        from System import Func, Type

        def ask():
            wv = form.browser.webview.CoreWebView2
            if wv is not None:
                for p in wv.Environment.GetProcessInfos():
                    kinds[int(p.ProcessId)] = str(p.Kind)
                task.append(wv.CallDevToolsProtocolMethodAsync("Memory.getDOMCounters", "{}"))
            return None
        form.Invoke(Func[Type](ask))
        if task and task[0].Wait(5000):
            dom = json.loads(task[0].Result)
    except Exception as e:
        log("memory record: %s" % e)
    return kinds, dom


def memory_sample():
    kinds, dom = _mem_engine()
    gpu = _mem_gpu()
    procs = []
    for pid, exe in _mem_tree():
        m = _mem_of(pid)
        if not m:
            continue
        g = gpu.get(pid, (0.0, 0.0))
        procs.append({"pid": pid, "kind": kinds.get(pid, "Nitpick" if exe.lower().startswith("nitpick") or pid == os.getpid() else exe),
                      "ws": m[0], "commit": m[1], "gpu": g[0], "gpush": g[1]})
    return {"t": datetime.now().isoformat(timespec="seconds"), "up": int(time.time() - MEM["t0"]),
            "procs": procs, "dom": dom, "page": MEM["page"], "quiet": ENGINE["quiet"]}


def memory_watch():
    time.sleep(30)
    if not ENGINE["quiet"]:
        log("LEAK FIX OFF: the engine still copies every response (engine_hook did not run); memory will grow")
    while True:
        try:
            line = json.dumps(memory_sample(), separators=(",", ":"))
            with open(MEMLOG, "a", encoding="utf-8") as f:
                f.write(line + "\n")
            if os.path.getsize(MEMLOG) > MEMKEEP:
                with open(MEMLOG, "r", encoding="utf-8") as f:
                    keep = f.readlines()[-(MEMKEEP // 2 // max(1, len(line))):]
                with open(MEMLOG, "w", encoding="utf-8") as f:
                    f.writelines(keep)
        except Exception as e:
            log("memory record: %s" % e)
        time.sleep(MEMEVERY)


def memory_read(hours):
    out, since = [], time.time() - hours * 3600
    try:
        with open(MEMLOG, encoding="utf-8") as f:
            for line in f:
                try:
                    s = json.loads(line)
                    if datetime.fromisoformat(s["t"]).timestamp() >= since:
                        out.append(s)
                except Exception:
                    pass
    except OSError:
        pass
    return out


def _memory_low(low):
    """WebView2's memory target: Low while minimised, or while another app fills
    the screen in front (_behind_watch). Not by activation: with the page in
    another process, those messages do not reliably match what is in front."""
    if FRAME.get("low") == low:
        return
    try:
        wv = FRAME["form"].browser.webview.CoreWebView2
        if wv is None:
            return
        from Microsoft.Web.WebView2.Core import CoreWebView2MemoryUsageTargetLevel as level
        wv.MemoryUsageTargetLevel = level.Low if low else level.Normal
        FRAME["low"] = low
    except Exception as e:
        log("memory target: %s" % e)


def _redock(hwnd):
    """Restored by ShowWindow, WinForms can leave the page where the minimised
    window was, off in the distance: it goes back to the window's corner."""
    try:
        page = FRAME["form"].browser.webview.Handle.ToInt64()
    except Exception:
        return
    r = _w.RECT()
    _u32.GetWindowRect(page, _c.byref(r))
    at = _w.POINT(r.left, r.top)
    _u32.ScreenToClient(hwnd, _c.byref(at))
    if at.x or at.y:
        _u32.SetWindowPos(page, None, 0, 0, 0, 0, 0x0001 | 0x0004 | 0x0010)   # NOSIZE | NOZORDER | NOACTIVATE


def frame_attach(form):
    """On the window's own thread, before it is first shown."""
    if not IS_WIN or FRAME["hwnd"]:
        return
    try:
        hwnd = form.Handle.ToInt64()
        FRAME["hwnd"], FRAME["form"] = hwnd, form
        FRAME["proc"] = _WNDPROC(_frame_proc)
        FRAME["old"] = _u32.SetWindowLongPtrW(hwnd, -4, _c.cast(FRAME["proc"], _c.c_void_p))   # GWLP_WNDPROC
        _dwm_set(hwnd, 33, 2)                          # DWMWCP_ROUND, the same in every look
        _dwm_set(hwnd, 34, -2)                         # DWMWA_BORDER_COLOR: none
        _u32.SetWindowPos(hwnd, None, 0, 0, 0, 0, 0x0020 | 0x0002 | 0x0001 | 0x0004 | 0x0010)   # FRAMECHANGED
        _hole_make(hwnd)
        threading.Thread(target=_behind_watch, daemon=True).start()
        threading.Thread(target=memory_watch, daemon=True).start()
    except Exception as e:
        log("could not take the title bar over: %s" % e)


# Windows' own Desktop Acrylic (a system backdrop) turns solid grey whenever
# another window is in front, so it never showed while anything else had focus.
# The acrylic accent stays glass either way.
def _accent(hwnd, state, tint=0):
    class ACCENT(_c.Structure):
        _fields_ = [("state", _c.c_int), ("flags", _c.c_int), ("tint", _c.c_uint), ("anim", _c.c_int)]

    class WCA(_c.Structure):
        _fields_ = [("attr", _c.c_int), ("data", _c.c_void_p), ("size", _c.c_size_t)]
    a = ACCENT(state, 2, tint, 0)                      # 2: the tint is used
    d = WCA(19, _c.cast(_c.byref(a), _c.c_void_p), _c.sizeof(a))   # WCA_ACCENT_POLICY
    return _u32.SetWindowCompositionAttribute(_w.HWND(hwnd), _c.byref(d))


def frame_backdrop():
    """Acrylic behind a see-through page, or nothing behind an opaque one."""
    hwnd = FRAME["hwnd"]
    if not hwnd:
        return
    on = FRAME["glass"]
    # extended up from the bottom, not as a whole sheet: a sheet has Windows
    # draw its own caption buttons under the page
    m = _MARGINS(0, 0, 0, 32767) if on else _MARGINS(0, 0, 0, 0)
    _c.windll.dwmapi.DwmExtendFrameIntoClientArea(_w.HWND(hwnd), _c.byref(m))
    _dwm_set(hwnd, 38, 1)                              # no system backdrop
    bg = FRAME.get("bg") or APPBG
    tint = GLASS_TINT << 24 | int(bg[5:7], 16) << 16 | int(bg[3:5], 16) << 8 | int(bg[1:3], 16)
    _accent(hwnd, 4 if on else 0, tint)                # ACCENT_ENABLE_ACRYLICBLURBEHIND, in the page's own dark
    _dwm_set(hwnd, 20, 1)                              # dark: the backdrop's own tint


def frame_glass(on, bg=None):
    """Iris Valmont's window is real glass where Windows can make it. Any other
    look paints the window in its own background colour, so whatever the page
    has not covered yet while the window grows is that colour, not a seam."""
    on = bool(on) and can_glass()
    form = FRAME["form"]
    col = bg if isinstance(bg, str) and re.match(r"^#[0-9a-fA-F]{6}$", bg) else APPBG
    if form is None or (on == FRAME["glass"] and col == FRAME.get("bg")):
        return on
    changed, FRAME["glass"], FRAME["bg"] = on != FRAME["glass"], on, col
    try:
        from System import Func, Type
        from System.Drawing import Color, ColorTranslator

        def apply():
            wv = form.browser.webview
            c = ColorTranslator.FromHtml(col)
            wv.DefaultBackgroundColor = Color.FromArgb(0, 0, 0, 0) if on else c
            form.BackColor = Color.Black if on else c
            if changed:
                frame_backdrop()
                _nudge()
            return None
        form.Invoke(Func[Type](apply))
        for t in ((0.2, 0.6) if changed else ()):
            threading.Timer(t, lambda: _u32.PostMessageW(FRAME["hwnd"], WM_NUDGE, 0, 0)).start()
    except Exception as e:
        log("could not change the window's glass: %s" % e)
    return on


def _nudge():
    """The web view draws nothing over a new backdrop until its size changes,
    so it changes, by a pixel and back. On the window's own thread."""
    wv = FRAME["form"].browser.webview
    wv.Width -= 1
    wv.Width += 1


SC = {"min": 0xF020, "max": 0xF030, "restore": 0xF120, "close": 0xF060}
EDGES = {"left": 10, "right": 11, "top": 12, "topleft": 13, "topright": 14,
         "bottom": 15, "bottomleft": 16, "bottomright": 17, "caption": 2}
WM_GRAB = 0x8001                                            # WM_APP + 1
WM_MENU = 0x8002
WM_NUDGE = 0x8004
WM_FIXSIZE = 0x8005
WM_BEHIND = 0x8006                                          # another app fills the screen in front, or no longer does


def _normal_rect(hwnd):
    class WP(_c.Structure):
        _fields_ = [("len", _w.UINT), ("flags", _w.UINT), ("show", _w.UINT), ("mn", _w.POINT), ("mx", _w.POINT),
                    ("rc", _w.RECT), ("dev", _w.RECT)]
    p = WP()
    p.len = _c.sizeof(WP)
    _u32.GetWindowPlacement(hwnd, _c.byref(p))
    return p.rc


def _sys_menu(hwnd):
    """Windows' own system menu, where the bar was right-clicked."""
    _u32.GetSystemMenu.restype = _w.HMENU
    m = _u32.GetSystemMenu(hwnd, False)
    if not m:
        return
    zoomed, on = _u32.IsZoomed(hwnd), 0
    for sc, ok in ((0xF120, zoomed), (0xF010, not zoomed), (0xF000, not zoomed), (0xF020, True), (0xF030, not zoomed), (0xF060, True)):
        _u32.EnableMenuItem(m, sc, 0 if ok else 1 | 2)                     # MF_GRAYED | MF_DISABLED
    _u32.SetMenuDefaultItem(m, 0xF060, 0)
    pt = _w.POINT()
    _u32.GetCursorPos(_c.byref(pt))
    _u32.TrackPopupMenu.argtypes = [_w.HMENU, _w.UINT, _c.c_int, _c.c_int, _c.c_int, _w.HWND, _c.c_void_p]
    cmd = _u32.TrackPopupMenu(m, 0x0100 | 0x0002, pt.x, pt.y, 0, hwnd, None)   # RETURNCMD | RIGHTBUTTON
    if cmd:
        _u32.PostMessageW(hwnd, 0x0112, cmd, 0)


def frame_cmd(action, edge="", at=None):
    hwnd = FRAME["hwnd"]
    if not hwnd:
        return {"ok": False}
    if action == "max":
        action = "restore" if _u32.IsZoomed(hwnd) else "max"
    if action in SC:
        _u32.PostMessageW(hwnd, 0x0112, SC[action], 0)            # WM_SYSCOMMAND
    elif action == "menu":
        _u32.PostMessageW(hwnd, WM_MENU, 0, 0)
    elif action == "size" and edge in EDGES and (edge == "caption" or not _u32.IsZoomed(hwnd)):
        lp = ((int(at[1]) & 0xFFFF) << 16 | (int(at[0]) & 0xFFFF)) if at and len(at) == 2 else 0
        _u32.PostMessageW(hwnd, WM_GRAB, EDGES[edge], lp)
    return {"ok": True}


def frame_state():
    hwnd = FRAME["hwnd"]
    return {"framed": bool(hwnd), "max": bool(hwnd and _u32.IsZoomed(hwnd)),
            "glass": FRAME["glass"], "canGlass": can_glass()}


# The maximise button is drawn by the page, but Windows 11 only offers its snap
# layouts to a window that says the pointer is on its maximise button. A small
# window of our own, invisible, lies over the page's button and says so.
HOLE = {"cls": None, "proc": None}


def _hole_proc(hwnd, msg, wp, lp):
    if msg == 0x0084:                                          # WM_NCHITTEST
        return 9                                               # HTMAXBUTTON
    if msg in (0x00A1, 0x00A2) and wp == 9:                    # pressed, let go
        if msg == 0x00A2:
            _u32.KillTimer(hwnd, 1)
            frame_cmd("max")
        return 0
    if msg == 0x00A3 and wp == 9:                              # a double click is two
        return 0
    if msg == 0x00A0:                                          # WM_NCMOUSEMOVE
        if not FRAME["hover"]:
            _hole_hover(True)
            _u32.TrackMouseEvent(_c.byref(_TME(_c.sizeof(_TME), 0x02 | 0x10, hwnd, 0)))
            _u32.SetTimer(hwnd, 1, SNAP_DWELL, None)
        return 0
    if msg == 0x02A2:                                          # WM_NCMOUSELEAVE
        _u32.KillTimer(hwnd, 1)
        _hole_hover(False)
        return 0
    if msg == 0x0113 and wp == 1:                              # WM_TIMER: still resting on it
        _u32.KillTimer(hwnd, 1)
        if _snap_layouts():
            FRAME["away"] = 0
            _u32.SetTimer(hwnd, 2, 150, None)
        return 0
    if msg == 0x0113 and wp == 2:                              # the layouts are open
        _snap_watch(hwnd)
        return 0
    if msg == 0x0020:                                          # WM_SETCURSOR
        _u32.SetCursor(_u32.LoadCursorW(None, 32512))
        return 1
    return _u32.DefWindowProcW(hwnd, msg, wp, lp)


# Windows 11 only offers its snap layouts to a maximise button it drew itself,
# and the page's is not one. Resting on ours asks Windows for the same layouts
# with its own shortcut, Win+Z, for the window in front.
SNAP_DWELL = 500


def _snap_layouts():
    hwnd = FRAME["hwnd"]
    if not hwnd or _u32.GetForegroundWindow() != hwnd or _u32.IsIconic(hwnd):
        return False
    if any(_u32.GetAsyncKeyState(k) & 0x8000 for k in (0x01, 0x02, 0x10, 0x11, 0x12, 0x5B, 0x5C)):
        return False                                            # a button or a modifier is held
    if sys.getwindowsversion().build < 22000:
        return False
    _keys([(0x5B, 0), (0x5A, 0), (0x5A, 2), (0x5B, 2)])          # LWin down, Z down, Z up, LWin up
    return True


def _keys(seq):
    class KI(_c.Structure):
        _fields_ = [("vk", _w.WORD), ("scan", _w.WORD), ("flags", _w.DWORD), ("time", _w.DWORD), ("extra", _c.c_void_p)]

    class INPUT(_c.Structure):
        _fields_ = [("type", _w.DWORD), ("ki", KI), ("pad", _c.c_ubyte * 8)]
    arr = (INPUT * len(seq))(*[INPUT(1, KI(vk, 0, fl, 0, None)) for vk, fl in seq])
    _u32.SendInput(len(seq), arr, _c.sizeof(INPUT))


def _cls(h):
    b = _c.create_unicode_buffer(64)
    _u32.GetClassNameW(h, b, 64)
    return b.value


def _snap_watch(hole):
    """Shown by hover, Windows' layouts go when the pointer leaves the button
    and them; opened by the shortcut they stay, so they are closed for it."""
    fg = _u32.GetForegroundWindow()
    if _cls(fg) != "XamlExplorerHostIslandWindow":
        _u32.KillTimer(hole, 2)                                # picked, or closed
        return
    pt = _w.POINT()
    _u32.GetCursorPos(_c.byref(pt))
    _u32.WindowFromPoint.argtypes = [_w.POINT]
    under = _u32.WindowFromPoint(pt)
    if under == FRAME["hole"] or _cls(_u32.GetAncestor(under, 2)) == "Xaml_WindowedPopupClass":
        FRAME["away"] = 0
        return
    FRAME["away"] += 1
    if FRAME["away"] >= 3:
        _u32.KillTimer(hole, 2)
        _keys([(0x1B, 0), (0x1B, 2)])                            # Escape, to the layouts


def _hole_make(parent):
    try:
        class WNDCLASS(_c.Structure):
            _fields_ = [("style", _w.UINT), ("proc", _WNDPROC), ("cbc", _c.c_int), ("cbw", _c.c_int),
                        ("inst", _w.HINSTANCE), ("icon", _w.HICON), ("cur", _w.HANDLE), ("bg", _w.HBRUSH),
                        ("menu", _w.LPCWSTR), ("name", _w.LPCWSTR)]
        HOLE["proc"] = _WNDPROC(_hole_proc)
        wc = WNDCLASS(0, HOLE["proc"], 0, 0, _c.windll.kernel32.GetModuleHandleW(None), None,
                      _u32.LoadCursorW(None, 32512), _c.windll.gdi32.GetStockObject(4), None, "NitpickMaxButton")
        _u32.RegisterClassW(_c.byref(wc))
        HOLE["cls"] = wc
        _u32.CreateWindowExW.restype = _w.HWND
        _u32.CreateWindowExW.argtypes = [_w.DWORD, _w.LPCWSTR, _w.LPCWSTR, _w.DWORD, _c.c_int, _c.c_int,
                                         _c.c_int, _c.c_int, _w.HWND, _w.HMENU, _w.HINSTANCE, _w.LPVOID]
        h = _u32.CreateWindowExW(0x00080000, "NitpickMaxButton", None,     # WS_EX_LAYERED
                                 0x40000000 | 0x04000000, 0, 0, 0, 0,       # WS_CHILD | WS_CLIPSIBLINGS
                                 parent, None, wc.inst, None)
        if h:
            # painted, so it is there to the mouse, and drawn at 1/255, so not to the eye
            _u32.SetLayeredWindowAttributes(h, 0, 1, 2)                     # LWA_ALPHA
            FRAME["hole"] = h
    except Exception as e:
        log("no snap layouts on the maximise button: %s" % e)


def frame_hole(rect):
    """The page's maximise button, in the window's own pixels."""
    h = FRAME["hole"]
    if not h:
        return
    if rect:
        x, y, w, hh = [int(round(v)) for v in rect]
        _u32.SetWindowPos(h, _w.HWND(0), x, y, w, hh, 0x0040 | 0x0010)     # SHOWWINDOW | NOACTIVATE, on top
    else:
        _u32.ShowWindow(h, 0)


def _hole_hover(on):
    """Called on the window's own thread: the page is told without waiting."""
    if on == FRAME["hover"]:
        return
    FRAME["hover"] = on
    try:
        FRAME["form"].browser.webview.CoreWebView2.ExecuteScriptAsync(
            "window.maxHover && maxHover(%s)" % ("true" if on else "false"))
    except Exception as e:
        log("max hover: %s" % e)


def engine_hook():
    """pywebview listens to every request and every response, for events
    Nitpick never uses. WebView2 serves the response event through its
    DevTools network recorder, which keeps a copy of every response the page
    fetches, a few every second, for as long as the window is open: the page
    process grows by the hour. Once the engine is up, nothing listens."""
    if not IS_WIN:
        return
    try:
        from webview.platforms import edgechromium
    except Exception as e:
        log("could not reach the engine: %s" % e)
        return
    E = edgechromium.EdgeChrome
    first = E.on_webview_ready
    if getattr(first, "_nit", False):
        return

    def ready(self, sender, args):
        first(self, sender, args)
        try:
            from Microsoft.Web.WebView2.Core import CoreWebView2WebResourceContext
            cw = sender.CoreWebView2
            cw.WebResourceResponseReceived -= self.on_web_resource_response
            cw.WebResourceRequested -= self.on_web_resource_request
            cw.RemoveWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All)
            ENGINE["quiet"] = True
        except Exception as e:
            log("could not quiet the engine's request events: %s" % e)
    ready._nit = True
    E.on_webview_ready = ready


ENGINE = {"quiet": False}


def engine_hook_check():
    """Runs pywebview's ready handler, hooked, against a stand-in engine that
    records who listens. None when nothing is left listening to requests or
    responses; otherwise what is wrong."""
    from webview.platforms import edgechromium
    E = edgechromium.EdgeChrome
    engine_hook()
    if not getattr(E.on_webview_ready, "_nit", False):
        return "engine_hook is not on EdgeChrome.on_webview_ready"
    if "on_webview_ready" not in E.__init__.__code__.co_names:
        return "pywebview no longer hands on_webview_ready to the engine"
    calls = []

    class Fake:
        def __init__(self, name):
            self._name, self._on, self._ever = name, [], []

        def __getattr__(self, n):
            if n.startswith("_"):
                raise AttributeError(n)
            f = Fake(n)
            object.__setattr__(self, n, f)
            return f

        def __iadd__(self, h):
            self._on.append(h)
            self._ever.append(h)
            return self

        def __isub__(self, h):
            if h in self._on:
                self._on.remove(h)
            return self

        def __call__(self, *a):
            calls.append((self._name,) + tuple(str(x) for x in a))
            return Fake(self._name)
    w = object.__new__(E)
    w.webview, w.pywebview_window = Fake("webview"), Fake("window")
    w.load_url = w.load_html = lambda *a: None
    sender = Fake("sender")
    try:
        E.on_webview_ready(w, sender, Fake("args"))
    except Exception as e:
        return "pywebview's ready handler failed on the stand-in: %r" % e
    finally:
        ENGINE["quiet"] = False
    cw = sender.CoreWebView2
    for ev in ("WebResourceResponseReceived", "WebResourceRequested"):
        if not getattr(cw, ev)._ever:
            return "pywebview no longer listens to %s: look at engine_hook again" % ev
        if getattr(cw, ev)._on:
            return "%s is still listened to after engine_hook" % ev
    add = [c[1:] for c in calls if c[0] == "AddWebResourceRequestedFilter"]
    rem = [c[1:] for c in calls if c[0] == "RemoveWebResourceRequestedFilter"]
    if not add or sorted(add) != sorted(rem):
        return "request filters added %s, removed %s" % (add, rem)
    return None


def frame_hook():
    """Takes the bar over as the window is made, before it is ever drawn with one."""
    if not IS_WIN:
        return
    try:
        from webview.platforms import winforms
    except Exception as e:
        log("could not reach the window: %s" % e)
        return
    F = winforms.BrowserView.BrowserForm
    first = F.update_title_bar_theme
    if getattr(first, "_nit", False):
        return

    def theme(self):
        first(self)
        frame_attach(self)
        place_window(self)
        frame_backdrop()
    theme._nit = True
    F.update_title_bar_theme = theme


# ---------------------------------------------------------------------------
# the graphics chip
#
# Plugged in, the engine draws on the PC's high-performance chip, where opening
# a watch at 4K freezes half as long. On battery it stays on the built-in one,
# and unplugging restarts Nitpick onto it, with the window where it was.
# ---------------------------------------------------------------------------
GPU_FAST = "--force_high_performance_gpu"
GPU_ARGS = "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"
GPU = {"fast": False, "place": None}


def on_mains():
    """Plugged in, or a PC with no battery. Unknown counts as battery."""
    try:
        import ctypes
        b = (ctypes.c_ubyte * 12)()                        # SYSTEM_POWER_STATUS
        return bool(ctypes.windll.kernel32.GetSystemPowerStatus(b)) and (b[0] == 1 or b[1] == 128)
    except Exception:
        return False


def gpu_pick():
    """Before the engine starts. A PC with one chip carries on as before."""
    if not IS_WIN:
        return
    args = " ".join(a for a in os.environ.get(GPU_ARGS, "").split() if a != GPU_FAST)
    GPU["fast"] = on_mains()
    if GPU["fast"]:
        args = (args or "--disable-features=ElasticOverscroll") + " " + GPU_FAST
        threading.Thread(target=gpu_watch, daemon=True).start()
    if args:
        os.environ[GPU_ARGS] = args
    else:
        os.environ.pop(GPU_ARGS, None)
    log("graphics: %s" % ("the high-performance chip" if GPU["fast"] else "the built-in chip"))


def gpu_watch():
    while on_mains():
        time.sleep(5)
    log("unplugged: restarting onto the built-in graphics chip")
    respawn()


def respawn():
    """A fresh copy of us where the window is, then this one closes."""
    place = {"pids": _my_pids(), "at": time.time()}
    hwnd = FRAME["hwnd"]
    if hwnd:
        place["max"] = bool(_u32.IsZoomed(hwnd))
        if place["max"]:
            wp = (_c.c_ubyte * 44)()                       # WINDOWPLACEMENT
            struct.pack_into("<I", wp, 0, 44)
            if _u32.GetWindowPlacement(hwnd, wp):
                place["rect"] = list(struct.unpack_from("<4i", wp, 28))
        else:
            r = _w.RECT()
            if _u32.GetWindowRect(hwnd, _c.byref(r)):
                place["rect"] = [r.left, r.top, r.right, r.bottom]
    try:
        _jwrite(RESPAWN, place)
        me = [sys.executable] if getattr(sys, "frozen", False) else [sys.executable, os.path.abspath(__file__)]
        _spawn(me + sys.argv[1:], HERE)
    except Exception as e:
        log("could not restart onto the built-in chip: %s" % e)
        return
    shutdown(0, install=False)                             # the fresh copy holds the exe


def respawned():
    """Started by respawn(): wait for the old copy to let go of the port and the engine."""
    place = _jread(RESPAWN)
    _rm(RESPAWN)
    if not place or time.time() - place.get("at", 0) > 60:
        return
    _Waiter(place.get("pids", [])).gone(15)
    time.sleep(1)                                          # its engine closes behind it
    GPU["place"] = place


def place_window(form):
    """Puts a restarted window back where the old one was."""
    p = GPU["place"]
    if not p:
        return
    try:
        from System.Drawing import Point, Size
        from System.Windows.Forms import FormStartPosition, FormWindowState
        if p.get("rect"):
            l, t, r, b = p["rect"]
            form.StartPosition = FormStartPosition.Manual
            form.Location, form.Size = Point(l, t), Size(r - l, b - t)
        if p.get("max"):
            form.WindowState = FormWindowState.Maximized
        GPU["place"] = None
    except Exception as e:
        log("could not put the window back: %s" % e)


def run_window(url):
    """Opens the window and does not return until it is closed. The engine owns
       the main thread, so ours runs behind it."""
    import webview

    if IS_WIN:
        # Without this Windows files our window under python's or the launcher's
        # taskbar button instead of giving Nitpick one of its own.
        try:
            import ctypes
            ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID("helpfool.nitpick")
        except Exception:
            pass

    no_autofill()
    engine_hook()
    frame_hook()
    gpu_pick()
    win = webview.create_window(
        "Nitpick", url,
        width=1500, height=940, min_size=(1000, 640),
        background_color=APPBG,
        # pywebview's defaults inject CSS and listeners of their own. These
        # three turn all of that off, so what loads is exactly our page.
        text_select=True, zoomable=True, draggable=True,
    )
    # start() returning is the normal way out. This is the other way: whatever
    # took the window away, the engine goes with it and nothing is left behind.
    win.events.closed += lambda: shutdown()
    # private_mode would forget the theme, the alert choices and where Nit is
    # parked the moment the window closed. The store lives with the settings.
    webview.start(icon=window_icon(), private_mode=False,
                  storage_path=os.path.join(DATA, "webdata"))


# ---------------------------------------------------------------------------
# saving to the desktop
#
# A log as JSON, or a picture of the window, written straight to the desktop
# under a name of its own. Nothing is asked.
# ---------------------------------------------------------------------------
def desktop_dir():
    if IS_WIN:
        try:
            import ctypes
            from ctypes import wintypes
            class GUID(ctypes.Structure):
                _fields_ = [("a", wintypes.DWORD), ("b", wintypes.WORD), ("c", wintypes.WORD), ("d", ctypes.c_ubyte * 8)]
            fid = GUID(0xB4BFCC3A, 0xDB2C, 0x424C, (ctypes.c_ubyte * 8)(0xB0, 0x29, 0x7F, 0xE9, 0x9A, 0x87, 0xC6, 0x41))
            out = ctypes.c_wchar_p()
            if ctypes.windll.shell32.SHGetKnownFolderPath(ctypes.byref(fid), 0, None, ctypes.byref(out)) == 0:
                path = out.value
                ctypes.windll.ole32.CoTaskMemFree(out)
                if path and os.path.isdir(path):
                    return path
        except Exception:
            pass
    d = os.path.join(os.path.expanduser("~"), "Desktop")
    return d if os.path.isdir(d) else os.path.expanduser("~")


def _to_desktop(name, data):
    """Written straight to the desktop under a name of its own: nothing is asked."""
    name = re.sub(r'[\\/:*?"<>|]+', "-", name)
    base, ext = os.path.splitext(os.path.join(desktop_dir(), name))
    path, i = base + ext, 2
    while os.path.exists(path):
        path, i = "%s (%d)%s" % (base, i, ext), i + 1
    try:
        with open(path, "wb") as f:
            f.write(data)
    except OSError as e:
        return {"ok": False, "error": "Windows would not let it be written to the desktop (%s)." % e.strerror}
    return {"ok": True, "path": path, "file": os.path.basename(path)}


def save_desktop(body):
    """A log, as JSON, on the desktop."""
    import base64
    try:
        data = base64.b64decode(body.get("data") or "")
    except Exception:
        return {"ok": False, "error": "The file arrived damaged."}
    name = body.get("name") or "Nitpick log.json"
    if not name.lower().endswith(".json"):
        name += ".json"
    return _to_desktop(name, data)


def _png(w, h, rgba):
    import zlib
    stride = w * 4
    raw = b"".join(b"\x00" + bytes(rgba[y * stride:(y + 1) * stride]) for y in range(h))
    def chunk(kind, body):
        c = struct.pack(">I", len(body)) + kind + body
        return c + struct.pack(">I", zlib.crc32(kind + body) & 0xFFFFFFFF)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)) +
            chunk(b"IDAT", zlib.compress(raw, 6)) + chunk(b"IEND", b""))


def snap_window():
    """The window exactly as it is on the screen, glass and all, as a PNG on
    the desktop. Its round corners are left see-through, as Windows draws them."""
    import math
    hwnd = FRAME["hwnd"] if IS_WIN else 0
    if not hwnd:
        return {"ok": False, "error": "There is no window to take a picture of."}
    old = None
    try:
        _u32.SetThreadDpiAwarenessContext.restype = _c.c_void_p
        _u32.SetThreadDpiAwarenessContext.argtypes = [_c.c_void_p]
        old = _u32.SetThreadDpiAwarenessContext(_c.c_void_p(-4))          # per monitor: real pixels
        r = _w.RECT()
        if _c.windll.dwmapi.DwmGetWindowAttribute(_w.HWND(hwnd), 9, _c.byref(r), _c.sizeof(r)) != 0:   # extended frame bounds
            _u32.GetWindowRect(hwnd, _c.byref(r))
        w, h = r.right - r.left, r.bottom - r.top
        if w <= 0 or h <= 0:
            return {"ok": False, "error": "The window is not on the screen."}
        gdi = _c.windll.gdi32
        gdi.CreateCompatibleDC.restype = gdi.CreateDIBSection.restype = gdi.SelectObject.restype = _c.c_void_p
        gdi.CreateCompatibleDC.argtypes = [_c.c_void_p]
        gdi.SelectObject.argtypes = [_c.c_void_p, _c.c_void_p]
        gdi.DeleteObject.argtypes = gdi.DeleteDC.argtypes = [_c.c_void_p]
        gdi.BitBlt.argtypes = [_c.c_void_p] + [_c.c_int] * 4 + [_c.c_void_p] + [_c.c_int] * 2 + [_w.DWORD]
        _u32.GetDC.restype = _c.c_void_p
        _u32.ReleaseDC.argtypes = [_w.HWND, _c.c_void_p]
        screen = _u32.GetDC(None)
        dc = gdi.CreateCompatibleDC(screen)
        bmi = (_c.c_uint32 * 10)(40, w & 0xFFFFFFFF, (-h) & 0xFFFFFFFF, 1 | 32 << 16, 0, 0, 0, 0, 0, 0)
        bits = _c.c_void_p()
        bm = gdi.CreateDIBSection(dc, bmi, 0, _c.byref(bits), None, 0)
        gdi.SelectObject(dc, bm)
        gdi.BitBlt(dc, 0, 0, w, h, screen, r.left, r.top, 0x40CC0020)       # SRCCOPY | CAPTUREBLT
        bgra = _c.string_at(bits, w * h * 4)
        gdi.DeleteDC(dc)
        gdi.DeleteObject(bm)
        _u32.ReleaseDC(None, screen)
        rgba = bytearray(len(bgra))
        rgba[0::4], rgba[1::4], rgba[2::4] = bgra[2::4], bgra[1::4], bgra[0::4]
        rgba[3::4] = b"\xff" * (w * h)
        if not _u32.IsZoomed(hwnd):
            rad = 8 * (_u32.GetDpiForWindow(hwnd) or 96) / 96.0
            n = int(math.ceil(rad))
            for y in range(n):
                for x in range(n):
                    dx, dy = rad - x - 0.5, rad - y - 0.5
                    a = max(0.0, min(1.0, rad - math.hypot(dx, dy) + 0.5)) if dx > 0 and dy > 0 else 1.0
                    if a >= 1.0:
                        continue
                    for cx, cy in ((x, y), (w - 1 - x, y), (x, h - 1 - y), (w - 1 - x, h - 1 - y)):
                        rgba[(cy * w + cx) * 4 + 3] = int(255 * a)
        stamp = datetime.now().strftime("%Y-%m-%d %H-%M-%S")
        return _to_desktop("Nitpick %s.png" % stamp, _png(w, h, rgba))
    except Exception as e:
        log("snap: %s" % e)
        return {"ok": False, "error": "The picture could not be taken."}
    finally:
        if old:
            _u32.SetThreadDpiAwarenessContext(_c.c_void_p(old))


def engine_check():
    """--engine-check: prove the window would open, without opening one. The
       release build runs this so a missing piece is a failed build rather than
       a dead window on someone's PC."""
    ok = True
    try:
        import webview
        print("pywebview  : present")
    except Exception as e:
        print("pywebview  : MISSING (%s)" % e); ok = False
    if IS_WIN:
        try:
            import webview.platforms.winforms as wf
            print("backend    : %s" % getattr(wf, "renderer", "?"))
            if getattr(wf, "renderer", "") != "edgechromium":
                print("             not WebView2 - the page would be drawn wrong"); ok = False
        except Exception as e:
            print("backend    : MISSING (%s)" % e); ok = False
        build = engine_build()
        print("WebView2   : %s" % (build or "NOT INSTALLED"))
        if not build:
            ok = False
        try:
            bad = engine_hook_check()
        except Exception as e:
            bad = "could not run: %r" % e
        print("leak fix   : %s" % ("on, nothing listens to requests or responses" if not bad else "BROKEN - " + bad))
        if bad:
            ok = False
    # not fatal: with no icon file Windows takes the exe's own, which is ours
    print("icon       : %s" % (window_icon() or "none bundled, the exe's own will be used"))
    return ok


def window_missing():
    """What to say when pywebview is not there. Only ever happens to a source
       checkout: the built app carries it."""
    return ("Nitpick's window needs pywebview, which the built app carries inside it.\n"
            "Running from source, install it once:\n\n"
            "    python3 -m pip install --user pywebview\n")


class Life:
    """Which pages are watching. The dashboard polls once a second, so its
       requests are the heartbeat: no heartbeat for long enough and we leave."""

    def __init__(self):
        self.lock = threading.Lock()
        self.last = 0.0              # any request from any page
        self.ever = False            # a page has talked to us at least once
        self.pages = {}              # id -> {"last": t, "hidden": bool}

    def touch(self, pid):
        with self.lock:
            self.last = time.time()
            self.ever = True
            if pid:
                pg = self.pages.setdefault(pid, {"hidden": False})
                pg["last"] = self.last

    def away(self, pid, hidden):
        """A page went to the background or came back."""
        with self.lock:
            pg = self.pages.get(pid)
            if pg is None:
                return
            pg["hidden"] = bool(hidden)
            pg["last"] = time.time()
            if not hidden:
                self.last = pg["last"]

    def bye(self, pid):
        """True only when the page saying goodbye was the last one here."""
        with self.lock:
            if not pid or pid not in self.pages:
                return False         # never polled us, so not ours to act on
            del self.pages[pid]
            return not self.pages

    def alive(self):
        now = time.time()
        with self.lock:
            return any(now - pg.get("last", 0) < 8 for pg in self.pages.values())

    def verdict(self):
        """(has anyone ever been here, is anyone hidden, seconds since a request)"""
        with self.lock:
            hidden = any(pg.get("hidden") for pg in self.pages.values())
            return self.ever, hidden, time.time() - self.last


LIFE = Life()


class Server(ThreadingHTTPServer):
    # Windows lets a second socket share a port marked reusable, so two copies
    # of Nitpick would both serve 8787 and answer each other's requests.
    # Exclusive use makes the second copy fail to start instead.
    allow_reuse_address = not IS_WIN

    def server_bind(self):
        if IS_WIN and hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()

    def handle_error(self, request, client_address):
        # The default prints to stderr, which pythonw.exe does not have.
        e = sys.exc_info()[1]
        if not isinstance(e, (ConnectionError, TimeoutError)):
            log("request: %s" % e)


def already_open():
    """Opened twice: say so, rather than vanishing. Not when an update started
    us, which reads the exit code instead."""
    if not IS_WIN or "--no-window" in sys.argv or os.environ.get("NITPICK_SPAWNED"):
        return
    where = ""
    try:
        got = json.loads(urlopen("http://127.0.0.1:%d/version" % PORT, timeout=2).read().decode("utf-8"))
        where = got.get("exe", "")
    except Exception:
        pass
    try:
        import ctypes
        ctypes.windll.user32.MessageBoxW(
            None, "Nitpick is already open" + (" (" + where + ")" if where else "") +
            ".\n\nLook for its window, or quit it from its sidebar before opening another copy.",
            "Nitpick", 0x40)
    except Exception:
        pass


def _log_crash(exc_type, exc, tb):
    import traceback
    log("".join(traceback.format_exception(exc_type, exc, tb)).rstrip())


def main():
    sys.excepthook = _log_crash
    if "--frames-helper" in sys.argv:
        i = sys.argv.index("--frames-helper")
        helper_main(sys.argv[i + 1:])
        return
    if "--finish-update" in sys.argv:
        i = sys.argv.index("--finish-update")
        try:
            finish_update(sys.argv[i + 1] if i + 1 < len(sys.argv) else JOB)
        except Exception as e:
            ulog("swap helper crashed: %r" % e)
            raise
        return
    if "--engine-check" in sys.argv:
        sys.exit(0 if engine_check() else 1)
    threading.excepthook = lambda a: _log_crash(a.exc_type, a.exc_value, a.exc_traceback)
    print("Nitpick")
    print("  platform : %s" % platform.platform())
    print("  app      : %s" % HERE)
    print("  settings : %s" % DATA)
    print("  version  : %s" % VERSION)
    if IS_WIN:
        print("  engine   : WebView2 %s" % (engine_build() or "NOT INSTALLED"))
    print("  targets  : %d" % len(S.targets))
    if "--replay" in sys.argv:
        i = sys.argv.index("--replay")
        if i + 1 < len(sys.argv):
            global REPLAY
            REPLAY = sys.argv[i + 1]
            print("  replay    : %s" % REPLAY)
    threading.Thread(target=ping_loop, daemon=True).start()
    threading.Thread(target=worker, daemon=True).start()
    UP.start()                       # now, in the background, then every few hours
    S.meta.pop("monitor", None)      # Keep Watching starts off every launch; only Start Watching turns it on
    respawned()
    try:
        srv = Server(("127.0.0.1", PORT), Handler)
    except OSError:
        print("\n  Port %d is already in use - Nitpick may already be running." % PORT)
        print("  Look for its window.")
        log("port %d is already in use - Nitpick may already be running." % PORT)
        already_open()
        sys.exit(3)
    url = "http://127.0.0.1:%d/" % PORT
    print("  dashboard: %s" % url)
    headless = "--no-window" in sys.argv
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    if headless:
        print("  (no window asked for; press Ctrl+C to stop)\n")
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            print("\nstopped.")
            shutdown()
        return
    # asked before the window, so a PC without the engine gets a sentence
    # rather than a window that never appears or one drawn by Internet Explorer
    if IS_WIN and not engine_build():
        say_engine_missing()
        shutdown(1)
    print("  (close the window to quit)\n")
    try:
        run_window(url)
    except ImportError:
        print(window_missing())
        log("pywebview is missing, so there is no window")
        shutdown(1)
    except KeyboardInterrupt:
        print("\nstopped.")
        shutdown()
    shutdown()


if __name__ == "__main__":
    # Whatever goes wrong is written to the log, never left in an error box on the desktop
    try:
        main()
    except SystemExit:
        raise
    except BaseException as e:
        _log_crash(type(e), e, e.__traceback__)
        os._exit(1)
