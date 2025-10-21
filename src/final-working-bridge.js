const axios = require('axios');
const WebSocket = require('ws');

/**
 * FINAL WORKING BRIDGE - Using Telnyx Call Control API
 *
 * This is the CORRECT and SIMPLE approach:
 * 1. When Maqsam connects, we make a Telnyx call using Dial API
 * 2. We set stream_url to receive/send audio from Telnyx
 * 3. We bridge audio between Maqsam WebSocket and Telnyx media WebSocket
 * 4. The call routes to AI Assistant via TeXML App
 */
class FinalWorkingBridge {
  constructor(ws, logger, config) {
    this.ws = ws; // WebSocket to Maqsam
    this.logger = logger;
    this.config = config;

    this.sessionReady = false;
    this.callContext = null;
    this.callControlId = null;
    this.telnyxMediaWs = null;

    // Telnyx API
    this.apiUrl = 'https://api.telnyx.com/v2';
    this.headers = {
      'Authorization': `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json'
    };

    // WebSocket server for Telnyx to connect to
    this.mediaWsPort = config.mediaWsPort || 8081;
  }

  async handleMessage(data) {
    this.logger.debug('Received message from Maqsam', { type: data.type });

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
    this.logger.info('Session setup received');

    this.callContext = data.data?.context || {};
    this.logger.info('Call context', {
      caller: this.callContext.caller_number,
      callee: this.callContext.callee_number
    });

    try {
      // Make a call using Telnyx that will route to AI Assistant
      await this.makeCallToAI();

      // Send session ready to Maqsam
      this.sendSessionReady();

    } catch (error) {
      this.logger.error('Failed to setup session', { error: error.message });
      this.ws.close(1011, 'Setup failed');
    }
  }

  /**
   * Make a call using Telnyx Dial API
   * The call will route to AI Assistant via TeXML App
   */
  async makeCallToAI() {
    try {
      this.logger.info('Making call to AI Assistant via Dial API');

      // IMPORTANT: We're calling the SIP URI that's linked to TeXML App
      const sipUri = `sip:${this.config.sipUsername}@sip.telnyx.com`;

      // Get the public URL where Telnyx can send media stream
      const streamUrl = this.config.streamUrl || `wss://${this.config.publicDomain}/media-stream`;

      // Validation
      if (!this.config.connectionId) {
        throw new Error('TELNYX_CONNECTION_ID is missing! Please add it to Railway environment variables.');
      }

      this.logger.info('Dial parameters', {
        to: sipUri,
        from: this.callContext.callee_number || '+18005550100',
        streamUrl: streamUrl,
        connectionId: this.config.connectionId,
        hasApiKey: !!this.config.apiKey,
        hasAssistantId: !!this.config.assistantId
      });

      // Call directly to AI Assistant SIP subdomain
      const aiAssistantSipUri = `sip:assistant-${this.config.assistantId.replace('assistant-', '')}@sip.telnyx.com`;

      this.logger.info('Calling AI Assistant directly', { aiAssistantSipUri });

      const response = await axios.post(
        `${this.apiUrl}/calls`,
        {
          to: aiAssistantSipUri,
          from: this.callContext.callee_number || '+18005550100',
          connection_id: this.config.connectionId || this.config.sipUsername, // Use SIP connection

          // Audio streaming configuration
          stream_url: streamUrl,
          stream_track: 'both_tracks', // Stream both inbound and outbound audio
          stream_codec: 'PCMU', // mulaw - same as Maqsam
          stream_bidirectional_mode: 'rtp',
          stream_bidirectional_codec: 'PCMU',
          stream_bidirectional_sampling_rate: 8000, // Same as Maqsam
          send_silence_when_idle: true,

          // Optional: webhook for call events
          webhook_url: this.config.webhookUrl || '',
          webhook_url_method: 'POST',

          // Client state for tracking
          client_state: Buffer.from(JSON.stringify({
            maqsam_caller: this.callContext.caller_number
          })).toString('base64')
        },
        { headers: this.headers }
      );

      const callData = response.data.data;
      this.callControlId = callData.call_control_id;

      this.logger.info('Call initiated successfully', {
        callControlId: this.callControlId,
        callLegId: callData.call_leg_id
      });

      return true;

    } catch (error) {
      this.logger.error('Failed to make call', {
        error: error.response?.data || error.message,
        status: error.response?.status,
        statusText: error.response?.statusText,
        fullError: JSON.stringify(error.response?.data || error.message)
      });
      throw error;
    }
  }

  /**
   * Setup media WebSocket when Telnyx connects
   * This is called by the media WebSocket server
   */
  setupMediaWebSocket(mediaWs) {
    this.logger.info('Telnyx media WebSocket connected');
    this.telnyxMediaWs = mediaWs;

    mediaWs.on('message', (data) => {
      this.handleTelnyxMedia(data);
    });

    mediaWs.on('close', () => {
      this.logger.info('Telnyx media WebSocket closed');
      this.telnyxMediaWs = null;
    });

    mediaWs.on('error', (error) => {
      this.logger.error('Telnyx media WebSocket error', { error: error.message });
    });
  }

  /**
   * Handle media from Telnyx (AI speaking)
   */
  handleTelnyxMedia(data) {
    try {
      const message = JSON.parse(data);

      // Telnyx sends media in this format
      if (message.event === 'media' && message.media && message.media.payload) {
        // Forward to Maqsam
        this.sendAudioToMaqsam(message.media.payload);
      }

    } catch (error) {
      this.logger.error('Failed to handle Telnyx media', { error: error.message });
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

  /**
   * Handle audio from Maqsam (customer speaking)
   */
  async handleAudioInput(data) {
    if (!this.sessionReady) {
      this.logger.warn('Received audio before session ready');
      return;
    }

    const base64Audio = data.data?.audio;
    if (!base64Audio) {
      return;
    }

    this.logger.debug('Received audio from Maqsam customer');

    // Forward to Telnyx
    await this.sendAudioToTelnyx(base64Audio);
  }

  /**
   * Send audio from Maqsam to Telnyx (bidirectional stream)
   */
  async sendAudioToTelnyx(base64MulawAudio) {
    if (!this.telnyxMediaWs || this.telnyxMediaWs.readyState !== WebSocket.OPEN) {
      this.logger.warn('Telnyx media WebSocket not ready');
      return;
    }

    try {
      const message = {
        event: 'media',
        media: {
          payload: base64MulawAudio
        }
      };

      this.telnyxMediaWs.send(JSON.stringify(message));
      this.logger.debug('Audio sent to Telnyx');

    } catch (error) {
      this.logger.error('Failed to send audio to Telnyx', { error: error.message });
    }
  }

  /**
   * Send audio from Telnyx to Maqsam (AI response)
   */
  sendAudioToMaqsam(base64MulawAudio) {
    const message = {
      type: 'response.stream',
      data: {
        audio: base64MulawAudio
      }
    };

    this.ws.send(JSON.stringify(message));
    this.logger.debug('Audio sent to Maqsam');
  }

  async handleDTMF(data) {
    const digit = data.data?.digit;
    this.logger.info('DTMF received', { digit });

    if (this.callControlId) {
      try {
        await axios.post(
          `${this.apiUrl}/calls/${this.callControlId}/actions/send_dtmf`,
          { digits: digit },
          { headers: this.headers }
        );
      } catch (error) {
        this.logger.error('Failed to send DTMF', { error: error.message });
      }
    }
  }

  handleMark(data) {
    const label = data.data?.label;
    this.logger.debug('Mark event received', { label });
  }

  async hangup() {
    if (this.callControlId) {
      try {
        await axios.post(
          `${this.apiUrl}/calls/${this.callControlId}/actions/hangup`,
          {},
          { headers: this.headers }
        );
        this.logger.info('Call hung up');
      } catch (error) {
        this.logger.error('Failed to hangup', { error: error.message });
      }
    }
  }

  cleanup() {
    this.logger.info('Cleaning up bridge');

    if (this.telnyxMediaWs) {
      this.telnyxMediaWs.close();
    }

    this.hangup();
    this.sessionReady = false;
  }
}

module.exports = FinalWorkingBridge;
