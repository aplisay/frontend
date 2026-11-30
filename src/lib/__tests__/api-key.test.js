import { checkApiKey, setApiKey, getApiKey, getApiKeyLabel, clearApiKey } from '../api-key';

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
  localStorage.clear();
});

function respond(status, body = {}) {
  global.fetch = vi.fn(() => Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }));
}

test('checkApiKey sends the key as a bearer token to /api/me', async () => {
  respond(200, { email: 'a@example.com' });
  const result = await checkApiKey('http://localhost:4000/api', 'k1');
  expect(global.fetch).toHaveBeenCalledWith('http://localhost:4000/api/me', {
    headers: { authorization: 'Bearer k1' },
  });
  expect(result).toEqual({ origin: 'http://localhost:4000', me: { email: 'a@example.com' } });
});

test('checkApiKey reports a rejected key', async () => {
  respond(401);
  await expect(checkApiKey('http://localhost:4000', 'bad')).rejects.toThrow(/rejected/);
});

test('checkApiKey reports a server it cannot reach', async () => {
  global.fetch = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
  await expect(checkApiKey('http://localhost:4000', 'k1')).rejects.toThrow(/Could not reach/);
});

test('checkApiKey needs both fields', async () => {
  await expect(checkApiKey('', 'k1')).rejects.toThrow(/address/);
  await expect(checkApiKey('http://localhost:4000', '')).rejects.toThrow(/API key/);
});

test('the key and its label are saved and cleared together', () => {
  setApiKey('k1', 'a@example.com');
  expect(getApiKey()).toBe('k1');
  expect(getApiKeyLabel()).toBe('a@example.com');
  clearApiKey();
  expect(getApiKey()).toBe('');
  expect(getApiKeyLabel()).toBe('API key');
});
