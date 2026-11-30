/**
 * NewAgentModal: make a team with its first agent, or add an agent to a team,
 * from a short form. It is the way to build without the AI builder.
 *
 * It asks only for what the server needs to create an agent: a name, a model
 * and a prompt. Voice, tools and the rest are set afterwards in the agent
 * editor, which opens from the graph.
 */
import { useEffect, useMemo, useState } from 'react';
import Modal from '@mui/joy/Modal';
import ModalDialog from '@mui/joy/ModalDialog';
import ModalClose from '@mui/joy/ModalClose';
import DialogTitle from '@mui/joy/DialogTitle';
import Box from '@mui/joy/Box';
import Button from '@mui/joy/Button';
import FormControl from '@mui/joy/FormControl';
import FormHelperText from '@mui/joy/FormHelperText';
import FormLabel from '@mui/joy/FormLabel';
import Input from '@mui/joy/Input';
import Option from '@mui/joy/Option';
import Select from '@mui/joy/Select';
import Textarea from '@mui/joy/Textarea';
import { listModels } from '../../api/agent';
import { createAgentSet, getAgentSet, updateAgentSet } from '../../api/sets';
import { labelFromName, memberForUpdate, uniqueLabel } from './newAgent';

function apiError(err) {
  const data = err?.response?.data;
  if (typeof data === 'string') return data;
  return data?.error || data?.message || err?.message || 'Request failed';
}

/**
 * @param {object} props
 * @param {boolean} props.open
 * @param {object|null} props.set the team to add to, or null to make a new team
 * @param {() => void} props.onClose
 * @param {(set: object) => void} props.onCreated called with the saved team
 * @param {(message: string) => void} props.setError
 */
export default function NewAgentModal({ open, set, onClose, onCreated, setError }) {
  const adding = !!set;
  const [teamName, setTeamName] = useState('');
  const [agentName, setAgentName] = useState('');
  const [modelName, setModelName] = useState('');
  const [prompt, setPrompt] = useState('');
  const [models, setModels] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    setTeamName('');
    setAgentName('');
    setModelName('');
    setPrompt('');
    let alive = true;
    listModels()
      .then((entries) => { alive && setModels(entries); })
      .catch((err) => { alive && setError(`Could not load the models: ${apiError(err)}`); });
    return () => { alive = false; };
  }, [open, setError]);

  const label = useMemo(
    () => uniqueLabel(labelFromName(agentName), (set?.agents || []).map((a) => a.label)),
    [agentName, set],
  );
  const ready = agentName.trim() && modelName && prompt.trim() && (adding || teamName.trim());

  const save = async (event) => {
    event.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    const member = { label, name: agentName.trim(), modelName, prompt: prompt.trim() };
    try {
      let saved;
      if (adding) {
        // PUT replaces the whole team, and a member left out is deleted. So
        // read the team again and send every member back with the new one.
        const current = await getAgentSet(set.id);
        saved = await updateAgentSet(set.id, {
          agents: [...(current.agents || []).map(memberForUpdate), member],
        });
      } else {
        saved = await createAgentSet({ name: teamName.trim(), agents: [member] });
      }
      onCreated(saved);
      onClose();
    } catch (err) {
      setError(`Could not ${adding ? 'add the agent' : 'create the team'}: ${apiError(err)}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={() => !saving && onClose()}>
      <ModalDialog sx={{ width: 560, maxWidth: '95vw' }}>
        <ModalClose disabled={saving} />
        <DialogTitle>{adding ? `Add an agent to ${set.name || 'this team'}` : 'New team'}</DialogTitle>
        <form onSubmit={save}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {!adding && (
              <FormControl required>
                <FormLabel>Team name</FormLabel>
                <Input name="teamName" value={teamName} onChange={(e) => setTeamName(e.target.value)} autoFocus />
              </FormControl>
            )}
            <FormControl required>
              <FormLabel>{adding ? 'Agent name' : 'First agent name'}</FormLabel>
              <Input name="agentName" value={agentName} onChange={(e) => setAgentName(e.target.value)} autoFocus={adding} />
              {agentName.trim() && <FormHelperText>Label in the team: {label}</FormHelperText>}
            </FormControl>
            <FormControl required>
              <FormLabel>Model</FormLabel>
              <Select
                name="modelName"
                value={modelName || null}
                placeholder="Choose a model"
                onChange={(_, value) => setModelName(value || '')}
                slotProps={{ listbox: { sx: { maxHeight: 320, zIndex: 10000 } } }}
              >
                {models.map(([name, model]) => (
                  <Option key={name} value={name}>{model?.description || name}</Option>
                ))}
              </Select>
              <FormHelperText>From this server&apos;s model list. A model needs its provider key on the server to run.</FormHelperText>
            </FormControl>
            <FormControl required>
              <FormLabel>Prompt</FormLabel>
              <Textarea
                name="prompt"
                minRows={5}
                maxRows={12}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Say who the agent is, what it should do, and how it should speak."
              />
            </FormControl>
            <FormHelperText>
              Voice, tools and transfers are set afterwards: click the agent in the graph.
            </FormHelperText>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
              <Button variant="plain" color="neutral" onClick={onClose} disabled={saving}>Cancel</Button>
              <Button type="submit" loading={saving} disabled={!ready}>
                {adding ? 'Add agent' : 'Create team'}
              </Button>
            </Box>
          </Box>
        </form>
      </ModalDialog>
    </Modal>
  );
}
