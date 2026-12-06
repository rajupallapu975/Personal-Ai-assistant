const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { getEnv } = require('./config/env');
const chatRoutes = require('./routes/chatRoutes');
const taskRoutes = require('./routes/taskRoutes');
const settingsRoutes = require('./routes/settingsRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');

function createApp() {
  const app = express();
  const { corsOrigin } = getEnv();

  app.use(helmet());
  app.use(
    cors({
      origin: corsOrigin === '*' ? true : corsOrigin.split(',').map((o) => o.trim()),
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.use('/api', settingsRoutes);
  app.use('/api', chatRoutes);
  app.use('/api/tasks', taskRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
