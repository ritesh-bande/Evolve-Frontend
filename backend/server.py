"""Serve the EVOLVE frontend and planning API on the same local origin."""
import json
import os
import sqlite3
import sys
import uuid
from contextlib import closing
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from planner import DAY, fixture, generate

ROOT = Path(__file__).resolve().parent.parent
DB = Path(os.environ.get("EVOLVE_DB", ROOT / "backend" / "runs.sqlite3"))
VEHICLES, DELIVERIES, STATIONS = fixture()


def connect():
    db = sqlite3.connect(DB, timeout=30)
    db.execute("CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, body TEXT NOT NULL)")
    return db


def save_run(scenario):
    result = generate(scenario)
    run = {"id": str(uuid.uuid4()), "created_at": datetime.now(timezone.utc).isoformat(),
           "status": result["status"], "profile": result["profile"], "result": result}
    with closing(connect()) as db, db:
        db.execute("INSERT INTO runs VALUES (?, ?, ?)", (run["id"], run["created_at"], json.dumps(run)))
    return run


def get_run(identifier=None):
    with closing(connect()) as db:
        if identifier:
            row = db.execute("SELECT body FROM runs WHERE id = ?", (identifier,)).fetchone()
        else:
            row = db.execute("SELECT body FROM runs ORDER BY created_at DESC LIMIT 1").fetchone()
    return json.loads(row[0]) if row else None


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def respond(self, status, body):
        data = json.dumps(body, allow_nan=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = urlsplit(self.path).path
        if not path.startswith("/api/"):
            return super().do_GET()
        try:
            if path == "/api/v1/health":
                return self.respond(200, {"status": "ready", "vehicles": len(VEHICLES)})
            if path == "/api/v1/fleet/summary":
                return self.respond(200, {"vehicles": len(VEHICLES), "active_vehicles": len(VEHICLES),
                    "deliveries": len(DELIVERIES), "pending_deliveries": len(DELIVERIES),
                    "stations": len(STATIONS), "connectors": sum(len(s["connectors"]) for s in STATIONS),
                    "available_connectors": sum(c["status"] == "available" for s in STATIONS for c in s["connectors"]),
                    "dataset": "Configured dataset" if os.environ.get("EVOLVE_DATASET") else "Synthetic presentation fixture",
                    "planning_date": DAY})
            if path == "/api/v1/vehicles":
                return self.respond(200, VEHICLES)
            if path == "/api/v1/deliveries":
                return self.respond(200, DELIVERIES)
            if path == "/api/v1/charging/infrastructure":
                return self.respond(200, STATIONS)
            if path.startswith("/api/v1/planning-runs/"):
                key = path.rsplit("/", 1)[1]
                run = get_run(None if key == "latest" else key)
                return self.respond(200 if run or key == "latest" else 404, run or {"detail": "Run not found."} if key != "latest" else run)
            return self.respond(404, {"detail": "Endpoint not found."})
        except (ValueError, OSError, sqlite3.Error) as exc:
            return self.respond(500, {"detail": str(exc)})

    def do_POST(self):
        if urlsplit(self.path).path != "/api/v1/planning-runs":
            return self.respond(404, {"detail": "Endpoint not found."})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 16384:
                return self.respond(400, {"detail": "Invalid request size."})
            body = json.loads(self.rfile.read(length))
            if body.get("planning_date") != DAY or body.get("profile") != "DEMO_OPERATIONAL":
                raise ValueError(f"Use planning date {DAY} and profile DEMO_OPERATIONAL.")
            run = save_run(body.get("scenario", "BASELINE"))
            return self.respond(201, {k: run[k] for k in ("id", "status", "profile")})
        except (ValueError, TypeError, AttributeError) as exc:
            return self.respond(400, {"detail": str(exc)})
        except (OSError, sqlite3.Error) as exc:
            return self.respond(500, {"detail": str(exc)})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    if get_run() is None:
        print("Generating the initial ten-vehicle plan...", flush=True)
        save_run("BASELINE")
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"EVOLVE is ready at http://127.0.0.1:{port}/operations.html", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
