import { computeElkGraph } from '../AgentSetGraph';
import { NODE_WIDTH, NODE_HEIGHT } from '../AgentNode';

const tf = (name, from, fl) => ({ name, platform: 'transfer_agent', implementation: 'builtin', input_schema: { properties: { agent: { source: 'static', from, fromLabel: fl } } } });
const sub = (name, from, fl) => ({ name, platform: 'subagent', implementation: 'builtin', input_schema: { properties: { agent: { source: 'static', from, fromLabel: fl } } } });
const M = (id, name, type, functions = []) => ({ id, label: id, name, type, modelName: 'x', functions });

// Branching + a shared tool (Knowledge has two callers) + a converging transfer.
const set = {
  id: 's', name: 'r', agents: [
    M('rec', 'Reception', 'interactive-audio', [tf('to_sup', 'sup', 'sup'), tf('to_bil', 'bil', 'bil'), sub('ask', 'know', 'know')]),
    M('sup', 'Support', 'interactive-audio', [sub('lookup', 'know', 'know'), tf('esc', 'esc', 'esc')]),
    M('bil', 'Billing', 'interactive-audio', [tf('esc', 'esc', 'esc')]),
    M('esc', 'Escalation', 'interactive-audio', []),
    M('know', 'Knowledge', 'text', []),
  ],
};

describe('computeElkGraph', () => {
  let g;
  beforeAll(async () => { g = await computeElkGraph(set); });

  it('lays out every node with finite coordinates', () => {
    expect(g.nodes.length).toBe(5);
    g.nodes.forEach((n) => {
      expect(Number.isFinite(n.position.x)).toBe(true);
      expect(Number.isFinite(n.position.y)).toBe(true);
    });
  });

  it('places a tool below the agent that calls it', () => {
    const know = g.nodes.find((n) => n.id === 'know');
    const rec = g.nodes.find((n) => n.id === 'rec');
    expect(know.position.y).toBeGreaterThan(rec.position.y);
  });

  it('routes every edge with an orthogonal polyline and a placed label', () => {
    g.edges.forEach((e) => {
      expect(e.data.points.length).toBeGreaterThanOrEqual(2);
      if (e.data.routeLabel) expect(e.data.routeLabelAt).toBeTruthy();
    });
  });

  it('produces no overlapping nodes', () => {
    const ns = g.nodes;
    for (let i = 0; i < ns.length; i += 1) {
      for (let j = i + 1; j < ns.length; j += 1) {
        const a = ns[i].position; const b = ns[j].position;
        const overlap = a.x < b.x + NODE_WIDTH && b.x < a.x + NODE_WIDTH
          && a.y < b.y + NODE_HEIGHT && b.y < a.y + NODE_HEIGHT;
        expect(overlap).toBe(false);
      }
    }
  });
});
