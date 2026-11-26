import type { Trace } from './trace';
import type { Playback } from './usePlayback';
import { nextEventTime, prevEventTime } from './replay';
import { formatTime } from './format';

// Inline SVG icons: the Unicode media symbols are missing from many fonts.
const ICONS = {
  prev: 'M6 5h2v14H6zM20 5v14L9 12z',
  next: 'M16 5h2v14h-2zM4 5v14l11-7z',
  play: 'M7 4v16l13-8z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
};
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d={d} fill="currentColor" />
  </svg>
);

export interface PlaybackControlsProps {
  trace: Trace;
  playback: Playback;
  /** Speed choices, in simulated time units per second. */
  speeds?: number[];
}

/** Play/pause, step to the previous or next event, a time scrubber and a speed choice. */
export function PlaybackControls({ trace, playback, speeds = [0.5, 1, 2, 5, 10, 30] }: PlaybackControlsProps) {
  const { t, playing, speed, setSpeed, toggle, pause, seek } = playback;
  const step = (forward: boolean) => {
    pause();
    if (forward) {
      const next = nextEventTime(trace, t);
      if (next !== null) seek(next);
    } else {
      seek(prevEventTime(trace, t));
    }
  };

  return (
    <div className="simviz-controls" role="group" aria-label="Playback">
      <button type="button" onClick={() => step(false)} aria-label="Previous event" title="Previous event">
        <Icon d={ICONS.prev} />
      </button>
      <button type="button" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause' : 'Play'}>
        <Icon d={playing ? ICONS.pause : ICONS.play} />
      </button>
      <button type="button" onClick={() => step(true)} aria-label="Next event" title="Next event">
        <Icon d={ICONS.next} />
      </button>
      <input
        type="range"
        min={0}
        max={trace.horizon}
        step={trace.horizon / 1000}
        value={t}
        onChange={(e) => seek(Number(e.target.value))}
        aria-label="Simulated time"
      />
      <span className="simviz-clock">
        t = {formatTime(t)} / {formatTime(trace.horizon)} {trace.time_unit}
      </span>
      <label className="simviz-speed">
        speed
        <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
          {speeds.map((s) => (
            <option key={s} value={s}>
              {s}× / s
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
