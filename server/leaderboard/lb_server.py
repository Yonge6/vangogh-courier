"""Swirlstar Courier leaderboard HTTP service."""

import hashlib
import ipaddress
import json
import math
import os
import re
import secrets
import sqlite3
import sys
import tempfile
import time
from contextlib import closing
from datetime import date, datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from typing import NamedTuple, Optional
from urllib.parse import parse_qs


HOST = "127.0.0.1"
PORT = 8797
BEIJING = timezone(timedelta(hours=8))
DEFAULT_DB = "/var/lib/swirlstar-lb/lb.db"
HOUSES = Path(__file__).with_name("houses.json")
PAINTINGS = ("starry", "wheat", "sunflowers", "rhone", "cafe", "almond")
TOKEN = re.compile(r"[0-9a-f]{32}")
MAX_BODY = 8192
HOUR = 3600
RATE_RETENTION = 48 * HOUR

SCHEMA = """
CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS players (
    player_id TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL UNIQUE,
    tag INTEGER NOT NULL,
    name_a INTEGER NOT NULL,
    name_b INTEGER NOT NULL,
    banned INTEGER NOT NULL DEFAULT 0,
    latest_run TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    board TEXT NOT NULL,
    painting TEXT NOT NULL,
    period TEXT NOT NULL,
    player_id TEXT NOT NULL REFERENCES players(player_id),
    ms INTEGER NOT NULL,
    UNIQUE (board, painting, period, player_id)
);
CREATE INDEX IF NOT EXISTS scores_rank ON scores(board, painting, period, ms, id);
CREATE TABLE IF NOT EXISTS attempts (
    at REAL NOT NULL,
    ip_hash TEXT NOT NULL,
    token_hash TEXT
);
CREATE INDEX IF NOT EXISTS attempts_at ON attempts(at);
CREATE INDEX IF NOT EXISTS attempts_ip ON attempts(ip_hash, at);
CREATE INDEX IF NOT EXISTS attempts_token ON attempts(token_hash, at);
"""

VISIBLE_SCORES = """
    FROM scores AS s JOIN players AS p ON p.player_id = s.player_id
    WHERE s.board = ? AND s.painting = ? AND s.period = ? AND p.banned = 0
"""


class ApiError(Exception):
    def __init__(self, status: int, why: str):
        super().__init__(why)
        self.status = status
        self.why = why


class BoardKey(NamedTuple):
    board: str
    painting: str
    period: str


def database_path() -> Path:
    return Path(os.environ.get("LB_DB", DEFAULT_DB))


def beijing_day(timestamp: float) -> date:
    return datetime.fromtimestamp(timestamp, BEIJING).date()


def day_key(day: date) -> int:
    return day.year * 10000 + day.month * 100 + day.day


def parse_day(value: object) -> date:
    if type(value) is int and 10000101 <= value <= 99991231:
        try:
            return date(value // 10000, value // 100 % 100, value % 100)
        except ValueError:
            pass
    raise ApiError(400, "invalid day")


def daily_assignment(day: int) -> tuple[str, int]:
    # Math.imul keeps the low 32 bits, and >>> 0 interprets them as unsigned.
    value = (day * 2654435761) & 0xFFFFFFFF
    return PAINTINGS[value % len(PAINTINGS)], 3 + (value >> 9) % 3


def board_key(board: str, painting: str, period: str, day: date) -> BoardKey:
    if board == "daily":
        return BoardKey(board, daily_assignment(day_key(day))[0], str(day_key(day)))
    if period == "week":
        year, week, _ = day.isocalendar()
        period = f"{year:04d}-W{week:02d}"
    return BoardKey(board, painting, period)


def token_digest(token: object) -> Optional[str]:
    if isinstance(token, str) and TOKEN.fullmatch(token):
        return hashlib.sha256(token.encode("ascii")).hexdigest()
    return None


def validate_run(payload: dict, today: date, counts: dict, radius: int) -> date:
    # Deliberate limit: the game sends nothing before the player joins, so the server cannot hand out
    # a race ticket at the start of a ride. It can only judge whether the ride's shape and pace are
    # possible; anything that slips through is hidden by hand with admin.py ban.
    if type(payload.get("v")) is not int or payload["v"] != 1:
        raise ApiError(400, "invalid version")
    name = payload.get("name")
    if not isinstance(name, list) or len(name) != 2 or any(
        type(index) is not int or not 0 <= index < 24 for index in name
    ):
        raise ApiError(400, "invalid name")
    board = payload.get("board")
    painting = payload.get("painting")
    if board not in ("paint", "daily"):
        raise ApiError(400, "invalid board")
    if not isinstance(painting, str) or painting not in counts:
        raise ApiError(400, "invalid painting")
    day = parse_day(payload.get("day"))
    if abs((day - today).days) > 1:
        raise ApiError(400, "day outside allowed range")
    expected_painting, expected_n = (
        daily_assignment(day_key(day)) if board == "daily" else (painting, counts[painting])
    )
    if painting != expected_painting:
        raise ApiError(400, "wrong daily painting")
    count = payload.get("n")
    if type(count) is not int or count != expected_n:
        raise ApiError(400, "wrong house count")
    events = payload.get("events")
    if not isinstance(events, list) or len(events) != count:
        raise ApiError(400, "wrong event count")
    elapsed = payload.get("ms")
    if type(elapsed) is not int:
        raise ApiError(400, "invalid elapsed time")

    previous_time = None
    for event in events:
        if not isinstance(event, list) or len(event) != 3:
            raise ApiError(400, "invalid event")
        event_time, x, z = event
        if type(event_time) is not int or (previous_time is not None and event_time <= previous_time):
            raise ApiError(400, "event times must increase")
        for coordinate in (x, z):
            if type(coordinate) not in (int, float) or (
                type(coordinate) is float and not math.isfinite(coordinate)
            ):
                raise ApiError(400, "invalid coordinate")
        previous_time = event_time
    if elapsed != previous_time:
        raise ApiError(400, "last event must match elapsed time")
    if not 15000 <= elapsed <= 3600000:
        raise ApiError(422, "elapsed time outside allowed range")
    if events[0][0] < 3000:
        raise ApiError(422, "first event too early")

    for index, (event_time, x, z) in enumerate(events):
        if abs(x) > 340 or abs(z) > 340:
            raise ApiError(422, "event outside map")
        if any(math.hypot(x - px, z - pz) < 20 for _, px, pz in events[:index]):
            raise ApiError(422, "events too close")
        if index:
            previous_time, px, pz = events[index - 1]
            distance = math.hypot(x - px, z - pz)
            seconds = (event_time - previous_time) / 1000
            if distance - 2 * radius > 36 * seconds:
                raise ApiError(422, "speed too high")
    return day


class Leaderboard:
    def __init__(self, path: Path):
        houses = json.loads(HOUSES.read_text(encoding="utf-8"))
        self.counts = houses["paintings"]
        self.radius = houses["radius"]
        self.path = path
        self.backup_day = None
        self.db = sqlite3.connect(path, isolation_level=None)
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA journal_mode=WAL").close()
        self.db.execute("PRAGMA foreign_keys=ON")
        self.db.executescript(SCHEMA)
        self.db.execute(
            "INSERT OR IGNORE INTO settings (key, value) VALUES ('ip_salt', ?)",
            (secrets.token_bytes(32),),
        )
        self.ip_salt = self.db.execute("SELECT value FROM settings WHERE key = 'ip_salt'").fetchone()[0]

    def close(self):
        self.db.close()

    def maintain(self, now: float):
        today = beijing_day(now)
        if self.backup_day == today:
            return
        self.db.execute("DELETE FROM attempts WHERE at <= ?", (now - RATE_RETENTION,))
        self.backup_day = today
        try:
            self.backup(today)
        except (sqlite3.Error, OSError) as error:
            print(f"Leaderboard backup failed ({type(error).__name__})", file=sys.stderr)

    def backup(self, today: date):
        target = self.path.with_name(f"backup-{day_key(today)}.db")
        if not target.exists():
            with tempfile.NamedTemporaryFile(dir=target.parent, prefix=".lb-backup-") as temp:
                with closing(sqlite3.connect(temp.name)) as destination:
                    self.db.backup(destination)
                    destination.execute("DELETE FROM attempts")  # rate-limit digests are kept 48 hours, not a week
                    destination.commit()
                    destination.execute("VACUUM")
                    destination.execute("PRAGMA journal_mode=DELETE").close()
                # The temporary file's context will unlink its original name.
                os.link(temp.name, target)
        backups = [path for path in target.parent.glob("backup-*.db")
                   if path.is_file() and re.fullmatch(r"backup-[0-9]{8}\.db", path.name)]
        for path in sorted(backups, reverse=True)[7:]:
            path.unlink()

    def record_attempt(self, digest: Optional[str], ip: str, now: float):
        ip_hash = hashlib.sha256(self.ip_salt + ip.encode("ascii")).hexdigest()
        with self.db:
            self.db.execute("BEGIN IMMEDIATE")
            self.db.execute("DELETE FROM attempts WHERE at <= ?", (now - RATE_RETENTION,))
            cutoff = now - HOUR
            ip_count = self.db.execute(
                "SELECT count(*) FROM attempts WHERE ip_hash = ? AND at > ?", (ip_hash, cutoff)
            ).fetchone()[0]
            if ip_count >= 120:
                raise ApiError(429, "IP rate limit exceeded")
            if digest is not None:
                token_count = self.db.execute(
                    "SELECT count(*) FROM attempts WHERE token_hash = ? AND at > ?", (digest, cutoff)
                ).fetchone()[0]
                if token_count >= 30:
                    raise ApiError(429, "token rate limit exceeded")
            self.db.execute("INSERT INTO attempts VALUES (?, ?, ?)", (now, ip_hash, digest))

    def submit(self, payload: dict, digest: str, today: date) -> dict:
        day = validate_run(payload, today, self.counts, self.radius)
        board, painting, elapsed = (payload[field] for field in ("board", "painting", "ms"))
        name = payload["name"]
        latest_run = json.dumps({field: payload[field] for field in
                                 ("board", "painting", "day", "events")}, separators=(",", ":"))
        key = board_key(board, painting, "all", day)
        with self.db:
            self.db.execute("BEGIN IMMEDIATE")
            player = self.db.execute(
                "SELECT player_id, tag, banned FROM players WHERE token_hash = ?", (digest,)
            ).fetchone()
            if player is None:
                player_id = secrets.token_hex(4)
                while self.db.execute("SELECT 1 FROM players WHERE player_id = ?", (player_id,)).fetchone():
                    player_id = secrets.token_hex(4)
                tag = 1000 + secrets.randbelow(9000)
                banned = False
                self.db.execute(
                    "INSERT INTO players (player_id, token_hash, tag, name_a, name_b, latest_run) "
                    "VALUES (?, ?, ?, ?, ?, ?)", (player_id, digest, tag, *name, latest_run),
                )
            else:
                player_id, tag, banned = player
                self.db.execute(
                    "UPDATE players SET name_a = ?, name_b = ?, latest_run = ? WHERE player_id = ?",
                    (*name, latest_run, player_id),
                )

            improved = self.save_score(key, player_id, elapsed)
            score = self.score(key, player_id)
            result = {"ok": True, "player_id": player_id, "tag": tag,
                      "best_ms": score["ms"], "improved": improved,
                      "rank": None if banned else self.rank(key, score), "total": self.total(key)}
            if board == "paint":
                week = board_key(board, painting, "week", day)
                self.save_score(week, player_id, elapsed)
                weekly_score = self.score(week, player_id)
                result["week"] = {"rank": None if banned else self.rank(week, weekly_score),
                                  "total": self.total(week)}
        return result

    def save_score(self, key: BoardKey, player_id: str, elapsed: int) -> bool:
        # Assign a fresh sequence number only when this time becomes the best.
        cursor = self.db.execute("""
            INSERT INTO scores (board, painting, period, player_id, ms) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT (board, painting, period, player_id) DO UPDATE
            SET ms = excluded.ms, id = excluded.id WHERE excluded.ms < scores.ms
        """, (*key, player_id, elapsed))
        return cursor.rowcount == 1

    def score(self, key: BoardKey, player_id: str) -> sqlite3.Row:
        return self.db.execute(
            "SELECT ms, id FROM scores WHERE board = ? AND painting = ? AND period = ? AND player_id = ?",
            (*key, player_id),
        ).fetchone()

    def total(self, key: BoardKey) -> int:
        return self.db.execute("SELECT count(*) " + VISIBLE_SCORES, key).fetchone()[0]

    def rank(self, key: BoardKey, score: sqlite3.Row) -> int:
        return 1 + self.db.execute(
            "SELECT count(*) " + VISIBLE_SCORES + " AND (s.ms, s.id) < (?, ?)",
            (*key, score["ms"], score["id"]),
        ).fetchone()[0]

    @staticmethod
    def public_row(rank: int, row: sqlite3.Row) -> dict:
        return {"rank": rank, "player_id": row["player_id"], "name": [row["name_a"], row["name_b"]],
                "tag": row["tag"], "ms": row["ms"]}

    def rows(self, key: BoardKey, limit: int):
        cursor = self.db.execute(
            "SELECT s.ms, p.player_id, p.name_a, p.name_b, p.tag " + VISIBLE_SCORES
            + " ORDER BY s.ms, s.id LIMIT ?", (*key, limit),
        )
        with closing(cursor):
            for rank, row in enumerate(cursor, 1):
                yield self.public_row(rank, row)

    def top(self, key: BoardKey, limit: int, digest: Optional[str]) -> dict:
        with self.db:
            self.db.execute("BEGIN")
            total = self.total(key)
            rows = list(self.rows(key, limit))
            me = None
            if digest is not None:
                own = self.db.execute(
                    "SELECT s.id, s.ms, p.player_id, p.name_a, p.name_b, p.tag " + VISIBLE_SCORES
                    + " AND p.token_hash = ?", (*key, digest),
                ).fetchone()
                if own is not None:
                    me = self.public_row(self.rank(key, own), own)
        return {"ok": True, "total": total, "rows": rows, "me": me}

    def set_banned(self, player_id: str, banned: bool) -> bool:
        cursor = self.db.execute("UPDATE players SET banned = ? WHERE player_id = ?", (banned, player_id))
        return cursor.rowcount == 1


def parse_top(query: str, counts: dict, today: date) -> tuple[BoardKey, int]:
    fields = parse_qs(query, keep_blank_values=True)
    if any(len(values) != 1 for values in fields.values()):
        raise ApiError(400, "duplicate query parameter")
    params = {key: values[0] for key, values in fields.items()}
    board = params.get("board")
    painting = params.get("painting", "")
    period = params.get("period", "")
    if board not in ("paint", "daily"):
        raise ApiError(400, "invalid board")
    if ("painting" in params or board == "paint") and painting not in counts:
        raise ApiError(400, "invalid painting")
    if ("period" in params or board == "paint") and period not in ("week", "all"):
        raise ApiError(400, "invalid period")
    day = today
    if "day" in params or board == "daily" or period == "week":
        raw_day = params.get("day", "")
        if not re.fullmatch(r"[0-9]{8}", raw_day):
            raise ApiError(400, "invalid day")
        day = parse_day(int(raw_day))
    limit = params.get("limit", "50")
    if not re.fullmatch(r"[0-9]{1,3}", limit) or not 1 <= int(limit) <= 100:
        raise ApiError(400, "invalid limit")
    return board_key(board, painting, period, day), int(limit)


def invalid_json_constant(_: str):
    raise ValueError("invalid JSON constant")


class Handler(BaseHTTPRequestHandler):
    timeout = 5
    server_version = "swirlstar-lb"
    default_request_version = "HTTP/1.0"
    ROUTES = {"/api/lb/health": "GET", "/api/lb/top": "GET", "/api/lb/run": "POST"}

    def __getattr__(self, name):
        # BaseHTTPRequestHandler looks up do_<METHOD> for each request.
        if name.startswith("do_"):
            return self.dispatch
        raise AttributeError(name)

    def log_message(self, format, *args):
        # The default log includes the peer IP and the raw request line.
        pass

    def send_error(self, code, message=None, explain=None):
        # Request syntax errors also use the JSON response format.
        self.reply(code, {"ok": False, "why": self.responses.get(code, ("HTTP error",))[0]})

    def reply(self, status: int, payload: dict, allow: Optional[str] = None):
        body = json.dumps(payload, separators=(",", ":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        if allow:
            self.send_header("Allow", allow)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def read_run(self, leaderboard: Leaderboard, now: float) -> dict:
        lengths = self.headers.get_all("Content-Length", [])
        if len(lengths) != 1 or not re.fullmatch(r"[0-9]+", lengths[0]):
            raise ApiError(400, "invalid content length")
        raw_length = lengths[0].lstrip("0") or "0"
        if len(raw_length) > 4 or int(raw_length) > MAX_BODY:
            raise ApiError(413, "request too large")
        if "Transfer-Encoding" in self.headers:
            raise ApiError(400, "unsupported transfer encoding")
        length = int(raw_length)
        body = self.rfile.read(length)
        try:
            payload = json.loads(body.decode("utf-8"), parse_constant=invalid_json_constant)
        except (ValueError, RecursionError):
            payload = None
        digest = token_digest(payload.get("token")) if isinstance(payload, dict) else None
        try:
            ip = str(ipaddress.ip_address(self.headers.get("X-Real-IP", "")))
        except ValueError:
            ip = self.client_address[0]
        leaderboard.record_attempt(digest, ip, now)
        if len(body) != length or not isinstance(payload, dict):
            raise ApiError(400, "invalid JSON body")
        if digest is None:
            raise ApiError(400, "invalid token")
        return leaderboard.submit(payload, digest, beijing_day(now))

    def dispatch(self):
        path, _, query = self.path.partition("?")
        method = self.ROUTES.get(path)
        now = self.server.clock()
        leaderboard = self.server.leaderboard
        try:
            leaderboard.maintain(now)
            if method is None:
                raise ApiError(404, "unknown path")
            if self.command != method:
                raise ApiError(405, "method not allowed")
            if path == "/api/lb/health":
                result = {"ok": True}
            elif path == "/api/lb/top":
                key, limit = parse_top(query, leaderboard.counts, beijing_day(now))
                token = self.headers.get("X-LB-Token")
                digest = token_digest(token)
                if token is not None and digest is None:
                    raise ApiError(400, "invalid token")
                result = leaderboard.top(key, limit, digest)
            else:
                result = self.read_run(leaderboard, now)
        except ApiError as error:
            self.reply(error.status, {"ok": False, "why": error.why}, method if error.status == 405 else None)
        except (sqlite3.Error, OSError) as error:
            print(f"Leaderboard request failed ({type(error).__name__})", file=sys.stderr)
            self.reply(500, {"ok": False, "why": "internal error"})
        else:
            self.reply(200, result)


class LeaderboardHTTPServer(HTTPServer):
    clock = staticmethod(time.time)

    def __init__(self, leaderboard: Leaderboard):
        self.leaderboard = leaderboard
        super().__init__((HOST, PORT), Handler)

    def handle_error(self, request, client_address):
        print("Leaderboard connection failed", file=sys.stderr)


def main():
    with closing(Leaderboard(database_path())) as leaderboard:
        with LeaderboardHTTPServer(leaderboard) as server:
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass


if __name__ == "__main__":
    main()
