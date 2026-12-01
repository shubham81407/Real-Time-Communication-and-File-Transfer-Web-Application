// JWT token check karva ane database mathi user data lavva mate import
const jwt = require('jsonwebtoken');
const { get } = require('../db');

// varamvar SQLite query na thaye te mate 5 second no user auth cache rakhyo che
const AUTH_CACHE_TTL_MS = 5000;
const userAuthCache = new Map(); // userId -> { id, username, email, token_version, expiresAt }

// user logout kare tyare cache mathi turant eni entry delete karva mate aa function che
function invalidateUserAuthCache(userId) {
  const id = Number(userId);
  if (Number.isInteger(id) && id > 0) {
    userAuthCache.delete(id);
  }
}

// request na cookie header mathi token cookie ni value alag kadhva mate
function getTokenFromCookieHeader(cookieHeader) {
  if (typeof cookieHeader !== 'string') return null;

  const tokenCookie = cookieHeader
    .split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith('token='));

  return tokenCookie ? tokenCookie.slice('token='.length) : null;
}

// user login che ke nahi te check karva mate JWT token ane tokenVersion verify thay che
async function verifyTokenString(token) {
  if (!token || typeof token !== 'string' || token.trim() === '') {
    return { valid: false, error: 'Missing session token.' };
  }

  try {
    // JWT_SECRET thi signature verify kariye chiye jethi nakli token na chale
    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });

    if (!decoded || typeof decoded !== 'object') {
      return { valid: false, error: 'Malformed token payload.' };
    }

    const userId = Number(decoded.userId);
    const tokenVersion = Number(decoded.tokenVersion);

    if (!Number.isInteger(userId) || userId <= 0) {
      return { valid: false, error: 'Token userId is invalid.' };
    }

    if (!Number.isInteger(tokenVersion) || tokenVersion < 1) {
      return { valid: false, error: 'Token version is invalid.' };
    }

    // pehla cache ma user check kariye chiye, na male to j database ma query karisu
    const now = Date.now();
    const cached = userAuthCache.get(userId);
    let user = cached && cached.expiresAt > now ? cached : null;

    if (!user) {
      const row = await get(
        'SELECT id, username, email, token_version FROM users WHERE id = ?',
        [userId]
      );
      if (!row) {
        userAuthCache.delete(userId);
        return { valid: false, error: 'User not found.' };
      }
      user = {
        id: row.id,
        username: row.username,
        email: row.email,
        token_version: Number(row.token_version),
        expiresAt: now + AUTH_CACHE_TTL_MS,
      };
      userAuthCache.set(userId, user);
    }

    // JWT me stored tokenVersion aur DB ke current token_version same hona chahiye.
    // Agar mismatch hua, matlab session revoke ho chuka hai; token ko reject karna hi safe hai.
    if (Number(user.token_version) !== tokenVersion) {
      return { valid: false, error: 'Session revoked.' };
    }

    return {
      valid: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
      },
    };
  } catch (error) {
    return {
      valid: false,
      error: error && error.name === 'TokenExpiredError'
        ? 'Token expired.'
        : 'Invalid session token.',
    };
  }
}

// protected API routes ma aavti badhi request par user nu session cookie check karva middleware
async function authenticateToken(req, res, next) {
  const token = req.cookies && req.cookies.token ? req.cookies.token : null;
  const verification = await verifyTokenString(token);

  if (!verification.valid) {
    return res.status(401).json({ error: 'Invalid or expired session.' });
  }

  req.user = verification.user;
  return next();
}

module.exports = {
  verifyTokenString,
  authenticateToken,
  getTokenFromCookieHeader,
  invalidateUserAuthCache,
};
