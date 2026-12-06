const express = require('express');
const taskController = require('../controllers/taskController');
const { requireDatabase } = require('../middleware/errorMiddleware');

const router = express.Router();

router.use(requireDatabase);

router.get('/', taskController.listTasks);
router.post('/', taskController.createTask);
router.patch('/:id', taskController.updateTask);
router.delete('/:id', taskController.deleteTask);

module.exports = router;
