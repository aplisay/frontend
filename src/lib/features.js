// Optional features of the server, from GET /api/health (no key needed).
// The app hides or disables what the server cannot do.
import { useEffect, useState } from 'react';
import { apiBase } from './backend';

// A server too old to report features gets everything shown, as before.
const ALL_ON = {
  accounts: { enabled: true },
  setBuilder: { enabled: true },
  sipRegistration: { enabled: true },
};

export function normaliseFeatures(reported) {
  if (!reported || typeof reported !== 'object') return ALL_ON;
  const out = {};
  for (const name of Object.keys(ALL_ON)) {
    const row = reported[name];
    out[name] = row && typeof row === 'object' ? { ...row, enabled: row.enabled !== false } : ALL_ON[name];
  }
  return out;
}

// Asked once per page load.
let cached;
export function fetchFeatures() {
  cached ??= fetch(`${apiBase()}/health`)
    .then((res) => res.json())
    .then((body) => normaliseFeatures(body?.features))
    .catch(() => ALL_ON);
  return cached;
}

/** For tests. */
export function resetFeatures() {
  cached = undefined;
}

// null until the server has answered, so a caller can avoid a flash of a
// control that is about to be hidden.
export function useFeatures() {
  const [features, setFeatures] = useState(null);
  useEffect(() => {
    let alive = true;
    fetchFeatures().then((f) => { alive && setFeatures(f); });
    return () => { alive = false; };
  }, []);
  return features;
}

// Why the AI builder is off, in words for the person looking at the button.
export function builderOffReason(setBuilder) {
  if (!setBuilder || setBuilder.enabled) return '';
  const missing = (setBuilder.missing || []).join(', ');
  const model = setBuilder.model ? ` (${setBuilder.model})` : '';
  return missing
    ? `The AI builder is off: the server has no ${missing} for its model${model}.`
    : `The AI builder is off on this server${model}.`;
}
