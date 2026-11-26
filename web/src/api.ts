// Calls to the FastAPI backend (src/simproject/api.py). In development, Vite
// forwards /api to http://localhost:8000 (see vite.config.ts).
import type { Trace } from './simviz';

export interface Params {
  arrival_rate: number;
  service_rate: number;
  servers: number;
  horizon: number;
}

export interface RunResponse {
  results: Record<string, number | null>;
  trace: Trace;
}

export interface ReplicationsResponse {
  replications: number;
  mean_wait: { mean: number; low: number; high: number };
  theory_mean_wait: number | null;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`${path} failed (${response.status}): ${detail}`);
  }
  return response.json() as Promise<T>;
}

export const getScenarios = async (): Promise<Record<string, Params>> => {
  const response = await fetch('/api/scenarios');
  if (!response.ok) throw new Error(`/api/scenarios failed (${response.status})`);
  return response.json();
};

export const runModel = (params: Params, seed: number) => post<RunResponse>('/api/run', { params, seed });

export const runReplications = (params: Params, replications: number, seed: number) =>
  post<ReplicationsResponse>('/api/replications', { params, replications, seed });
