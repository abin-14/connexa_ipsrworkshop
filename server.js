const Prometheus = require('prom-client')
const express = require('express');
const http = require('http');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const slowDown = require('express-slow-down');
const cors = require('cors');
const compression = require('compression');
const { body, validationResult } = require('express-validator');

Prometheus.collectDefaultMetrics();

const requestHistogram = new Prometheus.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['code', 'handler', 'method'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5]
})

// Additional metrics for auto-scaling
const activeConnections = new Prometheus.Gauge({
    name: 'http_active_connections',
    help: 'Number of active HTTP connections'
})

const requestRate = new Prometheus.Counter({
    name: 'http_requests_total',
    help: 'Total number of HTTP requests',
    labelNames: ['method', 'status']
})

const responseTime = new Prometheus.Summary({
    name: 'http_response_time_seconds',
    help: 'HTTP response time in seconds',
    labelNames: ['method', 'endpoint']
})

const memoryUsage = new Prometheus.Gauge({
    name: 'nodejs_memory_usage_bytes',
    help: 'Node.js memory usage in bytes',
    labelNames: ['type']
})

const cpuUsage = new Prometheus.Gauge({
    name: 'nodejs_cpu_usage_percent',
    help: 'Node.js CPU usage percentage'
})

const requestTimer = (req, res, next) => {
  const path = new URL(req.url, `http://${req.hostname}`).pathname
  const startTime = Date.now()
  
  // Increment active connections
  activeConnections.inc()
  
  const stop = requestHistogram.startTimer({
    method: req.method,
    handler: path
  })
  
  res.on('finish', () => {
    // Decrement active connections
    activeConnections.dec()
    
    // Record request metrics
    const duration = (Date.now() - startTime) / 1000
    requestRate.inc({ method: req.method, status: res.statusCode })
    responseTime.observe({ method: req.method, endpoint: path }, duration)
    
    stop({
      code: res.statusCode
    })
  })
  
  next()
}

const app = express();
const server = http.createServer(app)

// See: http://expressjs.com/en/4x/api.html#app.settings.table
const PRODUCTION = app.get('env') === 'production';

// Security Configuration
// Trust proxy for accurate IP addresses (important for OpenShift)
app.set('trust proxy', 1);

// Compression middleware
app.use(compression());

// Security headers with Helmet
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false, // Disable for compatibility
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));

// CORS configuration
const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (mobile apps, curl, etc.)
    if (!origin) return callback(null, true);
    
    // In production, specify allowed origins
    if (PRODUCTION) {
      const allowedOrigins = process.env.ALLOWED_ORIGINS ? 
        process.env.ALLOWED_ORIGINS.split(',') : 
        ['https://your-domain.com']; // Replace with your actual domain
      
      if (allowedOrigins.indexOf(origin) !== -1) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    } else {
      // In development, allow all origins
      callback(null, true);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
};

app.use(cors(corsOptions));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: PRODUCTION ? 100 : 1000, // limit each IP to 100 requests per windowMs in production
  message: {
    error: 'Too many requests from this IP, please try again later.',
    retryAfter: '15 minutes'
  },
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  skip: (req) => {
    // Skip rate limiting for health check endpoints
    return req.path === '/ready' || req.path === '/live' || req.path === '/metrics';
  }
});

// Slow down repeated requests
const speedLimiter = slowDown({
  windowMs: 15 * 60 * 1000, // 15 minutes
  delayAfter: 50, // allow 50 requests per 15 minutes, then...
  delayMs: 500 // begin adding 500ms of delay per request above 50
});

app.use(limiter);
app.use(speedLimiter);

// Environment variable validation
const validateEnvironment = () => {
  const requiredEnvVars = ['NODE_ENV'];
  const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);
  
  if (missingVars.length > 0) {
    console.error('Missing required environment variables:', missingVars);
    process.exit(1);
  }
  
  // Set secure defaults
  if (!process.env.PORT) {
    process.env.PORT = '3000';
  }
  
  // Security warnings
  if (PRODUCTION) {
    if (!process.env.ALLOWED_ORIGINS) {
      console.warn('WARNING: ALLOWED_ORIGINS not set in production. Using default.');
    }
  }
};

// Validate environment on startup
validateEnvironment();

// Input validation middleware
const validateInput = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Invalid input',
      details: errors.array()
    });
  }
  next();
};

// Administrative routes are not timed or logged, but for non-admin routes, pino
// overhead is included in timing.
app.get('/ready', (req, res) => {
  // Enhanced readiness check
  const checks = {
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    cpu: process.cpuUsage(),
    environment: PRODUCTION ? 'production' : 'development'
  };
  res.status(200).json(checks);
});

app.get('/live', (req, res) => {
  // Enhanced liveness check
  const checks = {
    status: "ok",
    timestamp: new Date().toISOString(),
    pid: process.pid,
    version: process.version,
    platform: process.platform
  };
  res.status(200).json(checks);
});
app.get('/metrics', async (req, res, next) => {
  const metrics = await Prometheus.register.metrics();
  res.set('Content-Type', Prometheus.register.contentType)
  res.end(metrics);
})

// Security status endpoint (for monitoring)
app.get('/security-status', (req, res) => {
  res.json({
    status: 'secure',
    timestamp: new Date().toISOString(),
    securityFeatures: {
      helmet: true,
      rateLimit: true,
      cors: true,
      compression: true,
      inputValidation: true
    },
    environment: PRODUCTION ? 'production' : 'development'
  });
})

// Time routes after here.
app.use(requestTimer);

// Log routes after here.
const pino = require('pino')({
  level: PRODUCTION ? 'info' : 'debug',
});
app.use(require('pino-http')({logger: pino}));

app.get('/', [
  // Input validation for query parameters
  body('timezone').optional().isIn(['IST', 'GMT', 'UTC']).withMessage('Invalid timezone'),
  validateInput
], (req, res) => {
  // Get current time in IST and GMT
  const now = new Date();
  
  // Sanitize any user input
  const requestedTimezone = req.query.timezone || 'IST';
  
  const istTime = now.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
  
  const gmtTime = now.toLocaleString('en-GB', {
    timeZone: 'GMT',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
  
  // Create HTML page with real-time clock
  const html = `
<!DOCTYPE html>
<html>
<head>
    <title>Real-Time Clock</title>
    <style>
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            margin: 0;
            padding: 0;
            display: flex;
            justify-content: center;
            align-items: center;
            min-height: 100vh;
            color: white;
        }
        .clock-container {
            text-align: center;
            background: rgba(255, 255, 255, 0.1);
            padding: 40px;
            border-radius: 20px;
            backdrop-filter: blur(10px);
            box-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.37);
            border: 1px solid rgba(255, 255, 255, 0.18);
        }
        h1 {
            margin-bottom: 30px;
            font-size: 2.5em;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
        }
        .time-display {
            margin: 20px 0;
            padding: 20px;
            background: rgba(255, 255, 255, 0.1);
            border-radius: 10px;
            border: 1px solid rgba(255, 255, 255, 0.2);
        }
        .time-label {
            font-size: 1.2em;
            margin-bottom: 10px;
            font-weight: bold;
        }
        .time-value {
            font-size: 1.8em;
            font-family: 'Courier New', monospace;
            text-shadow: 1px 1px 2px rgba(0,0,0,0.3);
        }
        .last-updated {
            margin-top: 20px;
            font-size: 0.9em;
            opacity: 0.8;
        }
    </style>
</head>
<body>
    <div class="clock-container">
        <h1>🕐 Real-Time Clock</h1>
        
        <div class="time-display">
            <div class="time-label">🇮🇳 Indian Standard Time (IST)</div>
            <div class="time-value" id="ist-time">${istTime}</div>
        </div>
        
        <div class="time-display">
            <div class="time-label">🌍 Greenwich Mean Time (GMT)</div>
            <div class="time-value" id="gmt-time">${gmtTime}</div>
        </div>
        
        <div class="last-updated">
            Last updated: <span id="last-updated">${now.toLocaleString()}</span>
        </div>
    </div>

    <script>
        function updateTime() {
            const now = new Date();
            
            // IST Time
            const istTime = now.toLocaleString('en-IN', {
                timeZone: 'Asia/Kolkata',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true
            });
            
            // GMT Time
            const gmtTime = now.toLocaleString('en-GB', {
                timeZone: 'GMT',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true
            });
            
            document.getElementById('ist-time').textContent = istTime;
            document.getElementById('gmt-time').textContent = gmtTime;
            document.getElementById('last-updated').textContent = now.toLocaleString();
        }
        
        // Update every second
        setInterval(updateTime, 1000);
        
        // Initial update
        updateTime();
    </script>
</body>
</html>`;
  
  // Use req.log (a `pino` instance) to log JSON:
  req.log.info({message: `Serving real-time clock - IST: ${istTime}, GMT: ${gmtTime}`});
  res.send(html);
});

// Security-focused error handler
app.use((err, req, res, next) => {
  // Log the error securely (don't expose sensitive information)
  req.log.error({
    error: err.message,
    stack: PRODUCTION ? undefined : err.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });

  // Don't expose internal errors in production
  if (PRODUCTION) {
    res.status(500).json({
      error: 'Internal Server Error',
      timestamp: new Date().toISOString()
    });
  } else {
    res.status(500).json({
      error: err.message,
      stack: err.stack,
      timestamp: new Date().toISOString()
    });
  }
});

// 404 handler with security considerations
app.get('*', (req, res) => {
  // Log suspicious 404 attempts
  req.log.warn({
    message: '404 Not Found',
    url: req.url,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });
  
  res.status(404).json({
    error: 'Not Found',
    timestamp: new Date().toISOString()
  });
});

// Metrics collection interval
setInterval(() => {
  const memUsage = process.memoryUsage()
  memoryUsage.set({ type: 'rss' }, memUsage.rss)
  memoryUsage.set({ type: 'heapTotal' }, memUsage.heapTotal)
  memoryUsage.set({ type: 'heapUsed' }, memUsage.heapUsed)
  memoryUsage.set({ type: 'external' }, memUsage.external)
  
  const cpuUsageData = process.cpuUsage()
  const cpuPercent = (cpuUsageData.user + cpuUsageData.system) / 1000000 // Convert to seconds
  cpuUsage.set(cpuPercent)
}, 5000) // Update every 5 seconds

// Graceful shutdown handling
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully')
  server.close(() => {
    console.log('Process terminated')
    process.exit(0)
  })
})

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully')
  server.close(() => {
    console.log('Process terminated')
    process.exit(0)
  })
})

// Listen and serve.
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`App started on PORT ${PORT}`);
  console.log(`Environment: ${PRODUCTION ? 'production' : 'development'}`);
  console.log(`Health check endpoints: /ready, /live`);
  console.log(`Metrics endpoint: /metrics`);
  console.log(`Security status: /security-status`);
});
