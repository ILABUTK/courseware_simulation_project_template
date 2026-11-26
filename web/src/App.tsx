import { useEffect, useMemo, useState } from 'react';
import { getScenarios, runModel, runReplications, type Params, type ReplicationsResponse, type RunResponse } from './api';
import {
  PlaybackControls,
  QueueAnimation,
  Replayer,
  StatRow,
  TimeSeriesChart,
  formatTime,
  numberInSystem,
  usePlayback,
  type Trace,
} from './simviz';

const FIELDS: { key: keyof Params; label: string; step: number; min: number }[] = [
  { key: 'arrival_rate', label: 'Arrivals per minute (λ)', step: 0.05, min: 0.05 },
  { key: 'service_rate', label: 'Services per minute per server (μ)', step: 0.05, min: 0.05 },
  { key: 'servers', label: 'Servers (c)', step: 1, min: 1 },
  { key: 'horizon', label: 'Run length (min)', step: 60, min: 60 },
];

export function App() {
  const [scenarios, setScenarios] = useState<Record<string, Params>>({});
  const [params, setParams] = useState<Params>({ arrival_rate: 0.9, service_rate: 0.5, servers: 2, horizon: 480 });
  const [seed, setSeed] = useState(1);
  const [run, setRun] = useState<RunResponse | null>(null);
  const [reps, setReps] = useState<ReplicationsResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getScenarios().then(setScenarios, () => setError('Cannot reach the API. Is `uv run uvicorn simproject.api:app` running?'));
  }, []);

  const rho = params.arrival_rate / (params.servers * params.service_rate);

  async function go(action: 'run' | 'reps') {
    setBusy(true);
    setError(null);
    try {
      if (action === 'run') setRun(await runModel(params, seed));
      else setReps(await runReplications(params, 20, seed));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <header>
        <h1>Service system study</h1>
        <p>Change the inputs, run the model, and watch what it does. Replace this model with your own system.</p>
      </header>

      <section className="card">
        <h2>Inputs</h2>
        {Object.keys(scenarios).length > 0 && (
          <div className="scenarios">
            Scenarios:
            {Object.entries(scenarios).map(([name, p]) => (
              <button key={name} type="button" onClick={() => setParams(p)}>
                {name}
              </button>
            ))}
          </div>
        )}
        <div className="fields">
          {FIELDS.map((f) => (
            <label key={f.key}>
              {f.label}
              <input
                type="number"
                min={f.min}
                step={f.step}
                value={params[f.key]}
                onChange={(e) => setParams({ ...params, [f.key]: Number(e.target.value) })}
              />
            </label>
          ))}
          <label>
            Random seed
            <input type="number" min={0} step={1} value={seed} onChange={(e) => setSeed(Number(e.target.value))} />
          </label>
        </div>
        <p className={rho >= 1 ? 'warn' : 'muted'}>
          Utilization ρ = λ / (cμ) = {rho.toFixed(2)}
          {rho >= 1 ? ': the queue grows without limit.' : ''}
        </p>
        <div className="actions">
          <button type="button" className="primary" disabled={busy} onClick={() => go('run')}>
            Run and animate
          </button>
          <button type="button" disabled={busy} onClick={() => go('reps')}>
            20 replications
          </button>
        </div>
        {error && <p className="warn">{error}</p>}
      </section>

      {reps && <Replications reps={reps} />}
      {run && <Animation key={JSON.stringify(run.trace.params) + run.trace.seed} trace={run.trace} />}
    </main>
  );
}

function Animation({ trace }: { trace: Trace }) {
  const replayer = useMemo(() => new Replayer(trace), [trace]);
  const steps = useMemo(() => numberInSystem(trace), [trace]);
  const playback = usePlayback(trace.horizon, 10);
  const state = replayer.seek(playback.t);
  return (
    <section className="card">
      <h2>One run, animated</h2>
      <PlaybackControls trace={trace} playback={playback} />
      <QueueAnimation state={state} maxQueueShown={14} transitionMs={playback.speed > 10 ? 120 : 280} />
      <StatRow trace={trace} state={state} />
      <TimeSeriesChart steps={steps} t={playback.t} horizon={trace.horizon} xLabel={`time (${trace.time_unit})`} />
    </section>
  );
}

function Replications({ reps }: { reps: ReplicationsResponse }) {
  const { mean, low, high } = reps.mean_wait;
  return (
    <section className="card">
      <h2>{reps.replications} replications</h2>
      <p>
        Mean wait: <strong>{formatTime(mean)} min</strong>, 95% confidence interval [{formatTime(low)}, {formatTime(high)}]
      </p>
      <p className="muted">
        Theory (Erlang C): {reps.theory_mean_wait === null ? 'unstable, no steady state' : `${formatTime(reps.theory_mean_wait)} min`}.
        Short runs start empty, so they tend to wait less than the steady-state theory.
      </p>
    </section>
  );
}
