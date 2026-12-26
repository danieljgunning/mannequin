"""A small driver for a Chrome of our own, without a window, over its debugging port. Standard library only.

It has a profile of its own that is thrown away afterwards, so it never touches the one you browse with.
"""
import socket, os, base64, json, struct, subprocess, time, threading, urllib.request, tempfile, shutil, sys
CHROME = os.environ.get("CHROME") or next((p for p in (r"C:\Program Files\Google\Chrome\Application\chrome.exe", r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", shutil.which("google-chrome") or "") if p and os.path.exists(p)), "chrome")

class Chrome:
    def __init__(self, w=1280, h=860, args=(), gpu=True):
        with socket.socket() as q: q.bind(('127.0.0.1', 0)); port = q.getsockname()[1]
        self.dir = tempfile.mkdtemp(prefix='mannequin-chrome-')
        a = [CHROME, '--headless=new', f'--remote-debugging-port={port}', '--remote-allow-origins=*', f'--user-data-dir={self.dir}', '--no-first-run', '--no-default-browser-check', '--enable-precise-memory-info', '--js-flags=--expose-gc', '--mute-audio', f'--window-size={w},{h}', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', *args]
        a += ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] if gpu else ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
        self.p = subprocess.Popen(a + ['about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); self.port = port
        for _ in range(100):
            try: self.pages = json.load(urllib.request.urlopen(f'http://127.0.0.1:{port}/json')); break
            except Exception: time.sleep(.1)
    def page(self):
        t = [p for p in json.load(urllib.request.urlopen(f'http://127.0.0.1:{self.port}/json')) if p['type'] == 'page'][0]
        return Page(t['webSocketDebuggerUrl'], self.port)
    def close(self):
        self.p.terminate()
        try: self.p.wait(5)
        except Exception: self.p.kill()
        time.sleep(.3); shutil.rmtree(self.dir, ignore_errors=True)
    def __enter__(self): return self
    def __exit__(self, *a): self.close()
class Page:
    def __init__(self, url, port):
        path = url.split(str(port), 1)[1]; s = self.s = socket.create_connection(('127.0.0.1', port)); k = base64.b64encode(os.urandom(16)).decode()
        s.sendall(f'GET {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {k}\r\nSec-WebSocket-Version: 13\r\n\r\n'.encode())
        b = b''
        while b'\r\n\r\n' not in b: b += s.recv(1)
        self.n = 0; self.got = {}; self.events = []; self.cv = threading.Condition(); self.wl = threading.Lock(); threading.Thread(target=self._read, daemon=True).start()
        for d in ('Page', 'Runtime', 'Network', 'Performance', 'Log'): self('%s.enable' % d)
    def _exact(self, n):
        b = bytearray()
        while len(b) < n:
            c = self.s.recv(min(1 << 20, n - len(b)))
            if not c: raise EOFError
            b += c
        return bytes(b)
    def _read(self):
        buf = b''
        try:
            while True:
                h = self._exact(2); n = h[1] & 127
                if n == 126: n = struct.unpack('>H', self._exact(2))[0]
                elif n == 127: n = struct.unpack('>Q', self._exact(8))[0]
                buf += self._exact(n)
                if not h[0] & 128: continue
                if h[0] & 15 in (1, 0):
                    m = json.loads(buf)
                    with self.cv:
                        if 'id' in m: self.got[m['id']] = m
                        else: m['at'] = time.time(); self.events.append(m)
                        self.cv.notify_all()
                buf = b''
        except Exception: pass
    def __call__(self, method, _wait=120, _on=None, **params):
        with self.wl:
            self.n += 1; i = self.n; d = json.dumps({'id': i, 'method': method, 'params': params, **({'sessionId': _on} if _on else {})}).encode(); m = os.urandom(4); L = len(d)
            head = b'\x81' + (bytes([128 | L]) if L < 126 else b'\xfe' + struct.pack('>H', L) if L < 65536 else b'\xff' + struct.pack('>Q', L)) + m
            mask = (m * (L // 4 + 1))[:L]; self.s.sendall(head + (int.from_bytes(d, 'big') ^ int.from_bytes(mask, 'big')).to_bytes(L, 'big') if L else head)
        with self.cv:
            if not self.cv.wait_for(lambda: i in self.got, _wait): raise TimeoutError(method)
            r = self.got.pop(i)
        if 'error' in r: raise RuntimeError(f"{method}: {r['error']}")
        return r['result']
    def js(self, code, wait=120):
        """Runs the body of an async function and gives back what it returns."""
        r = self('Runtime.evaluate', _wait=wait, expression='(async()=>{' + code + '})()', awaitPromise=True, returnByValue=True, userGesture=True)
        if 'exceptionDetails' in r: raise RuntimeError(json.dumps(r['exceptionDetails'].get('exception', {}).get('description', r['exceptionDetails']))[:1500])
        return r['result'].get('value')
    def go(self, url): self('Page.navigate', url=url)
    def until(self, cond, wait=60):
        t = time.time()
        while time.time() - t < wait:
            try:
                if self.js('return Boolean(' + cond + ')', wait=3): return time.time() - t
            except Exception: pass
            time.sleep(.05)
        raise TimeoutError(cond)
    def shot(self, file, scale=1, clip=None):
        a = {'format': 'png'}
        if clip: a['clip'] = dict(x=clip[0], y=clip[1], width=clip[2], height=clip[3], scale=scale)
        open(file, 'wb').write(base64.b64decode(self('Page.captureScreenshot', **a)['data']))
    def problems(self):
        out = []
        for e in self.events:
            if e['method'] == 'Runtime.exceptionThrown': out.append(('EXC', e['params']['exceptionDetails'].get('exception', {}).get('description', str(e['params']['exceptionDetails']))[:600]))
            if e['method'] == 'Runtime.consoleAPICalled' and e['params']['type'] in ('error', 'warning', 'assert'): out.append((e['params']['type'], ' '.join(str(a.get('value', a.get('description', '')))[:600] for a in e['params']['args'])))
            if e['method'] == 'Log.entryAdded' and e['params']['entry']['level'] in ('error', 'warning'): out.append(('log', e['params']['entry']['text'][:400] + ' ' + e['params']['entry'].get('url', '')))
        return out
