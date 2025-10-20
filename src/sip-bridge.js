const JsSIP = require('jssip');
const AudioConverter = require('./audio-converter');

/**
 * SIP Bridge - Connects to Telnyx via SIP over WebSocket
 * Routes calls to TeXML App which triggers AI Assistant
 */
class SIPBridge {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.audioConverter = new AudioConverter(logger);

    this.ua = null;
    this.session = null;
    this.isConnected = false;
    this.isCallActive = false;
    this.onAudioCallback = null;

    // Telnyx SIP configuration
    this.sipConfig = {
      uri: `sip:${config.sipUsername}@sip.telnyx.com`,
      password: config.sipPassword,
      ws_servers: ['wss://rtc.telnyx.com:443'],
      display_name: 'Maqsam Bridge'
    };
  }

  /**
   * Initialize SIP User Agent
   */
  initialize() {
    try {
      this.logger.info('Initializing SIP User Agent', {
        uri: this.sipConfig.uri,
        ws_server: this.sipConfig.ws_servers[0]
      });

      const socket = new JsSIP.WebSocketInterface(this.sipConfig.ws_servers[0]);

      const configuration = {
        sockets: [socket],
        uri: this.sipConfig.uri,
        password: this.sipConfig.password,
        display_name: this.sipConfig.display_name,
        register: true,
        register_expires: 600
      };

      this.ua = new JsSIP.UA(configuration);

      // Set up event handlers
      this.ua.on('connected', () => {
        this.isConnected = true;
        this.logger.info('SIP WebSocket connected');
      });

      this.ua.on('disconnected', () => {
        this.isConnected = false;
        this.logger.warn('SIP WebSocket disconnected');
      });

      this.ua.on('registered', () => {
        this.logger.info('SIP registered successfully');
      });

      this.ua.on('registrationFailed', (e) => {
        this.logger.error('SIP registration failed', {
          cause: e.cause,
          response: e.response?.status_code
        });
      });

      this.ua.on('newRTCSession', (e) => {
        this.handleNewSession(e.session);
      });

      // Start the SIP UA
      this.ua.start();

      return true;

    } catch (error) {
      this.logger.error('Failed to initialize SIP', { error: error.message });
      return false;
    }
  }

  /**
   * Make a SIP call to route to AI Assistant via TeXML App
   * We need a phone number that's configured with the TeXML App
   */
  async makeCall(destinationNumber, callContext) {
    if (!this.isConnected) {
      this.logger.error('Cannot make call - SIP not connected');
      return { success: false, error: 'SIP not connected' };
    }

    try {
      this.logger.info('Making SIP call', {
        to: destinationNumber,
        caller: callContext.caller_number
      });

      const eventHandlers = {
        'progress': () => {
          this.logger.info('Call in progress');
        },
        'failed': (e) => {
          this.logger.error('Call failed', {
            cause: e.cause,
            message: e.message
          });
          this.isCallActive = false;
        },
        'ended': () => {
          this.logger.info('Call ended');
          this.isCallActive = false;
        },
        'confirmed': () => {
          this.logger.info('Call confirmed (answered)');
          this.isCallActive = true;
        }
      };

      const options = {
        eventHandlers: eventHandlers,
        mediaConstraints: { audio: true, video: false },
        pcConfig: {
          iceServers: []
        }
      };

      // Make the call
      this.session = this.ua.call(destinationNumber, options);

      this.handleNewSession(this.session);

      return { success: true };

    } catch (error) {
      this.logger.error('Failed to make SIP call', { error: error.message });
      return { success: false, error: error.message };
    }
  }

  /**
   * Handle new RTC session (call)
   */
  handleNewSession(session) {
    this.session = session;

    // Handle ICE connection state
    session.on('icecandidate', (e) => {
      // ICE candidates are handled automatically by JsSIP
    });

    // Handle audio stream
    session.on('peerconnection', (e) => {
      const peerconnection = e.peerconnection;

      peerconnection.addEventListener('addstream', (event) => {
        this.logger.info('Remote audio stream added');

        // Get the remote audio stream
        const remoteStream = event.stream;
        this.setupAudioReceiver(remoteStream);
      });
    });

    // Handle call confirmation (answered)
    session.on('confirmed', () => {
      this.logger.info('SIP call confirmed and active');
      this.isCallActive = true;

      // Get local audio stream for sending audio
      this.setupAudioSender(session);
    });
  }

  /**
   * Setup audio receiver - receives audio from AI Assistant
   */
  setupAudioReceiver(stream) {
    try {
      // Create audio context for processing received audio
      const audioContext = new (require('web-audio-api').AudioContext)();
      const source = audioContext.createMediaStreamSource(stream);

      // Process and forward audio to Maqsam
      // This is a simplified version - actual implementation needs proper audio processing
      this.logger.debug('Audio receiver set up');

      // TODO: Convert received audio to mulaw and send to Maqsam via callback
      if (this.onAudioCallback) {
        // Process audio stream and call callback with base64 mulaw audio
      }

    } catch (error) {
      this.logger.error('Failed to setup audio receiver', { error: error.message });
    }
  }

  /**
   * Setup audio sender - sends audio from Maqsam to AI Assistant
   */
  setupAudioSender(session) {
    try {
      // Get the peer connection
      const pc = session.connection;

      // We'll send audio through the peer connection
      this.logger.debug('Audio sender set up');

    } catch (error) {
      this.logger.error('Failed to setup audio sender', { error: error.message });
    }
  }

  /**
   * Send audio from Maqsam to the SIP call (AI Assistant)
   * @param {string} base64MulawAudio - Base64 encoded mulaw audio from Maqsam
   */
  async sendAudio(base64MulawAudio) {
    if (!this.isCallActive || !this.session) {
      this.logger.warn('No active call to send audio to');
      return;
    }

    try {
      // Convert mulaw to PCM
      const mulawBuffer = Buffer.from(base64MulawAudio, 'base64');
      const pcmBuffer = this.audioConverter.mulawToPCM(mulawBuffer);

      // TODO: Send PCM audio through WebRTC peer connection
      // This requires creating audio packets and sending via RTP

      this.logger.debug('Audio sent to SIP call', {
        audioLength: base64MulawAudio.length
      });

    } catch (error) {
      this.logger.error('Failed to send audio', { error: error.message });
    }
  }

  /**
   * Register callback for receiving audio from AI Assistant
   */
  onAudioReceived(callback) {
    this.onAudioCallback = callback;
  }

  /**
   * Hangup the SIP call
   */
  async hangup() {
    if (this.session) {
      try {
        this.session.terminate();
        this.logger.info('SIP call terminated');
        this.isCallActive = false;
      } catch (error) {
        this.logger.error('Failed to hangup SIP call', { error: error.message });
      }
    }
  }

  /**
   * Stop and cleanup
   */
  cleanup() {
    if (this.session) {
      this.hangup();
    }

    if (this.ua) {
      this.ua.stop();
      this.logger.info('SIP User Agent stopped');
    }

    this.isConnected = false;
    this.isCallActive = false;
  }

  /**
   * Check if ready to make calls
   */
  isReady() {
    return this.isConnected && this.ua !== null;
  }
}

module.exports = SIPBridge;
