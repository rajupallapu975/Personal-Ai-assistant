const express = require('express');
const chatController = require('../controllers/chatController');
const { requireDatabase } = require('../middleware/errorMiddleware');

const router = express.Router();

router.get('/models', chatController.listModels);
router.get('/conversations', requireDatabase, chatController.listConversations);
router.post('/conversations', requireDatabase, chatController.createConversation);
router.get('/conversations/:id', requireDatabase, chatController.getConversationById);
router.delete('/conversations/:id', requireDatabase, chatController.deleteConversation);
router.post('/chat', requireDatabase, chatController.sendMessage);

module.exports = router;
