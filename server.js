const express = require('express');
const path = require('path');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-kodbank-key';
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:3000';
const isProduction = process.env.NODE_ENV === 'production';

// Log configuration on startup
console.log('Server Configuration:');
console.log('  PORT:', PORT);
console.log('  FRONTEND_ORIGIN:', FRONTEND_ORIGIN);
console.log('  NODE_ENV:', process.env.NODE_ENV || 'development');
console.log('  isProduction:', isProduction);

// CORS configuration - allow Vercel frontend and localhost
app.use(
  cors({
    origin: function (origin, callback) {
      // Allow requests with no origin (like mobile apps or curl requests)
      if (!origin) return callback(null, true);
      
      const allowedOrigins = [
        FRONTEND_ORIGIN,
        'https://kodbank-tj5m.vercel.app',
        'http://localhost:3000',
        'http://localhost:5173',
      ];
      
      // Allow any vercel.app subdomain
      if (allowedOrigins.indexOf(origin) !== -1 || origin.includes('vercel.app')) {
        callback(null, true);
      } else {
        console.log('CORS: Allowing origin:', origin);
        callback(null, true); // Allow all for debugging
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Trust proxy for Railway deployment
app.set('trust proxy', 1);

// Body parsing middleware
app.use(express.json());
app.use(cookieParser());

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    frontendOrigin: FRONTEND_ORIGIN,
    environment: process.env.NODE_ENV || 'development',
    port: PORT
  });
});

function createUser({ uid, uname, password, email, phone, role }, callback) {
  bcrypt.hash(password, 10, (err, hash) => {
    if (err) {
      return callback(err);
    }

    const balance = 100000;
    const sql =
      'INSERT INTO koduser (uid, uname, password_hash, email, phone, role, balance) VALUES (?, ?, ?, ?, ?, ?, ?)';
    const params = [uid, uname, hash, email, phone, role, balance];

    db.run(sql, params, (dbErr) => {
      callback(dbErr);
    });
  });
}

function findUserByUsername(uname, callback) {
  const sql = 'SELECT * FROM koduser WHERE uname = ?';
  db.get(sql, [uname], (err, row) => {
    callback(err, row);
  });
}

function storeUserToken(uname, token, callback) {
  const sql = 'INSERT INTO UserToken (uname, token) VALUES (?, ?)';
  db.run(sql, [uname, token], (err) => callback(err));
}

app.post('/api/register', (req, res) => {
  const { uid, uname, password, email, phone, role } = req.body;

  if (!uid || !uname || !password || !email || !phone || !role) {
    return res.status(400).json({ message: 'All fields are required.' });
  }

  if (role !== 'customer') {
    return res.status(400).json({ message: 'Role must be customer.' });
  }

  findUserByUsername(uname, (err, existing) => {
    if (err) {
      console.error('Error checking existing user', err);
      return res.status(500).json({ message: 'Internal server error.' });
    }

    if (existing) {
      return res.status(409).json({ message: 'Username already exists.' });
    }

    createUser({ uid, uname, password, email, phone, role }, (createErr) => {
      if (createErr) {
        console.error('Error creating user', createErr);
        return res.status(500).json({ message: 'Failed to register user.' });
      }

      return res.status(201).json({ message: 'Registration successful. Please log in.' });
    });
  });
});

app.post('/api/login', (req, res) => {
  const { uname, password } = req.body;

  if (!uname || !password) {
    return res.status(400).json({ message: 'Username and password are required.' });
  }

  findUserByUsername(uname, (err, user) => {
    if (err) {
      console.error('Error fetching user', err);
      return res.status(500).json({ message: 'Internal server error.' });
    }

    if (!user) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

    bcrypt.compare(password, user.password_hash, (compareErr, isMatch) => {
      if (compareErr) {
        console.error('Error comparing passwords', compareErr);
        return res.status(500).json({ message: 'Internal server error.' });
      }

      if (!isMatch) {
        return res.status(401).json({ message: 'Invalid username or password.' });
      }

      const payload = {
        role: user.role,
      };

      const token = jwt.sign(payload, JWT_SECRET, {
        subject: user.uname,
        expiresIn: '1h',
      });

      storeUserToken(user.uname, token, (tokenErr) => {
        if (tokenErr) {
          console.error('Error storing user token', tokenErr);
        }
      });

      res.cookie('auth_token', token, {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? 'none' : 'lax',
        maxAge: 60 * 60 * 1000,
      });

      return res.json({ message: 'Login successful.' });
    });
  });
});

app.get('/api/balance', (req, res) => {
  const token = req.cookies.auth_token;

  if (!token) {
    return res.status(401).json({ message: 'Not authenticated.' });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err || !decoded || !decoded.sub) {
      return res.status(401).json({ message: 'Invalid or expired token.' });
    }

    const uname = decoded.sub;

    findUserByUsername(uname, (userErr, user) => {
      if (userErr) {
        console.error('Error fetching user for balance', userErr);
        return res.status(500).json({ message: 'Internal server error.' });
      }

      if (!user) {
        return res.status(404).json({ message: 'User not found.' });
      }

      return res.json({ balance: user.balance });
    });
  });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'register.html'));
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Kodbank server running on port ${PORT}`);
  console.log(`   Health check: http://localhost:${PORT}/api/health`);
  console.log(`   Frontend origin: ${FRONTEND_ORIGIN}`);
});

// Handle uncaught errors
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

