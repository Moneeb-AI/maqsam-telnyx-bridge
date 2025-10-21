const WebSocket = require('ws');
const http = require('http');
const dotenv = require('dotenv');
const FinalWorkingBridge = require('./src/final-working-bridge');
const Logger = require('./src/logger');

dotenv.config();

const PORT = process.env.PORT || 8080;
const AUTH_TOKEN = process.env.AUTH_TOKEN;
const AUTH_METHOD = process.env.AUTH_METHOD || 'http_header';

const logger = new Logger(process.env.LOG_LEVEL || 'info');

// Create HTTP server
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Maqsam-Telnyx Bridge Server Running\n');
});

// Create WebSocket server
const wss = new WebSocket.Server({ server });

// Store active bridges (keyed by some identifier)
const activeBridges = new Map();

logger.info(`WebSocket server starting on port ${PORT}`);
logger.info(`Authentication method: ${AUTH_METHOD}`);

wss.on('connection', (ws, req) => {
  const clientIp = req.socket.remoteAddress;
  const url = req.url;

  logger.info(`New WebSocket connection from ${clientIp}`, { url });

  // Determine if this is from Maqsam or Telnyx media stream
  if (url && url.startsWith('/media-stream')) {
    // This is Telnyx media WebSocket
    handleTelnyxMediaConnection(ws, req);
  } else {
    // This is Maqsam control WebSocket
    handleMaqsamConnection(ws, req);
  }
});

/**
 * Handle WebSocket connection from Maqsam
 */
function handleMaqsamConnection(ws, req) {
  const clientIp = req.socket.remoteAddress;

  // HTTP Header Authentication
  if (AUTH_METHOD === 'http_header') {
    const authHeader = req.headers.auth || req.headers.authorization;

    if (!authHeader || authHeader !== AUTH_TOKEN) {
      logger.warn(`Unauthorized Maqsam connection from ${clientIp}`);
      ws.close(1008, 'Unauthorized');
      return;
    }

    logger.info(`Maqsam connection authenticated from ${clientIp}`);
  }

  // Create bridge instance
  const bridge = new FinalWorkingBridge(ws, logger, {
    authMethod: AUTH_METHOD,
    authToken: AUTH_TOKEN,
    assistantId: process.env.TELNYX_ASSISTANT_ID,
    apiKey: process.env.TELNYX_API_KEY,
    sipUsername: process.env.TELNYX_SIP_USERNAME,
    sipPassword: process.env.TELNYX_SIP_PASSWORD,
    connectionId: process.env.TELNYX_CONNECTION_ID, // Your Call Control App ID
    publicDomain: process.env.PUBLIC_DOMAIN || 'your-app.railway.app',
    streamUrl: process.env.STREAM_URL, // Full WebSocket URL for media
    webhookUrl: process.env.WEBHOOK_URL
  });

  // Generate unique ID for this session
  const sessionId = generateSessionId();
  activeBridges.set(sessionId, bridge);

  logger.info(`Bridge created with session ID: ${sessionId}`);

  // Handle incoming messages from Maqsam
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      bridge.handleMessage(data);
    } catch (error) {
      logger.error(`Error parsing Maqsam message: ${error.message}`);
      ws.close(1002, 'Invalid message format');
    }
  });

  // Handle connection close
  ws.on('close', (code, reason) => {
    logger.info(`Maqsam connection closed: ${code} - ${reason}`);
    bridge.cleanup();
    activeBridges.delete(sessionId);
  });

  // Handle errors
  ws.on('error', (error) => {
    logger.error(`Maqsam WebSocket error: ${error.message}`);
  });
}

/**
 * Handle WebSocket connection from Telnyx (media stream)
 */
function handleTelnyxMediaConnection(ws, req) {
  logger.info('Telnyx media WebSocket connected');

  // Extract call_control_id or session identifier from URL or initial message
  // For now, we'll wait for the first message to identify the session

  let bridge = null;

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);

      // First message should identify the call
      if (!bridge && data.call_control_id) {
        // Find the corresponding bridge
        bridge = findBridgeByCallControlId(data.call_control_id);

        if (bridge) {
          logger.info('Matched Telnyx media stream to bridge', {
            callControlId: data.call_control_id
          });
          bridge.setupMediaWebSocket(ws);
        } else {
          logger.warn('Could not find bridge for call_control_id', {
            callControlId: data.call_control_id
          });
        }
      }

      // Forward message to bridge if found
      if (bridge) {
        // The bridge's handleTelnyxMedia will process this
      }

    } catch (error) {
      logger.error(`Error handling Telnyx media message: ${error.message}`);
    }
  });

  ws.on('close', () => {
    logger.info('Telnyx media WebSocket closed');
  });

  ws.on('error', (error) => {
    logger.error(`Telnyx media WebSocket error: ${error.message}`);
  });
}

/**
 * Find bridge by call control ID
 */
function findBridgeByCallControlId(callControlId) {
  for (const bridge of activeBridges.values()) {
    if (bridge.callControlId === callControlId) {
      return bridge;
    }
  }
  return null;
}

/**
 * Generate unique session ID
 */
function generateSessionId() {
  return `session_${Date.now()}_${Math.random().toString(36).substring(7)}`;
}

// Handle server errors
wss.on('error', (error) => {
  logger.error(`WebSocket server error: ${error.message}`);
});

// Start server
server.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
  logger.info('Ready to accept connections from Maqsam and Telnyx');
});

// Graceful shutdown
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

function shutdown() {
  logger.info('Shutting down server...');

  // Cleanup all active bridges
  for (const bridge of activeBridges.values()) {
    bridge.cleanup();
  }

  wss.close(() => {
    server.close(() => {
      logger.info('Server closed');
      process.exit(0);
    });
  });
}
