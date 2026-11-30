import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import RegistrationTraceModal from '../RegistrationTraceModal';
import {
  fetchRegistrationTraceIndex,
  fetchRegistrationTraceEntry,
  fetchRegistrationTracePcap,
} from '../../../api/registrations';

vi.mock('../../../api/registrations', () => ({
  fetchRegistrationTraceIndex: vi.fn(),
  fetchRegistrationTraceEntry: vi.fn(),
  fetchRegistrationTracePcap: vi.fn(),
}));

const REGISTRATION = { id: 'reg-id', name: 'Acme trunk', username: '1234', registrar: 'pbx.example.com:5061' };

const INDEX = {
  registrationId: 'reg-id',
  node: '203.0.113.10',
  capturedAt: '2026-08-30T10:00:01.000Z',
  transactions: [
    { id: 'reg-8', kind: 'register', summary: 'REGISTER → 403 Forbidden', outcome: 'failure', code: 403, startedAt: '2026-08-30T10:00:00.000Z', pinned: true, messages: 2 },
    { id: 'reg-7', kind: 'register', summary: 'REGISTER → 200 OK', outcome: 'success', code: 200, startedAt: '2026-08-30T09:00:00.000Z', messages: 4 },
  ],
  keepalive: { sent: 120, ok: 119, failed: 1 },
};

const entryFor = (line) => ({
  registrationId: 'reg-id',
  node: '203.0.113.10',
  registerTransactions: [{ outcome: 'failure', messages: [{ ts: '2026-08-30T10:00:00.000Z', direction: 'in', transport: 'tls', raw: line }] }],
});

function renderModal(props = {}) {
  return render(
    <RegistrationTraceModal open registration={REGISTRATION} onClose={() => {}} {...props} />
  );
}

let clicked;

beforeEach(() => {
  vi.clearAllMocks();
  fetchRegistrationTraceIndex.mockResolvedValue(INDEX);
  fetchRegistrationTraceEntry.mockResolvedValue(entryFor('SIP/2.0 403 Forbidden'));
  fetchRegistrationTracePcap.mockResolvedValue(new Blob(['pcap']));

  // jsdom has neither object URLs nor navigation, so capture what the download
  // anchor was pointed at rather than following it.
  clicked = [];
  global.URL.createObjectURL = vi.fn(() => 'blob:mock');
  global.URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() {
    clicked.push(this.download);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

test('lists the captured exchanges and opens the newest one as text', async () => {
  renderModal();

  expect(await screen.findByText('REGISTER → 403 Forbidden')).toBeInTheDocument();
  expect(screen.getByText('REGISTER → 200 OK')).toBeInTheDocument();
  expect(screen.getByText('node 203.0.113.10')).toBeInTheDocument();

  // The newest exchange is fetched and rendered without a further click.
  await waitFor(() => expect(fetchRegistrationTraceEntry).toHaveBeenCalledWith('reg-id', 'reg-8', { debug: false }));
  expect(await screen.findByText(/SIP\/2\.0 403 Forbidden/)).toBeInTheDocument();
});

test('fetches an exchange only when it is selected', async () => {
  renderModal();
  await screen.findByText('REGISTER → 200 OK');
  fetchRegistrationTraceEntry.mockResolvedValue(entryFor('SIP/2.0 200 OK'));

  fireEvent.click(screen.getByText('REGISTER → 200 OK'));

  await waitFor(() => expect(fetchRegistrationTraceEntry).toHaveBeenCalledWith('reg-id', 'reg-7', { debug: false }));
  expect(await screen.findByText(/SIP\/2\.0 200 OK/)).toBeInTheDocument();
});

test('explains an unclaimed registration instead of showing an empty list', async () => {
  fetchRegistrationTraceIndex.mockRejectedValue({ response: { status: 409, data: {} } });
  renderModal();

  expect(await screen.findByText(/No b2bua node has claimed/)).toBeInTheDocument();
  expect(fetchRegistrationTraceEntry).not.toHaveBeenCalled();
});

test('reports a node that did not answer, naming it', async () => {
  fetchRegistrationTraceIndex.mockRejectedValue({
    response: { status: 504, data: { node: '203.0.113.10', reason: 'timeout' } },
  });
  renderModal();

  expect(await screen.findByText(/node 203\.0\.113\.10\) did not answer in time: timeout/)).toBeInTheDocument();
});

test('downloads the open exchange as a text document', async () => {
  renderModal();
  await screen.findByText(/SIP\/2\.0 403 Forbidden/);

  fireEvent.click(screen.getByRole('button', { name: '.txt' }));

  expect(clicked).toEqual(['sip-trace-reg-id-reg-8.txt']);
  expect(fetchRegistrationTracePcap).not.toHaveBeenCalled();
});

test('downloads the open exchange as a capture file', async () => {
  renderModal();
  await screen.findByText(/SIP\/2\.0 403 Forbidden/);

  fireEvent.click(screen.getByRole('button', { name: '.pcap' }));

  await waitFor(() => expect(fetchRegistrationTracePcap).toHaveBeenCalledWith('reg-id', 'reg-8', { debug: false }));
  await waitFor(() => expect(clicked).toEqual(['sip-trace-reg-id-reg-8.pcap']));
});

test('downloads the whole registration as a capture file, without an exchange id', async () => {
  renderModal();
  await screen.findByText('REGISTER → 200 OK');

  fireEvent.click(screen.getByRole('button', { name: /whole registration/i }));

  await waitFor(() => expect(fetchRegistrationTracePcap).toHaveBeenCalledWith('reg-id', null, { debug: false }));
  await waitFor(() => expect(clicked).toEqual(['sip-trace-reg-id.pcap']));
});

test('reports a refused capture without losing the transcript', async () => {
  const setError = vi.fn();
  fetchRegistrationTracePcap.mockRejectedValue({ response: { status: 501, data: { node: '203.0.113.10' } } });
  renderModal({ setError });
  await screen.findByText(/SIP\/2\.0 403 Forbidden/);

  fireEvent.click(screen.getByRole('button', { name: '.pcap' }));

  await waitFor(() => expect(setError).toHaveBeenCalledWith(expect.stringMatching(/older stack/)));
  expect(clicked).toEqual([]);
  expect(screen.getByText(/SIP\/2\.0 403 Forbidden/)).toBeInTheDocument();
});

// The platform leg.
//
// A bridged call has two, and the node serves only the customer-facing one
// unless asked. That default is right for a customer comparing a trace with
// their own PBX logs, and wrong for the case where the call failed on the far
// side of the bridge — where the customer leg shows an INVITE, a 100 and a
// refusal, and nothing at all about what produced it.

test('asks the node for the platform leg once the toggle is on, and again for the capture', async () => {
  renderModal();
  await screen.findByText(/SIP\/2\.0 403 Forbidden/);

  fireEvent.click(screen.getByLabelText('Include the platform leg'));

  await waitFor(() =>
    expect(fetchRegistrationTraceEntry).toHaveBeenCalledWith('reg-id', 'reg-8', { debug: true }));
  // Let the refetch finish landing before touching anything else: asserting on
  // the mock alone returns while the state it will set is still in flight.
  await screen.findByText(/SIP\/2\.0 403 Forbidden/);

  // The capture is a separate request to the node, so it has to carry the same
  // choice — downloading a pcap that quietly omits the leg on screen would be
  // worse than not offering it.
  fireEvent.click(screen.getByRole('button', { name: '.pcap' }));
  await waitFor(() =>
    expect(fetchRegistrationTracePcap).toHaveBeenCalledWith('reg-id', 'reg-8', { debug: true }));
  await waitFor(() => expect(clicked).toEqual(['sip-trace-reg-id-reg-8.pcap']));
});

test('renders both legs, marked, when the node returns them', async () => {
  fetchRegistrationTraceEntry.mockResolvedValue({
    registrationId: 'reg-id',
    calls: [{
      id: 'call-6',
      direction: 'inbound',
      callId: 'ext@pbx',
      internalCallId: 'int@node',
      messages: [
        { ts: '2026-09-04T11:08:38.446Z', direction: 'in', leg: 'external', transport: 'udp', raw: 'INVITE sip:gw+abc SIP/2.0' },
        { ts: '2026-09-04T11:08:38.451Z', direction: 'out', leg: 'internal', transport: 'tls', raw: 'INVITE sip:00000@platform SIP/2.0' },
      ],
    }],
  });
  renderModal();

  const text = await screen.findByText(/INVITE sip:00000@platform/);
  expect(text.textContent).toMatch(/IN\s+customer/);
  expect(text.textContent).toMatch(/OUT\s+platform/);
  expect(text.textContent).toContain('platform Call-ID int@node');
});

test('says how many platform messages an exchange holds before the toggle is touched', async () => {
  fetchRegistrationTraceIndex.mockResolvedValue({
    ...INDEX,
    transactions: [
      { id: 'call-6', kind: 'call', summary: 'Call inbound 503', outcome: 'failure', startedAt: '2026-09-04T11:08:38.446Z', messages: 3, internalMessages: 2 },
      // A call that never reached the platform holds no internal messages at
      // all, and the absence is the diagnosis rather than a gap in the UI.
      { id: 'call-5', kind: 'call', summary: 'Call inbound 503', outcome: 'failure', startedAt: '2026-09-04T11:00:00.000Z', messages: 3 },
    ],
  });
  renderModal();

  expect(await screen.findByText(/3 msg · 2 platform/)).toBeInTheDocument();
  expect(screen.getByText(/11:00:00.*3 msg(?! · \d+ platform)/)).toBeInTheDocument();
  // Selecting the newest entry fetches it; settle that before the test ends.
  await screen.findByText(/SIP\/2\.0 403 Forbidden/);
});
