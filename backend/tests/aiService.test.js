const test = require('node:test');
const assert = require('node:assert/strict');
const {
  buildSystemPrompt,
  parseAiResponse,
  executeTaskActions,
  generateChatReply,
  fetchAvailableModels,
} = require('../src/services/aiService');

test('parseAiResponse parses raw JSON, fenced JSON, and plain text fallback', () => {
  const rawJson = '{"reply":"Added your task.","actions":[{"action":"create_task","description":"Buy milk"}]}';
  assert.deepEqual(parseAiResponse(rawJson), {
    reply: 'Added your task.',
    actions: [{ action: 'create_task', description: 'Buy milk' }],
  });

  const fenced = '```json\n{"reply":"Done!","actions":[]}\n```';
  assert.deepEqual(parseAiResponse(fenced), {
    reply: 'Done!',
    actions: [],
  });

  const plain = 'Hello! How can I help you today?';
  assert.deepEqual(parseAiResponse(plain), {
    reply: 'Hello! How can I help you today?',
    actions: [],
  });
});

test('buildSystemPrompt includes user preferences and active tasks without out-of-scope tools', () => {
  const prompt = buildSystemPrompt({
    preferences: { assistantName: 'Nova', userName: 'Alex' },
    tasks: [
      { _id: '123', status: 'pending', description: 'Submit report', priority: 'high', dueDate: '2026-12-08' },
    ],
  });

  assert.match(prompt, /You are Nova/);
  assert.match(prompt, /helping Alex/);
  assert.match(prompt, /Submit report/);
  assert.doesNotMatch(prompt, /run_vps_command|add_expense|alarm/i);
});

test('executeTaskActions creates, completes, updates, and deletes tasks', async () => {
  const store = [];
  const fakeTaskModel = {
    async create(doc) {
      const record = {
        _id: '507f1f77bcf86cd799439011',
        ...doc,
        async save() {
          return this;
        },
      };
      store.push(record);
      return record;
    },
    async findById(id) {
      return store.find((t) => t._id === id) || null;
    },
    async find() {
      return store;
    },
    async findByIdAndDelete(id) {
      const idx = store.findIndex((t) => t._id === id);
      if (idx === -1) return null;
      const [removed] = store.splice(idx, 1);
      return removed;
    },
  };

  const results = await executeTaskActions(
    [
      { action: 'create_task', description: 'Prepare slides', priority: 'high', dueDate: '2026-12-07' },
      { action: 'update_task', description: 'slides', status: 'in_progress' },
      { action: 'complete_task', description: 'slides' },
      { action: 'delete_task', description: 'slides' },
    ],
    fakeTaskModel
  );

  assert.equal(results.length, 4);
  assert.ok(results.every((r) => r.success));
  assert.equal(store.length, 0);
});

test('generateChatReply & fetchAvailableModels reject placeholder LLM_API_KEY and work when configured', async () => {
  const prevKey = process.env.LLM_API_KEY;
  process.env.LLM_API_KEY = 'YOUR_LLM_API_KEY';

  await assert.rejects(
    () => generateChatReply({ message: 'Hi' }),
    (err) => err.statusCode === 503 && err.code === 'LLM_NOT_CONFIGURED'
  );
  await assert.rejects(
    () => fetchAvailableModels(),
    (err) => err.statusCode === 503 && err.code === 'LLM_NOT_CONFIGURED'
  );

  process.env.LLM_API_KEY = 'test-key-123';
  const mockFetch = async (url) => ({
    ok: true,
    async json() {
      if (url.endsWith('/models')) {
        return { data: [{ id: 'gpt-4o-mini', owned_by: 'openai' }] };
      }
      return {
        model: 'gpt-4o-mini',
        choices: [
          {
            message: {
              content: JSON.stringify({
                reply: 'Sure, I added that task.',
                actions: [{ action: 'create_task', description: 'Call mom', priority: 'medium' }],
              }),
            },
          },
        ],
      };
    },
  });

  const modelsRes = await fetchAvailableModels({ fetchImpl: mockFetch });
  assert.equal(modelsRes.models[0].id, 'gpt-4o-mini');

  const replyRes = await generateChatReply({
    message: 'Remind me to call mom',
    fetchImpl: mockFetch,
  });
  assert.equal(replyRes.reply, 'Sure, I added that task.');
  assert.equal(replyRes.actions.length, 1);

  if (prevKey === undefined) delete process.env.LLM_API_KEY;
  else process.env.LLM_API_KEY = prevKey;
});
