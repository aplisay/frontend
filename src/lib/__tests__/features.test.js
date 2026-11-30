import { normaliseFeatures, builderOffReason, fetchFeatures, resetFeatures } from '../features';

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
  resetFeatures();
});

test('a server that reports nothing gets every feature shown', () => {
  const all = normaliseFeatures(undefined);
  expect(all.accounts.enabled).toBe(true);
  expect(all.setBuilder.enabled).toBe(true);
  expect(all.sipRegistration.enabled).toBe(true);
});

test('only an explicit false turns a feature off', () => {
  const f = normaliseFeatures({
    accounts: { enabled: false },
    setBuilder: { enabled: false, model: 'text:openai/x', missing: ['OPENAI_API_KEY'] },
  });
  expect(f.accounts.enabled).toBe(false);
  expect(f.setBuilder).toEqual({ enabled: false, model: 'text:openai/x', missing: ['OPENAI_API_KEY'] });
  // Not reported, so shown.
  expect(f.sipRegistration.enabled).toBe(true);
});

test('builderOffReason names the missing variable and the model', () => {
  expect(builderOffReason({ enabled: true })).toBe('');
  expect(builderOffReason({ enabled: false, model: 'text:openai/x', missing: ['OPENAI_API_KEY'] }))
    .toBe('The AI builder is off: the server has no OPENAI_API_KEY for its model (text:openai/x).');
  expect(builderOffReason({ enabled: false })).toBe('The AI builder is off on this server.');
});

test('fetchFeatures reads /api/health once and falls back to all on', async () => {
  global.fetch = vi.fn(() => Promise.resolve({
    json: () => Promise.resolve({ features: { accounts: { enabled: false } } }),
  }));
  const first = await fetchFeatures();
  await fetchFeatures();
  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(global.fetch.mock.calls[0][0]).toMatch(/\/api\/health$/);
  expect(first.accounts.enabled).toBe(false);

  resetFeatures();
  global.fetch = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
  expect((await fetchFeatures()).accounts.enabled).toBe(true);
});
