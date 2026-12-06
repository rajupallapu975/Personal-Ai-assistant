const dotenv = require('dotenv');

dotenv.config();

const PLACEHOLDER_PREFIX = 'YOUR_';

function isPlaceholder(value) {
  if (!value || typeof value !== 'string') return true;
  const trimmed = value.trim();
  return trimmed.length === 0 || trimmed.startsWith(PLACEHOLDER_PREFIX);
}

function getEnv() {
  return {
    port: Number(process.env.PORT) || 5000,
    nodeEnv: process.env.NODE_ENV || 'development',
    corsOrigin: process.env.CORS_ORIGIN || '*',
    mongodbUri: process.env.MONGODB_URI || '',
    llmBaseUrl: (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
    llmApiKey: process.env.LLM_API_KEY || '',
    llmDefaultModel: process.env.LLM_DEFAULT_MODEL || 'gpt-4o-mini',
  };
}

module.exports = {
  getEnv,
  isPlaceholder,
};
