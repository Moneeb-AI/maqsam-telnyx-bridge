# Maqsam-Telnyx AI Voice Bridge - CORRECTED IMPLEMENTATION

## What Was Wrong

The original implementation had several critical issues:

1. **Browser Library in Node.js**: Used JsSIP (browser-only) which doesn't work in Node.js
2. **Incomplete Audio Handling**: Audio bridging was just TODO comments
3. **Wrong Architecture**: Tried to use WebRTC APIs that don't exist in server environments

## How It Actually Works Now

### The Correct Architecture

```
Customer → Maqsam Phone System → WebSocket → Your Bridge Server
                                                      ↓
                            Makes call using Telnyx Dial API
                                                      ↓
                            Call to: sip:USERNAME@sip.telnyx.com
                                                      ↓
                            Telnyx SIP Connection (with SIP URI Calling enabled)
                                                      ↓
                            Linked to TeXML App
                                                      ↓
                            AI Assistant Answers
                                                      ↓
                            Telnyx streams audio to: wss://your-bridge/media-stream
                                                      ↓
                            Bridge forwards audio ← → Maqsam
```

### Key Technologies Used

1. **Telnyx Dial API** (`POST /v2/calls`) - Create the call
2. **SIP URI Calling** - Call directly to SIP username (no phone number needed)
3. **Telnyx Media Streaming** - Bidirectional audio over WebSocket
4. **mulaw codec** at 8000Hz - Same format Maqsam uses

## Setup Instructions

### 1. Prerequisites

- Telnyx account with API key
- Telnyx SIP Connection created
- Telnyx AI Assistant created
- Telnyx TeXML App linking Connection to AI Assistant
- Maqsam account and phone number

### 2. Configure Telnyx SIP Connection

**CRITICAL**: Enable SIP URI Calling on your SIP Connection

1. Go to Telnyx Portal → Call Control → SIP Connections
2. Find your connection (username: `28ea9a761b0936be`)
3. Go to **Inbound** tab
4. Enable **"Receive SIP URI calls from anyone"**
5. Set to **"From Anyone [unrestricted]"**

This allows your bridge to call `sip:28ea9a761b0936be@sip.telnyx.com` directly.

### 3. Link SIP Connection to TeXML App

1. Your SIP Connection should be linked to an Outbound Voice Profile
2. The Outbound Voice Profile should be linked to your TeXML App
3. The TeXML App should point to your AI Assistant

Chain: SIP Call → Connection → Voice Profile → TeXML App → AI Assistant

### 4. Get Your Connection ID (Call Control App ID)

You need the ID of your Call Control Application/Connection:

1. Go to Telnyx Portal → Call Control → Applications
2. Find your application
3. Copy the Connection ID (looks like: `1234567890123456789`)

### 5. Configure Environment Variables

Copy `.env.example.new` to `.env` and fill in:

```bash
cp .env.example.new .env
```

Edit `.env`:

```env
PORT=8080
AUTH_METHOD=http_header
AUTH_TOKEN=your-secret-token

# Telnyx Configuration
TELNYX_API_KEY=KEY0199FB309AE6C3A59850BC5F9762C367
TELNYX_ASSISTANT_ID=assistant-0b4798e0-08b7-4321-a8f1-2988824b53f9
TELNYX_SIP_USERNAME=28ea9a761b0936be
TELNYX_SIP_PASSWORD=d70657f75e4ce794874dadae1f
TELNYX_CONNECTION_ID=your-connection-id-here

# Your Railway App URL
PUBLIC_DOMAIN=your-app.railway.app
STREAM_URL=wss://your-app.railway.app/media-stream

LOG_LEVEL=info
```

### 6. Deploy to Railway

```bash
# Push to GitHub
git add .
git commit -m "Fix: Corrected implementation using Dial API"
git push origin main
```

Railway will auto-deploy.

### 7. Configure Maqsam

Provide Maqsam with:

- **WebSocket URL**: `wss://your-app.railway.app`
- **Auth Token**: Your `AUTH_TOKEN` from `.env`
- **Auth Method**: HTTP Header (header name: `auth`)

## How the Call Flow Works

### Step 1: Customer Calls Maqsam Number

Customer dials your Maqsam phone number.

### Step 2: Maqsam Connects to Bridge

Maqsam opens WebSocket to your bridge:
```
wss://your-app.railway.app
Header: auth: your-token-here
```

### Step 3: Maqsam Sends session.setup

```json
{
  "type": "session.setup",
  "data": {
    "context": {
      "caller_number": "+1234567890",
      "callee_number": "+1987654321"
    }
  }
}
```

### Step 4: Bridge Makes Telnyx Call

Bridge calls Telnyx Dial API:

```javascript
POST https://api.telnyx.com/v2/calls
{
  "to": "sip:28ea9a761b0936be@sip.telnyx.com",  // SIP URI
  "from": "+1987654321",
  "connection_id": "your-connection-id",
  "stream_url": "wss://your-app.railway.app/media-stream",
  "stream_track": "both_tracks",
  "stream_codec": "PCMU",  // mulaw
  "stream_bidirectional_mode": "rtp",
  "stream_bidirectional_codec": "PCMU",
  "stream_bidirectional_sampling_rate": 8000
}
```

### Step 5: Telnyx Routes to AI

- Telnyx receives SIP call to `sip:28ea9a761b0936be@sip.telnyx.com`
- Looks up SIP Connection with username `28ea9a761b0936be`
- Follows the chain: Connection → Voice Profile → TeXML App
- TeXML App triggers AI Assistant
- AI Assistant answers the call

### Step 6: Telnyx Streams Audio to Bridge

Telnyx opens WebSocket to your bridge:
```
wss://your-app.railway.app/media-stream
```

Sends audio messages:
```json
{
  "event": "media",
  "call_control_id": "v3:abc123...",
  "media": {
    "payload": "//7+/v7+..." // Base64 mulaw audio
  }
}
```

### Step 7: Bridge Forwards Audio

**From Maqsam → Telnyx** (Customer speaking):
```
Maqsam WS → Bridge → Telnyx Media WS → AI Assistant
```

**From Telnyx → Maqsam** (AI speaking):
```
AI Assistant → Telnyx Media WS → Bridge → Maqsam WS → Customer
```

### Step 8: Conversation Flows

Audio streams bidirectionally in real-time. The AI converses with the customer naturally.

## File Structure

```
Voice AI Project/
├── server-new.js                    # NEW corrected server
├── src/
│   ├── final-working-bridge.js      # NEW working bridge implementation
│   ├── audio-converter.js           # Utilities (if needed)
│   └── logger.js                    # Logging
├── .env                             # Configuration
├── package.json                     # Dependencies
└── README-CORRECTED.md              # This file
```

## Running the Server

### Development

```bash
# Install dependencies
npm install

# Run with nodemon (auto-restart)
node server-new.js
```

### Production (Railway)

Railway automatically runs: `npm start`

Update `package.json`:

```json
{
  "scripts": {
    "start": "node server-new.js"
  }
}
```

## Debugging

### Check Railway Logs

```
Railway Dashboard → Your Project → Deployments → View Logs
```

Look for:
- `WebSocket server starting on port 8080`
- `Maqsam connection authenticated`
- `Making call to AI Assistant via Dial API`
- `Call initiated successfully`
- `Telnyx media WebSocket connected`
- `Audio sent to Maqsam` / `Audio sent to Telnyx`

### Common Issues

**Issue**: Call disconnects immediately
**Fix**: Check that SIP URI Calling is enabled on your Telnyx Connection

**Issue**: No audio flowing
**Fix**: Verify `STREAM_URL` is correct and accessible from internet

**Issue**: Authentication failed
**Fix**: Ensure `AUTH_TOKEN` matches between server and Maqsam configuration

**Issue**: Call doesn't route to AI
**Fix**: Verify Connection → Voice Profile → TeXML App → AI Assistant chain

## Testing

### 1. Test WebSocket Connection

```bash
npm install -g wscat

# Test Maqsam connection
wscat -c wss://your-app.railway.app -H "auth: your-token"

# Send test message
{"type":"session.setup","data":{"context":{"caller_number":"+1234567890"}}}

# Should receive:
{"type":"session.ready"}
```

### 2. Test Actual Call

1. Call your Maqsam phone number
2. Wait 2-3 seconds
3. You should hear the AI Assistant greeting
4. Speak to test bidirectional audio
5. AI should respond naturally

## Cost Breakdown

- **Maqsam**: Per their pricing
- **Telnyx SIP URI Call**: $0.002/minute (internal call, may be $0 on-net)
- **Telnyx AI Assistant**: Per usage (check Telnyx pricing)
- **Railway Hosting**: ~$5/month (Hobby plan)

## Next Steps

1. ✅ Update `.env` with correct values
2. ✅ Update `package.json` to use `server-new.js`
3. ✅ Enable SIP URI Calling on Telnyx Connection
4. ✅ Get and configure `TELNYX_CONNECTION_ID`
5. ✅ Deploy to Railway
6. ✅ Update Maqsam configuration
7. ✅ Test with real call

## Support

For issues:
- Check Railway logs first
- Verify all Telnyx configurations
- Test WebSocket connections individually
- Review this README carefully

## License

ISC
