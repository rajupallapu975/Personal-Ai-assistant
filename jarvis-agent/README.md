# Jarvis Agent

A lightweight server you install on your VPS so Jarvis can run commands remotely.

## setup

```bash
# on your VPS
git clone https://github.com/meegol/jarvis.git
cd jarvis/jarvis-agent
npm install

# set a custom API key (or let it generate one for you)
export JARVIS_AGENT_KEY="your-secret-key-here"

# optional: custom port (default 3847)
export JARVIS_AGENT_PORT=3847

npm start
```

The agent prints your API key on startup. Copy it into the Jarvis app settings.

## run as a service

```bash
sudo tee /etc/systemd/system/jarvis-agent.service > /dev/null <<EOF
[Unit]
Description=Jarvis Agent
After=network.target

[Service]
ExecStart=/usr/bin/node /path/to/jarvis-agent/index.js
Environment=JARVIS_AGENT_KEY=your-secret-key-here
Restart=always
User=root

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now jarvis-agent
```

## endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/health` | No | Basic health check |
| GET | `/info` | Yes | System info (CPU, RAM, uptime) |
| POST | `/run` | Yes | Execute a shell command |
| GET | `/services` | Yes | List running systemd services |
| GET | `/docker` | Yes | List running Docker containers |

### POST /run

```json
{ "command": "ls -la /etc/nginx" }
```

Response:
```json
{
  "exit_code": 0,
  "output": "...",
  "duration_ms": 45,
  "timed_out": false
}
```

## security

- All endpoints (except `/health`) require `X-Api-Key` header
- Destructive patterns like `rm -rf /` and fork bombs are blocked
- Commands have a 30s timeout
- Output is capped at 50KB
- Use HTTPS (put behind nginx/caddy) for production
