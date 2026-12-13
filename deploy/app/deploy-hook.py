#!/usr/bin/env python3
"""Webhook de déploiement appelé par GitHub Actions — sans secret partagé.

L'Action envoie son jeton OIDC GitHub (Authorization: Bearer <jwt>).
Le hook vérifie la signature RS256 avec les clés publiques de GitHub et
exige repository == REPO, ref == refs/heads/main, event == push|workflow_dispatch.
Puis : git fetch + checkout du sha, docker compose build + up -d.

Stdlib uniquement (vérif RSA PKCS#1 v1.5 faite à la main).
"""
import base64
import hashlib
import json
import os
import subprocess
import threading
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

REPO = os.environ.get("REPO", "lsblk2exa/gougoumeme")
AUDIENCE = os.environ.get("AUDIENCE", "gougoumeme-deploy")
ISSUER = "https://token.actions.githubusercontent.com"
JWKS_URL = ISSUER + "/.well-known/jwks"
WORKDIR = os.environ.get("MEMES_DIR", "/opt/memes")
SRC = os.path.join(WORKDIR, "repo")
LOCK = threading.Lock()
SEEN = {}
_jwks = {"at": 0, "keys": {}}

# DigestInfo DER prefix pour SHA-256 (RFC 8017)
SHA256_PREFIX = bytes.fromhex("3031300d060960864801650304020105000420")


def b64u(s):
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def jwks(kid):
    # kid inconnu : on ne recharge les clés GitHub qu'une fois par minute max (anti-abus)
    stale = time.time() - _jwks["at"] > 3600
    if stale or (kid not in _jwks["keys"] and time.time() - _jwks["at"] > 60):
        with urllib.request.urlopen(JWKS_URL, timeout=10) as r:
            data = json.load(r)
        _jwks["keys"] = {
            k["kid"]: (int.from_bytes(b64u(k["n"]), "big"), int.from_bytes(b64u(k["e"]), "big"))
            for k in data["keys"]
            if k.get("kty") == "RSA"
        }
        _jwks["at"] = time.time()
    return _jwks["keys"].get(kid)


def verify_jwt(token, keyfn=jwks):
    h64, p64, s64 = token.split(".")
    header = json.loads(b64u(h64))
    if header.get("alg") != "RS256":
        raise ValueError("alg")
    key = keyfn(header.get("kid"))
    if not key:
        raise ValueError("kid inconnu")
    n, e = key
    k = (n.bit_length() + 7) // 8
    sig = int.from_bytes(b64u(s64), "big")
    if sig >= n:
        raise ValueError("signature")
    em = pow(sig, e, n).to_bytes(k, "big")
    digest = hashlib.sha256(f"{h64}.{p64}".encode()).digest()
    expected = b"\x00\x01" + b"\xff" * (k - 3 - len(SHA256_PREFIX) - 32) + b"\x00" + SHA256_PREFIX + digest
    if em != expected:
        raise ValueError("signature")
    claims = json.loads(b64u(p64))
    now = time.time()
    if claims.get("exp", 0) < now or claims.get("nbf", 0) > now + 60:
        raise ValueError("expiré")
    return claims


def check_claims(c):
    aud = c.get("aud")
    if c.get("iss") != ISSUER:
        return "iss"
    if aud != AUDIENCE and not (isinstance(aud, list) and AUDIENCE in aud):
        return "aud"
    if c.get("repository") != REPO:
        return "repository"
    if c.get("ref") != "refs/heads/main":
        return "ref"
    if c.get("event_name") not in ("push", "workflow_dispatch"):
        return "event"
    return None


def run(cmd, cwd):
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=900)
    return p.returncode, f"$ {' '.join(cmd)}\n{p.stdout}{p.stderr}"


def deploy(sha):
    out = []
    steps = []
    if not os.path.isdir(os.path.join(SRC, ".git")):
        steps.append((["git", "clone", "-q", f"https://github.com/{REPO}.git", SRC], WORKDIR))
    steps += [
        (["git", "fetch", "-q", "origin", "main"], SRC),
        (["git", "checkout", "-q", "--detach", sha], SRC),
        (["docker", "compose", "build", "--pull"], WORKDIR),
        (["docker", "compose", "up", "-d", "--remove-orphans"], WORKDIR),
        (["docker", "image", "prune", "-f"], WORKDIR),
    ]
    for cmd, cwd in steps:
        code, log = run(cmd, cwd)
        out.append(log)
        if code != 0:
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
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            return self._send(401, "missing token")
        try:
            claims = verify_jwt(auth[7:].strip())
        except Exception as e:
            return self._send(403, f"bad token ({e})")
        bad = check_claims(claims)
        if bad:
            return self._send(403, f"claim refusé: {bad}")
        jti = claims.get("jti")
        now = time.time()
        for k in [k for k, v in SEEN.items() if v < now]:
            del SEEN[k]
        if jti in SEEN:
            return self._send(403, "replay")
        SEEN[jti] = claims.get("exp", now + 600)
        sha = claims.get("sha", "")
        if len(sha) != 40 or not all(ch in "0123456789abcdef" for ch in sha):
            return self._send(400, "bad sha")
        if not LOCK.acquire(blocking=False):
            return self._send(409, "deploy already running")
        try:
            ok, log = deploy(sha)
        finally:
            LOCK.release()
        print(f"deploy sha={sha} run={claims.get('run_id')} ok={ok}", flush=True)
        self._send(200 if ok else 500, log[-4000:])

    def log_message(self, fmt, *args):
        print("%s - %s" % (self.headers.get("X-Forwarded-For", self.address_string()), fmt % args), flush=True)


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("PORT", "9000"))), H).serve_forever()
