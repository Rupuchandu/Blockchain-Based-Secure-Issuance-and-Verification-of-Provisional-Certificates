const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const { env } = require('./config/env');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const templateRoutes = require('./routes/templateRoutes');
const credentialRoutes = require('./routes/credentialRoutes');
const holderRoutes = require('./routes/holderRoutes');
const verificationRoutes = require('./routes/verificationRoutes');
const logRoutes = require('./routes/logRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const blockchainRoutes = require('./routes/blockchainRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const healthRoutes = require('./routes/healthRoutes');

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
      },
    },
  })
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
  })
);

const userController = require('./controllers/userController');
const { authenticateSession, requireRole } = require('./middleware/authMiddleware');
const { ROLES } = require('./config/permissions');

app.use(cookieParser());
app.use(express.json({ limit: '4mb' }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP. Please try again later.',
    error: { code: 'RATE_LIMIT_EXCEEDED', details: [] },
  },
});

app.use('/api/v1', apiLimiter);
app.use(
  '/api/v1/template-assets',
  express.static(path.resolve(__dirname, '../storage/certificate-templates'), {
    dotfiles: 'deny',
    fallthrough: false,
    index: false,
    setHeaders: (res) => res.setHeader('Cache-Control', 'public, max-age=3600'),
  })
);

app.use('/api/v1/health', healthRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.get('/api/v1/students', authenticateSession, requireRole(ROLES.ADMIN, ROLES.ISSUER), userController.listHolders);
app.use('/api/v1/templates', templateRoutes);
app.use('/api/v1/credentials', credentialRoutes);
app.use('/api/v1/holder', holderRoutes);
app.use('/api/v1/verification', verificationRoutes);
app.use('/api/v1/logs', logRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/blockchain', blockchainRoutes);
app.use('/api/v1/notifications', notificationRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
