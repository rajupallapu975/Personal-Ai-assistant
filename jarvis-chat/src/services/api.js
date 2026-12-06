import axios from 'axios';
import { getBackendUrl, isPlaceholderUrl } from '../store/localCache';

const API_BASE_URL = 'YOUR_BACKEND_URL';

const apiClient = axios.create({
  baseURL: isPlaceholderUrl(API_BASE_URL) ? undefined : API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  async (config) => {
    const resolvedBaseUrl = config.overrideBaseUrl || (await getBackendUrl());
    if (isPlaceholderUrl(resolvedBaseUrl)) {
      const error = new Error(
        'Backend URL is not configured. Open Settings to enter your Express backend URL.'
      );
      error.code = 'BACKEND_NOT_CONFIGURED';
      return Promise.reject(error);
    }

    config.baseURL = resolvedBaseUrl.replace(/\/$/, '');
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (axios.isCancel(error) || error?.code === 'ERR_CANCELED') {
      return Promise.reject(error);
    }
    const serverMsg = error?.response?.data?.error?.message;
    const serverCode = error?.response?.data?.error?.code;
    const wrapped = new Error(serverMsg || error.message || 'Network request failed');
    wrapped.name = error?.name || 'Error';
    wrapped.status = error?.response?.status || null;
    wrapped.code = serverCode || error.code || 'REQUEST_FAILED';
    return Promise.reject(wrapped);
  }
);

export function getHealth(overrideBaseUrl) {
  return apiClient.get('/api/health', { overrideBaseUrl });
}

export function getHomeSummary() {
  return apiClient.get('/api/home');
}

export function getModels() {
  return apiClient.get('/api/models');
}

export function getConversations() {
  return apiClient.get('/api/conversations');
}

export function createConversation(payload = {}) {
  return apiClient.post('/api/conversations', payload);
}

export function getConversation(id) {
  return apiClient.get(`/api/conversations/${id}`);
}

export function deleteConversation(id) {
  return apiClient.delete(`/api/conversations/${id}`);
}

export function sendChatMessage(payload, signal) {
  return apiClient.post('/api/chat', payload, { signal });
}

export function getTasks(status) {
  const params = status && status !== 'all' ? { status } : undefined;
  return apiClient.get('/api/tasks', { params });
}

export function createTask(payload) {
  return apiClient.post('/api/tasks', payload);
}

export function updateTask(id, payload) {
  return apiClient.patch(`/api/tasks/${id}`, payload);
}

export function deleteTask(id) {
  return apiClient.delete(`/api/tasks/${id}`);
}

export function getSettings() {
  return apiClient.get('/api/settings');
}

export function updateSettings(payload) {
  return apiClient.put('/api/settings', payload);
}

export default apiClient;
