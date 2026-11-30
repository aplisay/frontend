/**
 * Slide-out drawer that telephone-tests one voice agent from a set. On open it
 * deploys the agent as an inbound listener on the chosen phone number or SIP
 * registration (`createDeployment`), then streams that listener's live call
 * transcript over its socket. On close (or unmount) it tears the listener down
 * again so we never leak deployments. Unlike the browser test there is no widget:
 * the user dials the number from a real phone and watches the transcript here.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import Drawer from '@mui/joy/Drawer';
import Box from '@mui/joy/Box';
import Stack from '@mui/joy/Stack';
import Sheet from '@mui/joy/Sheet';
import Typography from '@mui/joy/Typography';
import ModalClose from '@mui/joy/ModalClose';
import CircularProgress from '@mui/joy/CircularProgress';
import PhoneInTalkIcon from '@mui/icons-material/PhoneInTalk';
import Transcript from '../agent/Transcript';
import { createDeployment, deleteDeploymentListener, openListenerSocket } from '../../api/agent';

// The app's header is position:fixed at this z-index; the drawer must sit above it
// or it renders underneath (obscured, close button unreachable).
const HEADER_ZINDEX = 9995;

function errMessage(err) {
  return err?.response?.data?.message || err?.response?.data?.error || err?.message || String(err);
}

/**
 * Tear down a telephone-test deployment: close its transcript socket and delete
 * the listener, so we never keep holding the phone number once the drawer is gone.
 * If the listener id isn't known yet (the create is still in flight, or we're
 * unwinding an error) we chain onto the create promise and delete whatever it
 * produced — a listen MUST never leave a listener (and its number) claimed.
 */
function teardownDeployment(st) {
  if (st.socket) {
    try { st.socket.close(); } catch (e) { /* ignore */ }
    st.socket = null;
  }
  const pending = st.promise;
  st.promise = null;
  const id = st.listenerId;
  st.listenerId = null;
  if (id) {
    deleteDeploymentListener(id).catch(() => { /* best-effort */ });
  } else if (pending) {
    pending
      .then((dep) => (dep?.id ? deleteDeploymentListener(dep.id) : undefined))
      .catch(() => { /* best-effort */ });
  }
}

export default function TelephoneTestDrawer({ agent, resource, onClose, setError }) {
  const agentId = agent?.id;
  const [status, setStatus] = useState('starting'); // 'starting' | 'listening' | 'error'
  const [error, setLocalError] = useState(null);
  const [number, setNumber] = useState(resource?.kind === 'phone' ? resource?.number : null);
  const [transcript, setTranscript] = useState([]);
  // The speaker of a transcript message is its one non-envelope key
  // ('user', 'agent', 'user-aux', ...).
  const speakerOf = (m) => Object.keys(m || {}).find((k) => !['isFinal', 'callId', 'timestamp'].includes(k));
  // Deployment lifecycle lives in a ref so it survives a dev StrictMode remount
  // (which re-runs this effect): we create the listener exactly once and tear it
  // down exactly once.
  const stateRef = useRef({ alive: false, promise: null, listenerId: null, socket: null, teardownTimer: null });

  // Same merge rule the live-call socket uses elsewhere: an array replaces the
  // whole transcript; an object is appended, or replaces the last item while it is
  // still streaming (not yet `isFinal`) AND is from the same speaker — a final
  // from another speaker (e.g. the auxiliary STT's `user-aux` reading landing
  // while the primary `user` line is still streaming) must not overwrite it.
  const onMessage = useCallback((message) => {
    if (Array.isArray(message)) { setTranscript(message); return; }
    setTranscript((t) => {
      const existing = Array.isArray(t) ? [...t] : [];
      if (!Object.prototype.hasOwnProperty.call(message, 'isFinal')) message.isFinal = true;
      const last = existing[existing.length - 1];
      if (existing.length < 1 || last?.isFinal || speakerOf(last) !== speakerOf(message)) existing.push(message);
      else existing[existing.length - 1] = message;
      return existing;
    });
  }, []);

  useEffect(() => {
    if (!agentId || !resource) return undefined;
    const st = stateRef.current;
    st.alive = true;
    // A dev StrictMode remount fires cleanup→setup synchronously; cancel the
    // teardown the cleanup just scheduled, so we don't delete a listener we still need.
    if (st.teardownTimer) { clearTimeout(st.teardownTimer); st.teardownTimer = null; }

    // Create the inbound listener exactly once for this drawer. Claiming a phone
    // number is NOT idempotent: firing the listen twice (StrictMode, a quick
    // re-render) races on the number row in the DB — "could not serialize access
    // due to concurrent update" — and leaks a listener that holds the number.
    if (!st.promise) {
      st.promise = resource.kind === 'registration'
        ? createDeployment(agentId, 'registration', resource.id)
        : createDeployment(agentId, 'phone', resource.number);
      st.promise
        .then((dep) => {
          st.listenerId = dep?.id || null;
          if (!st.alive) { teardownDeployment(st); return; } // unmounted mid-create → drop it
          if (!st.listenerId) { setStatus('error'); setLocalError('No listener was created.'); return; }
          if (dep?.number) setNumber(dep.number);
          if (dep?.socket) st.socket = openListenerSocket(dep.socket, { onMessage });
          setStatus('listening');
        })
        .catch((err) => {
          // Listen failed: make sure we never leave a listener (and its number)
          // claimed. A failure that still created a server-side instance returns no
          // id, so there is nothing to delete from here — that rollback is the
          // backend's job — but anything we can see, we drop.
          teardownDeployment(st);
          if (st.alive) {
            setStatus('error');
            setLocalError(errMessage(err));
            setError?.(`Could not start a telephone test: ${errMessage(err)}`);
          }
        });
    }

    return () => {
      st.alive = false;
      // Defer the teardown one macrotask so a synchronous StrictMode remount can
      // cancel it; a real unmount has no remount, so it runs and frees the number.
      st.teardownTimer = setTimeout(() => { teardownDeployment(st); }, 0);
    };
  }, [agentId, resource, onMessage, setError]);

  const isRegistration = resource?.kind === 'registration';
  const hasTranscript = Array.isArray(transcript) && transcript.length > 0;

  return (
    <Drawer
      open
      anchor="right"
      onClose={onClose}
      slotProps={{
        root: { sx: { zIndex: HEADER_ZINDEX + 5 } },
        content: { sx: { width: { xs: '100%', sm: 460 } } },
      }}
    >
      <Stack sx={{ height: '100%' }}>
        <Stack
          direction="row"
          spacing={1}
          sx={{ p: 2, alignItems: 'center', borderBottom: '1px solid', borderColor: 'divider' }}
        >
          <PhoneInTalkIcon color="primary" />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography level="title-md" noWrap>Telephone test</Typography>
            <Typography level="body-sm" sx={{ color: 'text.secondary' }} noWrap>
              {agent?.name || agentId}
            </Typography>
          </Box>
          <ModalClose onClick={onClose} sx={{ position: 'static' }} />
        </Stack>

        {status === 'starting' && (
          <Stack spacing={1.5} sx={{ flex: 1, alignItems: 'center', justifyContent: 'center', color: 'text.tertiary' }}>
            <CircularProgress />
            <Typography level="body-sm">Setting up the telephone test…</Typography>
          </Stack>
        )}

        {status === 'error' && (
          <Box sx={{ p: 2 }}>
            <Sheet variant="soft" color="danger" sx={{ p: 2, borderRadius: 'sm' }}>
              <Typography level="body-sm" color="danger">{error}</Typography>
            </Sheet>
          </Box>
        )}

        {status === 'listening' && (
          <Stack sx={{ flex: 1, minHeight: 0 }}>
            <Sheet variant="soft" color="primary" sx={{ m: 2, mb: 1, p: 1.5, borderRadius: 'sm' }}>
              {isRegistration ? (
                <Typography level="body-sm">
                  <strong>{agent?.name || 'This agent'}</strong> is now answering calls on your selected
                  SIP registration. Place a call to it to test — the transcript appears below, live.
                </Typography>
              ) : (
                <>
                  <Typography level="body-sm" sx={{ color: 'text.secondary' }}>
                    Call this number from any phone to test the agent:
                  </Typography>
                  <Typography level="title-lg" sx={{ fontFamily: 'monospace', mt: 0.5 }}>
                    {number || resource?.number}
                  </Typography>
                </>
              )}
            </Sheet>
            <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
              {hasTranscript ? (
                <Transcript transcript={transcript} noBorder hideAgentStatus />
              ) : (
                <Stack spacing={1} sx={{ flex: 1, alignItems: 'center', justifyContent: 'center', color: 'text.tertiary', p: 2, textAlign: 'center' }}>
                  <CircularProgress size="sm" />
                  <Typography level="body-sm">Waiting for an inbound call…</Typography>
                </Stack>
              )}
            </Box>
          </Stack>
        )}
      </Stack>
    </Drawer>
  );
}
