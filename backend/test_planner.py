import json
import os
import tempfile
import threading
import unittest
from http.server import ThreadingHTTPServer
from urllib.request import Request, urlopen

_temp = tempfile.TemporaryDirectory()
os.environ["EVOLVE_DB"] = os.path.join(_temp.name, "test.sqlite3")
os.environ.pop("EVOLVE_ROUTING_URL", None)
os.environ.pop("EVOLVE_DATASET", None)
from planner import generate
from server import Handler, get_run


class PlannerTests(unittest.TestCase):
    def test_scenarios(self):
        for scenario in ("BASELINE", "CHARGING_REQUIRED"):
            result = generate(scenario)
            self.assertEqual(result["status"], "FEASIBLE")
            self.assertEqual(result["summary"]["vehicles_used"], 10)
            self.assertEqual(result["summary"]["deliveries_assigned"], 50)
            self.assertEqual(result["validation"]["findings"], [])
            self.assertEqual(len({a["delivery_id"] for a in result["assignments"]}), 50)
            self.assertEqual(len(result["charging_sessions"]), int(scenario == "CHARGING_REQUIRED"))
            for route in result["routes"]:
                self.assertGreaterEqual(route["minimum_soc_pct"], route["reserve_soc_pct"])
                self.assertEqual(route["stops"][0]["stop_type"], "DEPOT")
                self.assertEqual(route["stops"][-1]["stop_type"], "RETURN_TO_DEPOT")

    def test_http_and_persistence(self):
        with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            base = f"http://127.0.0.1:{server.server_port}/api/v1"
            try:
                with urlopen(base + "/health") as response:
                    self.assertEqual(json.load(response)["vehicles"], 10)
                body = json.dumps({"planning_date": "2026-01-15", "profile": "DEMO_OPERATIONAL",
                                   "scenario": "BASELINE"}).encode()
                request = Request(base + "/planning-runs", data=body, headers={"Content-Type": "application/json"})
                with urlopen(request) as response:
                    run_id = json.load(response)["id"]
                with urlopen(base + "/planning-runs/latest") as response:
                    run = json.load(response)
                self.assertEqual(run["id"], run_id)
                self.assertEqual(get_run(run_id)["result"]["summary"]["vehicles_used"], 10)
            finally:
                server.shutdown()
                thread.join()


if __name__ == "__main__":
    unittest.main()
