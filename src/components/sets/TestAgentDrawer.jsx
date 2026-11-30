/**
 * Slide-out drawer that lets you talk to one voice agent from a set, live, via
 * WebRTC. On open it starts a throwaway WebRTC listener for the agent
 * (`createDeployment(id,'webrtc')`), fetches its room key, and mounts the
 * `@aplisay/react-widget` against it; on close (or unmount) it tears the
 * listener down again so we never leak deployments.
 */
import { backendOrigin } from '../../lib/backend';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Drawer from '@mui/joy/Drawer';
import Box from '@mui/joy/Box';
import Stack from '@mui/joy/Stack';
import Sheet from '@mui/joy/Sheet';
import Typography from '@mui/joy/Typography';
import ModalClose from '@mui/joy/ModalClose';
import CircularProgress from '@mui/joy/CircularProgress';
import { useColorScheme } from '@mui/joy/styles';
import { createTheme } from '@mui/material/styles';
import RecordVoiceOverIcon from '@mui/icons-material/RecordVoiceOver';
import AplisayWidget from '@aplisay/react-widget';
import '@aplisay/react-widget/dist/styles.css';
import { createDeployment, deleteDeploymentListener, getListenerRoomKey } from '../../api/agent';
import { getTestCallData } from './testDiagnostics';

// The app's header is position:fixed at this z-index; the drawer must sit above it
// or it renders underneath (obscured, close button unreachable).
const HEADER_ZINDEX = 9995;

/**
 * The widget reads its colours from a required `theme` prop (a Material-shaped
 * `{ palette }`); without one it dereferences `theme.palette` on `undefined` and
 * crashes. Derive concrete values from the same default MUI palette the app uses
 * (App.js builds the Material theme with `materialExtendTheme()` — the defaults),
 * for the current light/dark mode.
 */
function widgetTheme(mode) {
  const { palette } = createTheme({ palette: { mode } });
  return {
    palette: {
      mode: palette.mode,
      primary: { main: palette.primary.main },
      background: { default: palette.background.default },
      text: { primary: palette.text.primary },
      error: { main: palette.error.main },
    },
  };
}


function errMessage(err) {
  return err?.response?.data?.message || err?.response?.data?.error || err?.message || String(err);
}

export default function TestAgentDrawer({ agent, onClose, onResult, setError }) {
  const [creds, setCreds] = useState(null); // { url, listenerId, roomKey }
  const [loading, setLoading] = useState(true);
  const [error, setLocalError] = useState(null);
  const [analysing, setAnalysing] = useState(false);
  const agentId = agent?.id;
  const closingRef = useRef(false);
  const listenerIdRef = useRef(null); // the instance id, for matching the test call
  const startedAtRef = useRef(Date.now()); // test start — bounds the call lookup's time fallback
  const [widgetOpen, setWidgetOpen] = useState(true);

  const { mode, systemMode } = useColorScheme();
  const effectiveMode = mode === 'system' ? (systemMode || 'light') : (mode || 'light');
  const theme = useMemo(() => widgetTheme(effectiveMode), [effectiveMode]);

  useEffect(() => {
    if (!agentId) return undefined;
    let cancelled = false;
    let listenerId = null;
    const teardown = () => {
      if (listenerId) {
        deleteDeploymentListener(listenerId).catch(() => { /* best-effort cleanup */ });
        listenerId = null;
      }
    };

    (async () => {
      try {
        const dep = await createDeployment(agentId, 'webrtc');
        listenerId = dep?.id;
        listenerIdRef.current = listenerId; // instance id — matches the test call's instanceId
        if (cancelled) { teardown(); return; }
        if (!listenerId) throw new Error('No listener was created');
        const room = await getListenerRoomKey(listenerId);
        if (cancelled) { teardown(); return; }
        setCreds({
          url: backendOrigin(),
          listenerId: room?.listenerId ?? listenerId,
          roomKey: room?.roomKey,
        });
        setLoading(false);
      } catch (err) {
        if (cancelled) { teardown(); return; }
        setLocalError(errMessage(err));
        setLoading(false);
        setError?.(`Could not start a test session: ${errMessage(err)}`);
      }
    })();

    return () => { cancelled = true; teardown(); };
  }, [agentId, setError]);

  // End the test: capture the call's transcript / function calls / invocation log
  // for the AI to diagnose (BEFORE the listener is torn down on unmount), hand it
  // back via onResult, then close. The X, backdrop and the widget's hangup all
  // funnel through here so the builder always gets a result and never hangs.
  const finish = useCallback(async () => {
    if (closingRef.current) return;
    closingRef.current = true;
    if (onResult) {
      setAnalysing(true);
      try {
        onResult(await getTestCallData(agentId, listenerIdRef.current, startedAtRef.current));
      } catch (e) {
        onResult({ ok: false, reason: e?.message || 'Could not load the test result.' });
      }
    }
    onClose?.();
  }, [agentId, onResult, onClose]);

  return (
    <Drawer
      open
      anchor="right"
      onClose={finish}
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
          <RecordVoiceOverIcon color="primary" />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography level="title-md" noWrap>Test agent</Typography>
            <Typography level="body-sm" sx={{ color: 'text.secondary' }} noWrap>
              {agent?.name || agentId}
            </Typography>
          </Box>
          <ModalClose onClick={finish} sx={{ position: 'static' }} />
        </Stack>

        <Box sx={{ flex: 1, overflowY: 'auto', p: 2 }}>
          {loading && (
            <Stack spacing={1.5} sx={{ alignItems: 'center', justifyContent: 'center', height: '100%', color: 'text.tertiary' }}>
              <CircularProgress />
              <Typography level="body-sm">Starting a test session…</Typography>
            </Stack>
          )}

          {!loading && error && (
            <Sheet variant="soft" color="danger" sx={{ p: 2, borderRadius: 'sm' }}>
              <Typography level="body-sm" color="danger">{error}</Typography>
            </Sheet>
          )}

          {!loading && !error && analysing && (
            <Stack spacing={1.5} sx={{ alignItems: 'center', justifyContent: 'center', height: '100%', color: 'text.tertiary' }}>
              <CircularProgress />
              <Typography level="body-sm">Analysing the call…</Typography>
            </Stack>
          )}

          {!loading && !error && !analysing && creds && (
            <Stack spacing={1.5}>
              <Typography level="body-sm" sx={{ color: 'text.secondary' }}>
                Click the call button to talk to <strong>{agent?.name || 'this agent'}</strong> in your
                browser. When you hang up or close this panel, the call's transcript and logs are sent
                {onResult ? ' to the AI for review' : ' for review'}.
              </Typography>
              <Sheet variant="outlined" sx={{ p: 1.5, borderRadius: 'sm' }}>
                <AplisayWidget
                  url={creds.url}
                  listenerId={creds.listenerId}
                  roomKey={creds.roomKey}
                  theme={theme}
                  open={widgetOpen}
                  setOpen={(o) => { setWidgetOpen(o); if (!o) finish(); }}
                />
              </Sheet>
            </Stack>
          )}
        </Box>
      </Stack>
    </Drawer>
  );
}
