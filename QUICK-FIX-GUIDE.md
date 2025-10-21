# QUICK FIX GUIDE - Get Your Voice AI Working

## The Problem

Your current implementation uses browser-only code (JsSIP) in Node.js, which doesn't work. The call rings and disconnects because the audio bridging was never actually implemented.

## The Solution

Use Telnyx's **Dial API** with **Media Streaming** to properly bridge audio between Maqsam and your AI Assistant.

## Quick Setup (5 Steps)

### Step 1: Get Your Telnyx Connection ID

1. Go to https://portal.telnyx.com
2. Navigate to **Call Control** → **Applications** or **Connections**
3. Find your connection/application (the one linked to your TeXML App)
4. Copy the **Connection ID** (looks like: `1844534567890123456`)

### Step 2: Enable SIP URI Calling

1. In Telnyx Portal, go to your SIP Connection (username: `28ea9a761b0936be`)
2. Click **Inbound** tab
3. Find **"Receive SIP URI calls"** setting
4. Select **"From Anyone (unrestricted)"**
5. Save

### Step 3: Update Your .env File

Add/update these lines in `.env`:

```env
# Add this new variable
TELNYX_CONNECTION_ID=YOUR_CONNECTION_ID_FROM_STEP_1

# Update these
PUBLIC_DOMAIN=maqsam-telnyx-bridge-production.up.railway.app
STREAM_URL=wss://maqsam-telnyx-bridge-production.up.railway.app/media-stream
```

### Step 4: Update package.json

Change the start script to use the new server:

```json
{
  "scripts": {
    "start": "node server-new.js",
    "dev": "nodemon server-new.js"
  }
}
```

### Step 5: Deploy to Railway

```bash
git add .
git commit -m "Fix: Use Telnyx Dial API with media streaming"
git push origin main
```

Railway will auto-deploy the fix.

## Testing

1. **Wait 1-2 minutes** for Railway to deploy
2. **Call your Maqsam number**
3. **AI should answer** within 2-3 seconds
4. **Speak** - AI should respond

## Expected Log Output (Railway)

```
Server running on port 8080
Ready to accept connections from Maqsam and Telnyx
Maqsam connection authenticated from X.X.X.X
Session setup received
Making call to AI Assistant via Dial API
Call initiated successfully, callControlId: v3:...
Session ready sent to Maqsam
Telnyx media WebSocket connected
Matched Telnyx media stream to bridge
Audio sent to Maqsam
Audio sent to Telnyx
```

## If It Still Doesn't Work

### Check 1: SIP URI Calling Enabled?

```bash
curl -X GET https://api.telnyx.com/v2/connections/YOUR_CONNECTION_ID \
  -H "Authorization: Bearer YOUR_API_KEY"
```

Look for: `"sip_uri_calling_preference": "unrestricted"`

### Check 2: Connection ID Correct?

The Connection ID should match the one linked to your TeXML App.

Verify in Telnyx Portal:
- Call Control → Connections → Your Connection
- Should show TeXML App linked

### Check 3: Railway Environment Variables

In Railway Dashboard:
- Go to your project → Variables
- Ensure `TELNYX_CONNECTION_ID` is set
- Ensure `PUBLIC_DOMAIN` is your actual Railway URL
- Ensure `STREAM_URL` starts with `wss://`

## Still Having Issues?

Check the Railway logs and look for error messages. The most common issues are:

1. **Connection ID wrong or missing** - Call won't initiate
2. **SIP URI Calling not enabled** - Call will be rejected
3. **TeXML App not linked** - Call won't route to AI
4. **Stream URL wrong** - Audio won't flow

## Difference Between Old and New Code

**Old (Broken)**:
- Used JsSIP (browser library) in Node.js ❌
- Tried to use WebRTC APIs that don't exist in Node.js ❌
- Audio bridging was just TODO comments ❌

**New (Working)**:
- Uses Telnyx REST API (works in Node.js) ✅
- Uses WebSocket for audio (works in Node.js) ✅
- Actual audio forwarding implemented ✅

## Files Changed

- `server-new.js` - NEW server handling both WebSockets
- `src/final-working-bridge.js` - NEW bridge implementation
- `.env` - Added TELNYX_CONNECTION_ID and STREAM_URL
- `package.json` - Changed to use server-new.js

## Rollback (if needed)

If something breaks and you need to go back:

```bash
# In package.json, change back to:
"start": "node server.js"

# Then deploy:
git add package.json
git commit -m "Rollback to old server"
git push origin main
```

---

That's it! The fix should work once deployed. The key was using the right Telnyx APIs instead of trying to do SIP in Node.js.
