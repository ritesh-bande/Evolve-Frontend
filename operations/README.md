# EVOLVE operations workspace

Open `../operations.html` from the existing EVOLVE site, or select **Operations workspace** in the Products menu. The included production bundle works with the existing static pages. The workspace uses hash navigation so its pages also work from a local file.

## Screens

- Overview with fleet readiness, SOC distribution, deadlines and the latest proposal
- Fleet inventory with search, filters, sorting and vehicle details
- Delivery register with search, sorting, obligations and proposed assignments
- Route map with vehicle selection, stop and station details, pan, zoom and schedule replay
- Planning scenarios, generated assignments, charging sessions and proposal results
- Charging infrastructure with connector inventory and planned usage
- Validation checks, objective scope and planner evidence

## Development

From this directory run `npm install`, then `npm run dev` for the Vite development server. Run `npm run build` to regenerate the files in `dist`, which are loaded by `../operations.html`.

## Data

Without configuration the workspace uses a deterministic synthetic fixture of 20 vehicles, 50 deliveries and 5 stations. The local planner uses a greedy allocation with estimated straight-line distances, checks basic constraints and saves the latest proposal in browser storage when available. It has no independent optimization solver, live telemetry, road matching or charger connection. Map tiles require internet access and retain OpenStreetMap attribution. The map shows a fallback background if tiles cannot load.

To connect the API contract in `src/Evolve.tsx`, set `VITE_API_BASE_URL` before building or in a local Vite environment file. The API must provide the fleet, vehicle, delivery, charging and planning-run endpoints used by that file. `VITE_MAP_TILE_URL` can override the map tile template using `{z}`, `{x}` and `{y}` placeholders. API mode requires a running compatible backend.
