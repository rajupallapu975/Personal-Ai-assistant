import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  backendUrl: '@personal_ai_backend_url',
  selectedModel: '@personal_ai_selected_model',
  preferences: '@personal_ai_preferences',
};

const ENV_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

export function isPlaceholderUrl(url) {
  if (!url || typeof url !== 'string') return true;
  const trimmed = url.trim();
  return trimmed.length === 0 || trimmed.startsWith('YOUR_');
}

export async function getBackendUrl() {
  const saved = await AsyncStorage.getItem(KEYS.backendUrl);
  if (saved && !isPlaceholderUrl(saved)) {
    return saved.trim().replace(/\/$/, '');
  }
  if (!isPlaceholderUrl(ENV_BACKEND_URL)) {
    return ENV_BACKEND_URL.trim().replace(/\/$/, '');
  }
  return '';
}

export async function setBackendUrl(url) {
  const cleaned = (url || '').trim().replace(/\/$/, '');
  if (!cleaned) {
    await AsyncStorage.removeItem(KEYS.backendUrl);
    return '';
  }
  await AsyncStorage.setItem(KEYS.backendUrl, cleaned);
  return cleaned;
}

export async function getSelectedModel() {
  return (await AsyncStorage.getItem(KEYS.selectedModel)) || '';
}

export async function setSelectedModel(modelId) {
  await AsyncStorage.setItem(KEYS.selectedModel, modelId || '');
}

export async function getCachedPreferences() {
  const raw = await AsyncStorage.getItem(KEYS.preferences);
  if (!raw) {
    return { assistantName: 'Personal AI', userName: 'User', preferredModel: '' };
  }
  try {
    return JSON.parse(raw);
  } catch {
    return { assistantName: 'Personal AI', userName: 'User', preferredModel: '' };
  }
}

export async function setCachedPreferences(prefs) {
  await AsyncStorage.setItem(KEYS.preferences, JSON.stringify(prefs));
}
