import { useCallback, useEffect, useRef, useState } from 'react';

export interface Playback {
  /** Current simulated time. */
  t: number;
  playing: boolean;
  /** Simulated time units per real second. */
  speed: number;
  setSpeed: (speed: number) => void;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  seek: (t: number) => void;
}

/**
 * A simulated clock that advances in real time while playing, from 0 to `horizon`.
 * Stops at the horizon; `play()` at the end starts again from 0.
 */
export function usePlayback(horizon: number, initialSpeed = 1): Playback {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(initialSpeed);
  const tRef = useRef(0);

  const seek = useCallback(
    (next: number) => {
      tRef.current = Math.min(Math.max(next, 0), horizon);
      setT(tRef.current);
    },
    [horizon],
  );

  useEffect(() => {
    seek(0);
    setPlaying(false);
  }, [horizon, seek]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let lastTime = performance.now();
    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      const next = tRef.current + dt * speed;
      if (next >= horizon) {
        seek(horizon);
        setPlaying(false);
        return;
      }
      seek(next);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, horizon, seek]);

  const play = useCallback(() => {
    if (tRef.current >= horizon) seek(0);
    setPlaying(true);
  }, [horizon, seek]);
  const pause = useCallback(() => setPlaying(false), []);
  const toggle = useCallback(() => (playing ? pause() : play()), [playing, pause, play]);

  return { t, playing, speed, setSpeed, play, pause, toggle, seek };
}
