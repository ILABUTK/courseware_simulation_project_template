import type { ReplayState } from './replay';
import type { Trace } from './trace';
import { formatTime } from './format';

export interface StatRowProps {
  trace: Trace;
  state: ReplayState;
}

/** Running measures at the current clock: in system, arrived, departed, mean wait so far. */
export function StatRow({ trace, state }: StatRowProps) {
  const stats: [string, string][] = [
    ['in system', String(state.inSystem)],
    ['arrived', String(state.arrived)],
    ['departed', String(state.departed)],
    [`mean wait so far (${trace.time_unit})`, formatTime(state.meanWait)],
  ];
  return (
    <dl className="simviz-stats">
      {stats.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
