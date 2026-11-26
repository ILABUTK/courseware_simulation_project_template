import type { ReplayState } from './replay';

export interface QueueAnimationProps {
  state: ReplayState;
  /** Queue positions drawn per station; longer queues show "+N". */
  maxQueueShown?: number;
  /** Duration of each movement, in ms. Use a shorter one at high playback speeds. */
  transitionMs?: number;
  /** Draw entity numbers inside the dots (useful for hand traces). */
  showIds?: boolean;
  /** Accessible title for the drawing. */
  title?: string;
}

const DOT = 9; // entity radius
const GAP = 24; // spacing between queued entities
const SLOT_H = 34; // height of one server slot
const SERVER_W = 46;
const STATION_GAP = 56;
const PAD = 28;
const TOP = 44; // room for station labels

/**
 * Stations left to right; each has a queue lane (head nearest the servers) and one box per server.
 * Entities are keyed by id, so CSS transitions move each dot from queue to server.
 */
export function QueueAnimation({ state, maxQueueShown = 10, transitionMs = 280, showIds = false, title }: QueueAnimationProps) {
  const queueW = maxQueueShown * GAP;
  const blockW = queueW + 16 + SERVER_W;
  const maxCap = Math.max(1, ...state.stations.map((s) => s.station.capacity));
  const laneH = maxCap * SLOT_H;
  const width = PAD * 2 + state.stations.length * blockW + (state.stations.length - 1) * STATION_GAP;
  const height = TOP + laneH + 34;
  const midY = TOP + laneH / 2;

  const dots: { id: number; x: number; y: number; busy: boolean }[] = [];
  const blocks = state.stations.map((s, i) => {
    const x0 = PAD + i * (blockW + STATION_GAP);
    const serverX = x0 + queueW + 16;
    const slotTop = midY - (s.station.capacity * SLOT_H) / 2;
    s.queue.slice(0, maxQueueShown).forEach((id, k) => {
      dots.push({ id, x: serverX - 16 - GAP / 2 - k * GAP, y: midY, busy: false });
    });
    s.slots.forEach((id, k) => {
      if (id !== null) dots.push({ id, x: serverX + SERVER_W / 2, y: slotTop + k * SLOT_H + SLOT_H / 2, busy: true });
    });
    return { s, x0, serverX, slotTop, hidden: Math.max(0, s.queue.length - maxQueueShown) };
  });

  return (
    <svg
      className="simviz-queue"
      viewBox={`0 0 ${width} ${height}`}
      // Grow with the container, but at most 1.6x natural size, so one station doesn't fill a wide screen.
      style={{ maxWidth: `${Math.round(width * 1.6)}px` }}
      role="img"
      aria-label={title ?? 'Queue animation'}
    >
      {title && <title>{title}</title>}
      {blocks.map(({ s, x0, serverX, slotTop, hidden }, i) => (
        <g key={s.station.id}>
          <text className="simviz-label" x={x0 + blockW / 2} y={18} textAnchor="middle">
            {s.station.label}
          </text>
          <line className="simviz-lane" x1={x0} y1={midY + DOT + 6} x2={serverX - 8} y2={midY + DOT + 6} />
          {s.slots.map((id, k) => (
            <rect
              key={k}
              className={id === null ? 'simviz-server' : 'simviz-server busy'}
              x={serverX}
              y={slotTop + k * SLOT_H + 3}
              width={SERVER_W}
              height={SLOT_H - 6}
              rx={6}
            />
          ))}
          {hidden > 0 && (
            <text className="simviz-more" x={x0 + 2} y={midY - DOT - 8}>
              +{hidden}
            </text>
          )}
          <text className="simviz-sub" x={x0 + blockW / 2} y={TOP + laneH + 24} textAnchor="middle">
            queue {s.queue.length} · busy {s.slots.filter((x) => x !== null).length}/{s.station.capacity}
          </text>
          {i < blocks.length - 1 && (
            <path
              className="simviz-arrow"
              d={`M ${serverX + SERVER_W + 8} ${midY} h ${STATION_GAP - 16}`}
              markerEnd="url(#simviz-arrowhead)"
            />
          )}
        </g>
      ))}
      <defs>
        <marker id="simviz-arrowhead" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 z" className="simviz-arrowhead" />
        </marker>
      </defs>
      {dots.map((d) => (
        <g
          key={d.id}
          className={d.busy ? 'simviz-entity busy' : 'simviz-entity'}
          style={{ transform: `translate(${d.x}px, ${d.y}px)`, transition: `transform ${transitionMs}ms ease-out` }}
        >
          <circle r={DOT} />
          {showIds && (
            <text textAnchor="middle" dy="0.35em">
              {d.id}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
