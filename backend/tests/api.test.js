const test = require('node:test');
const assert = require('node:assert/strict');
const { mock } = require('node:test');
const mongoose = require('mongoose');

const createApp = require('../src/app');
const Task = require('../src/models/Task');
const Conversation = require('../src/models/Conversation');
const Message = require('../src/models/Message');
const Preference = require('../src/models/Preference');
const aiService = require('../src/services/aiService');

async function startTestServer() {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

test('Health and graceful placeholder behavior when MongoDB URI is unset', async () => {
  const prevUri = process.env.MONGODB_URI;
  const prevKey = process.env.LLM_API_KEY;
  process.env.MONGODB_URI = 'YOUR_MONGODB_CONNECTION_STRING';
  process.env.LLM_API_KEY = 'YOUR_LLM_API_KEY';

  const { server, baseUrl } = await startTestServer();
  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');
    assert.equal(health.database.configured, false);
    assert.equal(health.database.state, 'awaiting_connection_string');
    assert.equal(health.llmConfigured, false);

    const homeRes = await fetch(`${baseUrl}/api/home`);
    assert.equal(homeRes.status, 200);
    const home = await homeRes.json();
    assert.equal(home.databaseConnected, false);

    const tasksRes = await fetch(`${baseUrl}/api/tasks`);
    assert.equal(tasksRes.status, 503);
    const tasksErr = await tasksRes.json();
    assert.equal(tasksErr.error.code, 'DB_NOT_CONNECTED');

    const notFoundRes = await fetch(`${baseUrl}/api/unknown`);
    assert.equal(notFoundRes.status, 404);
  } finally {
    server.close();
    if (prevUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = prevUri;
    if (prevKey === undefined) delete process.env.LLM_API_KEY;
    else process.env.LLM_API_KEY = prevKey;
  }
});

test('Task CRUD, Chat, Conversations, and Settings work end-to-end with mocked Mongoose models', async () => {
  const originalReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
  Object.defineProperty(mongoose.connection, 'readyState', {
    configurable: true,
    get: () => 1,
  });

  const tasks = [];
  const conversations = [];
  const messages = [];
  let prefs = { key: 'default', assistantName: 'Personal AI', userName: 'User', preferredModel: '' };

  const wrapQuery = (rows) => ({
    sort() {
      return this;
    },
    limit(n) {
      return {
        lean: async () => rows.slice(0, n),
      };
    },
    lean: async () => [...rows],
  });

  mock.method(Task, 'find', () => wrapQuery(tasks));
  mock.method(Task, 'countDocuments', async (filter) =>
    tasks.filter((t) => (filter?.status === 'completed' ? t.status === 'completed' : t.status !== 'completed')).length
  );
  mock.method(Task, 'create', async (doc) => {
    const record = {
      _id: '65f000000000000000000001',
      ...doc,
      createdAt: new Date(),
      async save() {
        return this;
      },
    };
    tasks.push(record);
    return record;
  });
  mock.method(Task, 'findByIdAndUpdate', async (id, updates) => {
    const idx = tasks.findIndex((t) => t._id === id);
    if (idx === -1) return null;
    tasks[idx] = { ...tasks[idx], ...updates };
    return tasks[idx];
  });
  mock.method(Task, 'findByIdAndDelete', async (id) => {
    const idx = tasks.findIndex((t) => t._id === id);
    if (idx === -1) return null;
    const [removed] = tasks.splice(idx, 1);
    return removed;
  });

  mock.method(Conversation, 'find', () => wrapQuery(conversations));
  mock.method(Conversation, 'countDocuments', async () => conversations.length);
  mock.method(Conversation, 'create', async (doc) => {
    const convo = {
      _id: '65f000000000000000000010',
      ...doc,
      async save() {
        return this;
      },
    };
    conversations.push(convo);
    return convo;
  });
  mock.method(Conversation, 'findById', async (id) => conversations.find((c) => c._id === id) || null);
  mock.method(Conversation, 'findByIdAndDelete', async (id) => {
    const idx = conversations.findIndex((c) => c._id === id);
    if (idx === -1) return null;
    const [removed] = conversations.splice(idx, 1);
    return removed;
  });

  mock.method(Message, 'find', (filter) =>
    wrapQuery(messages.filter((m) => String(m.conversationId) === String(filter.conversationId)))
  );
  mock.method(Message, 'create', async (doc) => {
    const msg = { _id: `msg-${messages.length + 1}`, ...doc };
    messages.push(msg);
    return msg;
  });
  mock.method(Message, 'deleteMany', async (filter) => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (String(messages[i].conversationId) === String(filter.conversationId)) {
        messages.splice(i, 1);
      }
    }
  });

  mock.method(Preference, 'findOne', () => ({ lean: async () => prefs }));
  mock.method(Preference, 'findOneAndUpdate', (_q, update) => ({
    lean: async () => {
      prefs = { ...prefs, ...(update.$set || {}) };
      return prefs;
    },
  }));

  mock.method(aiService, 'generateChatReply', async () => ({
    reply: 'I have added your milk task.',
    actions: [{ action: 'create_task', description: 'Buy milk', priority: 'high' }],
    modelUsed: 'gpt-4o-mini',
  }));

  const { server, baseUrl } = await startTestServer();
  try {
    // Task CRUD
    const createTaskRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description: 'Test task', priority: 'low' }),
    });
    assert.equal(createTaskRes.status, 201);
    const { task } = await createTaskRes.json();
    assert.equal(task.description, 'Test task');

    const patchRes = await fetch(`${baseUrl}/api/tasks/${task._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'completed' }),
    });
    assert.equal(patchRes.status, 200);

    const deleteRes = await fetch(`${baseUrl}/api/tasks/${task._id}`, { method: 'DELETE' });
    assert.equal(deleteRes.status, 200);

    // Chat + AI action execution
    const chatRes = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Add task to buy milk' }),
    });
    assert.equal(chatRes.status, 201);
    const chatBody = await chatRes.json();
    assert.equal(chatBody.assistantMessage.content, 'I have added your milk task.');
    assert.equal(chatBody.executedActions.length, 1);
    assert.equal(tasks.length, 1);
    assert.equal(tasks[0].description, 'Buy milk');

    // Settings update & Home summary
    const settingsRes = await fetch(`${baseUrl}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userName: 'Jordan', assistantName: 'Personal AI' }),
    });
    assert.equal(settingsRes.status, 200);
    const homeRes = await fetch(`${baseUrl}/api/home`);
    assert.equal(homeRes.status, 200);
    const home = await homeRes.json();
    assert.equal(home.preferences.userName, 'Jordan');
    assert.equal(home.stats.pendingCount, 1);
    assert.equal(home.stats.conversationCount, 1);
  } finally {
    server.close();
    mock.restoreAll();
    if (originalReadyState) {
      Object.defineProperty(mongoose.connection, 'readyState', originalReadyState);
    } else {
      delete mongoose.connection.readyState;
    }
  }
});
