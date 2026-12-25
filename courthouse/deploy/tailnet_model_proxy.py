#!/usr/bin/env python3
"""Serve the built Courthouse frontend and answer its Ollama-style calls with a hosted model.

Binds to loopback only; publish it with `tailscale serve`, never Funnel. The provider key is read
from the systemd credential "inception" and never reaches the browser.

Build the frontend with VITE_OLLAMA_URL=/ollama.
Env: STATIC_DIR, ALLOWED_HOST (host:port the browser uses), STATE_DIRECTORY, DAILY_TOKEN_CAP.
"""
import datetime
import json
import os
import pathlib
import threading
import time
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

UPSTREAM = "https://api.inceptionlabs.ai/v1/chat/completions"
MODEL = "mercury-3"
STATIC_DIR = os.environ.get("STATIC_DIR", "/srv/courthouse")
ALLOWED_HOST = os.environ["ALLOWED_HOST"]
DAILY_TOKEN_CAP = int(os.environ.get("DAILY_TOKEN_CAP", "2000000"))
PER_MINUTE = 120
KEY = (pathlib.Path(os.environ["CREDENTIALS_DIRECTORY"]) / "inception").read_text().strip()
USAGE = pathlib.Path(os.environ.get("STATE_DIRECTORY", ".")) / "usage.json"
lock = threading.Lock()
recent = []


def used(add=0):
    """Tokens used today (UTC), after adding `add`."""
    today = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    with lock:
        try:
            state = json.loads(USAGE.read_text())
        except (OSError, ValueError):
            state = {}
        total = state.get(today, 0) + add
        if add:
            USAGE.write_text(json.dumps({today: total}))
    return total


def throttled():
    now = time.monotonic()
    with lock:
        recent[:] = [t for t in recent if now - t < 60]
        if len(recent) >= PER_MINUTE:
            return True
        recent.append(now)
    return False


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=STATIC_DIR, **kwargs)

    def log_message(self, fmt, *args):
        pass

    def list_directory(self, path):
        self.send_error(404)

    def reply(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def bad_host(self):
        if self.headers.get("Host") == ALLOWED_HOST:
            return False
        self.reply(421, {"error": "unexpected host"})
        return True

    def do_HEAD(self):
        if not self.bad_host():
            super().do_HEAD()

    def do_GET(self):
        if self.bad_host():
            return
        if self.path == "/ollama/api/version":
            return self.reply(200, {"version": "courthouse-proxy"})
        if self.path == "/ollama/api/tags":
            return self.reply(200, {"models": [{"name": MODEL}]})
        super().do_GET()

    def do_POST(self):
        if self.bad_host():
            return
        if self.path != "/ollama/api/generate":
            return self.reply(404, {"error": "not found"})
        # JSON content type plus a same-origin check stops other websites from spending tokens.
        origin = self.headers.get("Origin")
        if origin not in (None, "https://" + ALLOWED_HOST) or not self.headers.get("Content-Type", "").startswith("application/json"):
            return self.reply(403, {"error": "forbidden"})
        length = int(self.headers.get("Content-Length") or 0)
        if not 0 < length <= 64 * 1024:
            return self.reply(413, {"error": "bad request size"})
        try:
            body = json.loads(self.rfile.read(length))
            prompt = str(body["prompt"])
            options = body.get("options") or {}
            temperature = min(1.0, max(0.5, float(options.get("temperature", 0.7))))
            max_tokens = min(1024, max(1, int(options.get("num_predict", 512))))
        except (ValueError, KeyError, TypeError):
            return self.reply(400, {"error": "bad request"})
        if throttled() or used() >= DAILY_TOKEN_CAP:
            return self.reply(429, {"error": "limit reached"})
        request = urllib.request.Request(
            UPSTREAM,
            data=json.dumps({
                "model": MODEL,
                "messages": [{"role": "user", "content": prompt}],
                "temperature": temperature,
                "max_completion_tokens": max_tokens,
                "reasoning_effort": "instant",
            }).encode(),
            headers={"Authorization": "Bearer " + KEY, "Content-Type": "application/json", "User-Agent": "courthouse-proxy"},
        )
        started = time.monotonic()
        try:
            with urllib.request.urlopen(request, timeout=25) as response:
                result = json.load(response)
            text = result["choices"][0]["message"]["content"] or ""
            tokens = int(result.get("usage", {}).get("total_tokens", 0))
        except Exception as error:  # never echo upstream detail to the browser
            print("upstream_error", type(error).__name__, getattr(error, "code", ""), flush=True)
            return self.reply(502, {"error": "model unavailable"})
        total = used(tokens)
        print(f"generate model={MODEL} tokens={tokens} today={total} seconds={time.monotonic() - started:.2f}", flush=True)
        self.reply(200, {"model": MODEL, "response": text, "done": True})


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("PORT", "18450"))), Handler).serve_forever()
