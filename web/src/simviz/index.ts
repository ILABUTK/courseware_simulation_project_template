// simviz: React components that replay simdes event traces.
// Used by lecture decks (live/), the clinic showcase and the student project template.
import './simviz.css';

export { SCHEMA, parseTrace, loadTrace } from './trace';
export type { Trace, TraceEvent, Station, EventType } from './trace';
export { Replayer, numberInSystem, nextEventTime, prevEventTime } from './replay';
export type { ReplayState, StationState, PendingEvent } from './replay';
export { usePlayback } from './usePlayback';
export type { Playback } from './usePlayback';
export { QueueAnimation } from './QueueAnimation';
export type { QueueAnimationProps } from './QueueAnimation';
export { EventCalendar } from './EventCalendar';
export { TimeSeriesChart } from './TimeSeriesChart';
export type { ReferenceLine } from './TimeSeriesChart';
export { PlaybackControls } from './PlaybackControls';
export { StatRow } from './StatRow';
export { formatTime } from './format';
