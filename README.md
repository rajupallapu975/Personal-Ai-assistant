# Jarvis — AI Personal Assistant

A cross-platform AI-powered personal assistant built with **React Native (Expo)** in JavaScript and a modular **Node.js + Express.js + Mongoose (MongoDB Atlas)** backend.

## Project Structure

```text
personal ai/
├── backend/         # Node.js + Express.js + Mongoose REST API & AI integration
└── jarvis-chat/     # Cross-platform React Native (Expo) JavaScript mobile & web app
```

---

## Backend (`backend/`)

- **Express.js** REST API with centralized error handling (`src/middleware/errorMiddleware.js`).
- **Mongoose** schemas for `Conversation`, `Message`, `Task`, and `Preference` (without authentication).
- **Server-side AI Service** (`src/services/aiService.js`) connecting to any OpenAI-compatible API (`LLM_BASE_URL` + `LLM_API_KEY` kept strictly on the backend), supporting contextual conversation history and structured task actions (`create_task`, `complete_task`, `update_task`, `delete_task`).

### Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cd backend
   cp .env.example .env
   ```
2. Fill in your MongoDB Atlas URI and LLM API key in `backend/.env`:
   ```env
   PORT=5000
   NODE_ENV=development
   MONGODB_URI=YOUR_MONGODB_CONNECTION_STRING
   LLM_BASE_URL=https://api.openai.com/v1
   LLM_API_KEY=YOUR_LLM_API_KEY
   LLM_DEFAULT_MODEL=gpt-4o-mini
   ```
3. Install dependencies and start the server:
   ```bash
   npm install
   npm start
   ```
4. Run automated backend tests:
   ```bash
   npm test
   ```

---

## Mobile App (`jarvis-chat/`)

Built with React Native, Expo SDK 54, JavaScript, React Navigation, and Axios (`src/services/api.js`).

### Screens

- **Home** — Assistant greeting, backend & MongoDB status, active tasks preview, and recent conversations
- **Chat** — Text conversations with conversation history drawer, model selector, and AI task action badges
- **Voice** — Speech recognition (`expo-speech-recognition`) + cross-platform TTS (`expo-speech`) with animated neural network visualization
- **Tasks** — Create, filter, update status (`pending` / `in_progress` / `completed`), and delete tasks
- **Settings** — Backend URL configuration + health test and assistant profile preferences

### Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cd jarvis-chat
   cp .env.example .env
   ```
2. Set `EXPO_PUBLIC_BACKEND_URL` in `.env` (or configure it directly in the **Settings** tab).
3. Install dependencies and launch:
   ```bash
   npm install
   npx expo start
   ```
