import { normaliseOrigin, backendOrigin, setBackendOrigin, socketUrl, apiBase } from '../backend';

afterEach(() => {
  localStorage.clear();
  vi.unstubAllEnvs();
});

test('normaliseOrigin strips /api and trailing slashes, and adds a scheme', () => {
  expect(normaliseOrigin('http://localhost:4000/api/')).toBe('http://localhost:4000');
  expect(normaliseOrigin('https://example.com/')).toBe('https://example.com');
  expect(normaliseOrigin('localhost:4000')).toBe('http://localhost:4000');
  expect(normaliseOrigin('https://example.com/voice/api')).toBe('https://example.com/voice');
  expect(normaliseOrigin('  ')).toBe('');
});

test('backendOrigin falls back to the page origin', () => {
  expect(backendOrigin()).toBe(window.location.origin);
});

test('a saved address wins over the build-time one', () => {
  vi.stubEnv('REACT_APP_BACKEND_SERVER', 'http://built:4000');
  expect(backendOrigin()).toBe('http://built:4000');
  setBackendOrigin('https://saved.example/api');
  expect(backendOrigin()).toBe('https://saved.example');
  expect(apiBase()).toBe('https://saved.example/api');
});

test('socketUrl follows the scheme of the server', () => {
  setBackendOrigin('https://saved.example');
  expect(socketUrl('/chat/1')).toBe('wss://saved.example/chat/1');
  setBackendOrigin('http://localhost:4000');
  expect(socketUrl('/chat/1')).toBe('ws://localhost:4000/chat/1');
});
