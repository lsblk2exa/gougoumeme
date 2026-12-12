#!/usr/bin/env python3
"""Webhook de déploiement appelé par GitHub Actions.

POST /_deploy  body JSON {"ts": <epoch>, "sha": "..."}
Header X-Signature: sha256=<hmac_sha256(DEPLOY_SECRET, body)>

Si la signature est bonne et récente (< 5 min), lance
`docker compose pull && docker compose up -d` dans /opt/memes.
"""
import hashlib
import hmac
import json
import os
import subprocess
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

SECRET = open(os.environ.get("DEPLOY_SECRET_FILE", "/opt/memes/deploy.secret"), "rb").read().strip()
WORKDIR = os.environ.get("MEMES_DIR", "/opt/memes")
LOCK = threading.Lock()
SEEN = set()


def deploy():
    cmds = [["docker", "compose", "pull"], ["docker", "compose", "up", "-d", "--remove-orphans"], ["docker", "image", "prune", "-f"]]
    out = []
    for c in cmds:
        p = subprocess.run(c, cwd=WORKDIR, capture_output=True, text=True, timeout=600)
        out.append(f"$ {' '.join(c)}\n{p.stdout}{p.stderr}")
        if p.returncode != 0:
            return False, "\n".join(out)
    return True, "\n".join(out)


class H(BaseHTTPRequestHandler):
    def _send(self, code, text):
        body = text.encode()
        self.send_response(code)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path != "/_deploy":
            return self._send(404, "not found")
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > 4096:
            return self._send(400, "bad body")
        body = self.rfile.read(n)
        sig = self.headers.get("X-Signature", "")
        good = "sha256=" + hmac.new(SECRET, body, hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, good):
            return self._send(403, "bad signature")
        try:
            data = json.loads(body)
            ts = int(data["ts"])
        except Exception:
            return self._send(400, "bad json")
        if abs(time.time() - ts) > 300 or sig in SEEN:
            return self._send(403, "expired or replayed")
        SEEN.add(sig)
        if not LOCK.acquire(blocking=False):
            return self._send(409, "deploy already running")
        try:
            ok, log = deploy()
        finally:
            LOCK.release()
        print(f"deploy sha={data.get('sha')} ok={ok}", flush=True)
        self._send(200 if ok else 500, log[-4000:])

    def log_message(self, fmt, *args):
        print("%s - %s" % (self.address_string(), fmt % args), flush=True)


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("PORT", "9000"))), H).serve_forever()
