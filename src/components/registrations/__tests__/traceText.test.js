import { traceEntryToText, describeTraceError, describeEvictions, entryLabel } from '../traceText';

const REGISTRATION = { id: 'reg-id', name: 'Acme trunk', username: '1234', registrar: 'pbx.example.com:5061' };

const TRACE = {
  registrationId: 'reg-id',
  node: '203.0.113.10',
  capturedAt: '2026-08-30T10:00:01.000Z',
  registerTransactions: [
    {
      outcome: 'failure',
      code: 403,
      rttMs: 42.4,
      startedAt: '2026-08-30T10:00:00.000Z',
      pinned: true,
      messages: [
        {
          ts: '2026-08-30T10:00:00.000Z',
          direction: 'out',
          transport: 'tls',
          src: '203.0.113.10:5061',
          dst: '198.51.100.7:5061',
          size: 612,
          requestLine: 'REGISTER sip:pbx.example.com SIP/2.0',
          raw: 'REGISTER sip:pbx.example.com SIP/2.0\nVia: SIP/2.0/TLS 203.0.113.10:5061\n',
        },
        {
          ts: '2026-08-30T10:00:00.042Z',
          direction: 'in',
          transport: 'tls',
          src: '198.51.100.7:5061',
          dst: '203.0.113.10:5061',
          size: 410,
          statusLine: 'SIP/2.0 403 Forbidden',
          raw: 'SIP/2.0 403 Forbidden\nCSeq: 3 REGISTER',
        },
      ],
    },
  ],
};

test('renders the exchange as a readable transcript', () => {
  const text = traceEntryToText(TRACE, { registration: REGISTRATION });
  expect(text).toContain('SIP trace — Acme trunk — 1234@pbx.example.com');
  expect(text).toContain('registration reg-id');
  expect(text).toContain('node 203.0.113.10');
  expect(text).toContain('REGISTER · failure · 403 · rtt 42 ms');
  expect(text).toContain('pinned');
  expect(text).toContain('OUT  tls  203.0.113.10:5061 -> 198.51.100.7:5061  612 bytes');
  expect(text).toContain('SIP/2.0 403 Forbidden');
});

test('keeps messages in capture order', () => {
  const text = traceEntryToText(TRACE, { registration: REGISTRATION });
  expect(text.indexOf('REGISTER sip:pbx.example.com')).toBeLessThan(text.indexOf('403 Forbidden'));
});

test('falls back to the parsed first line when a node omits raw text', () => {
  const text = traceEntryToText(
    { registerTransactions: [{ messages: [{ statusLine: 'SIP/2.0 401 Unauthorized', cseq: '2 REGISTER' }] }] },
    {},
  );
  expect(text).toContain('SIP/2.0 401 Unauthorized');
  expect(text).toContain('CSeq: 2 REGISTER');
});

test('marks a message the node truncated', () => {
  const text = traceEntryToText({ registerTransactions: [{ messages: [{ raw: 'REGISTER …', truncated: true }] }] }, {});
  expect(text).toContain("[truncated by the node's capture budget]");
});

test('renders a call dialog and its keepalive counters', () => {
  const text = traceEntryToText(
    {
      calls: [{ id: 'call-2', direction: 'inbound', callId: 'abc@host', startedAt: '2026-08-30T10:00:00.000Z', messages: [] }],
      keepalive: { sent: 120, ok: 119, failed: 1, lastCode: 200, lastRtt: 18.2, transitions: [{ at: '2026-08-30T09:00:00.000Z', state: 'down', detail: 'no response' }] },
    },
    {},
  );
  expect(text).toContain('CALL call-2 · inbound · Call-ID abc@host');
  expect(text).toContain('sent 120 · ok 119 · failed 1 · last 200 · 18 ms');
  expect(text).toContain('down  no response');
});

test('reports what the ring buffer discarded, and stays silent when it discarded nothing', () => {
  expect(describeEvictions({ registerTransactions: 3, calls: 0, truncatedMessages: 2 })).toBe(
    "The node's capture buffer has discarded 3 REGISTER transaction(s), 2 truncated message(s).",
  );
  expect(describeEvictions({ registerTransactions: 0, calls: 0, truncatedMessages: 0 })).toBeNull();
});

test('labels an index entry from its summary, or from its parts', () => {
  expect(entryLabel({ summary: 'REGISTER → 403 Forbidden' })).toBe('REGISTER → 403 Forbidden');
  expect(entryLabel({ kind: 'call', direction: 'inbound', code: 200 })).toBe('Call · inbound · 200');
});

describe('describeTraceError', () => {
  const err = (status, data = {}) => ({ response: { status, data } });

  test('distinguishes an unclaimed registration from an unreachable node', () => {
    expect(describeTraceError(err(409))).toMatch(/No b2bua node has claimed/);
    expect(describeTraceError(err(504, { node: '203.0.113.10', reason: 'timeout' }))).toBe(
      'The owning node (node 203.0.113.10) did not answer in time: timeout',
    );
  });

  test('names the older stack rather than reporting a fault', () => {
    expect(describeTraceError(err(501, { node: '203.0.113.10' }))).toMatch(/older stack, which has no tracing API/);
  });

  test('says when the deployment cannot trace at all', () => {
    expect(describeTraceError(err(503))).toBe('SIP tracing is not configured in this deployment.');
  });

  test('falls back to the message on an unmapped failure', () => {
    expect(describeTraceError({ message: 'Network Error' })).toBe('Network Error');
  });
});
