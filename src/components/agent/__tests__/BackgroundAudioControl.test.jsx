import { render, screen, fireEvent, within } from '@testing-library/react';
import BackgroundAudioControl, {
  BACKGROUND_AUDIO_DEFAULTS,
  backgroundAudioFromOptions,
  supportsBackgroundAudio,
  withBackgroundAudio,
} from '../BackgroundAudioControl';

const on = { ...BACKGROUND_AUDIO_DEFAULTS, enabled: true };

describe('backgroundAudioFromOptions', () => {
  test('absent, false and enabled: false read as off', () => {
    expect(backgroundAudioFromOptions(undefined).enabled).toBe(false);
    expect(backgroundAudioFromOptions({}).enabled).toBe(false);
    expect(backgroundAudioFromOptions({ backgroundAudio: false }).enabled).toBe(false);
    expect(backgroundAudioFromOptions({ backgroundAudio: { enabled: false, when: 'silent' } })).toMatchObject({
      enabled: false,
      when: 'silent',
    });
  });

  test('true and an empty object read as on with the defaults', () => {
    expect(backgroundAudioFromOptions({ backgroundAudio: true })).toEqual(on);
    expect(backgroundAudioFromOptions({ backgroundAudio: {} })).toEqual(on);
  });

  test('stored settings are kept, and unknown values fall back to the defaults', () => {
    expect(
      backgroundAudioFromOptions({
        backgroundAudio: { sound: 'typing', volume: 'low', when: 'always', delayMs: 300 },
      }),
    ).toEqual({ enabled: true, sound: 'typing', volume: 'low', when: 'always', delayMs: 300 });
    expect(
      backgroundAudioFromOptions({ backgroundAudio: { sound: 'cafe', volume: 'loud', when: 'never', delayMs: 99999 } }),
    ).toEqual({ ...on, delayMs: 10000 });
  });
});

describe('withBackgroundAudio', () => {
  test('on writes the settings beside the other options', () => {
    expect(withBackgroundAudio({ temperature: 0.2 }, { ...on, when: 'silent', delayMs: '250' })).toEqual({
      temperature: 0.2,
      backgroundAudio: { sound: 'office', volume: 'medium', when: 'silent', delayMs: 250 },
    });
  });

  test('off removes the option', () => {
    expect(withBackgroundAudio({ temperature: 0.2, backgroundAudio: true }, BACKGROUND_AUDIO_DEFAULTS)).toEqual({
      temperature: 0.2,
    });
  });

  test('an empty delay falls back to the default', () => {
    expect(withBackgroundAudio({}, { ...on, delayMs: '' }).backgroundAudio.delayMs).toBe(600);
  });
});

test('only LiveKit and Pipecat voice models support it', () => {
  expect(supportsBackgroundAudio('livekit:openai/gpt-realtime', true)).toBe(true);
  expect(supportsBackgroundAudio('pipecat:openai/gpt-4o', true)).toBe(true);
  expect(supportsBackgroundAudio('ultravox:ultravox-v0.7', true)).toBe(false);
  expect(supportsBackgroundAudio('jambonz:google', true)).toBe(false);
  expect(supportsBackgroundAudio('livekit:openai/gpt-realtime', false)).toBe(false);
  expect(supportsBackgroundAudio(undefined, true)).toBe(false);
});

describe('BackgroundAudioControl', () => {
  test('off shows only the switch, and turning it on reports enabled', () => {
    const onChange = vi.fn();
    render(<BackgroundAudioControl value={BACKGROUND_AUDIO_DEFAULTS} onChange={onChange} />);
    expect(screen.queryByText('Sound')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', { name: 'Background sound' }));
    expect(onChange).toHaveBeenCalledWith({ ...BACKGROUND_AUDIO_DEFAULTS, enabled: true });
  });

  test('choosing a mode reports it', () => {
    const onChange = vi.fn();
    render(<BackgroundAudioControl value={on} onChange={onChange} />);
    fireEvent.click(screen.getByRole('combobox', { name: 'Plays' }));
    fireEvent.click(within(screen.getByRole('listbox')).getByText('Whenever the agent is quiet'));
    expect(onChange).toHaveBeenCalledWith({ ...on, when: 'silent' });
  });

  test('the delay is disabled in always mode, and the echo warning shows outside thinking', () => {
    const { rerender } = render(<BackgroundAudioControl value={on} onChange={() => {}} />);
    expect(screen.getByRole('spinbutton', { name: 'Delay in milliseconds' })).not.toBeDisabled();
    expect(screen.queryByText(/echo back/)).not.toBeInTheDocument();
    rerender(<BackgroundAudioControl value={{ ...on, when: 'always' }} onChange={() => {}} />);
    expect(screen.getByRole('spinbutton', { name: 'Delay in milliseconds' })).toBeDisabled();
    expect(screen.getByText(/echo back/)).toBeInTheDocument();
  });
});
