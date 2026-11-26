// Types and loading for simdes event traces (schema "simdes-trace/1").
// The Python side is simdes/simdes/trace.py; keep the two in step.

export const SCHEMA = 'simdes-trace/1';

export type EventType = 'arrive' | 'queue' | 'start' | 'finish' | 'depart' | 'leave';

export interface TraceEvent {
  /** Simulated time of the event. */
  t: number;
  /** Entity identifier, unique within the run. */
  id: number;
  type: EventType;
  /** Station identifier, for queue, start and finish events. */
  station?: string;
  /** Server slot at the station (0 to capacity - 1), for start and finish events. */
  slot?: number;
}

export interface Station {
  id: string;
  label: string;
  capacity: number;
}

export interface Trace {
  schema: typeof SCHEMA;
  model: string;
  params: Record<string, unknown>;
  seed: number | null;
  horizon: number;
  time_unit: string;
  stations: Station[];
  events: TraceEvent[];
  results: Record<string, number | null>;
}

const EVENT_TYPES: readonly EventType[] = ['arrive', 'queue', 'start', 'finish', 'depart', 'leave'];

/** Check that `data` is a simdes trace and return it typed. Throws with a readable message if not. */
export function parseTrace(data: unknown): Trace {
  if (typeof data !== 'object' || data === null) throw new Error('trace: expected a JSON object');
  const d = data as Partial<Trace>;
  if (d.schema !== SCHEMA) throw new Error(`trace: expected schema "${SCHEMA}", got ${JSON.stringify(d.schema)}`);
  if (!Array.isArray(d.stations) || !Array.isArray(d.events)) throw new Error('trace: missing stations or events');
  if (typeof d.horizon !== 'number' || !(d.horizon > 0)) throw new Error('trace: horizon must be a positive number');

  const stations = new Map(d.stations.map((s) => [s.id, s]));
  let last = -Infinity;
  d.events.forEach((e, i) => {
    if (!EVENT_TYPES.includes(e.type)) throw new Error(`trace: event ${i} has unknown type ${JSON.stringify(e.type)}`);
    if (e.t < last) throw new Error(`trace: events out of time order at event ${i}`);
    last = e.t;
    if ((e.type === 'queue' || e.type === 'start' || e.type === 'finish') && !stations.has(e.station ?? '')) {
      throw new Error(`trace: event ${i} refers to unknown station ${JSON.stringify(e.station)}`);
    }
    if ((e.type === 'start' || e.type === 'finish') && typeof e.slot !== 'number') {
      throw new Error(`trace: ${e.type} event ${i} has no slot`);
    }
  });

  return {
    schema: SCHEMA,
    model: String(d.model ?? 'model'),
    params: d.params ?? {},
    seed: d.seed ?? null,
    horizon: d.horizon,
    time_unit: d.time_unit ?? 'time units',
    stations: d.stations,
    events: d.events,
    results: d.results ?? {},
  };
}

/** Fetch a trace JSON file (e.g. written by `Trace.save()` in Python) and parse it. */
export async function loadTrace(url: string): Promise<Trace> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`trace: could not load ${url} (${response.status})`);
  return parseTrace(await response.json());
}
