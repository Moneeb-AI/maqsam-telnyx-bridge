# Deployment Guide

This guide covers deploying your Maqsam-Telnyx AI bridge server to production.

## Prerequisites

- Git repository with your code
- Telnyx API key and Assistant ID
- Authentication token for Maqsam

## Quick Start with ngrok (Testing)

Perfect for local testing before production deployment.

### 1. Install ngrok

Download from https://ngrok.com/download or:

```bash
# macOS
brew install ngrok

# Linux
snap install ngrok
```

### 2. Start Your Server

```bash
npm install
npm start
```

### 3. Expose with ngrok

In another terminal:

```bash
ngrok http 8080
```

### 4. Copy WebSocket URL

ngrok will show:

```
Forwarding: https://abc123.ngrok.io -> http://localhost:8080
```

Your WebSocket URL for Maqsam:
```
wss://abc123.ngrok.io
```

**Note**: Free ngrok URLs change on restart. For permanent URLs, upgrade to ngrok paid plan.

## Production Deployment

### Option 1: Railway (Easiest)

#### Setup

1. Create account at https://railway.app
2. Install Railway CLI:

```bash
npm install -g @railway/cli
```

3. Login:

```bash
railway login
```

4. Initialize project:

```bash
railway init
```

5. Add environment variables:

```bash
railway variables set PORT=8080
railway variables set AUTH_TOKEN=your-secret-token
railway variables set AUTH_METHOD=http_header
railway variables set TELNYX_API_KEY=your-telnyx-key
railway variables set TELNYX_ASSISTANT_ID=assistant-0b4798e0-08b7-4321-a8f1-2988824b53f9
railway variables set LOG_LEVEL=info
```

6. Deploy:

```bash
railway up
```

7. Get your URL:

```bash
railway domain
```

Railway will provide a URL like: `your-app.up.railway.app`

Your WebSocket URL: `wss://your-app.up.railway.app`

#### Auto-Deploy from GitHub

1. Push code to GitHub
2. Go to Railway dashboard
3. Click "New Project" → "Deploy from GitHub"
4. Select your repository
5. Add environment variables in Railway settings
6. Deploy automatically on git push

### Option 2: Render

#### Setup

1. Create account at https://render.com
2. Click "New +" → "Web Service"
3. Connect your GitHub repository
4. Configure:

**Settings:**
- Name: `maqsam-telnyx-bridge`
- Environment: `Node`
- Build Command: `npm install`
- Start Command: `npm start`

**Environment Variables:**
```
PORT=8080
AUTH_TOKEN=your-secret-token
AUTH_METHOD=http_header
TELNYX_API_KEY=your-telnyx-key
TELNYX_ASSISTANT_ID=assistant-0b4798e0-08b7-4321-a8f1-2988824b53f9
LOG_LEVEL=info
```

5. Click "Create Web Service"

Your URL will be: `https://your-app.onrender.com`

WebSocket URL: `wss://your-app.onrender.com`

### Option 3: Heroku

#### Setup

1. Install Heroku CLI: https://devcenter.heroku.com/articles/heroku-cli

2. Login:

```bash
heroku login
```

3. Create app:

```bash
heroku create maqsam-telnyx-bridge
```

4. Set environment variables:

```bash
heroku config:set AUTH_TOKEN=your-secret-token
heroku config:set AUTH_METHOD=http_header
heroku config:set TELNYX_API_KEY=your-telnyx-key
heroku config:set TELNYX_ASSISTANT_ID=assistant-0b4798e0-08b7-4321-a8f1-2988824b53f9
heroku config:set LOG_LEVEL=info
```

5. Deploy:

```bash
git push heroku main
```

Your URL: `https://maqsam-telnyx-bridge.herokuapp.com`

WebSocket URL: `wss://maqsam-telnyx-bridge.herokuapp.com`

### Option 4: DigitalOcean App Platform

1. Create account at https://digitalocean.com
2. Go to App Platform
3. Click "Create App"
4. Select GitHub repository
5. Configure:
   - Name: `maqsam-telnyx-bridge`
   - Type: Web Service
   - Build Command: `npm install`
   - Run Command: `npm start`
   - HTTP Port: `8080`

6. Add environment variables
7. Deploy

### Option 5: AWS (EC2 + PM2)

#### Launch EC2 Instance

1. Go to AWS Console → EC2
2. Launch instance (Ubuntu 22.04 recommended)
3. Configure Security Group:
   - Allow port 22 (SSH)
   - Allow port 80 (HTTP)
   - Allow port 443 (HTTPS)
   - Allow port 8080 (WebSocket)

#### Setup Server

SSH into your instance:

```bash
ssh ubuntu@your-ec2-ip
```

Install Node.js:

```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
```

Install PM2:

```bash
sudo npm install -g pm2
```

Clone your repository:

```bash
git clone https://github.com/yourusername/maqsam-telnyx-bridge.git
cd maqsam-telnyx-bridge
```

Install dependencies:

```bash
npm install
```

Create `.env` file:

```bash
nano .env
```

Add your configuration, then save (Ctrl+X, Y, Enter).

Start with PM2:

```bash
pm2 start server.js --name maqsam-bridge
pm2 save
pm2 startup
```

#### Setup Nginx Reverse Proxy (for WSS)

Install Nginx:

```bash
sudo apt-get install -y nginx
```

Create Nginx config:

```bash
sudo nano /etc/nginx/sites-available/maqsam-bridge
```

Add configuration:

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable site:

```bash
sudo ln -s /etc/nginx/sites-available/maqsam-bridge /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

#### Setup SSL with Let's Encrypt

```bash
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

Now your WebSocket URL is: `wss://your-domain.com`

### Option 6: Docker

Create `Dockerfile`:

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --production

COPY . .

EXPOSE 8080

CMD ["npm", "start"]
```

Create `docker-compose.yml`:

```yaml
version: '3.8'

services:
  maqsam-bridge:
    build: .
    ports:
      - "8080:8080"
    environment:
      - PORT=8080
      - AUTH_TOKEN=${AUTH_TOKEN}
      - AUTH_METHOD=${AUTH_METHOD}
      - TELNYX_API_KEY=${TELNYX_API_KEY}
      - TELNYX_ASSISTANT_ID=${TELNYX_ASSISTANT_ID}
      - LOG_LEVEL=${LOG_LEVEL}
    restart: unless-stopped
```

Build and run:

```bash
docker-compose up -d
```

Deploy to any Docker-compatible platform (AWS ECS, GCP Cloud Run, Azure Container Instances).

## SSL/TLS Configuration

**IMPORTANT**: Maqsam requires secure WebSocket connections (WSS), which means HTTPS/SSL.

All production deployment options above provide SSL automatically, except manual EC2 setup (use Let's Encrypt as shown).

## Environment Variables

Required for all deployments:

| Variable | Description | Example |
|----------|-------------|---------|
| `PORT` | Server port | `8080` |
| `AUTH_TOKEN` | Secret token for Maqsam auth | `your-secret-token` |
| `AUTH_METHOD` | Authentication method | `http_header` |
| `TELNYX_API_KEY` | Telnyx API key | `KEY...` |
| `TELNYX_ASSISTANT_ID` | Your AI assistant ID | `assistant-...` |
| `LOG_LEVEL` | Logging verbosity | `info` |

## Post-Deployment

### 1. Test WebSocket Connection

```bash
npm install -g wscat
wscat -c wss://your-domain.com -H "auth: your-secret-token"
```

### 2. Send Test Message

```json
{"type":"session.setup","data":{"context":{"caller_number":"test"}}}
```

Expected response:

```json
{"type":"session.ready"}
```

### 3. Configure Maqsam

Provide to Maqsam:
- WebSocket URL: `wss://your-domain.com`
- Authentication token: `your-secret-token`
- Authentication method: `http_header`

### 4. Test Real Call

1. Configure IVR in Maqsam portal
2. Call your Maqsam number
3. Check server logs for activity
4. Verify AI responds correctly

## Monitoring

### View Logs

**Railway:**
```bash
railway logs
```

**Render:**
View in dashboard → Logs tab

**Heroku:**
```bash
heroku logs --tail
```

**PM2 (EC2):**
```bash
pm2 logs maqsam-bridge
```

### Monitor Performance

**PM2:**
```bash
pm2 monit
```

**Cloud platforms:**
Use built-in monitoring dashboards

## Troubleshooting

### Connection Issues

1. Check server is running
2. Verify SSL certificate is valid
3. Test with `wscat`
4. Check firewall rules
5. Review server logs

### Authentication Failures

1. Verify `AUTH_TOKEN` matches
2. Check `AUTH_METHOD` configuration
3. Review connection logs

### High Latency

1. Choose server region close to Maqsam
2. Optimize audio processing
3. Consider upgrading server resources

## Scaling

For high call volumes:

1. **Horizontal Scaling**: Deploy multiple instances behind load balancer
2. **Vertical Scaling**: Upgrade server resources (CPU, RAM)
3. **CDN**: Use CloudFlare for DDoS protection
4. **Monitoring**: Set up alerts for downtime/errors

## Security Best Practices

1. ✅ Use strong `AUTH_TOKEN` (32+ characters, random)
2. ✅ Keep `TELNYX_API_KEY` secret
3. ✅ Enable SSL/TLS (WSS required)
4. ✅ Restrict access by IP (if possible)
5. ✅ Monitor logs for suspicious activity
6. ✅ Keep dependencies updated
7. ✅ Use environment variables (never commit secrets)

## Cost Estimates

| Platform | Free Tier | Paid Plans |
|----------|-----------|------------|
| ngrok | Limited | $8/mo for permanent URL |
| Railway | $5 credit | $5/month + usage |
| Render | Free tier available | $7/month + |
| Heroku | Limited | $7/month + |
| DigitalOcean | N/A | $5/month + |
| AWS EC2 | 12 months free | $5-10/month + |

## Next Steps

1. Choose deployment platform
2. Deploy your server
3. Test WebSocket connection
4. Configure Maqsam with your URL
5. Make a test call
6. Monitor and optimize

## Support

- Review server logs for errors
- Check Maqsam integration manual
- Telnyx docs: https://developers.telnyx.com
- Platform-specific support docs
