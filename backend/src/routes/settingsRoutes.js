const express = require('express');
const settingsController = require('../controllers/settingsController');
const { requireDatabase } = require('../middleware/errorMiddleware');

const router = express.Router();

router.get('/health', settingsController.getHealth);
router.get('/home', settingsController.getHomeSummary);
router.get('/settings', settingsController.getSettings);
router.put('/settings', requireDatabase, settingsController.updateSettings);

module.exports = router;
