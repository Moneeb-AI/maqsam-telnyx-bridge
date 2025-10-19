# Maqsam-Telnyx AI Voice Bridge

WebSocket bridge server that connects Maqsam phone calls to Telnyx AI Assistant, enabling AI-powered voice conversations.

## Architecture

```
Phone Call → Maqsam → WebSocket → Bridge Server → Telnyx AI Assistant
```

### How It Works

1. **Maqsam** handles the telephony layer (your phone number, call routing)
2. **Maqsam** initiates a WebSocket connection to your bridge server
3. **Bridge Server** receives audio from Maqsam (mulaw, 8000Hz, Base64)
4. **Bridge Server** processes audio with Telnyx AI Assistant
5. **Telnyx AI** generates intelligent responses based on your assistant configuration
6. **Bridge Server** sends AI audio responses back to Maqsam
7. **Customer** hears the AI assistant on their phone

## Features

- ✅ WebSocket server for Maqsam integration
- ✅ Multiple authentication methods (HTTP header, WebSocket token)
- ✅ Audio format handling (mulaw, Base64 encoding/decoding)
- ✅ Telnyx AI Assistant integration
- ✅ Customer interruption detection
- ✅ Call redirect to human agents
- ✅ DTMF (keypad) input handling
- ✅ Call context and custom variables
- ✅ Comprehensive logging

## Prerequisites

- Node.js 14+ installed
- Telnyx account with API key
- Telnyx AI Assistant created
- Maqsam account with phone number
- Public URL for WebSocket server (or use ngrok for testing)

## Installation

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Edit `.env` with your configuration:

```env
# Server Configuration
PORT=8080
AUTH_TOKEN=your-secret-token-here

# Authentication Method (http_header or websocket_token)
AUTH_METHOD=http_header

# Telnyx Configuration
TELNYX_API_KEY=your-telnyx-api-key
TELNYX_ASSISTANT_ID=assistant-0b4798e0-08b7-4321-a8f1-2988824b53f9

# Logging
LOG_LEVEL=info
```

### 3. Get Your Telnyx API Key

1. Log in to [Telnyx Portal](https://portal.telnyx.com)
2. Go to **API Keys** section
3. Create or copy your API key
4. Add to `.env` file

### 4. Get Your Assistant ID

Your current assistant ID is already in the `.env.example`:
```
TELNYX_ASSISTANT_ID=assistant-0b4798e0-08b7-4321-a8f1-2988824b53f9
```

## Running the Server

### Development Mode (with auto-restart)

```bash
npm run dev
```

### Production Mode

```bash
npm start
```

The server will start on the configured PORT (default: 8080).

## Deployment

### Option 1: Local Testing with ngrok

1. Install ngrok: https://ngrok.com/download
2. Start your server: `npm start`
3. In another terminal: `ngrok http 8080`
4. Copy the ngrok URL (e.g., `wss://abc123.ngrok.io`)
5. Provide this URL to Maqsam

### Option 2: Deploy to Cloud

#### Deploy to Railway

1. Push code to GitHub
2. Go to [Railway](https://railway.app)
3. Create new project from GitHub repo
4. Add environment variables from `.env`
5. Deploy
6. Copy the public URL

#### Deploy to Render

1. Push code to GitHub
2. Go to [Render](https://render.com)
3. Create new Web Service
4. Connect GitHub repo
5. Add environment variables
6. Deploy

#### Deploy to AWS/GCP/Azure

See deployment guides in `/docs` folder.

### Important: HTTPS/WSS Required

Maqsam requires secure WebSocket connections (WSS). Make sure your deployment provides HTTPS/WSS support.

## Maqsam Configuration

### 1. Configure WebSocket URL in Maqsam

Provide your WebSocket URL to Maqsam:

```
wss://your-domain.com
```

Or with path/query parameters:

```
wss://your-domain.com/telnyx-agent
wss://your-domain.com?agent=sales&language=en
```

### 2. Provide Authentication Token

Give your `AUTH_TOKEN` to Maqsam for secure connections.

### 3. Choose Authentication Method

Tell Maqsam which method you're using:
- **HTTP Header** (recommended): Token sent in HTTP header during WebSocket handshake
- **WebSocket Token**: Token sent in first `session.setup` message

### 4. Configure IVR Flow

In Maqsam Portal:
1. Create or edit your IVR flow
2. Add "AI Agent" node
3. Select your WebSocket configuration
4. Save and activate

## Testing

### Test WebSocket Connection

```bash
# Install wscat
npm install -g wscat

# Test connection (replace with your auth token)
wscat -c ws://localhost:8080 -H "auth: your-secret-token-here"
```

### Send Test Messages

Once connected, send test messages:

```json
{"type":"session.setup","data":{"context":{"caller_number":"1234567890"}}}
```

You should receive:

```json
{"type":"session.ready"}
```

## Message Types

### From Maqsam to Server

- `session.setup` - Call initiated, includes context
- `audio.input` - Customer audio stream
- `call.dtmf` - Keypad digit entered
- `call.mark` - Audio playback confirmation

### From Server to Maqsam

- `session.ready` - Ready to receive audio
- `response.stream` - AI audio response
- `speech.started` - Customer interrupted AI
- `call.redirect` - Transfer to human agent
- `call.hangup` - End call
- `call.mark` - Mark audio segments

## Audio Format

- **Codec**: μ-law (mulaw)
- **Sample Rate**: 8000 Hz
- **Encoding**: Base64
- **Channels**: Mono

## Logging

Logs include:
- Connection events
- Authentication status
- Audio processing
- AI responses
- Errors and warnings

Log levels: `error`, `warn`, `info`, `debug`

Set in `.env`:
```env
LOG_LEVEL=debug
```

## Troubleshooting

### Connection Refused

- Check if server is running: `npm start`
- Verify PORT is not in use
- Check firewall rules

### Authentication Failed

- Verify `AUTH_TOKEN` matches between server and Maqsam
- Check `AUTH_METHOD` is configured correctly
- Review server logs for details

### No Audio

- Verify audio format (mulaw, 8000Hz)
- Check Base64 encoding
- Review audio processing logs

### AI Not Responding

- Verify `TELNYX_API_KEY` is correct
- Check `TELNYX_ASSISTANT_ID` exists
- Review Telnyx API errors in logs

## Project Structure

```
maqsam-telnyx-bridge/
├── server.js                 # Main WebSocket server
├── src/
│   ├── telnyx-bridge.js      # Bridge logic
│   ├── telnyx-ai-client.js   # Telnyx AI integration
│   ├── audio-converter.js    # Audio format handling
│   └── logger.js             # Logging utility
├── package.json              # Dependencies
├── .env.example              # Example configuration
└── README.md                 # This file
```

## Next Steps

1. ✅ Install dependencies: `npm install`
2. ✅ Configure `.env` file
3. ✅ Start server: `npm start`
4. ✅ Deploy to production or use ngrok
5. ✅ Configure Maqsam with your WebSocket URL
6. ✅ Test with a phone call!

## Support

For issues or questions:
- Check logs for error messages
- Review Maqsam Integration Manual (PDF in project)
- Check Telnyx documentation: https://developers.telnyx.com

## License

ISC
