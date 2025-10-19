# Quick Start Guide

Get your Maqsam-Telnyx AI bridge running in 5 minutes!

## Step 1: Install Dependencies

```bash
npm install
```

## Step 2: Create Configuration File

```bash
cp .env.example .env
```

## Step 3: Edit .env File

Open `.env` and add your credentials:

```env
PORT=8080
AUTH_TOKEN=generate-a-random-token-here
AUTH_METHOD=http_header
TELNYX_API_KEY=your-telnyx-api-key-from-portal
TELNYX_ASSISTANT_ID=assistant-0b4798e0-08b7-4321-a8f1-2988824b53f9
LOG_LEVEL=info
```

### Where to get these values:

**AUTH_TOKEN**: Generate a random string (32+ characters)
```bash
# Generate random token (Linux/Mac)
openssl rand -hex 32

# Or use any random string generator
```

**TELNYX_API_KEY**:
1. Go to https://portal.telnyx.com
2. Navigate to "API Keys"
3. Create or copy existing key

**TELNYX_ASSISTANT_ID**: Already configured in .env.example

## Step 4: Start the Server

```bash
npm start
```

You should see:
```
[2025-10-19T...] [INFO] WebSocket server started on port 8080
[2025-10-19T...] [INFO] Authentication method: http_header
```

## Step 5: Test Locally (Optional)

Install wscat:
```bash
npm install -g wscat
```

Test connection:
```bash
wscat -c ws://localhost:8080 -H "auth: your-auth-token-here"
```

Send test message:
```json
{"type":"session.setup","data":{"context":{"caller_number":"1234567890"}}}
```

You should receive:
```json
{"type":"session.ready"}
```

Press Ctrl+C to exit wscat.

## Step 6: Expose to Internet

### Option A: ngrok (for testing)

1. Install ngrok: https://ngrok.com/download

2. Run ngrok:
```bash
ngrok http 8080
```

3. Copy the https URL (e.g., `https://abc123.ngrok.io`)

Your WebSocket URL: `wss://abc123.ngrok.io`

### Option B: Deploy to Production

See DEPLOYMENT.md for production deployment options.

## Step 7: Configure Maqsam

1. Log in to Maqsam portal
2. Go to AI Agent settings
3. Enter your WebSocket URL: `wss://your-url-here`
4. Enter authentication token (same as AUTH_TOKEN in .env)
5. Select authentication method: `HTTP Header`
6. Save configuration

## Step 8: Test with Real Call

1. Configure IVR flow in Maqsam to use your AI agent
2. Call your Maqsam phone number
3. Watch server logs to see activity:
   ```bash
   npm start
   # Or if already running:
   # Check terminal output
   ```

## Troubleshooting

### Server won't start

**Error: Port already in use**
```bash
# Find and kill process using port 8080
lsof -ti:8080 | xargs kill -9

# Or change PORT in .env to 8081
```

**Error: Missing dependencies**
```bash
rm -rf node_modules package-lock.json
npm install
```

### Can't connect to WebSocket

**Check server is running:**
```bash
# Should show server running on port 8080
curl http://localhost:8080
```

**Check firewall:**
```bash
# Make sure port 8080 is open
# Or use cloud deployment (automatic SSL/firewall)
```

### Authentication fails

**Verify token matches:**
- Check `.env` file AUTH_TOKEN
- Ensure same token is configured in Maqsam
- Check for extra spaces or newlines

### No AI response

**Check Telnyx credentials:**
- Verify TELNYX_API_KEY is correct
- Confirm TELNYX_ASSISTANT_ID exists
- Check Telnyx account is active

**View detailed logs:**
```env
# In .env file, change:
LOG_LEVEL=debug
```

Restart server to see detailed logs.

## Next Steps

✅ Server running locally
✅ Tested with wscat
✅ Deployed to internet (ngrok or cloud)
✅ Configured in Maqsam
✅ Tested with real call

Now you can:
- Customize AI assistant in Telnyx portal
- Add custom logic in `src/telnyx-bridge.js`
- Monitor calls in real-time through logs
- Scale to production (see DEPLOYMENT.md)

## Common Commands

```bash
# Start server
npm start

# Start with auto-reload (development)
npm run dev

# Test connection
wscat -c ws://localhost:8080 -H "auth: your-token"

# View logs (if using PM2)
pm2 logs

# Check server status
curl http://localhost:8080
```

## Getting Help

1. Check server logs for errors
2. Review Maqsam integration manual (PDF in project)
3. Check Telnyx docs: https://developers.telnyx.com
4. Review README.md for detailed info
5. Check DEPLOYMENT.md for production setup

## Important URLs

- Telnyx Portal: https://portal.telnyx.com
- Maqsam Portal: (provided by your Maqsam account)
- Ngrok: https://ngrok.com
- This project: /home/bishmillah313/My Projects/Voice AI Project

---

**Questions?** Check the logs first - they usually show what's wrong!
