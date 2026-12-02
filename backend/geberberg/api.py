"""HTTP API (Flask). All endpoints are JSON-in / JSON-out and stateless."""
from __future__ import annotations

import os
import time
from collections import defaultdict, deque
from pathlib import Path
from typing import Any, Callable

from flask import Flask, jsonify, request, send_from_directory

from . import __version__, algebra, engines, linalg, logic, relations

_DEFAULT_FRONTEND = Path(__file__).resolve().parents[2] / "frontend"


class RateLimiter:
    """Sliding-window limiter, per client address. In-memory: fine for a single process."""

    def __init__(self, per_minute: int):
        self.limit, self.hits = per_minute, defaultdict(deque)

    def allow(self, key: str, now: float | None = None) -> bool:
        if self.limit <= 0:
            return True
        now = time.monotonic() if now is None else now
        q = self.hits[key]
        while q and now - q[0] > 60:
            q.popleft()
        if len(q) >= self.limit:
            return False
        q.append(now)
        if len(self.hits) > 5000:  # bound memory
            for k in [k for k, v in self.hits.items() if not v or now - v[-1] > 60]:
                del self.hits[k]
        return True


CSP = ("default-src 'self'; script-src 'self' https://cdn.jsdelivr.net; "
       "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com; "
       "font-src 'self' https://cdn.jsdelivr.net https://fonts.gstatic.com; img-src 'self' data:; "
       "connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")


def create_app(frontend_dir: str | os.PathLike | None = None, rate_per_minute: int | None = None) -> Flask:
    fdir = Path(frontend_dir or os.environ.get("GEBERBERG_FRONTEND") or _DEFAULT_FRONTEND)
    app = Flask(__name__, static_folder=None)
    app.config["MAX_CONTENT_LENGTH"] = 64 * 1024  # inputs are tiny; reject anything larger
    limiter = RateLimiter(int(os.environ.get("GEBERBERG_RATE", 240)) if rate_per_minute is None else rate_per_minute)
    trust_proxy = os.environ.get("GEBERBERG_TRUST_PROXY") == "1"

    @app.before_request
    def _limit():
        if request.path.startswith("/api/"):
            ip = (request.headers.get("X-Forwarded-For", "").split(",")[0].strip() if trust_proxy else "") or request.remote_addr or "?"
            if not limiter.allow(ip):
                return jsonify(error="rate limit exceeded; try again in a minute"), 429

    @app.after_request
    def _headers(resp):
        resp.headers.setdefault("Content-Security-Policy", CSP)
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("Referrer-Policy", "no-referrer")
        resp.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        if request.path.startswith("/api/"):
            resp.headers["Cache-Control"] = "no-store"
        return resp

    def endpoint(path: str, fn: Callable[[dict[str, Any]], Any]):
        def view():
            body = request.get_json(silent=True)
            if not isinstance(body, dict):
                return jsonify(error="JSON object expected"), 400
            try:
                return jsonify(fn(body))
            except (ValueError, KeyError, TypeError) as exc:
                msg = f"missing field {exc}" if isinstance(exc, KeyError) else str(exc)
                return jsonify(error=msg), 400
        view.__name__ = "ep_" + path.strip("/").replace("/", "_").replace("-", "_")
        app.add_url_rule("/api" + path, view_func=view, methods=["POST"])

    @app.get("/api/health")
    def health():
        return jsonify(status="ok", version=__version__, engines=engines.available())

    # logic
    endpoint("/logic/table", lambda b: logic.truth_table(b["formula"]))
    endpoint("/logic/equivalent", lambda b: logic.equivalent(b["a"], b["b"], b.get("engine", "auto")))
    endpoint("/logic/entails", lambda b: logic.entails(b["premises"], b["conclusion"]))

    # linear algebra
    endpoint("/linalg/rref", lambda b: linalg.rref_payload(b["matrix"], int(b.get("augmented", 0))))
    endpoint("/linalg/det", lambda b: linalg.det_payload(b["matrix"]))
    endpoint("/linalg/inverse", lambda b: linalg.inverse_payload(b["matrix"]))
    endpoint("/linalg/nullspace", lambda b: linalg.nullspace_payload(b["matrix"]))
    endpoint("/linalg/eigen", lambda b: linalg.eigen_payload(b["matrix"]))
    endpoint("/linalg/independence", lambda b: linalg.independence_payload(b["vectors"]))
    endpoint("/linalg/matmul", lambda b: linalg.matmul_payload(b["a"], b["b"]))
    endpoint("/linalg/in-span", lambda b: linalg.span_payload(b["vectors"], b["target"]))
    endpoint("/linalg/rref-sympy", lambda b: engines.sympy_rref(b["matrix"]))

    # abstract algebra
    def grp(b):
        return algebra.build(b["family"], b.get("n", 0), b.get("m", 0))

    endpoint("/algebra/group", lambda b: algebra.describe(grp(b)))
    endpoint("/algebra/subgroups", lambda b: algebra.subgroups_payload(grp(b)))
    endpoint("/algebra/cosets", lambda b: algebra.cosets_payload(grp(b), b["subset"], b.get("side", "left")))
    endpoint("/algebra/check-table",
             lambda b: algebra.describe(algebra.from_table(b["labels"], b["table"])))
    endpoint("/algebra/ring", lambda b: algebra.ring_info(b["n"]))

    # sets, relations, functions
    endpoint("/relations/analyze", lambda b: relations.analyze_relation(b["n"], b["pairs"]))
    endpoint("/functions/analyze", lambda b: relations.analyze_function(b["domain"], b["codomain"], b["mapping"]))

    # static front-end
    @app.get("/")
    def index():
        return send_from_directory(fdir, "index.html")

    @app.get("/<path:name>")
    def static_files(name: str):
        if name.startswith("api/"):
            return jsonify(error="not found"), 404
        return send_from_directory(fdir, name)

    return app
