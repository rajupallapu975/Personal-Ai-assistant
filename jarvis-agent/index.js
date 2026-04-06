const express = require('express');
const cors = require('cors');
const { exec, execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

// --- Configuration ---
const PORT = process.env.JARVIS_AGENT_PORT || 3847;
const API_KEY = process.env.JARVIS_AGENT_KEY || crypto.randomBytes(24).toString('hex');
const MAX_OUTPUT = 50000; // max characters of command output
const TIMEOUT = 30000;    // 30s command timeout

const app = express();
app.use(cors());
app.use(express.json());

// --- Auth middleware ---
function auth(req, res, next) {
  const key = req.headers['x-api-key'] || req.headers['authorization']?.replace('Bearer ', '');
  if (!key || key !== API_KEY) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

// --- Health check (no auth needed) ---
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', hostname: os.hostname() });
});

// --- System info ---
app.get('/info', auth, (_req, res) => {
  const uptime = os.uptime();
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const loadAvg = os.loadavg();

  res.json({
    hostname: os.hostname(),
    platform: os.platform(),
    arch: os.arch(),
    uptime: `${Math.floor(uptime / 3600)}h ${Math.floor((uptime % 3600) / 60)}m`,
    memory: {
      total: `${(totalMem / 1073741824).toFixed(1)} GB`,
      free: `${(freeMem / 1073741824).toFixed(1)} GB`,
      used_percent: `${((1 - freeMem / totalMem) * 100).toFixed(1)}%`,
    },
    load: loadAvg.map(l => l.toFixed(2)),
    cpus: os.cpus().length,
  });
});

// --- Run a command ---
app.post('/run', auth, (req, res) => {
  const { command } = req.body;
  if (!command || typeof command !== 'string') {
    return res.status(400).json({ error: 'Missing "command" in request body' });
  }

  // Safety: block obviously destructive patterns
  const blocked = [
    /rm\s+-rf\s+\/\s*$/,     // rm -rf /
    /mkfs\./,                  // formatting disks
    /dd\s+if=.*of=\/dev\//,   // dd to raw devices
    /:(){ :\|:& };:/,         // fork bomb
  ];

  for (const pattern of blocked) {
    if (pattern.test(command)) {
      return res.status(403).json({ error: 'Command blocked for safety' });
    }
  }

  const startTime = Date.now();

  // Run with sudo for elevated permissions
  const fullCommand = command.startsWith('sudo ') ? command : `sudo ${command}`;

  exec(fullCommand, { timeout: TIMEOUT, maxBuffer: 1024 * 1024 * 5, shell: '/bin/bash' }, (error, stdout, stderr) => {
    const duration = Date.now() - startTime;

    let output = stdout || '';
    if (stderr) output += (output ? '\n' : '') + stderr;
    if (output.length > MAX_OUTPUT) output = output.slice(0, MAX_OUTPUT) + '\n... (output truncated)';

    res.json({
      exit_code: error ? error.code || 1 : 0,
      output: output,
      duration_ms: duration,
      timed_out: error?.killed || false,
    });
  });
});

// --- List systemd services ---
app.get('/services', auth, (_req, res) => {
  exec('systemctl list-units --type=service --state=running --no-pager --no-legend', { timeout: 5000 }, (error, stdout) => {
    if (error) return res.status(500).json({ error: 'Failed to list services' });
    const services = stdout.trim().split('\n').map(line => {
      const parts = line.trim().split(/\s+/);
      return { name: parts[0], status: parts[2], sub: parts[3] };
    });
    res.json({ services });
  });
});

// --- Conversation Persistence ---
const CONV_DIR = '/home/ubuntu/jarvis-agent/conversations';
const convFs = require('fs');
if (!convFs.existsSync(CONV_DIR)) convFs.mkdirSync(CONV_DIR, { recursive: true });
const CONV_FILE = `${CONV_DIR}/conversations.json`;

function readConversations() {
  try {
    if (convFs.existsSync(CONV_FILE)) {
      return JSON.parse(convFs.readFileSync(CONV_FILE, 'utf8'));
    }
  } catch { }
  return [];
}

function writeConversations(convos) {
  convFs.writeFileSync(CONV_FILE, JSON.stringify(convos), 'utf8');
}

app.get('/conversations', auth, (_req, res) => {
  res.json({ conversations: readConversations() });
});

app.post('/conversations', auth, (req, res) => {
  const { conversations } = req.body;
  if (!Array.isArray(conversations)) {
    return res.status(400).json({ error: 'Expected { conversations: [...] }' });
  }
  writeConversations(conversations);
  res.json({ ok: true, count: conversations.length });
});

// --- Text-to-Speech via Piper ---
const PIPER_BIN = '/opt/piper/piper/piper';
const PIPER_MODEL = '/opt/piper/voices/jarvis-high.onnx';

app.post('/tts', auth, (req, res) => {
  const { text } = req.body;
  if (!text || typeof text !== 'string') {
    return res.status(400).json({ error: 'Missing "text" in request body' });
  }

  // Limit text length for safety
  const cleanText = text.slice(0, 5000).replace(/[`$]/g, '');
  const tmpFile = `/tmp/tts_${Date.now()}.wav`;

  try {
    execSync(
      `echo ${JSON.stringify(cleanText)} | ${PIPER_BIN} --model ${PIPER_MODEL} --output_file ${tmpFile}`,
      { timeout: 30000, shell: '/bin/bash', stdio: 'pipe' }
    );

    if (!fs.existsSync(tmpFile)) {
      return res.status(500).json({ error: 'TTS generation failed' });
    }

    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Disposition', 'inline; filename="speech.wav"');
    const stream = fs.createReadStream(tmpFile);
    stream.pipe(res);
    stream.on('end', () => {
      fs.unlink(tmpFile, () => { });
    });
    stream.on('error', () => {
      fs.unlink(tmpFile, () => { });
      if (!res.headersSent) res.status(500).json({ error: 'Stream error' });
    });
  } catch (err) {
    fs.unlink(tmpFile, () => { });
    res.status(500).json({ error: 'TTS failed: ' + (err.message || 'unknown') });
  }
});

// --- Docker containers (if docker is installed) ---
app.get('/docker', auth, (_req, res) => {
  exec('docker ps --format "{{.Names}}\\t{{.Status}}\\t{{.Image}}" 2>/dev/null', { timeout: 5000 }, (error, stdout) => {
    if (error) return res.json({ containers: [], note: 'Docker not available or not running' });
    const containers = stdout.trim().split('\n').filter(Boolean).map(line => {
      const [name, status, image] = line.split('\t');
      return { name, status, image };
    });
    res.json({ containers });
  });
});

// --- Start server ---
app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  Jarvis Agent running on port ${PORT}`);
  console.log(`  API Key: ${API_KEY}\n`);
  console.log(`  Save this key in your Jarvis app settings.`);
  console.log(`  Set your VPS URL to: http://YOUR_VPS_IP:${PORT}\n`);
});
