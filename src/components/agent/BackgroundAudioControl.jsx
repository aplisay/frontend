import Switch from '@mui/joy/Switch';
import Typography from '@mui/joy/Typography';
import Box from '@mui/joy/Box';
import Select from '@mui/joy/Select';
import Option from '@mui/joy/Option';
import Input from '@mui/joy/Input';
import FormControl from '@mui/joy/FormControl';
import FormLabel from '@mui/joy/FormLabel';

// Mirrors the server's options.backgroundAudio schema (api/api-doc.yaml).
const SOUNDS = [
  ['office', 'Office'],
  ['typing', 'Typing'],
];
const MODES = [
  ['thinking', 'While the agent works'],
  ['silent', 'Whenever the agent is quiet'],
  ['always', 'All the time'],
];
const VOLUMES = [
  ['low', 'Low'],
  ['medium', 'Medium'],
  ['high', 'High'],
];
const MAX_DELAY_MS = 10000;

export const BACKGROUND_AUDIO_DEFAULTS = {
  enabled: false,
  sound: 'office',
  volume: 'medium',
  when: 'thinking',
  delayMs: 600,
};

const pick = (value, choices, fallback) => (choices.some(([v]) => v === value) ? value : fallback);

const clampDelay = (value) => {
  const n = Number(value);
  if (value === '' || value === null || !Number.isFinite(n)) return BACKGROUND_AUDIO_DEFAULTS.delayMs;
  return Math.round(Math.min(MAX_DELAY_MS, Math.max(0, n)));
};

/** Only the LiveKit and Pipecat workers play the sound; other runtimes ignore the option. */
export const supportsBackgroundAudio = (modelName, audioModel) =>
  !!audioModel && /^(livekit|pipecat):/.test(modelName || '');

/** options.backgroundAudio → control state. Absent, `false` and `enabled: false` read as off. */
export const backgroundAudioFromOptions = (options) => {
  const raw = options?.backgroundAudio;
  if (raw === true) return { ...BACKGROUND_AUDIO_DEFAULTS, enabled: true };
  if (!raw || typeof raw !== 'object') return { ...BACKGROUND_AUDIO_DEFAULTS };
  const d = BACKGROUND_AUDIO_DEFAULTS;
  return {
    enabled: raw.enabled !== false,
    sound: pick(raw.sound, SOUNDS, d.sound),
    volume: pick(raw.volume, VOLUMES, d.volume),
    when: pick(raw.when, MODES, d.when),
    delayMs: raw.delayMs === undefined ? d.delayMs : clampDelay(raw.delayMs),
  };
};

/** Control state → options. Off removes the option, which the API reads as off. */
export const withBackgroundAudio = (options, state) => {
  const out = { ...(options || {}) };
  if (state?.enabled) {
    out.backgroundAudio = {
      sound: state.sound,
      volume: state.volume,
      when: state.when,
      delayMs: clampDelay(state.delayMs),
    };
  } else {
    delete out.backgroundAudio;
  }
  return out;
};

/**
 * "Background sound" settings for options.backgroundAudio: a quiet sound played
 * to the caller so that a pause does not sound like a dropped call.
 */
export default function BackgroundAudioControl({ value, onChange, disabled, sx }) {
  const state = value || BACKGROUND_AUDIO_DEFAULTS;
  const set = (patch) => onChange && onChange({ ...state, ...patch });
  return (
    <Box sx={{ m: 2, ...(sx || {}) }}>
      <Switch
        checked={!!state.enabled}
        disabled={disabled}
        onChange={(e) => set({ enabled: e.target.checked })}
        slotProps={{ input: { 'aria-label': 'Background sound' } }}
        endDecorator={<Typography level="body-sm">Background sound</Typography>}
      />
      <Typography level="body-xs" sx={{ mt: 0.5, opacity: 0.8 }}>
        Plays a quiet sound to the caller, so that a pause while the agent works does not sound like a dropped call.
      </Typography>
      {state.enabled && (
        <Box sx={{ mt: 1.5, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
          <FormControl size="sm">
            <FormLabel id="background-audio-sound">Sound</FormLabel>
            <Select
              value={state.sound}
              disabled={disabled}
              onChange={(_e, v) => v && set({ sound: v })}
              slotProps={{ button: { 'aria-labelledby': 'background-audio-sound' } }}
            >
              {SOUNDS.map(([v, label]) => <Option key={v} value={v}>{label}</Option>)}
            </Select>
          </FormControl>
          <FormControl size="sm">
            <FormLabel id="background-audio-when">Plays</FormLabel>
            <Select
              value={state.when}
              disabled={disabled}
              onChange={(_e, v) => v && set({ when: v })}
              slotProps={{ button: { 'aria-labelledby': 'background-audio-when' } }}
            >
              {MODES.map(([v, label]) => <Option key={v} value={v}>{label}</Option>)}
            </Select>
          </FormControl>
          <FormControl size="sm">
            <FormLabel id="background-audio-volume">Volume</FormLabel>
            <Select
              value={state.volume}
              disabled={disabled}
              onChange={(_e, v) => v && set({ volume: v })}
              slotProps={{ button: { 'aria-labelledby': 'background-audio-volume' } }}
            >
              {VOLUMES.map(([v, label]) => <Option key={v} value={v}>{label}</Option>)}
            </Select>
          </FormControl>
          <FormControl size="sm" disabled={disabled || state.when === 'always'}>
            <FormLabel>Delay (ms)</FormLabel>
            <Input
              type="number"
              value={state.delayMs}
              onChange={(e) => set({ delayMs: e.target.value === '' ? '' : Number(e.target.value) })}
              onBlur={() => set({ delayMs: clampDelay(state.delayMs) })}
              slotProps={{ input: { min: 0, max: MAX_DELAY_MS, step: 100, 'aria-label': 'Delay in milliseconds' } }}
            />
          </FormControl>
          {state.when !== 'thinking' && (
            <Typography level="body-xs" sx={{ gridColumn: '1 / -1', opacity: 0.8 }}>
              This plays while the caller speaks. On a speakerphone it can echo back into the caller&apos;s
              microphone and confuse speech recognition. &ldquo;While the agent works&rdquo; avoids that.
            </Typography>
          )}
        </Box>
      )}
    </Box>
  );
}
