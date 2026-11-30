// Helpers for NewAgentModal, kept apart so they can be tested without a DOM.

// The server's rule for a member label: ^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$
export function labelFromName(name) {
  const slug = String(name || '')
    .toLowerCase()
    .normalize('NFKD')
    // Drop the accents NFKD split off, so "é" becomes "e" and not "e-".
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/, '');
  return slug || 'agent';
}

// Labels are unique in a team, so add -2, -3 ... when the label is taken.
export function uniqueLabel(label, taken) {
  const used = new Set(taken || []);
  if (!used.has(label)) return label;
  let n = 2;
  while (used.has(`${label}-${n}`)) n += 1;
  return `${label}-${n}`;
}

// The fields of a stored member that a team update accepts. Everything else
// the server returns (ids, owner, timestamps) is left out. `keys` is never
// returned, and leaving it out keeps the stored value.
const MEMBER_FIELDS = ['label', 'name', 'description', 'modelName', 'prompt', 'promptMetadata', 'options', 'functions', 'mcpServers', 'type'];

export function memberForUpdate(member) {
  const out = {};
  for (const field of MEMBER_FIELDS) {
    if (member[field] !== undefined && member[field] !== null) out[field] = member[field];
  }
  return out;
}
