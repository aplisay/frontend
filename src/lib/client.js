import useAxios, { configure } from 'axios-hooks';
import Axios from 'axios';
import LRU from 'lru-cache';
import { apiBase } from './backend';
import { getApiKey, clearApiKey } from './api-key';
import { getSessionToken } from './better-auth';

const api = Axios.create({ method: 'get' });

const cache = new LRU({ max: 10 });
configure({ api, cache });

// An API key wins over a better-auth session when both are present.
function getAuthHeader() {
  const token = getApiKey() || getSessionToken();
  return token ? { authorization: `Bearer ${token}` } : undefined;
}

api.interceptors.request.use(function (config) {
  config.baseURL = apiBase();
  const header = getAuthHeader();
  header && Object.assign(config.headers, header);
  return config;
});

// A saved key the server no longer accepts would leave the app signed in but
// useless, so drop it and go back to the sign-in page.
api.interceptors.response.use(undefined, function (error) {
  if (error?.response?.status === 401 && getApiKey()) {
    clearApiKey();
    window.location.assign('/login');
  }
  return Promise.reject(error);
});

export default useAxios;
export { useAxios, api, getAuthHeader };
