const mongoose = require('mongoose');
const { getEnv, isPlaceholder } = require('./env');

const READY_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let listenersAttached = false;

function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

function getDatabaseStatus() {
  const { mongodbUri } = getEnv();
  const configured = !isPlaceholder(mongodbUri);
  const readyState = mongoose.connection.readyState;
  return {
    configured,
    connected: readyState === 1,
    state: configured ? READY_STATES[readyState] || 'unknown' : 'awaiting_connection_string',
    host: readyState === 1 ? mongoose.connection.host : null,
    name: readyState === 1 ? mongoose.connection.name : null,
  };
}

async function connectDatabase() {
  const { mongodbUri } = getEnv();

  if (isPlaceholder(mongodbUri)) {
    console.warn(
      '[database] MONGODB_URI is not set or still uses a placeholder. Skipping MongoDB connection until a valid connection string is provided.'
    );
    return getDatabaseStatus();
  }

  if (!listenersAttached) {
    mongoose.connection.on('error', (err) => {
      console.error('[database] MongoDB connection error:', err.message);
    });
    mongoose.connection.on('disconnected', () => {
      console.warn('[database] MongoDB disconnected.');
    });
    listenersAttached = true;
  }

  await mongoose.connect(mongodbUri, {
    serverSelectionTimeoutMS: 10000,
  });
  console.log(`[database] Connected to MongoDB (${mongoose.connection.name})`);
  return getDatabaseStatus();
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
  getDatabaseStatus,
  isDatabaseConnected,
};
