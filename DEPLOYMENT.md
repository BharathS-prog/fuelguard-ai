# FuelGuard AI &mdash; Production Deployment & Operations Guide

## 1. Production Architecture Overview

In production, FuelGuard AI deploys as two decoupled artifacts:
1. **Static Frontend Client:** Built via `npm run build` and served via Nginx, Cloudflare Pages, or AWS CloudFront/S3.
2. **Node.js API & WebSocket Server:** Runs on port 3001 behind a TLS-terminating reverse proxy with WebSocket upgrade support (`ws://` -> `wss://`).
3. **Database Cluster:** MongoDB Atlas M0/M10+ with TLS connection string and replica sets.

---

## 2. Environment Variables Checklist

Set these variables in your secure server environment or secret manager:

| Variable | Required | Default in Dev | Production Description |
|---|---|---|---|
| `PORT` | No | `3001` | Backend HTTP & WebSocket listen port |
| `NODE_ENV` | Yes | `development` | Set to `production` |
| `MONGODB_URI` | Yes | *empty (in-memory)* | MongoDB Atlas SRV URI (`mongodb+srv://...`) |
| `JWT_SECRET` | Yes | *dev-secret* | Cryptographically random string (min 32 chars) |
| `JWT_EXPIRES_IN` | No | `7d` | Token lifetime (e.g. `7d`, `24h`) |
| `CORS_ORIGIN` | Yes | `http://localhost:5173` | Allowed frontend origin (e.g. `https://app.fuelguard.ai`) |
| `BCRYPT_SALT_ROUNDS` | No | `10` | Salt rounds for password hashing |
| `GEMINI_API_KEY` | No | *empty (fallback)* | Google Gemini API key for live AI assistant |
| `EMERGENCY_PHONE_DEFAULT` | No | `112` | Local emergency dispatch number |
| `DEMO_MODE` | No | `true` | Set to `false` in production to prevent seed accounts |

---

## 3. MongoDB Atlas Configuration

1. Create a free or dedicated cluster on [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Under **Database Access**, create a least-privilege user with `readWrite` access to the `fuelguard` database.
3. Under **Network Access**, whitelist your production server's static IP address (or VPC peering).
4. Copy the connection string into `MONGODB_URI`:
   ```bash
   MONGODB_URI="mongodb+srv://fuelguard_user:<password>@cluster0.mongodb.net/fuelguard?retryWrites=true&w=majority"
   ```

---

## 4. Reverse Proxy Configuration (Nginx with WebSocket Support)

```nginx
server {
    listen 443 ssl http2;
    server_name api.fuelguard.ai;

    ssl_certificate /etc/letsencrypt/live/api.fuelguard.ai/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.fuelguard.ai/privkey.pem;

    # API Routes
    location /api/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # WebSocket Real-Time Telemetry Stream
    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "Upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 86400s;
        proxy_send_timeout 86400s;
    }
}
```

---

## 5. Process Management (PM2)

Start and supervise the production server with PM2:
```bash
npm install -g pm2
cd /opt/fuelguard-ai/server
pm2 start server.js --name fuelguard-backend -i max
pm2 save
pm2 startup
```

---

## 6. Health Checks & Probes

Load balancers and container orchestrators should probe:
```http
GET /api/health
```
- **Expected Status:** `200 OK`
- **Payload:**
  ```json
  {
    "status": "healthy",
    "uptime": 1420.5,
    "database": {
      "mode": "mongodb",
      "connected": true,
      "mongooseState": 1
    }
  }
  ```
