// Replay a trace: the state of the system at any simulated time.
// Pure functions and a small class, no React, so they can be unit-tested and reused.

import type { Station, Trace, TraceEvent } from './trace';

export interface StationState {
  station: Station;
  /** Entity ids waiting, head of the queue first. */
  queue: number[];
  /** Entity id in each server slot, or null when the slot is idle. */
  slots: (number | null)[];
}

export interface ReplayState {
  /** Simulated clock. */
  t: number;
  /** Number of events applied so far. */
  applied: number;
  stations: StationState[];
  arrived: number;
  departed: number;
  left: number;
  /** Entities in the system now (arrived - departed - left). */
  inSystem: number;
  /** Service starts so far, over all stations. */
  started: number;
  /** Mean time in queue over the service starts so far (NaN before the first). */
  meanWait: number;
  /** The most recent event applied, if any. */
  lastEvent: TraceEvent | null;
}

export interface PendingEvent {
  type: 'arrive' | 'finish';
  id: number;
  station?: string;
  /** Scheduled time, or null when it falls after the end of the run. */
  t: number | null;
}

/**
 * Replays a trace forwards incrementally; seeking backwards restarts from time 0.
 * Use one Replayer per trace and call `seek(t)` each animation frame.
 */
export class Replayer {
  readonly trace: Trace;
  private stations: StationState[] = [];
  private byId = new Map<string, StationState>();
  private queuedAt = new Map<string, number>();
  private cursor = 0;
  private clock = 0;
  private counts = { arrived: 0, departed: 0, left: 0, started: 0, waitSum: 0 };
  private last: TraceEvent | null = null;
  private readonly arrivals: number[];
  private readonly finishes = new Map<string, number[]>();

  constructor(trace: Trace) {
    this.trace = trace;
    this.arrivals = trace.events.filter((e) => e.type === 'arrive').map((e) => e.t);
    for (const e of trace.events) {
      if (e.type !== 'finish') continue;
      const key = `${e.id}|${e.station}`;
      const list = this.finishes.get(key);
      if (list) list.push(e.t);
      else this.finishes.set(key, [e.t]);
    }
    this.reset();
  }

  /** Return to time 0 with an empty system. */
  reset(): void {
    this.stations = this.trace.stations.map((station) => ({
      station,
      queue: [],
      slots: Array.from({ length: station.capacity }, () => null),
    }));
    this.byId = new Map(this.stations.map((s) => [s.station.id, s]));
    this.queuedAt.clear();
    this.cursor = 0;
    this.clock = 0;
    this.counts = { arrived: 0, departed: 0, left: 0, started: 0, waitSum: 0 };
    this.last = null;
  }

  /** Apply every event with time <= t and return a snapshot of the state at time t. */
  seek(t: number): ReplayState {
    if (t < this.clock) this.reset();
    const events = this.trace.events;
    while (this.cursor < events.length && events[this.cursor].t <= t) {
      this.apply(events[this.cursor]);
      this.cursor += 1;
    }
    this.clock = t;
    return this.snapshot();
  }

  /** Events already scheduled at the current clock: the next arrival and the service completions in progress. */
  pending(): PendingEvent[] {
    const list: PendingEvent[] = [];
    const nextArrival = this.arrivals.find((a) => a > this.clock);
    // The arrival stream always has one arrival scheduled; past the horizon its time is unknown.
    list.push({ type: 'arrive', id: this.counts.arrived, t: nextArrival ?? null });
    for (const s of this.stations) {
      for (const id of s.slots) {
        if (id === null) continue;
        const finish = this.finishes.get(`${id}|${s.station.id}`)?.find((f) => f > this.clock);
        list.push({ type: 'finish', id, station: s.station.id, t: finish ?? null });
      }
    }
    return list.sort((a, b) => (a.t ?? Infinity) - (b.t ?? Infinity));
  }

  private apply(e: TraceEvent): void {
    this.last = e;
    const s = e.station ? this.byId.get(e.station) : undefined;
    switch (e.type) {
      case 'arrive':
        this.counts.arrived += 1;
        break;
      case 'queue':
        s?.queue.push(e.id);
        this.queuedAt.set(`${e.id}|${e.station}`, e.t);
        break;
      case 'start': {
        if (s) {
          removeFrom(s.queue, e.id);
          s.slots[e.slot ?? 0] = e.id;
        }
        const key = `${e.id}|${e.station}`;
        const joined = this.queuedAt.get(key);
        if (joined !== undefined) {
          this.counts.waitSum += e.t - joined;
          this.queuedAt.delete(key);
        }
        this.counts.started += 1;
        break;
      }
      case 'finish':
        if (s) s.slots[e.slot ?? 0] = null;
        break;
      case 'depart':
        this.counts.departed += 1;
        break;
      case 'leave':
        if (s) removeFrom(s.queue, e.id);
        else for (const st of this.stations) removeFrom(st.queue, e.id);
        this.counts.left += 1;
        break;
    }
  }

  private snapshot(): ReplayState {
    const { arrived, departed, left, started, waitSum } = this.counts;
    return {
      t: this.clock,
      applied: this.cursor,
      stations: this.stations.map((s) => ({ station: s.station, queue: [...s.queue], slots: [...s.slots] })),
      arrived,
      departed,
      left,
      inSystem: arrived - departed - left,
      started,
      meanWait: started > 0 ? waitSum / started : NaN,
      lastEvent: this.last,
    };
  }
}

function removeFrom(list: number[], id: number): void {
  const i = list.indexOf(id);
  if (i >= 0) list.splice(i, 1);
}

/** Step function of the number in system: [t, n] pairs, n holding from t until the next pair. */
export function numberInSystem(trace: Trace): [number, number][] {
  let n = 0;
  const steps: [number, number][] = [[0, 0]];
  for (const e of trace.events) {
    if (e.type === 'arrive') n += 1;
    else if (e.type === 'depart' || e.type === 'leave') n -= 1;
    else continue;
    const lastStep = steps[steps.length - 1];
    if (lastStep[0] === e.t) lastStep[1] = n;
    else steps.push([e.t, n]);
  }
  return steps;
}

/** Time of the first event strictly after t, or null if none. */
export function nextEventTime(trace: Trace, t: number): number | null {
  const e = trace.events.find((ev) => ev.t > t);
  return e ? e.t : null;
}

/** Time of the last event strictly before t, or 0 if none. */
export function prevEventTime(trace: Trace, t: number): number {
  let found = 0;
  for (const e of trace.events) {
    if (e.t >= t) break;
    found = e.t;
  }
  return found;
}
