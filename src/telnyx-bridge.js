const axios = require('axios');
const AudioConverter = require('./audio-converter');

class TelnyxBridge {
  constructor(ws, logger, config) {
    this.ws = ws;
    this.logger = logger;
    this.config = config;
    this.authenticated = config.authMethod === 'http_header';
    this.sessionReady = false;
    this.callContext = null;
    this.audioConverter = new AudioConverter(logger);
    this.telnyxCallControlId = null;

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

    // Send session ready
    this.sendSessionReady();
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
    if (!this.sessionReady) {
      this.logger.warn('Received audio before session ready');
      return;
    }

    // Get base64 encoded mulaw audio from Maqsam
    const base64Audio = data.data?.audio;

    if (!base64Audio) {
      this.logger.warn('Received audio input without audio data');
      return;
    }

    this.logger.debug('Processing audio input', {
      audioLength: base64Audio.length
    });

    // TODO: Process audio with Telnyx AI
    // For now, we'll implement a simple echo or use Telnyx AI Assistant API
    await this.processWithTelnyxAI(base64Audio);
  }

  async processWithTelnyxAI(base64Audio) {
    try {
      // Note: Telnyx AI Assistants work via call control, not direct audio streaming
      // We need to use a different approach here

      // Option 1: Use Telnyx's streaming API (if available)
      // Option 2: Convert to text using STT, process with AI, convert back to audio
      // Option 3: Initiate a Telnyx call and bridge it

      this.logger.debug('Processing audio with Telnyx AI (placeholder)');

      // For now, this is a placeholder
      // You would need to:
      // 1. Convert mulaw audio to a format Telnyx accepts
      // 2. Send to Telnyx AI/STT service
      // 3. Get AI response
      // 4. Convert response audio back to mulaw
      // 5. Send to Maqsam

    } catch (error) {
      this.logger.error('Error processing audio with Telnyx', { error: error.message });
    }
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
    // Clean up any resources
    if (this.telnyxCallControlId) {
      // Optionally hang up Telnyx call if active
    }
  }
}

module.exports = TelnyxBridge;
