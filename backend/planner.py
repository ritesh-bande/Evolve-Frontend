"""Deterministic EV vehicle routing with time windows and battery constraints."""
from __future__ import annotations

import json
import math
import os
import random
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode
from urllib.request import urlopen

DATASET = None
if os.environ.get("EVOLVE_DATASET"):
    with open(os.environ["EVOLVE_DATASET"], encoding="utf-8") as source:
        DATASET = json.load(source)
DEPOT = DATASET["depot"] if DATASET else {"latitude": 21.1458, "longitude": 79.0882}
DAY = DATASET["planning_date"] if DATASET else "2026-01-15"
TZ = timezone(timedelta(hours=5, minutes=30))
START = datetime.fromisoformat(DATASET["shift_start"].replace("Z", "+00:00")) if DATASET else datetime.fromisoformat(DAY + "T08:00:00").replace(tzinfo=TZ)
END = datetime.fromisoformat(DATASET["shift_end"].replace("Z", "+00:00")) if DATASET else START + timedelta(hours=10)


def stamp(t):
    return t.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def point(lat, lon):
    return {"latitude": round(lat, 6), "longitude": round(lon, 6)}


def fixture():
    if DATASET:
        vehicles, deliveries, stations = (DATASET[k] for k in ("vehicles", "deliveries", "stations"))
        if len(vehicles) != 10 or not deliveries or not stations:
            raise ValueError("Dataset requires ten vehicles, deliveries and at least one station.")
        for collection in (vehicles, deliveries, stations):
            if len({item["id"] for item in collection}) != len(collection):
                raise ValueError("Dataset IDs must be unique within each collection.")
        if START.tzinfo is None or END.tzinfo is None or END <= START:
            raise ValueError("Shift times must include offsets and end after the start.")
        for v in vehicles:
            if v["usable_capacity_kwh"] <= 0 or v["payload_capacity_kg"] <= 0 or not 0 <= v["reserve_pct"] <= 100 or not 0 <= v["current_soc_pct"] <= 100:
                raise ValueError("Invalid vehicle capacity or battery percentage.")
            if haversine(v["current_location"], DEPOT) > .1:
                raise ValueError("All vehicles must start at the configured depot.")
        for d in deliveries:
            if d["load_kg"] <= 0 or d["service_minutes"] < 0 or parse_time(d["window_end"]) <= parse_time(d["window_start"]):
                raise ValueError("Invalid delivery load or time window.")
        return vehicles, deliveries, stations
    vehicles = [{
        "id": f"vehicle-{i+1}", "fleet_code": f"EV-{i+1:03}",
        "vehicle_type": "Electric light truck" if i % 3 == 1 else "Electric van",
        "status": "active", "operational_status": "available",
        "payload_capacity_kg": [1200, 1600, 1400][i % 3],
        "battery": "Lithium-ion", "usable_capacity_kwh": [65, 82, 72][i % 3],
        "reserve_pct": 20, "current_soc_pct": 70 + (i * 7) % 26,
        "current_location": dict(DEPOT),
        "availability_windows": [{"starts_at": stamp(START), "ends_at": stamp(END), "status": "available"}],
    } for i in range(10)]
    deliveries = []
    # Ten geographically distinct delivery areas, five stops per area.
    for area in range(10):
        angle = 2 * math.pi * area / 10
        center_lat = DEPOT["latitude"] + 0.035 * math.sin(angle)
        center_lon = DEPOT["longitude"] + 0.045 * math.cos(angle)
        for j in range(5):
            i = area * 5 + j
            deliveries.append({
                "id": f"delivery-{i+1}", "reference": f"DL-{101+i}",
                "destination": point(center_lat + 0.006 * math.sin(j * 2.1 + area),
                                     center_lon + 0.007 * math.cos(j * 2.1 + area)),
                "load_kg": 130 + (i * 37) % 110, "service_minutes": 8 + i % 5 * 2,
                "window_start": stamp(START + timedelta(minutes=20 + j * 18)),
                "window_end": stamp(START + timedelta(minutes=300 + j * 35)),
                "mandatory": True, "priority": 1 + i % 5, "status": "pending",
            })
    stations = [{
        "id": f"station-{i+1}", "name": name, **point(DEPOT["latitude"] + lat, DEPOT["longitude"] + lon),
        "status": "available", "shared_power_limit_kw": 120, "shared_power_basis": "Station aggregate limit",
        "connectors": [{"id": f"connector-{i+1}-{j+1}", "code": f"C-{i+1}{j+1}",
                        "type": "CCS", "power_kw": 60, "status": "available"} for j in range(2)]
    } for i, (name, lat, lon) in enumerate([
        ("Central depot", 0, 0), ("North hub", .04, .01), ("East hub", .01, .05),
        ("West hub", -.02, -.05), ("South hub", -.04, .01)])]
    return vehicles, deliveries, stations


def parse_time(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def haversine(a, b):
    lat1, lat2 = math.radians(a["latitude"]), math.radians(b["latitude"])
    dlat = lat2 - lat1
    dlon = math.radians(b["longitude"] - a["longitude"])
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 6371 * 2 * math.asin(min(1, math.sqrt(h)))


class TravelMatrix:
    """Use a local OSRM instance when configured, otherwise deterministic estimates."""
    def __init__(self, points):
        self.points = points
        self.source = "Estimated road distance (haversine × 1.2)"
        self.dist = [[haversine(a, b) * 1.2 for b in points] for a in points]
        self.minutes = [[d / 28 * 60 for d in row] for row in self.dist]
        self.geometry = {}
        base = os.environ.get("EVOLVE_ROUTING_URL", "").rstrip("/")
        if base:
            coords = ";".join(f'{p["longitude"]},{p["latitude"]}' for p in points)
            url = f"{base}/table/v1/driving/{coords}?" + urlencode({"annotations": "distance,duration"})
            with urlopen(url, timeout=20) as response:
                data = json.load(response)
            if data.get("code") != "Ok" or any(x is None for row in data["distances"] for x in row):
                raise ValueError("Road routing could not connect all delivery locations.")
            self.dist = [[x / 1000 for x in row] for row in data["distances"]]
            self.minutes = [[x / 60 for x in row] for row in data["durations"]]
            self.source = "OSRM road network"
            self.base = base

    def route_geometry(self, indices):
        if not hasattr(self, "base"):
            return [self.points[i] for i in indices]
        coords = ";".join(f'{self.points[i]["longitude"]},{self.points[i]["latitude"]}' for i in indices)
        url = f"{self.base}/route/v1/driving/{coords}?overview=full&geometries=geojson"
        with urlopen(url, timeout=20) as response:
            data = json.load(response)
        if data.get("code") != "Ok":
            raise ValueError("Road geometry could not be calculated.")
        return [{"latitude": lat, "longitude": lon} for lon, lat in data["routes"][0]["geometry"]["coordinates"]]


class Planner:
    def __init__(self, vehicles, deliveries, stations, scenario):
        self.vehicles, self.deliveries, self.stations = vehicles, deliveries, stations
        self.scenario = scenario
        self.matrix = TravelMatrix([DEPOT] + [d["destination"] for d in deliveries])
        self.soc = [v["current_soc_pct"] for v in vehicles]
        self.sessions = []
        self.starts, self.ends = [], []
        for v in vehicles:
            windows = [(max(START, parse_time(w["starts_at"])), min(END, parse_time(w["ends_at"])))
                       for w in v["availability_windows"] if w["status"] == "available"]
            windows = sorted((a, b) for a, b in windows if b > a)
            if v["status"] != "active" or v["operational_status"] != "available" or not windows:
                self.starts.append(END)
                self.ends.append(START)
            else:
                self.starts.append(windows[0][0])
                self.ends.append(windows[0][1])
        if scenario == "CHARGING_REQUIRED":
            v, station = vehicles[0], stations[0]
            if not station["connectors"] or station["status"] != "available" or station["connectors"][0]["status"] != "available" or haversine(station, DEPOT) > .1:
                raise ValueError("Charging scenario requires an available connector at the depot.")
            initial, target = self.soc[0], 80
            if initial >= target:
                raise ValueError("Charging scenario requires the first vehicle below 80% SOC.")
            stored = v["usable_capacity_kwh"] * (target - initial) / 100
            connector = station["connectors"][0]
            delivered = stored / .9
            duration = delivered / min(connector["power_kw"], station["shared_power_limit_kw"]) * 60
            end = START - timedelta(minutes=10)
            self.sessions.append({
                "session_id": "charge-1", "vehicle_id": v["id"], "fleet_code": v["fleet_code"],
                "station_id": station["id"], "station_name": station["name"],
                "connector_id": connector["id"], "connector_code": connector["code"],
                "connector_type": connector["type"], "mode": "Pre-shift",
                "start": stamp(end - timedelta(minutes=duration)), "end": stamp(end),
                "duration_minutes": round(duration, 2), "initial_soc_pct": initial, "final_soc_pct": target,
                "battery_stored_energy_kwh": round(stored, 3), "station_delivered_energy_kwh": round(delivered, 3),
                "charging_loss_kwh": round(delivered - stored, 3), "capacity_validated": True,
                "station_shared_power_limit_kw": station["shared_power_limit_kw"],
            })
            self.soc[0] = target
        self.windows = [(parse_time(d["window_start"]), parse_time(d["window_end"])) for d in deliveries]
        self.cache = {}

    def evaluate(self, vi, route, details=False):
        key = (vi, tuple(route))
        if not details and key in self.cache:
            return self.cache[key]
        v = self.vehicles[vi]
        load = sum(self.deliveries[i]["load_kg"] for i in route)
        if route and (load > v["payload_capacity_kg"] or self.ends[vi] <= self.starts[vi]):
            return None
        t, soc, prev, km, energy, minutes = self.starts[vi], self.soc[vi], 0, 0., 0., 0.
        stops, legs = [], []
        def stop(kind, idx, arrival, departure, before, after, remaining, delivery=None):
            return {"sequence": len(stops), "stop_type": kind, "location": self.matrix.points[idx],
                    "arrival": stamp(arrival), "departure": stamp(departure),
                    "service_minutes": round((departure-arrival).total_seconds()/60, 2),
                    "payload_before_kg": remaining, "payload_after_kg": remaining,
                    "soc_before_pct": round(before, 3), "soc_after_pct": round(after, 3),
                    "delivery_id": delivery}
        if details:
            stops.append(stop("DEPOT", 0, t, t, soc, soc, load))
        for idx in [i + 1 for i in route] + ([0] if route else []):
            distance = self.matrix.dist[prev][idx]
            travel = self.matrix.minutes[prev][idx]
            # Illustrative consumption increases with remaining payload.
            used = distance * (.40 + .15 * load / v["payload_capacity_kg"])
            after = soc - used / v["usable_capacity_kwh"] * 100
            if after < v["reserve_pct"] - 1e-8:
                return None
            arrival = t + timedelta(minutes=travel)
            if idx:
                d = self.deliveries[idx - 1]
                arrival = max(arrival, self.windows[idx - 1][0])
                departure = arrival + timedelta(minutes=d["service_minutes"])
                if departure > self.windows[idx - 1][1]:
                    return None
            else:
                departure = arrival
            if departure > self.ends[vi]:
                return None
            if details:
                legs.append({"origin": self.matrix.points[prev], "destination": self.matrix.points[idx],
                             "distance_km": round(distance, 4), "travel_minutes": round(travel, 3),
                             "energy_kwh": round(used, 4), "soc_before_pct": round(soc, 3),
                             "soc_after_pct": round(after, 3), "provenance": self.matrix.source})
                stops.append(stop("DELIVERY" if idx else "RETURN_TO_DEPOT", idx, arrival, departure,
                                  after, after, load, d["id"] if idx else None))
                if idx:
                    stops[-1]["payload_after_kg"] = load - d["load_kg"]
            if idx:
                load -= self.deliveries[idx - 1]["load_kg"]
            km += distance
            energy += used
            minutes += travel
            soc, t, prev = after, departure, idx
        if details:
            return {"distance_km": round(km, 3), "travel_minutes": round(minutes, 2),
                    "modeled_battery_energy_kwh": round(energy, 3), "initial_soc_pct": self.soc[vi],
                    "final_soc_pct": round(soc, 3), "minimum_soc_pct": round(soc, 3),
                    "reserve_soc_pct": v["reserve_pct"], "stops": stops, "legs": legs}
        self.cache[key] = km
        return km

    def score(self, routes):
        values = [self.evaluate(i, r) for i, r in enumerate(routes)]
        if any(x is None for x in values):
            return float("inf")
        # Penalize empty vehicles to use the requested fleet where feasible.
        return sum(values) + 10000 * sum(not r for r in routes)

    def solve(self):
        best, best_score = None, float("inf")
        rng = random.Random(42)
        for attempt in range(8):
            routes = [[] for _ in self.vehicles]
            order = list(range(len(self.deliveries)))
            if attempt:
                rng.shuffle(order)
            else:
                order.sort(key=lambda i: self.windows[i][1])
            for di in order:
                choice, cost = None, float("inf")
                for vi, route in enumerate(routes):
                    old = self.evaluate(vi, route)
                    for pos in range(len(route) + 1):
                        candidate = route[:pos] + [di] + route[pos:]
                        value = self.evaluate(vi, candidate)
                        if value is None:
                            continue
                        delta = value - old - (10000 if not route else 0) + len(route) * .15
                        if delta < cost:
                            cost, choice = delta, (vi, candidate)
                if choice is None:
                    break
                routes[choice[0]] = choice[1]
            if sum(map(len, routes)) != len(self.deliveries):
                continue
            # Improve order and move stops across vehicles while preserving constraints.
            for _ in range(12):
                improved = False
                for vi, route in enumerate(routes):
                    for a in range(len(route)):
                        for b in range(a + 2, len(route) + 1):
                            candidate = route[:a] + list(reversed(route[a:b])) + route[b:]
                            old, new = self.evaluate(vi, route), self.evaluate(vi, candidate)
                            if new is not None and new + 1e-6 < old:
                                routes[vi] = route = candidate
                                improved = True
                for vi in range(len(routes)):
                    if len(routes[vi]) <= 1:
                        continue
                    for di in list(routes[vi]):
                        for target in range(len(routes)):
                            if target == vi:
                                continue
                            left = [x for x in routes[vi] if x != di]
                            old = self.evaluate(vi, routes[vi]) + self.evaluate(target, routes[target])
                            lval = self.evaluate(vi, left)
                            if lval is None:
                                continue
                            for pos in range(len(routes[target]) + 1):
                                right = routes[target][:pos] + [di] + routes[target][pos:]
                                rval = self.evaluate(target, right)
                                if rval is not None and lval + rval + 1e-6 < old:
                                    routes[vi], routes[target] = left, right
                                    improved = True
                                    break
                            else:
                                continue
                            break
                if not improved:
                    break
            score = self.score(routes)
            if score < best_score:
                best, best_score = [list(r) for r in routes], score
        if best is None:
            raise ValueError("No complete feasible plan found for these constraints.")
        return best

    def result(self):
        routes = self.solve()
        output, assignments = [], []
        findings = []
        for vi, route in enumerate(routes):
            if not route:
                continue
            v = self.vehicles[vi]
            detail = self.evaluate(vi, route, details=True)
            geometry = self.matrix.route_geometry([0] + [i + 1 for i in route] + [0])
            output.append({"route_id": f"route-{v['id']}", "vehicle_id": v["id"],
                           "fleet_code": v["fleet_code"], "provenance": self.matrix.source,
                           "geometry": geometry, **detail})
            for pos, di in enumerate(route):
                d = self.deliveries[di]
                stop = detail["stops"][pos + 1]
                leg = detail["legs"][pos]
                assignments.append({
                    "vehicle_id": v["id"], "fleet_code": v["fleet_code"], "delivery_id": d["id"],
                    "reference": d["reference"], "route_distance_km": leg["distance_km"],
                    "energy_kwh": leg["energy_kwh"], "initial_soc_pct": leg["soc_before_pct"],
                    "final_soc_pct": leg["soc_after_pct"], "reserve_soc_pct": v["reserve_pct"],
                    "payload_kg": d["load_kg"], "scheduled_start": stop["arrival"],
                    "scheduled_end": stop["departure"],
                })
        # Replay the published schedule independently of the search's feasibility test.
        seen = set()
        by_id = {d["id"]: d for d in self.deliveries}
        for route in output:
            v = next(v for v in self.vehicles if v["id"] == route["vehicle_id"])
            stops = route["stops"]
            if sum(by_id[s["delivery_id"]]["load_kg"] for s in stops if s.get("delivery_id")) > v["payload_capacity_kg"]:
                findings.append(f"{v['fleet_code']}: payload exceeded")
            previous = parse_time(stops[0]["departure"])
            for s in stops[1:]:
                arrival, departure = parse_time(s["arrival"]), parse_time(s["departure"])
                if arrival < previous or departure < arrival or departure > END:
                    findings.append(f"{v['fleet_code']}: invalid schedule")
                if s["soc_after_pct"] < v["reserve_pct"] - .001:
                    findings.append(f"{v['fleet_code']}: battery reserve exceeded")
                if s.get("delivery_id"):
                    d = by_id[s["delivery_id"]]
                    if d["id"] in seen or arrival < parse_time(d["window_start"]) or departure > parse_time(d["window_end"]):
                        findings.append(f"{d['reference']}: duplicate or time window violation")
                    seen.add(d["id"])
                previous = departure
        if len(seen) != len(self.deliveries):
            findings.append("Some deliveries are missing.")
        status = "FEASIBLE" if not findings else "REVIEW"
        return {
            "planning_date": DAY, "status": status, "profile": "DEMO_OPERATIONAL", "scenario": self.scenario,
            "objectives_included": ["Serve all deliveries", "Minimize total distance",
                                    "Use all ten vehicles where feasible", "Respect payload, time windows and battery reserve"],
            "objectives_excluded": ["Global optimality proof", "Live traffic and grid tariff optimization"],
            "optimizer": {"status": "HEURISTIC", "optimality_proven": False,
                          "objective_name": "Distance with fleet utilization penalty",
                          "objective_value": round(self.score(routes), 3), "best_bound": None},
            "assignments": assignments, "routes": output, "charging_sessions": self.sessions,
            "summary": {"deliveries_assigned": len(assignments), "vehicles_used": len(output),
                        "active_vehicles": len(self.vehicles), "total_route_distance_km": round(sum(r["distance_km"] for r in output), 3),
                        "total_route_energy_kwh": round(sum(r["modeled_battery_energy_kwh"] for r in output), 3),
                        "charging_sessions": len(self.sessions),
                        "charging_battery_stored_energy_kwh": round(sum(s["battery_stored_energy_kwh"] for s in self.sessions), 3)},
            "validation": {"status": "PASSED" if not findings else "REVIEW", "independent": True,
                           "validator": "Schedule replay", "checks": ["Delivery coverage", "Payload limits",
                           "Delivery time windows", "Battery reserve", "Shift end"], "findings": findings},
            "diagnostics": [f"Travel matrix: {self.matrix.source}",
                            "Eight deterministic starts with local route improvement. Global optimality is not proven."],
            "provenance": {"dataset": "Configured dataset" if DATASET else "Synthetic Nagpur presentation fixture", "energy_model": "Payload-adjusted estimate",
                           "travel": self.matrix.source, "human_approval": "Review required"},
        }


def generate(scenario):
    if scenario not in ("BASELINE", "CHARGING_REQUIRED"):
        raise ValueError("Unsupported scenario.")
    return Planner(*fixture(), scenario).result()
