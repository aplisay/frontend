import { buildSetGraph, memberLinks, memberPhoneTransfers } from '../setGraph';

// Saved-set form (as GET /agent-sets/{id} returns): label references resolved to
// UUIDs with a `fromLabel` annotation.
const savedSet = {
  id: 'set-1',
  name: 'Front office',
  agents: [
    {
      id: 'a-triage', label: 'triage', name: 'Triage', type: 'interactive-audio',
      modelName: 'livekit:ultravox/ultravox-70b',
      functions: [
        {
          name: 'transfer_to_sales', implementation: 'builtin', platform: 'transfer_agent',
          input_schema: { properties: { agent: { source: 'static', from: 'a-sales', fromLabel: 'sales' } } },
        },
        {
          name: 'ask_researcher', implementation: 'builtin', platform: 'subagent',
          input_schema: { properties: { agent: { source: 'static', from: 'a-researcher', fromLabel: 'researcher' } } },
        },
      ],
    },
    { id: 'a-sales', label: 'sales', name: 'Sales', type: 'interactive-audio', modelName: 'livekit:ultravox/ultravox-70b' },
    {
      id: 'a-researcher', label: 'researcher', name: 'Researcher', type: 'text', modelName: 'text:openai/gpt-4o',
      functions: [{ name: 'deliver_answer', implementation: 'builtin', platform: 'result', input_schema: { properties: { answer: {} } } }],
    },
  ],
};

describe('buildSetGraph', () => {
  test('one node per member, edges for transfer + subagent links', () => {
    const { nodes, edges } = buildSetGraph(savedSet);
    expect(nodes.map((n) => n.id).sort()).toEqual(['a-researcher', 'a-sales', 'a-triage']);

    const transfer = edges.find((e) => e.data.kind === 'transfer');
    const subagent = edges.find((e) => e.data.kind === 'subagent');
    expect(transfer).toMatchObject({ source: 'a-triage', target: 'a-sales' });
    expect(subagent).toMatchObject({ source: 'a-triage', target: 'a-researcher' });
    expect(edges).toHaveLength(2);
  });

  test('entry agent = audio member with no inbound transfer', () => {
    const { nodes } = buildSetGraph(savedSet);
    const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
    expect(byId['a-triage'].data.isEntry).toBe(true);   // nothing transfers in
    expect(byId['a-sales'].data.isEntry).toBe(false);   // triage transfers in
    expect(byId['a-researcher'].data.isEntry).toBe(false); // text agents are never entry
  });

  test('resolves raw "label:" references in an unsaved draft document', () => {
    const draft = {
      agents: [
        {
          label: 'front', name: 'Front', type: 'interactive-audio', modelName: 'm',
          functions: [{
            name: 't', implementation: 'builtin', platform: 'transfer_agent',
            input_schema: { properties: { agent: { source: 'static', from: 'label:back' } } },
          }],
        },
        { label: 'back', name: 'Back', type: 'interactive-audio', modelName: 'm' },
      ],
    };
    const { edges } = buildSetGraph(draft);
    expect(edges).toHaveLength(1);
    expect(edges[0]).toMatchObject({ source: 'label:front', target: 'label:back', data: { kind: 'transfer' } });
  });

  test('references outside the set become faded external nodes', () => {
    const set = {
      agents: [{
        id: 'a1', label: 'main', name: 'Main', type: 'interactive-audio', modelName: 'm',
        functions: [{
          name: 'x', implementation: 'builtin', platform: 'subagent',
          input_schema: { properties: { agent: { source: 'static', from: 'outside-uuid' } } },
        }],
      }],
    };
    const { nodes, edges } = buildSetGraph(set);
    const ext = nodes.find((n) => n.data.external);
    expect(ext).toBeTruthy();
    expect(edges[0].target).toBe(ext.id);
  });

  test('a transfer (phone) builtin becomes a compact phone node + edge', () => {
    const set = {
      agents: [{
        id: 'a1', label: 'main', name: 'Main', type: 'interactive-audio', modelName: 'm',
        functions: [{
          name: 'escalate_to_oncall', implementation: 'builtin', platform: 'transfer',
          input_schema: { properties: { number: { type: 'string', source: 'static', from: '+441234567890' } } },
        }],
      }],
    };
    const { nodes, edges } = buildSetGraph(set);
    const phone = nodes.find((n) => n.type === 'phoneNode');
    expect(phone).toBeTruthy();
    expect(phone.data).toMatchObject({ name: 'escalate_to_oncall', number: '+441234567890' });
    expect(edges).toHaveLength(1);
    expect(edges[0]).toMatchObject({ source: 'a1', target: phone.id, data: { kind: 'phone' } });
  });

  test('memberPhoneTransfers omits the number when it is metadata-sourced (dynamic)', () => {
    const links = memberPhoneTransfers({
      functions: [{
        name: 'call_back', implementation: 'builtin', platform: 'transfer',
        input_schema: { properties: { number: { source: 'metadata', from: 'caller.phone' } } },
      }],
    });
    expect(links).toEqual([{ functionName: 'call_back', number: undefined }]);
  });

  test('memberLinks tolerates object-keyed functions and missing functions', () => {
    expect(memberLinks({})).toEqual([]);
    const links = memberLinks({
      functions: {
        a: { name: 'a', implementation: 'builtin', platform: 'transfer_agent', input_schema: { properties: { agent: { from: 'x', fromLabel: 'y' } } } },
        b: { name: 'b', implementation: 'rest' },
      },
    });
    expect(links).toEqual([{ kind: 'transfer', functionName: 'a', targetId: 'x', targetLabel: 'y' }]);
  });
});
