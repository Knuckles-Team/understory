"""An arbora on this computer with made-up answers, for pictures of the real app.

It serves the operations and the sign-in of a build that was made for it. Nothing of a
real person or deployment is in it: every answer stands in ``gallery_data.json``.

  python scripts/stand_in_arbora.py certificate DIR   make a certificate for localhost
  python scripts/stand_in_arbora.py serve DIR         answer on https://localhost:18443
"""

from __future__ import annotations

import base64
import json
import re
import ssl
import subprocess
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

PORT = 18443
BASE = f"https://localhost:{PORT}"
ISSUER = f"{BASE}/identity"
DATA = Path(__file__).with_name("gallery_data.json")


def certificate(folder: Path) -> None:
    """A certificate that only this computer and a build made for it trust."""
    folder.mkdir(parents=True, exist_ok=True)
    made = ["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "30"]
    names = ["-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost"]
    files = ["-keyout", str(folder / "key.pem"), "-out", str(folder / "ca.pem")]
    subprocess.run([*made, *names, *files], check=True, capture_output=True)


def part(claims: dict[str, object]) -> str:
    return base64.urlsafe_b64encode(json.dumps(claims).encode()).decode().rstrip("=")


def moved(value: object, now: float) -> object:
    """The data with ``@-90`` and ``@ms-90`` read as ninety minutes before now."""
    if isinstance(value, dict):
        return {key: moved(one, now) for key, one in value.items()}
    if isinstance(value, list):
        return [moved(one, now) for one in value]
    if isinstance(value, str) and value.startswith("@ms"):
        return int((now + 60 * float(value[3:])) * 1000)
    if isinstance(value, str) and re.fullmatch(r"@-?\d+", value):
        at = time.gmtime(now + 60 * float(value[1:]))
        return time.strftime("%Y-%m-%dT%H:%M:%SZ", at)
    return value


class Arbora(BaseHTTPRequestHandler):
    def answer(self, status: int, kind: str, text: str) -> None:
        body = text.encode()
        self.send_response(status)
        self.send_header("content-type", kind)
        self.send_header("content-length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        url = urlsplit(self.path)
        if url.path == "/identity/.well-known/openid-configuration":
            at = {"authorization_endpoint": f"{ISSUER}/sign", "token_endpoint": f"{ISSUER}/token"}
            self.answer(200, "application/json", json.dumps({"issuer": ISSUER, **at}))
        elif url.path == "/identity/sign":
            asked = parse_qs(url.query)
            state, back = json.dumps(asked["state"][0]), json.dumps(asked["redirect_uri"][0])
            go = f"location.href={back}+'?code=made-up&state='+encodeURIComponent({state})"
            self.answer(200, "text/html", f"<body style='background:#111c18'><script>setTimeout(()=>{{{go}}},800)</script>")
        elif url.path == "/api/v1/openapi.json":
            answers = json.loads(DATA.read_text(encoding="utf-8"))
            self.answer(200, "application/json", json.dumps(answers["openapi"]))
        else:
            self.answer(404, "text/plain", "")

    def do_POST(self) -> None:
        asked = self.rfile.read(int(self.headers.get("content-length") or 0))
        if self.path == "/identity/token":
            claims = part({"name": "Robin Example", "email": "robin@example.org"})
            tokens = {"access_token": "made-up", "refresh_token": "made-up", "expires_in": 3600}
            self.answer(200, "application/json", json.dumps({**tokens, "id_token": f"{part({})}.{claims}.x"}))
            return
        op, params = self.path.rsplit("/", 1)[-1], json.loads(asked or b"{}")
        answers = json.loads(DATA.read_text(encoding="utf-8"))
        result = answers.get(f"{op}:{params.get('chat_id') or params.get('task_id')}", answers.get(op))
        error = {"code": "NOT_FOUND", "message": "This is not part of the pictures.", "details": {}}
        body = {"ok": result is not None, "result": moved(result, time.time()), "error": error, "meta": {}}
        if result is None:
            print("no answer for", op, flush=True)
        self.answer(200 if result is not None else 404, "application/json", json.dumps(body))

    def log_message(self, format: str, *args: object) -> None:
        """Say nothing."""


def serve(folder: Path) -> None:
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Arbora)
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(folder / "ca.pem", folder / "key.pem")
    server.socket = context.wrap_socket(server.socket, server_side=True)
    print("ready", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    {"certificate": certificate, "serve": serve}[sys.argv[1]](Path(sys.argv[2]))
