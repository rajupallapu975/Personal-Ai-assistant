const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Task = require('../models/Task');
const Preference = require('../models/Preference');
const aiService = require('../services/aiService');
const { AppError, asyncHandler } = require('../middleware/errorMiddleware');

const HISTORY_WINDOW = 20;

const listModels = asyncHandler(async (_req, res) => {
  const result = await aiService.fetchAvailableModels();
  res.json(result);
});

const listConversations = asyncHandler(async (_req, res) => {
  const conversations = await Conversation.find({})
    .sort({ lastMessageAt: -1, updatedAt: -1 })
    .limit(50)
    .lean();
  res.json({ conversations });
});

const createConversation = asyncHandler(async (req, res) => {
  const title =
    typeof req.body?.title === 'string' && req.body.title.trim()
      ? req.body.title.trim().slice(0, 120)
      : 'New Conversation';
  const model = typeof req.body?.model === 'string' ? req.body.model.trim() : '';

  const conversation = await Conversation.create({
    title,
    model,
    lastMessageAt: new Date(),
  });

  res.status(201).json({ conversation });
});

const getConversationById = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(req.params.id).lean();
  if (!conversation) {
    throw new AppError(404, 'Conversation not found', 'CONVERSATION_NOT_FOUND');
  }

  const messages = await Message.find({ conversationId: conversation._id })
    .sort({ timestamp: 1, createdAt: 1 })
    .lean();

  res.json({ conversation, messages });
});

const deleteConversation = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findByIdAndDelete(req.params.id);
  if (!conversation) {
    throw new AppError(404, 'Conversation not found', 'CONVERSATION_NOT_FOUND');
  }

  await Message.deleteMany({ conversationId: conversation._id });
  res.json({ deleted: true, id: req.params.id });
});

const sendMessage = asyncHandler(async (req, res) => {
  const rawMessage = req.body?.message;
  if (!rawMessage || typeof rawMessage !== 'string' || !rawMessage.trim()) {
    throw new AppError(400, 'Field "message" is required', 'VALIDATION_ERROR');
  }
  const messageText = rawMessage.trim();
  const requestedModel = typeof req.body?.model === 'string' ? req.body.model.trim() : '';

  let conversation;
  if (req.body?.conversationId) {
    conversation = await Conversation.findById(req.body.conversationId);
    if (!conversation) {
      throw new AppError(404, 'Conversation not found', 'CONVERSATION_NOT_FOUND');
    }
  } else {
    const derivedTitle =
      messageText.slice(0, 50) + (messageText.length > 50 ? '...' : '');
    conversation = await Conversation.create({
      title: derivedTitle,
      model: requestedModel,
      lastMessageAt: new Date(),
    });
  }

  const [recentMessages, tasks, preferences] = await Promise.all([
    Message.find({ conversationId: conversation._id })
      .sort({ timestamp: -1, createdAt: -1 })
      .limit(HISTORY_WINDOW)
      .lean(),
    Task.find({}).sort({ createdAt: -1 }).limit(50).lean(),
    Preference.findOne({ key: 'default' }).lean(),
  ]);

  const history = recentMessages.reverse();
  const effectiveModel = requestedModel || conversation.model || preferences?.preferredModel || '';

  const aiResult = await aiService.generateChatReply({
    history,
    message: messageText,
    model: effectiveModel,
    tasks,
    preferences: preferences || {},
  });

  const executedActions = await aiService.executeTaskActions(aiResult.actions, Task);

  const userMessage = await Message.create({
    conversationId: conversation._id,
    role: 'user',
    content: messageText,
    timestamp: new Date(),
  });

  const assistantMessage = await Message.create({
    conversationId: conversation._id,
    role: 'assistant',
    content: aiResult.reply,
    executedActions: executedActions.map(({ action, summary, success }) => ({
      action,
      summary,
      success,
    })),
    timestamp: new Date(),
  });

  conversation.lastMessageAt = new Date();
  if (requestedModel) {
    conversation.model = requestedModel;
  } else if (aiResult.modelUsed && !conversation.model) {
    conversation.model = aiResult.modelUsed;
  }
  if (conversation.title === 'New Conversation') {
    conversation.title =
      messageText.slice(0, 50) + (messageText.length > 50 ? '...' : '');
  }
  await conversation.save();

  res.status(201).json({
    conversation,
    userMessage,
    assistantMessage,
    executedActions,
  });
});

module.exports = {
  listModels,
  listConversations,
  createConversation,
  getConversationById,
  deleteConversation,
  sendMessage,
};
