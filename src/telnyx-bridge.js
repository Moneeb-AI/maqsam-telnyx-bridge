const axios = require('axios');
const AudioConverter = require('./audio-converter');
const SIPBridge = require('./sip-bridge');

class TelnyxBridge {
  constructor(ws, logger, config) {
    this.ws = ws;
    this.logger = logger;
    this.config = config;
    this.authenticated = config.authMethod === 'http_header';
    this.sessionReady = false;
    this.callContext = null;
    this.audioConverter = new AudioConverter(logger);

    // Initialize SIP Bridge
    this.sipBridge = new SIPBridge(config, logger);
    this.sipReady = false;

    // Audio buffer for accumulating chunks
    this.audioBuffer = [];
    this.audioBufferDuration = 0;
    this.processingAudio = false;

    // Telnyx API configuration
    this.telnyxApiUrl = 'https://api.telnyx.com/v2';
    this.telnyxHeaders = {
      'Authorization': `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json'
    };
  }

  async handleMessage(data) {
    this.logger.debug('Received message', { type: data.type });

    switch (data.type) {
      case 'session.setup':
        await this.handleSessionSetup(data);
        break;

      case 'audio.input':
        await this.handleAudioInput(data);
        break;

      case 'call.dtmf':
        await this.handleDTMF(data);
        break;

      case 'call.mark':
        this.handleMark(data);
        break;

      default:
        this.logger.warn(`Unknown message type: ${data.type}`);
    }
  }

  async handleSessionSetup(data) {
    this.logger.info('Session setup received', { data: data.data });

    // WebSocket token authentication (if applicable)
    if (this.config.authMethod === 'websocket_token') {
      if (!data.apiKey || data.apiKey !== this.config.authToken) {
        this.logger.warn('Invalid API key in session setup');
        this.ws.close(1002, 'Unauthorized');
        return;
      }
      this.authenticated = true;
      this.logger.info('Connection authenticated via WebSocket token');
    }

    // Store call context
    this.callContext = data.data?.context || {};
    this.logger.info('Call context', {
      caller: this.callContext.caller_number,
      callee: this.callContext.callee_number,
      direction: this.callContext.direction
    });

    // Initialize SIP and make call to AI Assistant
    try {
      // Initialize SIP User Agent
      const initialized = this.sipBridge.initialize();
      if (!initialized) {
        throw new Error('Failed to initialize SIP');
      }

      this.sipReady = true;
      this.logger.info('SIP initialized successfully');

      // Send session ready to Maqsam
      this.sendSessionReady();

      // Setup callback for receiving audio from AI Assistant
      this.sipBridge.onAudioReceived((base64MulawAudio) => {
        this.sendAudioResponse(base64MulawAudio);
      });

      // Make SIP call to trigger AI Assistant
      const sipUri = this.config.sipUri || `sip:${this.config.sipUsername}@sip.telnyx.com`;
      this.logger.info('Making SIP call to AI Assistant', { sipUri });

      const callResult = await this.sipBridge.makeCall(sipUri, this.callContext);

      if (!callResult.success) {
        throw new Error('Failed to make SIP call: ' + callResult.error);
      }

      this.logger.info('SIP call to AI Assistant initiated successfully');

    } catch (error) {
      this.logger.error('Failed to setup SIP call', { error: error.message });
      this.ws.close(1011, 'SIP initialization failed');
    }
  }

  sendSessionReady() {
    const message = {
      type: 'session.ready'
    };

    this.ws.send(JSON.stringify(message));
    this.sessionReady = true;
    this.logger.info('Session ready sent to Maqsam');
  }

  async handleAudioInput(data) {
    if (!this.sessionReady || !this.sipReady) {
      this.logger.warn('Received audio before session/SIP ready');
      return;
    }

    // Get base64 encoded mulaw audio from Maqsam
    const base64Audio = data.data?.audio;

    if (!base64Audio) {
      this.logger.warn('Received audio input without audio data');
      return;
    }

    this.logger.debug('Received audio from Maqsam customer', {
      audioLength: base64Audio.length
    });

    // Send audio from Maqsam customer to SIP call (AI Assistant)
    await this.sipBridge.sendAudio(base64Audio);
  }

  async sendAudioResponse(base64MulawAudio) {
    const message = {
      type: 'response.stream',
      data: {
        audio: base64MulawAudio
      }
    };

    this.ws.send(JSON.stringify(message));
    this.logger.debug('Audio response sent to Maqsam');
  }

  sendSpeechStarted() {
    const message = {
      type: 'speech.started'
    };

    this.ws.send(JSON.stringify(message));
    this.logger.debug('Speech started event sent (customer interruption)');
  }

  sendCallRedirect() {
    const message = {
      type: 'call.redirect'
    };

    this.ws.send(JSON.stringify(message));
    this.logger.info('Call redirect sent - transferring to human agent');
  }

  sendCallHangup() {
    const message = {
      type: 'call.hangup'
    };

    this.ws.send(JSON.stringify(message));
    this.logger.info('Call hangup sent');
  }

  sendCallMark(label) {
    const message = {
      type: 'call.mark',
      data: {
        label: label
      }
    };

    this.ws.send(JSON.stringify(message));
    this.logger.debug('Call mark sent', { label });
  }

  async handleDTMF(data) {
    const digit = data.data?.digit;
    this.logger.info('DTMF received', { digit });

    // Process DTMF input with your AI logic
    // This could be used for IVR menu selections, entering order IDs, etc.
  }

  handleMark(data) {
    const label = data.data?.label;
    this.logger.debug('Mark event received', { label });

    // This confirms that audio has been played to the customer
    // You can use this to track conversation state
  }

  cleanup() {
    this.logger.info('Cleaning up bridge instance');

    // Cleanup SIP bridge
    if (this.sipBridge) {
      this.sipBridge.cleanup();
    }

    // Clear audio buffers
    this.audioBuffer = [];
    this.audioBufferDuration = 0;
    this.processingAudio = false;
  }
}

module.exports = TelnyxBridge;
