type Point = { latitude: number; longitude: number }
type Vehicle = {
  id: string; fleet_code: string; vehicle_type: string; status: string; operational_status: string
  payload_capacity_kg: number; battery: string; usable_capacity_kwh: number; reserve_pct: number
  current_soc_pct: number; current_location: Point
  availability_windows: { starts_at: string; ends_at: string; status: string }[]
}
type Delivery = {
  id: string; reference: string; destination: Point; load_kg: number; service_minutes: number
  window_start: string; window_end: string; mandatory: boolean; priority: number; status: string
}
type Station = {
  id: string; name: string; latitude: number; longitude: number; status: string
  shared_power_limit_kw: number; shared_power_basis: string
  connectors: { id: string; code: string; type: string; power_kw: number; status: string }[]
}

const depot = { latitude: 21.1458, longitude: 79.0882 }
const at = (minutes: number) => new Date(Date.UTC(2026, 0, 15, 0, 30 + minutes)).toISOString()
const vehicles: Vehicle[] = Array.from({ length: 20 }, (_, i) => ({
  id: `vehicle-${i + 1}`, fleet_code: `EV-${String(i + 1).padStart(3, '0')}`,
  vehicle_type: i % 3 === 0 ? 'Electric van' : i % 3 === 1 ? 'Electric light truck' : 'Electric cargo van',
  status: 'active', operational_status: i === 18 ? 'maintenance' : 'available',
  payload_capacity_kg: [1200, 1800, 900][i % 3], battery: 'Lithium-ion',
  usable_capacity_kwh: [65, 82, 58][i % 3], reserve_pct: 20,
  current_soc_pct: i === 19 ? 14 : 62 + (i * 7) % 35,
  current_location: { ...depot },
  availability_windows: [{ starts_at: at(510), ends_at: at(1080), status: i === 18 ? 'unavailable' : 'available' }]
}))
const deliveries: Delivery[] = Array.from({ length: 50 }, (_, i) => {
  const angle = i * 2.39996
  const radius = 0.012 + (i % 9) * 0.004
  const start = 540 + (i % 8) * 35
  return {
    id: `delivery-${i + 1}`, reference: `DL-${String(101 + i)}`,
    destination: { latitude: depot.latitude + Math.sin(angle) * radius, longitude: depot.longitude + Math.cos(angle) * radius },
    load_kg: 120 + (i * 83) % 650, service_minutes: 8 + (i % 5) * 2,
    window_start: at(start), window_end: at(start + 240),
    mandatory: i % 4 !== 0, priority: 1 + i % 5, status: 'pending'
  }
})
const stations: Station[] = Array.from({ length: 5 }, (_, i) => ({
  id: `station-${i + 1}`, name: ['Central depot', 'North charging hub', 'East logistics hub', 'West service hub', 'South depot'][i],
  latitude: depot.latitude + [0, 0.04, 0.01, -0.02, -0.04][i],
  longitude: depot.longitude + [0, 0.01, 0.05, -0.05, 0.01][i],
  status: 'available', shared_power_limit_kw: 100 + i * 20, shared_power_basis: 'Station aggregate limit',
  connectors: Array.from({ length: 2 }, (_, j) => ({
    id: `connector-${i + 1}-${j + 1}`, code: `C-${i + 1}${j + 1}`, type: 'CCS',
    power_kw: 60, status: i === 4 && j === 1 ? 'unavailable' : 'available'
  }))
}))

function distance(a: Point, b: Point) {
  const rad = Math.PI / 180
  const h = Math.sin((b.latitude - a.latitude) * rad / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin((b.longitude - a.longitude) * rad / 2) ** 2
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)))
}
const round = (n: number) => Math.round(n * 1000) / 1000

// A deterministic, conservative demo allocator. Straight-line distances are estimates.
function makePlan(scenario: string) {
  const state = vehicles.map(v => ({
    vehicle: v, time: Date.parse(at(510)), soc: scenario === 'CHARGING_REQUIRED' && v.id === 'vehicle-1' ? 35 : v.current_soc_pct,
    initial: scenario === 'CHARGING_REQUIRED' && v.id === 'vehicle-1' ? 35 : v.current_soc_pct,
    stops: [] as any[], legs: [] as any[], km: 0, minutes: 0, energy: 0
  }))
  const sessions: any[] = []
  if (scenario === 'CHARGING_REQUIRED') {
    const first = state[0], stored = first.vehicle.usable_capacity_kwh * 0.45
    sessions.push({
      session_id: 'charge-1', vehicle_id: first.vehicle.id, fleet_code: first.vehicle.fleet_code,
      station_id: stations[0].id, station_name: stations[0].name, connector_id: stations[0].connectors[0].id,
      connector_code: stations[0].connectors[0].code, connector_type: 'CCS', mode: 'AC/DC demo',
      start: at(450), end: at(450 + stored / 0.9 / 60 * 60), duration_minutes: round(stored / 0.9),
      initial_soc_pct: 35, final_soc_pct: 80, battery_stored_energy_kwh: round(stored),
      station_delivered_energy_kwh: round(stored / 0.9), charging_loss_kwh: round(stored / 0.9 - stored),
      capacity_validated: true, station_shared_power_limit_kw: stations[0].shared_power_limit_kw
    })
    first.soc = 80
    first.time = Math.max(first.time, Date.parse(sessions[0].end))
  }
  const assignments: any[] = []
  const makeStop = (type: string, location: Point, time: number, departure: number, sequence: number, before: number, after: number, delivery?: string) => ({
    sequence, stop_type: type, location, arrival: new Date(time).toISOString(), departure: new Date(departure).toISOString(),
    service_minutes: (departure - time) / 60000, soc_before_pct: round(before), soc_after_pct: round(after),
    payload_before_kg: 0, payload_after_kg: 0, delivery_id: delivery
  })
  for (const d of [...deliveries].sort((a, b) => a.window_end.localeCompare(b.window_end) || b.priority - a.priority)) {
    const oneWay = distance(depot, d.destination) * 1.2
    const travel = Math.max(2, Math.ceil(oneWay / 30 * 60))
    const energy = oneWay * 0.45
    const candidates = state.filter(s => s.vehicle.operational_status === 'available' && s.vehicle.payload_capacity_kg >= d.load_kg &&
      s.soc - (2 * energy / s.vehicle.usable_capacity_kwh * 100) >= s.vehicle.reserve_pct &&
      Math.max(s.time + travel * 60000, Date.parse(d.window_start)) + d.service_minutes * 60000 <= Date.parse(d.window_end) &&
      Math.max(s.time + travel * 60000, Date.parse(d.window_start)) + (d.service_minutes + travel) * 60000 <= Date.parse(at(1080)))
      .sort((a, b) => a.time - b.time || b.soc - a.soc)
    const s = candidates[0]
    if (!s) continue
    const start = s.time, arrival = Math.max(start + travel * 60000, Date.parse(d.window_start))
    const depart = arrival + d.service_minutes * 60000, end = depart + travel * 60000
    const before = s.soc, mid = before - energy / s.vehicle.usable_capacity_kwh * 100
    const after = mid - energy / s.vehicle.usable_capacity_kwh * 100
    if (!s.stops.length) s.stops.push(makeStop('DEPOT', depot, start, start, 0, before, before))
    s.stops.push(makeStop('DELIVERY', d.destination, arrival, depart, s.stops.length, mid, mid, d.id))
    s.stops.push(makeStop('RETURN_TO_DEPOT', depot, end, end, s.stops.length, after, after))
    s.legs.push({ origin: depot, destination: d.destination, distance_km: round(oneWay), travel_minutes: travel, energy_kwh: round(energy), soc_before_pct: round(before), soc_after_pct: round(mid), provenance: 'Estimated' },
      { origin: d.destination, destination: depot, distance_km: round(oneWay), travel_minutes: travel, energy_kwh: round(energy), soc_before_pct: round(mid), soc_after_pct: round(after), provenance: 'Estimated' })
    s.km += 2 * oneWay; s.minutes += 2 * travel; s.energy += 2 * energy; s.soc = after; s.time = end
    assignments.push({ vehicle_id: s.vehicle.id, delivery_id: d.id, fleet_code: s.vehicle.fleet_code, reference: d.reference,
      route_distance_km: round(2 * oneWay), energy_kwh: round(2 * energy), initial_soc_pct: round(before),
      final_soc_pct: round(after), reserve_soc_pct: s.vehicle.reserve_pct, payload_kg: d.load_kg,
      scheduled_start: new Date(arrival).toISOString(), scheduled_end: new Date(depart).toISOString() })
  }
  const routes = state.filter(s => s.stops.length).map(s => ({
    route_id: `route-${s.vehicle.id}`, vehicle_id: s.vehicle.id, fleet_code: s.vehicle.fleet_code,
    stops: s.stops, legs: s.legs, distance_km: round(s.km), travel_minutes: s.minutes,
    modeled_battery_energy_kwh: round(s.energy), initial_soc_pct: s.stops[0].soc_before_pct,
    final_soc_pct: round(s.soc), minimum_soc_pct: round(s.soc), reserve_soc_pct: s.vehicle.reserve_pct,
    provenance: 'Synthetic straight-line estimate'
  }))
  const checks = ['Payload limits', 'Delivery time windows', 'Battery reserve', 'Vehicle availability']
  const findings: string[] = []
  for (const a of assignments) {
    const d = deliveries.find(item => item.id === a.delivery_id)!
    const v = vehicles.find(item => item.id === a.vehicle_id)!
    if (a.payload_kg > v.payload_capacity_kg || a.final_soc_pct < v.reserve_pct ||
      Date.parse(a.scheduled_start) < Date.parse(d.window_start) || Date.parse(a.scheduled_end) > Date.parse(d.window_end) ||
      v.operational_status !== 'available') findings.push(`Constraint violation: ${d.reference}`)
  }
  if (assignments.length < deliveries.length) findings.push(`${deliveries.length - assignments.length} deliveries remain unassigned.`)
  const status = findings.length ? 'PARTIAL' : 'FEASIBLE'
  return {
    id: `demo-${Date.now()}`, status, profile: 'DEMO_OPERATIONAL', created_at: new Date().toISOString(),
    result: {
      planning_date: '2026-01-15', status, profile: 'DEMO_OPERATIONAL', scenario,
      objectives_included: ['Assign deliveries within time and payload limits', 'Preserve battery reserve'],
      objectives_excluded: ['Global optimality proof', 'Grid energy optimization', 'Charging-start delay optimization'],
      optimizer: { status: 'HEURISTIC', optimality_proven: false, objective_name: 'Greedy feasible allocation', objective_value: assignments.length, best_bound: null },
      assignments, routes, charging_sessions: sessions,
      summary: { deliveries_assigned: assignments.length, vehicles_used: routes.length, active_vehicles: vehicles.filter(v => v.operational_status === 'available').length,
        total_route_energy_kwh: round(routes.reduce((n, r) => n + r.modeled_battery_energy_kwh, 0)), charging_sessions: sessions.length,
        charging_battery_stored_energy_kwh: round(sessions.reduce((n, s) => n + s.battery_stored_energy_kwh, 0)) },
      validation: { status: findings.length ? 'REVIEW' : 'PASSED', independent: false, validator: 'Local demo checks', checks, findings },
      diagnostics: ['Local heuristic only. No independent solver or road matching is connected.'],
      provenance: { dataset: 'Synthetic fixture', energy_model: 'Estimated kWh', human_approval: 'Review required' }
    }
  }
}

const storageKey = 'evolve.operations.latest.v1'
let memoryRun: ReturnType<typeof makePlan> | null = null
function latest() {
  try { const saved = localStorage.getItem(storageKey); return saved ? JSON.parse(saved) : memoryRun }
  catch { return memoryRun }
}

export async function demoApi(path: string, init?: RequestInit): Promise<unknown> {
  if (path === '/fleet/summary') return {
    vehicles: vehicles.length, active_vehicles: vehicles.filter(v => v.status === 'active').length,
    deliveries: deliveries.length, pending_deliveries: deliveries.filter(d => d.status === 'pending').length,
    stations: stations.length, connectors: stations.flatMap(s => s.connectors).length,
    available_connectors: stations.flatMap(s => s.connectors).filter(c => c.status === 'available').length, dataset: 'Synthetic demo'
  }
  if (path === '/vehicles') return vehicles
  if (path === '/deliveries') return deliveries
  if (path === '/charging/infrastructure') return stations
  if (path === '/planning-runs/latest') return latest()
  if (path === '/planning-runs' && init?.method === 'POST') {
    const input = JSON.parse(String(init.body || '{}'))
    if (input.planning_date !== '2026-01-15' || !['BASELINE', 'CHARGING_REQUIRED'].includes(input.scenario)) throw new Error('Unsupported demo planning inputs.')
    memoryRun = makePlan(input.scenario)
    try { localStorage.setItem(storageKey, JSON.stringify(memoryRun)) } catch { /* Storage may be unavailable in file mode. */ }
    return { id: memoryRun.id, status: memoryRun.status, profile: memoryRun.profile }
  }
  if (path.startsWith('/planning-runs/')) {
    const run = latest()
    if (run?.id === path.slice('/planning-runs/'.length)) return run
  }
  throw new Error('This demo endpoint is unavailable.')
}
