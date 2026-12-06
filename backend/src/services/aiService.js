const mongoose = require('mongoose');
const { getEnv, isPlaceholder } = require('../config/env');
const { AppError } = require('../middleware/errorMiddleware');

const VALID_PRIORITIES = new Set(['low', 'medium', 'high']);
const VALID_STATUSES = new Set(['pending', 'in_progress', 'completed']);

function buildSystemPrompt({ tasks = [], preferences = {} } = {}) {
  const assistantName = preferences.assistantName || 'Personal AI';
  const userName = preferences.userName || 'User';
  const today = new Date().toISOString().split('T')[0];

  const taskLines =
    tasks.length > 0
      ? tasks
          .map(
            (t) =>
              `- [id:${t._id}] [${t.status}] ${t.description} (priority: ${t.priority}${
                t.dueDate ? `, due: ${t.dueDate}` : ''
              })`
          )
          .join('\n')
      : '(no tasks yet)';

  return `You are ${assistantName}, a helpful, concise personal AI assistant helping ${userName}.
Today's date is ${today}.

Current Tasks:
${taskLines}

When ${userName} wants to create, complete, update, or delete tasks, return an actions array.
Always respond with a single valid JSON object (no markdown fences, no extra prose outside the JSON):
{
  "reply": "Your natural conversational reply here. Avoid markdown syntax so it reads cleanly aloud.",
  "actions": []
}

Supported action objects inside "actions":
1. {"action": "create_task", "description": "Task text", "priority": "low|medium|high", "dueDate": "YYYY-MM-DD"}
2. {"action": "complete_task", "taskId": "optional-id", "description": "partial task text"}
3. {"action": "update_task", "taskId": "optional-id", "description": "partial task text", "status": "pending|in_progress|completed", "priority": "low|medium|high", "dueDate": "YYYY-MM-DD", "newDescription": "updated text"}
4. {"action": "delete_task", "taskId": "optional-id", "description": "partial task text"}

If no task action is needed, leave "actions": [] and answer naturally inside "reply".`;
}

function parseAiResponse(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    return { reply: '', actions: [] };
  }

  const trimmed = rawText.trim();
  const candidates = [trimmed];

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    candidates.push(fenceMatch[1].trim());
  }

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const reply =
          typeof parsed.reply === 'string' ? parsed.reply.trim() : trimmed;
        const actions = Array.isArray(parsed.actions) ? parsed.actions : [];
        return { reply, actions };
      }
    } catch {
      // Try next candidate
    }
  }

  return { reply: trimmed, actions: [] };
}

async function findMatchingTask(cmd, TaskModel) {
  if (cmd.taskId && mongoose.Types.ObjectId.isValid(String(cmd.taskId))) {
    const byId = await TaskModel.findById(cmd.taskId);
    if (byId) return byId;
  }

  const query = String(cmd.description || '').trim().toLowerCase();
  if (!query) return null;

  const allTasks = await TaskModel.find({});
  return (
    allTasks.find((t) => {
      const desc = String(t.description || '').toLowerCase();
      return desc.includes(query) || query.includes(desc);
    }) || null
  );
}

async function executeSingleAction(cmd, TaskModel) {
  if (!cmd || typeof cmd !== 'object' || !cmd.action) {
    return { action: 'unknown', summary: 'Ignored invalid action object', success: false };
  }

  switch (cmd.action) {
    case 'create_task': {
      const description = String(cmd.description || '').trim();
      if (!description) {
        return { action: 'create_task', summary: 'Missing task description', success: false };
      }
      const priority = VALID_PRIORITIES.has(cmd.priority) ? cmd.priority : 'medium';
      const dueDate = cmd.dueDate ? String(cmd.dueDate).trim() : null;
      const task = await TaskModel.create({
        description,
        priority,
        dueDate,
        status: 'pending',
      });
      return {
        action: 'create_task',
        summary: `Created task "${task.description}"`,
        success: true,
        task,
      };
    }

    case 'complete_task': {
      const found = await findMatchingTask(cmd, TaskModel);
      if (!found) {
        return {
          action: 'complete_task',
          summary: `Task not found: "${cmd.description || cmd.taskId || ''}"`,
          success: false,
        };
      }
      found.status = 'completed';
      await found.save();
      return {
        action: 'complete_task',
        summary: `Completed task "${found.description}"`,
        success: true,
        task: found,
      };
    }

    case 'update_task': {
      const found = await findMatchingTask(cmd, TaskModel);
      if (!found) {
        return {
          action: 'update_task',
          summary: `Task not found: "${cmd.description || cmd.taskId || ''}"`,
          success: false,
        };
      }
      if (cmd.newDescription && String(cmd.newDescription).trim()) {
        found.description = String(cmd.newDescription).trim();
      }
      if (VALID_STATUSES.has(cmd.status)) {
        found.status = cmd.status;
      }
      if (VALID_PRIORITIES.has(cmd.priority)) {
        found.priority = cmd.priority;
      }
      if (cmd.dueDate !== undefined) {
        found.dueDate = cmd.dueDate ? String(cmd.dueDate).trim() : null;
      }
      await found.save();
      return {
        action: 'update_task',
        summary: `Updated task "${found.description}"`,
        success: true,
        task: found,
      };
    }

    case 'delete_task': {
      const found = await findMatchingTask(cmd, TaskModel);
      if (!found) {
        return {
          action: 'delete_task',
          summary: `Task not found: "${cmd.description || cmd.taskId || ''}"`,
          success: false,
        };
      }
      await TaskModel.findByIdAndDelete(found._id);
      return {
        action: 'delete_task',
        summary: `Deleted task "${found.description}"`,
        success: true,
      };
    }

    default:
      return {
        action: String(cmd.action),
        summary: `Unsupported action "${cmd.action}"`,
        success: false,
      };
  }
}

async function executeTaskActions(actions, TaskModel) {
  if (!Array.isArray(actions) || actions.length === 0) return [];
  const results = [];
  for (const cmd of actions) {
    const result = await executeSingleAction(cmd, TaskModel);
    results.push(result);
  }
  return results;
}

function assertLlmConfigured(env) {
  if (isPlaceholder(env.llmApiKey)) {
    throw new AppError(
      503,
      'LLM_API_KEY is not configured on the backend. Add your API key to backend/.env.',
      'LLM_NOT_CONFIGURED'
    );
  }
}

async function fetchAvailableModels({ fetchImpl = globalThis.fetch } = {}) {
  const env = getEnv();
  assertLlmConfigured(env);

  const response = await fetchImpl(`${env.llmBaseUrl}/models`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${env.llmApiKey}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new AppError(502, `LLM provider error (${response.status}): ${errText}`, 'LLM_PROVIDER_ERROR');
  }

  const data = await response.json();
  const list = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
  return {
    models: list.map((m) => ({
      id: m.id,
      ownedBy: m.owned_by || 'provider',
    })),
    defaultModel: env.llmDefaultModel,
  };
}

async function generateChatReply({
  history = [],
  message,
  model,
  tasks = [],
  preferences = {},
  fetchImpl = globalThis.fetch,
}) {
  const env = getEnv();
  assertLlmConfigured(env);

  const selectedModel = (model && String(model).trim()) || env.llmDefaultModel;
  const systemPrompt = buildSystemPrompt({ tasks, preferences });

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: message },
  ];

  const response = await fetchImpl(`${env.llmBaseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.llmApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: selectedModel,
      messages,
      stream: false,
      temperature: 0.4,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new AppError(502, `LLM provider error (${response.status}): ${errText}`, 'LLM_PROVIDER_ERROR');
  }

  const data = await response.json();
  const rawContent = data?.choices?.[0]?.message?.content ?? '';
  const parsed = parseAiResponse(rawContent);

  return {
    reply: parsed.reply || 'I processed your request.',
    actions: parsed.actions,
    modelUsed: data?.model || selectedModel,
  };
}

module.exports = {
  buildSystemPrompt,
  parseAiResponse,
  executeTaskActions,
  fetchAvailableModels,
  generateChatReply,
};
