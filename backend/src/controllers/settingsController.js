const Preference = require('../models/Preference');
const Conversation = require('../models/Conversation');
const Task = require('../models/Task');
const { getEnv, isPlaceholder } = require('../config/env');
const { getDatabaseStatus, isDatabaseConnected } = require('../config/database');
const { asyncHandler } = require('../middleware/errorMiddleware');

const DEFAULT_PREFERENCES = {
  assistantName: 'Personal AI',
  userName: 'User',
  preferredModel: '',
};

const getHealth = (_req, res) => {
  const env = getEnv();
  const database = getDatabaseStatus();

  res.json({
    status: 'ok',
    service: 'personal-ai-backend',
    database,
    llmConfigured: !isPlaceholder(env.llmApiKey),
    defaultModel: env.llmDefaultModel,
    timestamp: new Date().toISOString(),
  });
};

const getSettings = asyncHandler(async (_req, res) => {
  if (!isDatabaseConnected()) {
    return res.json({
      preferences: DEFAULT_PREFERENCES,
      databaseConnected: false,
    });
  }

  let doc = await Preference.findOne({ key: 'default' }).lean();
  if (!doc) {
    doc = await Preference.create({ key: 'default', ...DEFAULT_PREFERENCES });
  }

  return res.json({
    preferences: {
      assistantName: doc.assistantName,
      userName: doc.userName,
      preferredModel: doc.preferredModel,
    },
    databaseConnected: true,
  });
});

const updateSettings = asyncHandler(async (req, res) => {
  const updates = {};
  if (typeof req.body?.assistantName === 'string' && req.body.assistantName.trim()) {
    updates.assistantName = req.body.assistantName.trim().slice(0, 60);
  }
  if (typeof req.body?.userName === 'string' && req.body.userName.trim()) {
    updates.userName = req.body.userName.trim().slice(0, 60);
  }
  if (typeof req.body?.preferredModel === 'string') {
    updates.preferredModel = req.body.preferredModel.trim();
  }

  const doc = await Preference.findOneAndUpdate(
    { key: 'default' },
    { $set: updates, $setOnInsert: { key: 'default' } },
    { new: true, upsert: true, runValidators: true }
  ).lean();

  res.json({
    preferences: {
      assistantName: doc.assistantName,
      userName: doc.userName,
      preferredModel: doc.preferredModel,
    },
  });
});

const getHomeSummary = asyncHandler(async (_req, res) => {
  if (!isDatabaseConnected()) {
    return res.json({
      databaseConnected: false,
      preferences: DEFAULT_PREFERENCES,
      recentConversations: [],
      pendingTasks: [],
      stats: { pendingCount: 0, completedCount: 0, conversationCount: 0 },
    });
  }

  const [preferences, recentConversations, pendingTasks, pendingCount, completedCount, conversationCount] =
    await Promise.all([
      Preference.findOne({ key: 'default' }).lean(),
      Conversation.find({}).sort({ lastMessageAt: -1 }).limit(5).lean(),
      Task.find({ status: { $ne: 'completed' } })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Task.countDocuments({ status: { $ne: 'completed' } }),
      Task.countDocuments({ status: 'completed' }),
      Conversation.countDocuments({}),
    ]);

  return res.json({
    databaseConnected: true,
    preferences: preferences
      ? {
          assistantName: preferences.assistantName,
          userName: preferences.userName,
          preferredModel: preferences.preferredModel,
        }
      : DEFAULT_PREFERENCES,
    recentConversations,
    pendingTasks,
    stats: {
      pendingCount,
      completedCount,
      conversationCount,
    },
  });
});

module.exports = {
  getHealth,
  getSettings,
  updateSettings,
  getHomeSummary,
};
