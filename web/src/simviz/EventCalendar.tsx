import type { PendingEvent, ReplayState } from './replay';
import type { Trace } from './trace';
import { formatTime } from './format';

export interface EventCalendarProps {
  trace: Trace;
  state: ReplayState;
  /** From `replayer.pending()` at the same time as `state`. */
  pending: PendingEvent[];
}

const label = (trace: Trace, id?: string) => trace.stations.find((s) => s.id === id)?.label ?? id ?? '';

/**
 * The simulation clock, the last event executed and the future event list:
 * the next arrival and the service completions already scheduled. For lectures L05–L07.
 */
export function EventCalendar({ trace, state, pending }: EventCalendarProps) {
  const last = state.lastEvent;
  return (
    <div className="simviz-calendar">
      <div className="simviz-calendar-clock">
        <span>Clock</span>
        <strong>
          {formatTime(state.t)} {trace.time_unit}
        </strong>
      </div>
      <div className="simviz-calendar-last">
        Last event:{' '}
        {last ? (
          <>
            <b>{last.type}</b> of entity {last.id}
            {last.station ? ` at ${label(trace, last.station)}` : ''} (t = {formatTime(last.t)})
          </>
        ) : (
          'none yet'
        )}
      </div>
      <table>
        <caption>Future event list</caption>
        <thead>
          <tr>
            <th scope="col">Time</th>
            <th scope="col">Event</th>
            <th scope="col">Entity</th>
          </tr>
        </thead>
        <tbody>
          {pending.map((p, i) => (
            <tr key={`${p.type}-${p.id}-${p.station ?? ''}`} className={i === 0 ? 'next' : undefined}>
              <td>{p.t === null ? `> ${formatTime(trace.horizon)}` : formatTime(p.t)}</td>
              <td>{p.type === 'arrive' ? 'arrival' : `end of service, ${label(trace, p.station)}`}</td>
              <td>{p.id}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
