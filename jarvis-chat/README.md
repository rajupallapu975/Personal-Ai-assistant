<p align="center">
  <img src="assets/icon.png" width="120" height="120" alt="Jarvis" />
</p>

<h1 align="center">Jarvis</h1>
<p align="center">an AI assistant that actually does stuff — manages your tasks, calendar, and spending from a single chat.</p>

---

## what is this?

Jarvis is a mobile app I built because I wanted one place to manage my day-to-day life. You chat with it like ChatGPT, but it's wired into a dashboard, calendar, and spending tracker. Tell it "add a task to buy milk" and it shows up on your dashboard. Ask "how much did I spend this week?" and it knows.

It works with any OpenAI-compatible API — OpenAI, Groq, Ollama, LM Studio, whatever you prefer.

## screenshots

<p align="center">
  <img src="screenshot-dashboard.png" width="250" alt="Dashboard" />
  &nbsp;&nbsp;
  <img src="screenshot-chat.png" width="250" alt="Chat" />
  &nbsp;&nbsp;
  <img src="screenshot-spending.png" width="250" alt="Spending" />
</p>

## what it can do

- **chat with AI** — pick your model, have conversations, everything is saved locally
- **manage tasks** — add, complete, delete todos from chat or the dashboard
- **calendar** — add events by date/time, view them on a calendar
- **track spending** — log expenses by category, see monthly totals
- **AI sees your data** — Jarvis knows your current tasks, events, and spending so it can answer questions about them
- **works offline (data)** — all your data lives on-device via AsyncStorage, nothing leaves your phone except API calls
- **conversation history** — slide-out sidebar to switch between chats

## things you can say to Jarvis

```
"add a task to buy groceries"
"remind me to call the dentist tomorrow, high priority"
"mark buy groceries as done"
"add a meeting with John on April 10 at 2pm"
"I spent 500 on coffee today"
"how much have I spent this month?"
"what tasks do I have?"
"what's on my calendar this week?"
```

It figures out the intent and creates/updates things on the right screens.

## tech stack

- React Native + Expo (SDK 54)
- TypeScript
- React Navigation (bottom tabs)
- AsyncStorage for local data
- react-native-calendars
- react-native-markdown-display
- Gruvbox dark theme

## project structure

```
jarvis-chat/
├── App.tsx                     # tab navigator setup
├── src/
│   ├── api.ts                  # API client (models + chat)
│   ├── ai-commands.ts          # system prompt + command parser
│   ├── store.ts                # local CRUD (todos, events, expenses)
│   ├── theme.ts                # gruvbox colors
│   ├── types.ts                # typescript interfaces
│   ├── components/
│   │   ├── ChatInput.tsx
│   │   ├── ChatMessage.tsx
│   │   └── ModelSelector.tsx
│   └── screens/
│       ├── ChatScreen.tsx
│       ├── DashboardScreen.tsx
│       └── SpendingScreen.tsx
├── assets/                     # icon, splash
├── .env.example                # env var template
└── app.json                    # expo config
```

---

## setup

### you'll need

- Node.js 18+
- [Expo Go](https://expo.dev/go) on your phone
- an API key from OpenAI, Groq, Together, OpenRouter — or a local server like Ollama

### install

```bash
git clone https://github.com/meegol/jarvis.git
cd jarvis/jarvis-chat
npm install
```

### configure your API

```bash
cp .env.example .env
```

Open `.env` and fill in your details:

```env
EXPO_PUBLIC_API_BASE_URL=https://api.openai.com/v1
EXPO_PUBLIC_API_KEY=sk-your-key-here
```

Some common providers:

| Provider | Base URL |
| --- | --- |
| OpenAI | `https://api.openai.com/v1` |
| Groq | `https://api.groq.com/openai/v1` |
| Together AI | `https://api.together.xyz/v1` |
| OpenRouter | `https://openrouter.ai/api/v1` |
| Ollama (local) | `http://YOUR_LOCAL_IP:11434/v1` |
| LM Studio (local) | `http://YOUR_LOCAL_IP:1234/v1` |

### run

```bash
npx expo start --tunnel
```

Scan the QR code with Expo Go. That's it.

---

## building an APK

If you want to install it as a real app on your Android phone:

### prerequisites

- Java 17+ (`java -version`)
- Android SDK — if you don't have it, here's a quick setup:

```bash
mkdir -p ~/Android/Sdk && cd ~/Android/Sdk

wget https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip -O cmdtools.zip
unzip cmdtools.zip
mkdir -p cmdline-tools/latest
mv cmdline-tools/bin cmdline-tools/lib cmdline-tools/latest/

export ANDROID_HOME=~/Android/Sdk
export PATH=$PATH:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools

yes | sdkmanager --licenses
sdkmanager "platform-tools" "platforms;android-35" "build-tools;35.0.0"
```

Add those exports to your shell profile so they persist.

### build

```bash
# generate native project
npx expo prebuild --platform android --clean

# build the APK
cd android && ./gradlew assembleRelease
```

Your APK lands at `android/app/build/outputs/apk/release/app-release.apk`. Transfer to your phone, enable "install from unknown sources", and install.

> use `./gradlew assembleDebug` if you want a debug build that doesn't need signing.

---

## using local models (Ollama, LM Studio, etc.)

Jarvis talks to anything that speaks the OpenAI chat completions format. So if you're running Ollama on your laptop:

```bash
ollama serve
```

Then in `.env`, point to your machine's local IP (not `localhost` — your phone can't reach that):

```env
EXPO_PUBLIC_API_BASE_URL=http://192.168.1.100:11434/v1
EXPO_PUBLIC_API_KEY=ollama
```

Same idea for LM Studio, vLLM, or any other compatible server.

---

## how to use the app

### Jarvis (chat tab)

- type naturally — Jarvis handles the rest
- tap the model name in the header to switch models
- tap the pencil icon to start a new chat
- tap the hamburger menu to see past conversations
- long-press a conversation to delete it

### Dashboard

- tap a date on the calendar to see that day's events
- tap + to add events or type a task in the input box
- tap the circle next to a task to complete it
- long-press to delete tasks or events

### Spending

- tap "Add Expense" and fill in amount, description, category
- use the arrows to browse by month
- long-press an expense to delete it
- category totals are shown at the top

---

## customization

**theme** — edit `src/theme.ts`, it's just a color palette object. uses [gruvbox dark](https://github.com/morhetz/gruvbox) by default.

**AI personality** — edit `buildSystemPrompt()` in `src/ai-commands.ts`. that's where Jarvis gets its instructions.

**new commands** — add a case in `executeCommand()` in `src/ai-commands.ts`, write the storage function in `src/store.ts`, and mention it in the system prompt so the AI knows it exists.

---

## contributing

PRs welcome. Fork it, make a branch, open a pull request. If you find a bug, open an issue.

## license

MIT — do whatever you want with it.

---

<p align="center">
  built by <a href="https://github.com/meegol">meegol</a>
</p>
