/**
 * AgentEditModal — edit one agent-set member's full configuration in a modal.
 *
 * Mirrors the field set of the standalone "Build" tab (name, description, model,
 * temperature, functions/MCP, voice + greeting for audio models, prompt) but
 * without any of the live-call / transcript machinery: editing is now decoupled
 * from testing (which happens through the WebRTC widget in TestAgentDrawer).
 *
 * Set members are ordinary agents addressed by their own id, so a member is saved
 * in place with `PUT /agents/{id}` (via {@link updateAgent}) — exactly as the
 * Build tab saves a standalone agent. After a successful save the parent reloads
 * the set so the graph reflects any change (renamed member, new transfer, …).
 *
 * Reuses the same leaf field components as the Build tab (SelectAgent,
 * SelectVoice, TemperatureSlider, PromptInput, FunctionCalls) so the inputs are
 * identical; the voice-option cascade (locales → voices → STT providers) is the
 * same three-request load LlmPanel performs.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import Modal from '@mui/joy/Modal';
import ModalDialog from '@mui/joy/ModalDialog';
import ModalClose from '@mui/joy/ModalClose';
import DialogTitle from '@mui/joy/DialogTitle';
import Box from '@mui/joy/Box';
import Divider from '@mui/joy/Divider';
import Input from '@mui/joy/Input';
import Textarea from '@mui/joy/Textarea';
import Select from '@mui/joy/Select';
import Option from '@mui/joy/Option';
import Button from '@mui/joy/Button';
import Chip from '@mui/joy/Chip';
import FormControl from '@mui/joy/FormControl';
import FormLabel from '@mui/joy/FormLabel';
import SelectAgent from '../agent/SelectAgent';
import SelectVoice from '../agent/SelectVoice';
import AuxSttToggle, { auxSttFromOptions, outputSttFromOptions, withAuxStt, withOutputStt } from '../agent/AuxSttToggle';
import BackgroundAudioControl, {
  backgroundAudioFromOptions,
  supportsBackgroundAudio,
  withBackgroundAudio,
} from '../agent/BackgroundAudioControl';
import TemperatureSlider from '../agent/TemperatureSlider';
import PromptInput from '../agent/PromptInput';
import FunctionCalls from '../functions/FunctionCalls';
import {
  listModels,
  updateAgent,
  listModelVoiceLocales,
  listModelVoicesForLocale,
  listModelRecognitionForLocale,
} from '../../api/agent';

const defaultOptions = {
  tts: { vendor: 'google', language: 'en-GB', voice: 'en-GB-Wavenet-A' },
  stt: { vendor: 'google', language: 'en-GB' },
};

function formatApiError(err) {
  const data = err?.response?.data;
  if (data && typeof data === 'object' && data.error) return data.error;
  if (Array.isArray(data)) return data.join(', ');
  if (typeof data === 'string') return data;
  if (data?.message) return data.message;
  return err?.message || 'Request failed';
}

// The API stores voice as options.tts.{vendor,voice}; the picker uses a single
// "vendor:voice" shortform. Seed it from the saved member so the current voice
// shows selected. Realtime voice agents are commonly saved with NO options.tts
// (they use the model's default voice), so return null and let SelectVoice pick
// the model's first available voice — never a hardcoded pipeline voice the model
// may not even support (which SelectVoice would just discard, snapping to first).
function initialVoice(options) {
  const tts = options?.tts;
  if (tts?.vendor && tts?.voice) return `${tts.vendor}:${tts.voice}`;
  return null;
}
function initialLanguage(options) {
  // Prefer the TTS (voice) language, then STT. Leave null when the agent stored
  // neither (realtime agents don't), so SelectVoice picks the model's first
  // supported locale rather than us requesting one the model may not offer.
  return options?.tts?.language || options?.stt?.language || null;
}

export default function AgentEditModal({ member, onClose, onSaved, setError, setInform }) {
  const [models, setModels] = useState({});
  const [metaData, setMetaData] = useState({
    name: member?.name || '',
    description: member?.description || '',
  });
  const [modelName, setModelName] = useState(member?.modelName);
  const [temperature, setTemperature] = useState(member?.options?.temperature ?? 0.2);
  const [options] = useState(member?.options || defaultOptions);
  const [prompt, setPrompt] = useState({
    value: typeof member?.prompt === 'string' ? member.prompt : member?.prompt?.value || '',
    changed: false,
    changedSinceCreate: false,
  });
  const [functions, setFunctions] = useState(Array.isArray(member?.functions) ? member.functions : []);
  const [mcpServers, setMcpServers] = useState(Array.isArray(member?.mcpServers) ? member.mcpServers : []);
  // Keys are write-only — never returned by the API — so they start empty and a
  // user may add new ones. We only send keys on save when the user actually adds
  // some, so existing keys are never blanked by an edit that doesn't touch them.
  const [apiKeys, setApiKeys] = useState([]);
  const [functionSupport, setFunctionSupport] = useState(false);
  const [mcpSupport, setMcpSupport] = useState(false);
  const [audioModel, setAudioModel] = useState(false);
  const [language, setLanguage] = useState(initialLanguage(member?.options));
  const [voice, setVoice] = useState(initialVoice(member?.options));
  const [sttVendor, setSttVendor] = useState(member?.options?.stt?.vendor || defaultOptions.stt.vendor);
  // Auxiliary transcription (options.stt.aux): absent reads as ON (the default).
  const [auxStt, setAuxStt] = useState(auxSttFromOptions(member?.options));
  // Output audit transcription (options.tts.output): off unless stored — it adds cost.
  const [outputStt, setOutputStt] = useState(outputSttFromOptions(member?.options));
  const [backgroundAudio, setBackgroundAudio] = useState(backgroundAudioFromOptions(member?.options));
  const [voiceLocales, setVoiceLocales] = useState(null);
  const [voices, setVoices] = useState({});
  const [sttProviders, setSttProviders] = useState([]);
  const [greetingKind, setGreetingKind] = useState(
    member?.options?.greeting?.text != null
      ? 'text'
      : member?.options?.greeting?.instructions != null
      ? 'instructions'
      : 'none',
  );
  const [greetingValue, setGreetingValue] = useState(
    member?.options?.greeting?.text ?? member?.options?.greeting?.instructions ?? '',
  );
  const [saving, setSaving] = useState(false);
  // The agent's saved voice NAME (ultravox stores just options.tts.voice =
  // "Louisamay", no vendor). We resolve it to the picker's "vendor:name" value
  // once the catalogue loads (effect below). We never re-pin a voice on save:
  // unless the user changes it, `...options` carries the original through intact.
  const storedVoiceName = member?.options?.tts?.voice || null;
  const voiceResolvedRef = useRef(false);
  const [voiceDirty, setVoiceDirty] = useState(false);
  // Armed once the voice list has loaded and SelectVoice's initial auto-pick has
  // settled, so that auto-pick isn't mistaken for a deliberate user choice.
  const voiceArmedRef = useRef(false);

  // Model catalogue → SelectAgent options + capability flags.
  useEffect(() => {
    let alive = true;
    listModels()
      .then((entries) => { if (alive) setModels(Object.fromEntries(entries)); })
      .catch((err) => setError?.(`Couldn't load models: ${formatApiError(err)}`));
    return () => { alive = false; };
  }, [setError]);

  // Derive support flags from the selected model (also set directly by
  // SelectAgent's onChange, but this keeps them right after the catalogue loads
  // and when the model is changed).
  useEffect(() => {
    setFunctionSupport(!!models?.[modelName]?.supportsFunctions);
    setMcpSupport(!!models?.[modelName]?.supportsMcp);
    setAudioModel(!!models?.[modelName]?.audioModel);
  }, [modelName, models]);

  // Arm user-change detection a tick after the voice list first loads, so
  // SelectVoice's initial auto-pick (a programmatic setVoice) is not counted as a
  // user choice. Child effects fire before parent effects, so the auto-pick has
  // already run by the time this schedules; the timeout adds margin.
  useEffect(() => {
    if (!audioModel || !Object.keys(voices).length) return undefined;
    const t = setTimeout(() => { voiceArmedRef.current = true; }, 0);
    return () => clearTimeout(t);
  }, [audioModel, voices]);

  const handleSetVoice = useCallback((v) => {
    if (voiceArmedRef.current) setVoiceDirty(true);
    setVoice(v);
  }, []);

  // Resolve the saved voice NAME to the picker's "vendor:name" value once this
  // model's catalogue has loaded. Ultravox (and other realtime providers) store
  // only the bare name, so we look it up across the loaded vendors to recover the
  // vendor key the picker needs — otherwise SelectVoice can't match it and snaps
  // to the first voice. Resolves once; uses the raw setter so it never counts as a
  // user change (and so it does not pin the voice on save).
  useEffect(() => {
    if (voiceResolvedRef.current || !storedVoiceName) return;
    const handler = modelName?.split(':')[0];
    const byHandler = handler && voices?.[handler];
    if (!byHandler) return; // catalogue for this model not loaded yet — retry on next load
    for (const [vendor, locMap] of Object.entries(byHandler)) {
      for (const arr of Object.values(locMap || {})) {
        if (Array.isArray(arr) && arr.some((v) => v?.name === storedVoiceName)) {
          setVoice(`${vendor}:${storedVoiceName}`);
          voiceResolvedRef.current = true;
          return;
        }
      }
    }
  }, [storedVoiceName, voices, modelName]);

  // Voice locales for the model (drives the language list).
  useEffect(() => {
    if (!audioModel || !modelName) {
      setVoiceLocales(null);
      setVoices({});
      setSttProviders([]);
      return;
    }
    setVoiceLocales(null);
    let cancelled = false;
    listModelVoiceLocales(modelName)
      .then(({ locales }) => { if (!cancelled) setVoiceLocales(Array.isArray(locales) ? locales : []); })
      .catch((err) => { if (!cancelled) setError?.(formatApiError(err)); });
    return () => { cancelled = true; };
  }, [audioModel, modelName, setError]);

  // Voices for the chosen locale → voices[handler][vendor][language].
  useEffect(() => {
    if (!audioModel || !modelName || !language) return;
    const handler = modelName.split(':')[0];
    let cancelled = false;
    listModelVoicesForLocale(modelName, language)
      .then(({ vendors }) => {
        if (cancelled) return;
        const v = vendors || {};
        setVoices({
          [handler]: Object.fromEntries(
            Object.entries(v).map(([vendor, arr]) => [vendor, { [language]: arr }]),
          ),
        });
      })
      .catch((err) => { if (!cancelled) setError?.(formatApiError(err)); });
    return () => { cancelled = true; };
  }, [audioModel, modelName, language, setError]);

  // STT providers for the chosen locale.
  useEffect(() => {
    if (!audioModel || !modelName || !language) { setSttProviders([]); return; }
    let cancelled = false;
    listModelRecognitionForLocale(modelName, language)
      .then(({ providers }) => {
        if (cancelled) return;
        const list = Array.isArray(providers) ? providers : [];
        setSttProviders(list);
        if (list.length && !list.some((p) => p.name === sttVendor)) setSttVendor(list[0].name);
      })
      .catch(() => { if (!cancelled) setSttProviders([]); });
    return () => { cancelled = true; };
    // sttVendor intentionally excluded — only re-run when model/language changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioModel, modelName, language]);

  const buildOptions = useCallback(() => {
    const greeting =
      greetingKind === 'none' || !String(greetingValue || '').trim()
        ? undefined
        : greetingKind === 'instructions'
        ? { instructions: String(greetingValue) }
        : { text: String(greetingValue) };
    // Only rewrite the voice config when the user actually changed it. Otherwise
    // `...options` carries the agent's original tts through unchanged — so a
    // voice-only realtime agent (e.g. ultravox `{ tts: { voice: "Louisamay" } }`)
    // keeps exactly that, and we never pin/override a voice or trip the backend's
    // per-model voice validation. On a real change we overlay onto the original
    // tts shape: update the name; carry a vendor only for pipeline models (those
    // exposing a separate STT provider, or that already had one); and only touch
    // stt / a top-level voice if the agent already used them.
    const [vProvider, vName] = voice?.split(':') || [];
    const hasStt = sttProviders.length > 0;
    const includeVoice = audioModel && voiceDirty && vName;
    const built = {
      ...options,
      ...(greeting ? { greeting } : {}),
      temperature,
      ...(includeVoice
        ? {
          tts: {
            ...(options.tts || {}),
            voice: vName,
            ...((hasStt || options.tts?.vendor) && vProvider ? { vendor: vProvider } : {}),
          },
          ...(hasStt ? { stt: { ...(options.stt || {}), language, ...(sttVendor ? { vendor: sttVendor } : {}) } } : {}),
          ...(options.voice != null ? { voice: vName } : {}),
        }
        : {}),
    };
    // Auxiliary transcription — only for models that accept options.stt.aux
    // (the catalogue's hasAuxStt); other models keep whatever they stored.
    const withAux = models?.[modelName]?.hasAuxStt ? withAuxStt(built, auxStt) : built;
    const withOutput = models?.[modelName]?.hasOutputStt ? withOutputStt(withAux, outputStt) : withAux;
    // Other runtimes ignore the option, so a model without it keeps what it stored.
    return supportsBackgroundAudio(modelName, audioModel)
      ? withBackgroundAudio(withOutput, backgroundAudio)
      : withOutput;
  }, [options, greetingKind, greetingValue, temperature, audioModel, voice, voiceDirty, language, sttVendor, sttProviders, models, modelName, auxStt, outputStt, backgroundAudio]);

  const onSave = useCallback(async () => {
    if (!member?.id) return;
    setSaving(true);
    try {
      const updated = await updateAgent({
        id: member.id,
        name: metaData.name,
        description: metaData.description,
        modelName,
        prompt: prompt.value,
        options: buildOptions(),
        functions: functionSupport ? functions : undefined,
        mcpServers: mcpSupport ? mcpServers : undefined,
        keys: apiKeys.length ? apiKeys : undefined,
      });
      setInform?.({ success: `Saved ${metaData.name || 'agent'}.` });
      onSaved?.(updated);
    } catch (err) {
      setError?.(`Save failed: ${formatApiError(err)}`);
    } finally {
      setSaving(false);
    }
  }, [
    member, metaData, modelName, prompt, buildOptions,
    functionSupport, functions, mcpSupport, mcpServers, apiKeys,
    onSaved, setInform, setError,
  ]);

  const canSave = !saving && !!modelName && !!prompt.value?.trim();

  return (
    <Modal open onClose={saving ? undefined : onClose}>
      <ModalDialog
        sx={{
          width: { xs: '100%', sm: 640 },
          maxWidth: '100%',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          gap: 0,
        }}
      >
        <ModalClose disabled={saving} />
        <DialogTitle sx={{ pr: 5 }}>
          Edit agent
          {member?.label && (
            <Chip size="sm" variant="soft" sx={{ ml: 1, fontFamily: 'monospace' }}>{member.label}</Chip>
          )}
        </DialogTitle>

        <Box sx={{ overflowY: 'auto', minHeight: 0, flex: 1, mt: 1, pr: 0.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <FormControl>
            <FormLabel>Name</FormLabel>
            <Input
              value={metaData.name}
              onChange={(e) => setMetaData((m) => ({ ...m, name: e.target.value }))}
              placeholder="Agent name"
            />
          </FormControl>

          <FormControl>
            <FormLabel>Description</FormLabel>
            <Textarea
              minRows={1}
              value={metaData.description}
              onChange={(e) => setMetaData((m) => ({ ...m, description: e.target.value }))}
              placeholder="Optional description"
            />
          </FormControl>

          <FormControl>
            <FormLabel>Model</FormLabel>
            <SelectAgent
              options={models}
              modelName={modelName}
              setModelName={setModelName}
              setFunctionSupport={setFunctionSupport}
              setAudioModel={setAudioModel}
            />
          </FormControl>

          <FormControl>
            <TemperatureSlider value={temperature} setValue={setTemperature} />
          </FormControl>

          <FormControl>
            <FormLabel>Functions &amp; MCP</FormLabel>
            <FunctionCalls
              functions={functions}
              setFunctions={setFunctions}
              mcpServers={mcpServers}
              setMcpServers={setMcpServers}
              mcpSupport={mcpSupport}
              apiKeys={apiKeys}
              setApiKeys={setApiKeys}
              disabled={!(functionSupport || mcpSupport)}
            />
          </FormControl>

          {audioModel && (
            <FormControl>
              <FormLabel>Voice</FormLabel>
              <SelectVoice
                language={language}
                modelName={modelName}
                setLanguage={setLanguage}
                defaultLanguage={defaultOptions.tts.language}
                voice={voice}
                voices={voices}
                setVoice={handleSetVoice}
                localeChoices={voiceLocales}
                sttProviders={sttProviders}
                sttVendor={sttVendor}
                setSttVendor={setSttVendor}
              />
            </FormControl>
          )}

          <AuxSttToggle
            hasAuxStt={!!models?.[modelName]?.hasAuxStt}
            auxStt={auxStt}
            setAuxStt={setAuxStt}
            hasOutputStt={!!models?.[modelName]?.hasOutputStt}
            outputStt={outputStt}
            setOutputStt={setOutputStt}
            sx={{ m: 0 }}
          />

          {supportsBackgroundAudio(modelName, audioModel) && (
            <BackgroundAudioControl value={backgroundAudio} onChange={setBackgroundAudio} sx={{ m: 0 }} />
          )}

          <FormControl>
            <FormLabel>Prompt</FormLabel>
            <PromptInput prompt={prompt} setPrompt={setPrompt} modelName={modelName} />
          </FormControl>

          {audioModel && (
            <FormControl>
              <FormLabel>Greeting</FormLabel>
              <Select
                value={greetingKind}
                onChange={(_e, v) => setGreetingKind(String(v || 'none'))}
                size="sm"
              >
                <Option value="none">None</Option>
                <Option value="text">Text</Option>
                <Option value="instructions">Instructions</Option>
              </Select>
              {greetingKind !== 'none' && (
                <Textarea
                  sx={{ mt: 1 }}
                  minRows={2}
                  value={greetingValue}
                  onChange={(e) => setGreetingValue(e.target.value)}
                  placeholder={
                    greetingKind === 'text'
                      ? 'Greeting text (played verbatim)'
                      : 'Greeting instructions (LLM will generate)'
                  }
                />
              )}
            </FormControl>
          )}
        </Box>

        <Divider sx={{ mt: 1 }} />
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 1.5 }}>
          <Button variant="plain" color="neutral" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={onSave} loading={saving} disabled={!canSave}>Save</Button>
        </Box>
      </ModalDialog>
    </Modal>
  );
}
