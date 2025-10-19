const WebSocket = require('ws');
const dotenv = require('dotenv');
const TelnyxBridge = require('./src/telnyx-bridge');
const Logger = require('./src/logger');

dotenv.config();

const PORT = process.env.PORT || 8080;
const AUTH_TOKEN = process.env.AUTH_TOKEN;
const AUTH_METHOD = process.env.AUTH_METHOD || 'http_header';

const logger = new Logger(process.env.LOG_LEVEL || 'info');

// Create WebSocket server
const wss = new WebSocket.Server({ port: PORT });

logger.info(`WebSocket server started on port ${PORT}`);
logger.info(`Authentication method: ${AUTH_METHOD}`);

wss.on('connection', (ws, req) => {
  const clientIp = req.socket.remoteAddress;
  logger.info(`New connection from ${clientIp}`);

  // HTTP Header Authentication
  if (AUTH_METHOD === 'http_header') {
    const authHeader = req.headers.auth || req.headers.authorization;

    if (!authHeader || authHeader !== AUTH_TOKEN) {
      logger.warn(`Unauthorized connection attempt from ${clientIp}`);
      ws.close(1008, 'Unauthorized');
      return;
    }

    logger.info(`Connection authenticated via HTTP header from ${clientIp}`);
  }

  // Create a new bridge instance for this call
  const bridge = new TelnyxBridge(ws, logger, {
    authMethod: AUTH_METHOD,
    authToken: AUTH_TOKEN,
    assistantId: process.env.TELNYX_ASSISTANT_ID,
    apiKey: process.env.TELNYX_API_KEY
  });

  // Handle incoming messages
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      bridge.handleMessage(data);
    } catch (error) {
      logger.error(`Error parsing message: ${error.message}`);
      ws.close(1002, 'Invalid message format');
    }
  });

  // Handle connection close
  ws.on('close', (code, reason) => {
    logger.info(`Connection closed: ${code} - ${reason}`);
    bridge.cleanup();
  });

  // Handle errors
  ws.on('error', (error) => {
    logger.error(`WebSocket error: ${error.message}`);
  });
});

// Handle server errors
wss.on('error', (error) => {
  logger.error(`Server error: ${error.message}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  logger.info('Shutting down server...');
  wss.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  logger.info('Shutting down server...');
  wss.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});
