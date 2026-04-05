import { getVpsSettings, VpsSettings } from './store';

export interface VpsCommandResult {
  exit_code: number;
  output: string;
  duration_ms: number;
  timed_out: boolean;
}

export interface VpsInfo {
  hostname: string;
  platform: string;
  arch: string;
  uptime: string;
  memory: { total: string; free: string; used_percent: string };
  load: string[];
  cpus: number;
}

async function vpsRequest(path: string, options: RequestInit = {}): Promise<any> {
  const settings = await getVpsSettings();
  if (!settings.enabled || !settings.host || !settings.apiKey) {
    throw new Error('VPS not configured. Go to Settings to set up your VPS connection.');
  }

  const url = `${settings.host.replace(/\/$/, '')}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Api-Key': settings.apiKey,
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`VPS error ${res.status}: ${text}`);
  }

  return res.json();
}

export async function testVpsConnection(): Promise<{ ok: boolean; hostname?: string; error?: string }> {
  try {
    const settings = await getVpsSettings();
    if (!settings.host) return { ok: false, error: 'No host configured' };

    const url = `${settings.host.replace(/\/$/, '')}/health`;
    const res = await fetch(url, { method: 'GET' });
    const data = await res.json();
    return { ok: true, hostname: data.hostname };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function getVpsInfo(): Promise<VpsInfo> {
  return vpsRequest('/info');
}

export async function runVpsCommand(command: string): Promise<VpsCommandResult> {
  return vpsRequest('/run', {
    method: 'POST',
    body: JSON.stringify({ command }),
  });
}

export async function getVpsServices(): Promise<{ services: { name: string; status: string; sub: string }[] }> {
  return vpsRequest('/services');
}

export async function getVpsDocker(): Promise<{ containers: { name: string; status: string; image: string }[] }> {
  return vpsRequest('/docker');
}

export async function loadRemoteConversations(): Promise<any[]> {
  try {
    const data = await vpsRequest('/conversations');
    return data.conversations ?? [];
  } catch {
    return [];
  }
}

export async function saveRemoteConversations(conversations: any[]): Promise<void> {
  try {
    await vpsRequest('/conversations', {
      method: 'POST',
      body: JSON.stringify({ conversations }),
    });
  } catch { }
}

export async function fetchTtsAudio(text: string): Promise<string> {
  const settings = await getVpsSettings();
  if (!settings.enabled || !settings.host || !settings.apiKey) {
    throw new Error('VPS not configured for TTS');
  }

  const url = `${settings.host.replace(/\/$/, '')}/tts`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Api-Key': settings.apiKey,
    },
    body: JSON.stringify({ text }),
  });

  if (!res.ok) {
    throw new Error(`TTS error ${res.status}`);
  }

  const blob = await res.blob();
  const reader = new FileReader();
  return new Promise((resolve, reject) => {
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
