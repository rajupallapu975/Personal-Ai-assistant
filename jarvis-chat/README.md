# Jarvis Mobile App (`jarvis-chat`)

Cross-platform React Native (Expo, JavaScript) client for the Jarvis AI Personal Assistant.

## Features

- **Home** — Personalized greeting, backend & MongoDB status, active tasks, and recent chats
- **Chat** — Conversational AI backed by Express + MongoDB with history sidebar and live task action badges
- **Voice** — On-device speech recognition (`expo-speech-recognition`) and cross-platform TTS (`expo-speech`)
- **Tasks** — Full CRUD (`pending`, `in_progress`, `completed`) with priority and due dates
- **Settings** — Backend URL configuration, live `/api/health` check, and assistant preferences

## Setup

```bash
cd jarvis-chat
cp .env.example .env
npm install
npx expo start
```

Set `EXPO_PUBLIC_BACKEND_URL` in `.env` (or configure your backend URL directly inside the **Settings** tab). Never place `MONGODB_URI` or `LLM_API_KEY` in the mobile app.
