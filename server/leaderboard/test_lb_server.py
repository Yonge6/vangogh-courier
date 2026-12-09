import copy
import hashlib
import io
import json
import os
import resource
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from contextlib import closing, redirect_stderr
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace
from urllib.parse import urlencode

from server.leaderboard import lb_server as lb


DAY = 20261209
ADMIN = Path(__file__).with_name("admin.py")


def token(number):
    return f"{number:032x}"


def run_payload(day=DAY, player=1, ms=60000, painting="starry", count=12, board="paint"):
    return {"v": 1, "token": token(player), "name": [3, 17], "board": board,
            "painting": painting, "day": day, "n": count, "ms": ms,
            "events": [[3000 + (ms - 3000) * i // (count - 1), -180 + 30 * i, 50]
                       for i in range(count)]}


class RequestStream:
    """Feed HTTP bytes through the real handler without opening a network socket."""

    def __init__(self, request):
        self.input = io.BytesIO(request)
        self.output = bytearray()

    def settimeout(self, timeout):
        pass

    def makefile(self, mode, buffering):
        return self.input

    def sendall(self, data):
        self.output.extend(data)


class LeaderboardTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "lb.db"
        self.app = lb.Leaderboard(self.path)
        self.addCleanup(self.app.close)
        self.now = datetime(2026, 12, 9, 12, tzinfo=lb.BEIJING).timestamp()
        self.server = SimpleNamespace(leaderboard=self.app, clock=lambda: self.now)

    def request(self, method, path, body=b"", headers=None):
        headers = dict(headers or {})
        if method == "POST":
            headers.setdefault("Content-Length", str(len(body)))
        request = f"{method} {path} HTTP/1.1\r\nHost: localhost\r\n"
        request += "".join(f"{name}: {value}\r\n" for name, value in headers.items()) + "\r\n"
        stream = RequestStream(request.encode("ascii") + body)
        lb.Handler(stream, ("127.0.0.1", 12345), self.server)
        head, data = bytes(stream.output).split(b"\r\n\r\n", 1)
        status_line, *header_lines = head.decode("ascii").split("\r\n")
        status = int(status_line.split()[1])
        response_headers = dict(line.split(": ", 1) for line in header_lines)
        self.assertEqual(response_headers["Cache-Control"], "no-store")
        self.assertEqual(response_headers["Content-Type"], "application/json; charset=utf-8")
        self.assertFalse(any(header.lower().startswith("access-control-") for header in response_headers))
        return status, json.loads(data) if data else None, response_headers

    def submit(self, payload, ip="192.0.2.1", status=200):
        code, body, _ = self.request("POST", "/api/lb/run", json.dumps(payload).encode(), {"X-Real-IP": ip})
        self.assertEqual(code, status, body)
        self.assertIs(body["ok"], status == 200)
        if status != 200:
            self.assertTrue(body["why"].isascii())
        return body

    def top(self, board="paint", painting="starry", period="all", day=None, player=None, limit=None):
        params = {"board": board}
        if board == "paint":
            params.update(painting=painting, period=period)
        if day is not None:
            params["day"] = day
        if limit is not None:
            params["limit"] = limit
        headers = {"X-LB-Token": token(player)} if player is not None else {}
        status, body, _ = self.request("GET", "/api/lb/top?" + urlencode(params), headers=headers)
        self.assertEqual(status, 200, body)
        return body

    def admin(self, *args):
        result = subprocess.run([sys.executable, str(ADMIN), *args], check=True, capture_output=True,
                                text=True, env={**os.environ, "LB_DB": str(self.path)})
        return result.stdout

    def test_paint_only_improves_best_and_keeps_latest_name_and_route(self):
        first = self.submit(run_payload())
        self.assertRegex(first["player_id"], r"^[0-9a-f]{8}$")
        self.assertIn(first["tag"], range(1000, 10000))
        self.assertEqual(first["week"], {"rank": 1, "total": 1})
        self.assertEqual((first["best_ms"], first["rank"], first["total"], first["improved"]),
                         (60000, 1, 1, True))
        other = self.submit(run_payload(player=2, ms=55000))
        self.assertNotEqual(first["player_id"], other["player_id"])
        slower = run_payload(ms=70000)
        slower["name"] = [23, 0]
        result = self.submit(slower)
        self.assertEqual((result["player_id"], result["tag"]), (first["player_id"], first["tag"]))
        self.assertEqual((result["best_ms"], result["rank"], result["total"], result["improved"]),
                         (60000, 2, 2, False))
        self.assertEqual(self.top(player=1)["me"]["name"], [23, 0])
        saved = self.app.db.execute("SELECT latest_run FROM players WHERE player_id = ?",
                                    (first["player_id"],)).fetchone()[0]
        self.assertEqual(json.loads(saved)["events"], slower["events"])
        faster = self.submit(run_payload(ms=50000))
        self.assertEqual((faster["best_ms"], faster["rank"], faster["improved"]), (50000, 1, True))
        self.assertEqual([row["ms"] for row in self.top()["rows"]], [50000, 55000])
        self.assertEqual(self.app.db.execute("SELECT count(*) FROM scores").fetchone()[0], 4)

    def test_week_uses_submitted_day_and_beijing_date_across_iso_year(self):
        self.now = datetime(2027, 1, 3, 15, 59, tzinfo=timezone.utc).timestamp()
        sunday = 20270103
        monday = 20270104
        self.submit(run_payload(day=sunday, ms=50000))
        self.now += 60  # Beijing is now Monday, while UTC is still Sunday.
        self.assertEqual(self.top(period="week", day=monday)["total"], 0)
        self.assertEqual(self.top(period="week", day=sunday)["total"], 1)
        self.assertEqual(self.top()["total"], 1)
        new_week = self.submit(run_payload(day=monday, ms=70000))
        self.assertFalse(new_week["improved"])
        self.assertEqual(new_week["best_ms"], 50000)
        self.assertEqual(new_week["week"], {"rank": 1, "total": 1})
        self.assertEqual(self.top(period="week", day=monday)["rows"][0]["ms"], 70000)
        self.assertEqual(self.top(period="week", day=sunday)["rows"][0]["ms"], 50000)
        self.submit(run_payload(day=20270105, player=2))
        self.submit(run_payload(day=20270102, player=3), status=400)
        self.assertEqual({row[0] for row in self.app.db.execute("SELECT DISTINCT period FROM scores")},
                         {"all", "2026-W53", "2027-W01"})

    def test_route_rejections(self):
        baseline = run_payload()
        outside = copy.deepcopy(baseline)
        outside["events"][0][1] = 340.01
        outside_z = copy.deepcopy(baseline)
        outside_z["events"][0][2] = -340.01
        close = copy.deepcopy(baseline)
        close["events"][4][1:3] = [-170, 50]  # Too close to a nonadjacent event.
        duplicate = copy.deepcopy(baseline)
        duplicate["events"][4][1:3] = duplicate["events"][0][1:3]
        speed = copy.deepcopy(baseline)
        speed["events"][1] = [3001, -340, 50]
        early = copy.deepcopy(baseline)
        early["events"][0][0] = 2999
        negative = copy.deepcopy(baseline)
        negative["events"][0][0] = -1
        unordered = copy.deepcopy(baseline)
        unordered["events"][1][0] = 3000
        cases = [
            (outside, 422, "event outside map"), (outside_z, 422, "event outside map"),
            (close, 422, "events too close"), (duplicate, 422, "events too close"),
            (speed, 422, "speed too high"), (early, 422, "first event too early"),
            (negative, 422, "first event too early"),
            (run_payload(ms=14999), 422, "elapsed time outside allowed range"),
            (run_payload(ms=3600001), 422, "elapsed time outside allowed range"),
            ({**baseline, "n": 11}, 400, "wrong house count"),
            ({**baseline, "events": baseline["events"][:-1]}, 400, "wrong event count"),
            ({**baseline, "ms": 60001}, 400, "last event must match elapsed time"),
            ({**baseline, "day": 20261211}, 400, "day outside allowed range"),
            ({**baseline, "day": 20261131}, 400, "invalid day"),
            (run_payload(board="daily", painting="starry", count=3), 400, "wrong daily painting"),
            (run_payload(board="daily", painting="rhone", count=4), 400, "wrong house count"),
            (unordered, 400, "event times must increase"),
        ]
        for payload, status, reason in cases:
            with self.subTest(reason=reason, payload=payload):
                self.assertEqual(self.submit(payload, status=status)["why"], reason)
        for table in ("players", "scores"):
            self.assertEqual(self.app.db.execute(f"SELECT count(*) FROM {table}").fetchone()[0], 0)

    def test_route_boundaries_are_inclusive(self):
        payload = run_payload(ms=15000, board="daily", painting="rhone", count=3)
        # 62 units in one second, less the 26-unit allowance, is exactly 36.
        payload["events"] = [[3000, -340, 340], [4000, -278, 340], [15000, -258, 340]]
        self.submit(payload)
        payload = run_payload(ms=3600000)
        self.submit(payload)

    def test_daily_algorithm_matches_javascript_and_keeps_separate_days(self):
        # Unsigned products calculated with JavaScript's Math.imul(day, 2654435761) >>> 0.
        examples = [(20261209, 3328944009, "rhone", 3), (20261208, 674508248, "sunflowers", 5),
                    (20261210, 1688412474, "starry", 5), (20240229, 1812638165, "almond", 5),
                    (20270104, 804844696, "cafe", 4), (19991231, 839234831, "almond", 5)]
        for day, product, painting, count in examples:
            with self.subTest(day=day):
                self.assertEqual(product % 6, lb.PAINTINGS.index(painting))
                self.assertEqual(3 + product // 512 % 3, count)
                self.assertEqual(lb.daily_assignment(day), (painting, count))
        daily = run_payload(board="daily", painting="rhone", count=3)
        result = self.submit(daily)
        self.assertNotIn("week", result)
        self.assertEqual((result["rank"], result["total"], result["best_ms"]), (1, 1, 60000))
        self.assertFalse(self.submit(run_payload(ms=70000, board="daily", painting="rhone", count=3))["improved"])
        self.assertEqual(self.top(board="daily", day=DAY, player=1)["me"]["ms"], 60000)
        next_day = 20261210
        self.assertEqual(self.top(board="daily", day=next_day)["total"], 0)
        self.submit(run_payload(day=next_day, player=2, board="daily", painting="starry", count=5))
        self.assertIsNone(self.top(board="daily", day=next_day, player=1)["me"])
        self.assertEqual(self.top()["total"], 0)

    def test_limit_by_token_and_ip_and_rolling_hour(self):
        payload = run_payload()
        for index in range(30):
            self.submit(payload, ip=f"192.0.2.{index + 1}")
        self.assertEqual(self.submit(payload, ip="192.0.2.31", status=429)["why"], "token rate limit exceeded")
        self.now += 3599
        self.submit(payload, ip="192.0.2.31", status=429)
        self.now += 1
        self.submit(payload, ip="192.0.2.31")

        for player in range(100, 220):
            self.submit(run_payload(player=player), ip="2001:0db8:0:0:0:0:0:1")
        self.assertEqual(self.submit(run_payload(player=220), ip="2001:db8::1", status=429)["why"],
                         "IP rate limit exceeded")
        self.submit(run_payload(player=220), ip="2001:db8::2")

    def test_body_size_limit(self):
        body = json.dumps(run_payload()).encode()
        padded = body.ljust(8192, b" ")
        self.assertEqual(self.request("POST", "/api/lb/run", padded)[0], 200)
        self.assertEqual(self.request("POST", "/api/lb/run", padded + b" ")[0], 413)
        self.assertEqual(self.request("POST", "/api/lb/run", headers={"Content-Length": "99999999"})[0], 413)

    def test_top_ties_me_admin_ban_and_unban(self):
        slow_first = self.submit(run_payload(player=1, ms=70000))
        fast = self.submit(run_payload(player=2, ms=50000))
        tied = self.submit(run_payload(player=3, ms=50000))
        improved = self.submit(run_payload(player=1, ms=50000))
        self.assertEqual(improved["rank"], 3)
        self.assertFalse(self.submit(run_payload(player=2, ms=50000))["improved"])
        actual = self.top(player=1, limit=2)
        self.assertEqual(actual["total"], 3)
        self.assertEqual([row["player_id"] for row in actual["rows"]], [fast["player_id"], tied["player_id"]])
        self.assertEqual([row["rank"] for row in actual["rows"]], [1, 2])
        self.assertEqual((actual["me"]["player_id"], actual["me"]["rank"]), (slow_first["player_id"], 3))
        self.assertIsNone(self.top(player=99)["me"])

        self.submit(run_payload(player=2, board="daily", painting="rhone", count=3))
        self.assertIn(fast["player_id"], self.admin("list", "paint", "all"))
        self.assertIn(fast["player_id"], self.admin("list", "daily", str(DAY)))
        self.assertIn("hidden", self.admin("ban", fast["player_id"]))
        self.assertNotIn(fast["player_id"], self.admin("list", "starry", "all"))
        hidden = self.top(player=2)
        self.assertIsNone(hidden["me"])
        self.assertEqual(hidden["total"], 2)
        self.assertEqual([row["player_id"] for row in hidden["rows"]], [tied["player_id"], slow_first["player_id"]])
        self.assertEqual([row["rank"] for row in hidden["rows"]], [1, 2])
        self.assertEqual(self.top(period="week", day=DAY)["total"], 2)
        self.assertEqual(self.top(board="daily", day=DAY)["total"], 0)
        self.assertIsNone(self.submit(run_payload(player=2))["rank"])
        self.assertEqual(self.submit(run_payload(player=3))["rank"], 1)
        self.assertIn("visible", self.admin("unban", fast["player_id"]))
        self.assertEqual(self.top(player=2)["me"]["rank"], 1)
        self.assertEqual(self.top(board="daily", day=DAY)["total"], 1)

    def test_storage_hashes_credentials_and_keeps_salt_across_restarts(self):
        ip = "192.0.2.123"
        payload = run_payload()
        payload["token"] = "c714c12b7fce85039d53932ad83cbc15"
        digest = hashlib.sha256(payload["token"].encode()).hexdigest()
        self.submit(payload, ip)
        salt = self.app.db.execute("SELECT value FROM settings WHERE key = 'ip_salt'").fetchone()[0]
        expected_ip = hashlib.sha256(salt + ip.encode()).hexdigest()
        self.assertEqual(self.app.db.execute("SELECT token_hash FROM players").fetchone()[0], digest)
        self.assertEqual(tuple(self.app.db.execute("SELECT token_hash, ip_hash FROM attempts").fetchone()),
                         (digest, expected_ip))
        dump = "\n".join(self.app.db.iterdump())
        self.assertNotIn(payload["token"], dump)
        self.assertNotIn(ip, dump)
        with closing(lb.Leaderboard(self.path)) as reopened:
            self.assertEqual(reopened.ip_salt, salt)
            self.assertEqual(reopened.db.execute("PRAGMA journal_mode").fetchone()[0], "wal")

    def test_backups_are_daily_and_keep_seven_and_attempts_expire(self):
        self.submit(run_payload())
        first = self.path.with_name("backup-20261209.db")
        self.assertTrue(first.is_file())
        with closing(sqlite3.connect(first)) as snapshot:
            self.assertEqual(snapshot.execute("SELECT count(*) FROM players").fetchone()[0], 0)
        self.now += 24 * lb.HOUR
        self.request("GET", "/api/lb/health")
        second = self.path.with_name("backup-20261210.db")
        with closing(sqlite3.connect(second)) as snapshot:
            self.assertEqual(snapshot.execute("SELECT ms FROM scores ORDER BY id").fetchone()[0], 60000)
        self.submit(run_payload(day=20261210, ms=50000))
        with closing(lb.Leaderboard(self.path)) as reopened:
            reopened.maintain(self.now)
        with closing(sqlite3.connect(second)) as snapshot:
            self.assertEqual(snapshot.execute("SELECT ms FROM scores ORDER BY id").fetchone()[0], 60000)
        sentinel = self.path.with_name("backup-unrelated.db")
        sentinel.touch()
        for offset in range(2, 9):
            self.now += 24 * lb.HOUR
            self.request("GET", "/api/lb/health")
            expected = 1 if offset == 2 else 0
            self.assertEqual(self.app.db.execute("SELECT count(*) FROM attempts").fetchone()[0], expected)
        self.assertEqual(sorted(path.name for path in self.path.parent.glob("backup-2026*.db")),
                         [f"backup-202612{day:02d}.db" for day in range(11, 18)])
        self.assertTrue(sentinel.is_file())

    def test_backup_failure_does_not_break_requests_and_backups_have_no_ip_digests(self):
        self.submit(run_payload())
        self.now += 24 * lb.HOUR
        self.request("GET", "/api/lb/health")
        with closing(sqlite3.connect(self.path.with_name("backup-20261210.db"))) as snapshot:
            self.assertEqual(snapshot.execute("SELECT count(*) FROM attempts").fetchone()[0], 0)
            self.assertEqual(snapshot.execute("SELECT count(*) FROM scores").fetchone()[0] > 0, True)
        self.now += 24 * lb.HOUR
        def broken(today):
            raise OSError("disk full")
        self.app.backup = broken
        status, body, _ = self.request("GET", "/api/lb/health")
        self.assertEqual((status, body), (200, {"ok": True}))
        self.submit(run_payload(day=20261211, ms=50000))

    def test_http_errors_and_health(self):
        status, body, _ = self.request("GET", "/api/lb/health")
        self.assertEqual((status, body), (200, {"ok": True}))
        for method, path, expected in [("GET", "/api/lb/missing", 404), ("DELETE", "/api/lb/run", 405),
                                       ("OPTIONS", "/api/lb/health", 405), ("POST", "/api/lb/top", 405)]:
            status, response, headers = self.request(method, path)
            self.assertEqual(status, expected)
            self.assertIs(response["ok"], False)
            if status == 405:
                self.assertIn(headers["Allow"], ("GET", "POST"))
        for query in ("board=paint&period=all", "board=paint&painting=starry&period=week",
                      "board=paint&painting=starry&period=all&limit=101", "board=daily&day=20000230",
                      "board=paint&board=daily", "board=daily&day=20261209&limit=0"):
            self.assertEqual(self.request("GET", "/api/lb/top?" + query)[0], 400)
        captured = io.StringIO()
        with redirect_stderr(captured):
            self.assertEqual(self.request("POST", "/api/lb/run", b"\xff")[0], 400)
            self.assertEqual(self.request("POST", "/api/lb/run", b"[1,2]")[0], 400)
            self.assertEqual(self.request("POST", "/api/lb/run", b'{"x":NaN}')[0], 400)
            self.assertEqual(self.request("POST", "/api/lb/run", b"{}", {"Content-Length": "4"})[0], 400)
            personal = {"X-LB-Token": "secret-token"}
            self.assertEqual(self.request("GET", "/api/lb/top?board=daily&day=20261209", headers=personal)[0], 400)
            self.request("GET", "/secret-token", headers={"X-Real-IP": "192.0.2.1"})
        self.assertNotIn("secret-token", captured.getvalue())
        self.assertNotIn("192.0.2.1", captured.getvalue())

    def test_field_types_and_top_limit(self):
        payload = run_payload()
        for invalid in ({"v": True}, {"token": "A" * 32}, {"name": [True, 1]}, {"name": [24, 0]},
                        {"painting": []}, {"day": str(DAY)}, {"n": 12.0}, {"ms": "60000"},
                        {"events": [[True, 100, 100], *payload["events"][1:]]},
                        {"events": [[3000, "100", 100], *payload["events"][1:]]}):
            with self.subTest(invalid=invalid):
                self.submit({**payload, **invalid}, status=400)
        for player in range(1, 102):
            self.submit(run_payload(player=player))
        self.assertEqual(len(self.top()["rows"]), 50)
        self.assertEqual(len(self.top(limit=100)["rows"]), 100)
        self.assertEqual(self.top(limit=100)["total"], 101)

    def test_rss_after_1000_successful_submissions(self):
        proc_status = Path("/proc/self/status")
        if not proc_status.is_file() and sys.platform != "darwin":
            self.skipTest("process RSS unavailable")
        for player in range(1000):
            self.submit(run_payload(player=player), ip=f"192.0.2.{1 + player // 100}")
        self.assertEqual(self.top()["total"], 1000)
        if proc_status.is_file():
            status = proc_status.read_text()
            rss = next(int(line.split()[1]) * 1024 for line in status.splitlines() if line.startswith("VmRSS:"))
        else:
            # macOS reports peak RSS in bytes, which also bounds current RSS.
            rss = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
        self.assertLessEqual(rss, 40 * 1024 * 1024, f"RSS was {rss / 1024**2:.1f} MiB")


if __name__ == "__main__":
    unittest.main()
