
import { api } from '../lib/client';
import { socketUrl } from '../lib/backend';

export async function listModels() {
  let { data } = await api.get('/models');
  console.log({ data }, 'models');
  return Object.entries(data);
}

/** True for built-in platform agents (e.g. `builtin:set-builder`), which are addressed by a `builtin:` id. */
export function isBuiltinAgentId(id) {
  return typeof id === 'string' && id.startsWith('builtin:');
}

/**
 * List agent summaries for the current user (paginated).
 * Same response shape as GET /calls: `{ agents, next }` where `next` is the next offset or `false`.
 *
 * Built-in platform agents (e.g. the set-builder) are filtered out here so they
 * never surface in any agent list/picker. They stay reachable through their own
 * flows by well-known id (e.g. the set-builder chat), just not as selectable
 * agents. This client-side filter obfuscates them immediately, ahead of the
 * backend suppressing them at source in a later release.
 * @param {{ offset?: number, limit?: number, search?: string, searchField?: 'all'|'name'|'model' }} [opts]
 */
export async function listAgents(opts = {}) {
  const params = new URLSearchParams();
  params.set('limit', String(opts.limit ?? 50));
  params.set('offset', String(opts.offset ?? 0));
  const q = opts.search != null ? String(opts.search).trim() : '';
  if (q) params.set('search', q);
  if (opts.searchField && opts.searchField !== 'all') params.set('searchField', opts.searchField);
  const { data } = await api.get(`/agents?${params.toString()}`);
  if (data && Array.isArray(data.agents)) {
    data.agents = data.agents.filter((a) => a?.builtin !== true && !isBuiltinAgentId(a?.id));
  }
  return data;
}

/** Fetch a single agent definition by id (for Load dialog and Observe/Overview). */
export async function getAgent(id) {
  const { data } = await api.get(`/agents/${id}`);
  return data;
}

/**
 * Active listener instances (deployments) for the current user.
 * @param {{ agentId?: string }} [opts] If `agentId` is set, only listeners for that agent (must be in scope).
 */
export async function listDeployments(opts = {}) {
  const params = new URLSearchParams();
  if (opts.agentId) params.set('agentId', opts.agentId);
  const q = params.toString();
  const { data } = await api.get(q ? `/listener?${q}` : '/listener');
  return data;
}

// agentLimit 2 (not 1) leaves headroom for an in-set transfer: transfer_agent
// briefly overlaps the outgoing + incoming voice agents, which a cap of 1 blocks.
const deploymentListenOptions = { streamLog: true, recording: { enabled: true }, agentLimit: 2 };

/**
 * Start a long-lived listener (deployment) for an agent — WebRTC room, phone number, or SIP registration endpoint.
 * @param {'webrtc'|'phone'|'registration'} kind
 * @param {string} [phoneNumberOrEndpointId]
 *   - For `phone`: E.164 for an allocated number, or "*" for ephemeral.
 *   - For `registration`: phone endpoint id for a `phone-registration` endpoint.
 */
export async function createDeployment(agentId, kind, phoneNumberOrEndpointId) {
  if (kind === 'webrtc') {
    const { data } = await api.post(`/agents/${agentId}/listen`, { options: { ...deploymentListenOptions } });
    return data;
  }

  if (kind === 'registration') {
    if (!phoneNumberOrEndpointId) {
      throw new Error('Endpoint id is required for registration deployments');
    }
    const { data } = await api.post(`/agents/${agentId}/listen`, {
      id: phoneNumberOrEndpointId,
      options: { ...deploymentListenOptions },
    });
    return data;
  }

  const number = phoneNumberOrEndpointId ?? '*';
  const { data } = await api.post(`/agents/${agentId}/listen`, {
    number,
    options: { ...deploymentListenOptions },
  });
  return data;
}

export async function deleteDeploymentListener(listenerId) {
  await api.delete(`/listener/${listenerId}`);
}

/** WebRTC listener id + room key for @aplisay/react-widget (see https://widget.aplisay.com). */
export async function getListenerRoomKey(listenerId) {
  const { data } = await api.get(`/listener/${listenerId}/room-key`);
  return data;
}

/**
 * Open the transcript/log stream for a listener (deployment) started with
 * `streamLog`. `socketPath` is the `socket` field from the createDeployment /
 * listen response. Each incoming frame is JSON-parsed and handed to `onMessage`
 * (an array = the full transcript so far, an object = one incremental
 * utterance/event); `onClose` fires when the socket closes. Returns the WebSocket
 * so the caller can close it on teardown.
 */
export function openListenerSocket(socketPath, { onMessage, onClose } = {}) {
  const url = socketUrl(socketPath);
  const sock = new WebSocket(url);
  sock.addEventListener('message', (message) => {
    try { onMessage?.(JSON.parse(message.data)); } catch (e) { /* ignore non-JSON frames */ }
  });
  sock.addEventListener('error', (err) => console.error(err, 'listener socket error'));
  sock.addEventListener('close', (e) => onClose?.(e?.reason));
  return sock;
}

export async function updateAgent({ id, name, description, modelName, prompt, options, functions, mcpServers, keys }) {
  const body = { prompt, options, functions, mcpServers };
  if (name != null) body.name = name;
  if (description != null) body.description = description;
  if (modelName != null) body.modelName = modelName;
  if (keys != null) body.keys = keys;
  const { data } = await api.put(`/agents/${id}`, body);
  return data;
}

/** Locales for the language selector for this model (URL-encodes model id). */
export async function listModelVoiceLocales(modelName) {
  const { data } = await api.get(
    `/models/${encodeURIComponent(modelName)}/voices`,
  );
  return data;
}

/** Vendor → voice rows for one locale (URL-encodes model id and locale). */
export async function listModelVoicesForLocale(modelName, locale) {
  const { data } = await api.get(
    `/models/${encodeURIComponent(modelName)}/voices/${encodeURIComponent(locale)}`,
  );
  return data;
}

/** STT provider options for one locale (URL-encodes model id and locale). */
export async function listModelRecognitionForLocale(modelName, locale) {
  const { data } = await api.get(
    `/models/${encodeURIComponent(modelName)}/recognition/${encodeURIComponent(locale)}`,
  );
  return data;
}

export async function listPhoneNumbers(originate = false, handler = null) {
  let params = new URLSearchParams();
  if (originate) params.append('originate', 'true');
  if (handler) params.append('handler', handler);

  let { data } = await api.get(`/phone-numbers${params.toString() ? '?' + params.toString() : ''}`);
  return data;
}

/** List calls for an agent with optional date range and pagination. */
export async function listCallsForAgent(
  agentId,
  { startDate, endDate, offset = 0, limit = 50 } = {}
) {
  const params = new URLSearchParams();
  if (startDate != null) params.append('startDate', new Date(startDate).toISOString());
  if (endDate != null) params.append('endDate', new Date(endDate).toISOString());
  params.append('offset', String(offset));
  params.append('limit', String(limit));
  const { data } = await api.get(`/agents/${agentId}/calls?${params.toString()}`);
  return data;
}

/**
 * List calls across the whole organisation (paginated by `index`).
 * API: GET /calls?limit=<n>[&startDate][&endDate][&lastIndex][&order=asc|desc]
 * Response: { calls, next } where `next` is the last index in the returned page or `false`.
 */
export async function listAllCalls({ startDate, endDate, lastIndex = 0, limit = 50 } = {}) {
  const params = new URLSearchParams();
  if (startDate != null) params.append('startDate', new Date(startDate).toISOString());
  if (endDate != null) params.append('endDate', new Date(endDate).toISOString());
  params.append('lastIndex', String(lastIndex ?? 0));
  params.append('limit', String(limit ?? 50));
  const { data } = await api.get(`/calls?${params.toString()}`);
  return data;
}

/**
 * List the whole call tree (transfer chain) a call belongs to.
 * API: GET /calls/{callId}/linked — given any leg, resolves the root via `parentId`
 * and returns the root plus all descendant legs, each carrying its own
 * agentId/agentName/agentLabel/parentId. Linked by parentId (durable), so a
 * transferred-to agent's leg is included and it works for historical calls.
 */
export async function getLinkedCalls(callId, { limit = 25 } = {}) {
  const { data } = await api.get(`/calls/${callId}/linked?limit=${limit}`);
  return data;
}

/** Get invocation log records for a call. */
export async function getCallInvocationLog(callId) {
  const { data } = await api.get(`/calls/${callId}/invocation-log`);
  return data;
}

/** Get transaction log records for a call (transcript source for Observe). */
export async function getCallTransactionLog(callId) {
  const { data } = await api.get(`/calls/${callId}/logs`);
  return data;
}

/** Fetch call recording as a blob and return an object URL for use in <audio src>. Caller must revoke the URL when done. */
export async function getCallRecordingBlob(callId) {
  const { data } = await api.get(`/calls/${callId}/recording`, { responseType: 'blob' });
  return URL.createObjectURL(data);
}