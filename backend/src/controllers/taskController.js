const Task = require('../models/Task');
const { AppError, asyncHandler } = require('../middleware/errorMiddleware');

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };
const STATUS_RANK = { in_progress: 0, pending: 1, completed: 2 };

const listTasks = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query?.status && ['pending', 'in_progress', 'completed'].includes(req.query.status)) {
    filter.status = req.query.status;
  }

  const tasks = await Task.find(filter).sort({ createdAt: -1 }).lean();
  tasks.sort((a, b) => {
    const statusDiff = (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9);
    if (statusDiff !== 0) return statusDiff;
    return (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
  });

  res.json({ tasks });
});

const createTask = asyncHandler(async (req, res) => {
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  if (!description) {
    throw new AppError(400, 'Field "description" is required', 'VALIDATION_ERROR');
  }

  const task = await Task.create({
    description,
    status: req.body?.status || 'pending',
    priority: req.body?.priority || 'medium',
    dueDate: req.body?.dueDate ? String(req.body.dueDate).trim() : null,
  });

  res.status(201).json({ task });
});

const updateTask = asyncHandler(async (req, res) => {
  const updates = {};
  if (req.body?.description !== undefined) {
    const trimmed = String(req.body.description).trim();
    if (!trimmed) {
      throw new AppError(400, 'Task description cannot be empty', 'VALIDATION_ERROR');
    }
    updates.description = trimmed;
  }
  if (req.body?.status !== undefined) updates.status = req.body.status;
  if (req.body?.priority !== undefined) updates.priority = req.body.priority;
  if (req.body?.dueDate !== undefined) {
    updates.dueDate = req.body.dueDate ? String(req.body.dueDate).trim() : null;
  }

  const task = await Task.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });

  if (!task) {
    throw new AppError(404, 'Task not found', 'TASK_NOT_FOUND');
  }

  res.json({ task });
});

const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findByIdAndDelete(req.params.id);
  if (!task) {
    throw new AppError(404, 'Task not found', 'TASK_NOT_FOUND');
  }

  res.json({ deleted: true, id: req.params.id });
});

module.exports = {
  listTasks,
  createTask,
  updateTask,
  deleteTask,
};
