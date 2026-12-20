# EVOLVE planning backend

## Run the presentation

From the project root, run:

```powershell
python backend/server.py
```

Open [EVOLVE Operations](http://127.0.0.1:8000/operations.html) and choose **Routes**. The first startup generates a plan for ten vehicles and fifty deliveries. Use **Planning** to regenerate the baseline or pre-shift charging scenario. The server also serves the existing frontend at [the home page](http://127.0.0.1:8000/).

The latest runs are persisted in `backend/runs.sqlite3`. The supported presentation date is 15 January 2026. No Python packages are required. Set `PORT` to change the local port.

## Calculation

The planner builds a travel matrix, searches eight deterministic initial allocations, and improves stop order and assignments with local search. It minimizes estimated total distance while encouraging use of all ten vehicles. It checks payload capacity, service windows, shift end and minimum battery reserve. A separate schedule replay checks the published results. The result includes ordered stops, arrival and departure times, distance, energy, state of charge, and charging sessions.

The default Nagpur dataset, travel times and energy model are synthetic. The solver returns the best solution it finds, with no global optimality proof. The map uses straight segments in this mode. The charging scenario adds a pre-shift session at the depot.

For road-network distances, durations and geometry, set `EVOLVE_ROUTING_URL` to the base URL of a running OSRM driving service before starting the server. A configured routing service must respond successfully. The default mode needs no routing service.

To use your own inputs, export the example with `python backend/export_dataset.py dataset.json`, edit the JSON, then set `EVOLVE_DATASET` to its path before starting the server. The file supplies the planning date, depot, offset-aware shift times, ten vehicles, deliveries and stations. Vehicles must start at the depot. The planner uses each vehicle's first available shift window. The charging scenario requires the first vehicle below 80% SOC and an available first connector at the depot. Set `EVOLVE_DB` to a separate SQLite path when changing datasets to keep saved runs separate.

## API

All routes are under `/api/v1`.

- `GET /health`
- `GET /fleet/summary`
- `GET /vehicles`
- `GET /deliveries`
- `GET /charging/infrastructure`
- `POST /planning-runs` with `planning_date`, `profile` and `scenario`
- `GET /planning-runs/latest`
- `GET /planning-runs/{id}`

Run the automated checks with `python -B -m unittest discover -s backend`.

The included static bundle connects to the same origin when served over HTTP. Opening the HTML directly from disk uses the earlier browser-only demo. Rebuild the bundle after frontend changes with `npm run build` from `operations`.
