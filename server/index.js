// ==========================================
// SERVER ENTRY POINT (server/index.js)
// ==========================================
// .env file mathi port ane secret key load kariye chiye
require('dotenv').config();

// JWT_SECRET na hoy athva 32 character thi nano hoy to server start j nahi karie
const jwtSecret = (process.env.JWT_SECRET || '').trim();
if (!jwtSecret || jwtSecret.length < 32) {
  console.error('FATAL ERROR: JWT_SECRET must be set in .env and be at least 32 characters long.');
  process.exit(1);
}

const express = require('express');
const http = require('http');
const os = require('os');
const zlib = require('zlib');
const { Server } = require('socket.io');
const path = require('path');
const cookieParser = require('cookie-parser');

// db.js se database helpers import karna
const { db, run, get, all, dbReady } = require('./db');
const authRoutes = require('./routes/auth');
const {
  authenticateToken,
  getTokenFromCookieHeader,
  verifyTokenString,
} = require('./middleware/auth');

// Express app ane HTTP server banavi localtunnel mate proxy ane timeouts set kariye chiye
const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;
server.requestTimeout = 60000;

// Socket.IO server initialize karna
// pingInterval ane pingTimeout hotspot ane localtunnel par connection jivant rakhva mate che
const io = new Server(server, {
  cors: { origin: true, credentials: true },
  pingTimeout: 25000,
  pingInterval: 15000,
  connectTimeout: 30000,
  perMessageDeflate: false,
  httpCompression: false,
  maxHttpBufferSize: 1e7,
});

const PORT = process.env.PORT || 3000;

const multer = require('multer');
const fs = require('fs');
const crypto = require('crypto');

// Uploads folder ensure karna
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// chat ma kayi kayi file extensions ane MIME types allow karva te nu list
const allowedFileTypes = {
  '.aac': ['audio/aac', 'audio/x-aac', 'audio/mp4'],
  '.csv': ['text/csv', 'application/vnd.ms-excel', 'text/plain'],
  '.doc': ['application/msword'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.gif': ['image/gif'],
  '.jpeg': ['image/jpeg', 'image/pjpeg'],
  '.jpg': ['image/jpeg', 'image/pjpeg'],
  '.m4a': ['audio/mp4', 'audio/x-m4a', 'audio/m4a', 'audio/mpeg'],
  '.mp3': ['audio/mpeg', 'audio/mp3', 'audio/x-mpeg'],
  '.mp4': ['audio/mp4', 'video/mp4'],
  '.ogg': ['audio/ogg', 'application/ogg', 'video/ogg'],
  '.pdf': ['application/pdf'],
  '.png': ['image/png'],
  '.ppt': ['application/vnd.ms-powerpoint'],
  '.pptx': ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  '.txt': ['text/plain'],
  '.wav': ['audio/wav', 'audio/wave', 'audio/x-wav', 'audio/vnd.wave'],
  '.webm': ['audio/webm', 'video/webm'],
  '.webp': ['image/webp'],
  '.xls': ['application/vnd.ms-excel'],
  '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
};

// Multer Storage Configuration
// file ane voice note server par upload karva mate multer use karyu che, ane random naam thi save thay che
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`);
  }
});

// Accept common document and raster image formats, but not active content such as HTML or SVG.
// 10 MB sudhi ni safe file j upload thava de che, nakli extension vali file roki de che
const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const mimeType = String(file.mimetype || '').toLowerCase().split(';')[0].trim();
    const allowedMimeTypes = allowedFileTypes[extension];
    if (!allowedMimeTypes || !allowedMimeTypes.includes(mimeType)) {
      const error = new Error('Unsupported file type. Use a supported image, audio, or document format.');
      error.code = 'LIMIT_UNEXPECTED_FILE_TYPE';
      return cb(error);
    }
    return cb(null, true);
  },
});

// file na andar na pehla bytes (magic number) check kare che ke file sachi che ke khoti
async function hasValidFileSignature(file) {
  const extension = path.extname(file.originalname).toLowerCase();
  const handle = await fs.promises.open(file.path, 'r');
  const header = Buffer.alloc(512);
  let bytesRead;
  try {
    ({ bytesRead } = await handle.read(header, 0, header.length, 0));
  } finally {
    await handle.close();
  }

  if (extension === '.png') return header.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
  if (extension === '.jpg' || extension === '.jpeg') return header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  if (extension === '.gif') return ['GIF87a', 'GIF89a'].includes(header.toString('ascii', 0, 6));
  if (extension === '.webp') return header.toString('ascii', 0, 4) === 'RIFF' && header.toString('ascii', 8, 12) === 'WEBP';
  if (extension === '.webm') return bytesRead >= 4 && header.subarray(0, 4).equals(Buffer.from('1a45dfa3', 'hex'));
  if (extension === '.ogg') return bytesRead >= 4 && header.toString('ascii', 0, 4) === 'OggS';
  if (extension === '.wav') return bytesRead >= 12 && header.toString('ascii', 0, 4) === 'RIFF' && header.toString('ascii', 8, 12) === 'WAVE';
  if (extension === '.mp4' || extension === '.m4a') return bytesRead >= 8 && header.toString('ascii', 4, 8) === 'ftyp';
  if (extension === '.mp3') {
    return (bytesRead >= 3 && header.toString('ascii', 0, 3) === 'ID3') ||
           (bytesRead >= 2 && header[0] === 0xff && (header[1] & 0xe0) === 0xe0);
  }
  if (extension === '.aac') {
    return (bytesRead >= 2 && header[0] === 0xff && (header[1] & 0xf0) === 0xf0) ||
           (bytesRead >= 3 && header.toString('ascii', 0, 3) === 'ID3') ||
           (bytesRead >= 8 && header.toString('ascii', 4, 8) === 'ftyp');
  }
  if (extension === '.pdf') return header.toString('ascii', 0, 5) === '%PDF-';
  if (['.doc', '.ppt', '.xls'].includes(extension)) {
    return header.subarray(0, 8).equals(Buffer.from('d0cf11e0a1b11ae1', 'hex'));
  }
  if (['.docx', '.pptx', '.xlsx'].includes(extension)) {
    return header[0] === 0x50 && header[1] === 0x4b && header[2] === 0x03 && header[3] === 0x04;
  }
  if (extension === '.txt' || extension === '.csv') {
    const actualHeader = header.subarray(0, bytesRead);
    const textHeader = actualHeader.toString('utf8').replace(/^\uFEFF/, '').trimStart().toLowerCase();
    return !/^<(?:!doctype\s+html|html|script|svg|\?xml)\b/.test(textHeader) && !actualHeader.includes(0);
  }
  return false;
}

// Lightweight gzip compression for text/JSON/JS/CSS over mobile hotspot & localtunnel
// check kare che ke response text, JS, ke JSON che ke nahi jethi gzip compress kari sakay
function shouldCompressContentType(contentType) {
  if (!contentType) return false;
  const ct = String(contentType).toLowerCase();
  return ct.includes('text/') || ct.includes('application/javascript') || ct.includes('application/json');
}

// hotspot ane localtunnel par page fast khule te mate HTML/CSS/JS/JSON ne gzip thi nano kare che
app.use((req, res, next) => {
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (
    req.method === 'HEAD' ||
    !acceptEncoding.includes('gzip') ||
    req.path.startsWith('/uploads') ||
    req.path.startsWith('/socket.io') ||
    req.headers.range
  ) {
    return next();
  }

  let gzipStream = null;
  let compressionDecided = false;
  const origWrite = res.write.bind(res);
  const origEnd = res.end.bind(res);

  function initCompressionIfNeeded(firstChunkLength) {
    if (compressionDecided) return;
    compressionDecided = true;

    const status = res.statusCode;
    if (status === 204 || status === 304 || res.getHeader('Content-Encoding')) {
      return;
    }

    const contentType = res.getHeader('Content-Type');
    const contentLength = Number(res.getHeader('Content-Length'));
    const estimatedLen = Number.isFinite(contentLength) && contentLength > 0 ? contentLength : firstChunkLength;
    if (!shouldCompressContentType(contentType) || estimatedLen < 1024) {
      return;
    }

    res.removeHeader('Content-Length');
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Vary', 'Accept-Encoding');

    gzipStream = zlib.createGzip({ level: 6 });
    gzipStream.on('data', (compressedChunk) => origWrite(compressedChunk));
    gzipStream.on('drain', () => res.emit('drain'));
    gzipStream.on('end', () => origEnd());
    gzipStream.on('error', () => {
      if (!res.writableEnded) origEnd();
    });
    res.on('close', () => {
      if (gzipStream && !gzipStream.destroyed) gzipStream.destroy();
    });
  }

  res.write = function (chunk, encoding, callback) {
    const chunkLen = chunk ? Buffer.byteLength(chunk, typeof encoding === 'string' ? encoding : undefined) : 0;
    initCompressionIfNeeded(chunkLen);
    if (gzipStream) {
      return gzipStream.write(chunk, encoding, callback);
    }
    return origWrite(chunk, encoding, callback);
  };

  res.end = function (chunk, encoding, callback) {
    const chunkLen = chunk ? Buffer.byteLength(chunk, typeof encoding === 'string' ? encoding : undefined) : 0;
    initCompressionIfNeeded(chunkLen);
    if (gzipStream) {
      if (typeof chunk === 'function') {
        callback = chunk;
        chunk = null;
      } else if (typeof encoding === 'function') {
        callback = encoding;
        encoding = undefined;
      }
      if (typeof callback === 'function') {
        gzipStream.once('end', callback);
      }
      return gzipStream.end(chunk, encoding);
    }
    return origEnd(chunk, encoding, callback);
  };

  return next();
});

// Body parser: JSON data handle karne ke liye
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// login karelo user j uploads folder mathi file, photo ke audio download kari sake che
app.use('/uploads', authenticateToken, express.static(uploadDir, {
  maxAge: '1h',
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=3600, immutable');
  },
}));

// Client folder static serve karna
app.use(express.static(path.join(__dirname, '../client'), {
  etag: true,
  lastModified: true,
  maxAge: 0,
}));

// Auth routes (/api/auth/register, /api/auth/login, /api/auth/logout)
app.use('/api/auth', authRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    message: 'Server is running',
    timestamp: new Date().toISOString(),
  });
});

// 1. All Users API (Group creation ke liye)
// badha registered users nu list ane emno last message time mokle che
app.get('/api/users', authenticateToken, async (req, res) => {
  try {
    const currentUserId = Number(req.user.id);
    const rows = await all(
      `SELECT
        u.id,
        u.username,
        u.email,
        (
          SELECT MAX(m.created_at)
          FROM messages m
          WHERE (m.sender_id = u.id AND m.receiver_id = ?)
             OR (m.sender_id = ? AND m.receiver_id = u.id)
        ) AS last_message_time
       FROM users u`,
      [currentUserId, currentUserId]
    );
    res.json(rows || []);
  } catch (err) {
    console.error('[API Error] Users fetch failed:', err.message);
    res.status(500).json({ error: 'Database error fetching users' });
  }
});

// 1b. Search Users API (Add Contact modal ke liye)
// username ke email thi navo friend search karva mate aa API che
app.get('/api/users/search', authenticateToken, async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const currentUserId = Number(req.user.id);
  if (!q) {
    return res.json([]);
  }

  const pattern = `%${q}%`;
  try {
    const rows = await all(
      `SELECT
        u.id,
        u.username,
        u.email,
        EXISTS(
          SELECT 1 FROM contacts c
          WHERE c.user_id = ? AND c.contact_id = u.id
        ) AS is_contact
       FROM users u
       WHERE u.id != ? AND (u.username LIKE ? OR u.email LIKE ?)
       ORDER BY u.username ASC
       LIMIT 20`,
      [currentUserId, currentUserId, pattern, pattern]
    );
    res.json(rows || []);
  } catch (err) {
    console.error('[API Error] User search failed:', err.message);
    res.status(500).json({ error: 'Database error searching users' });
  }
});

// 1c. Contacts List API (Sidebar ke liye - sirf added contacts)
// login user na sidebar ma add karela contacts lavva mate
app.get('/api/contacts/:userId', authenticateToken, async (req, res) => {
  const requestedUserId = Number(req.params.userId);
  const currentUserId = Number(req.user.id);

  if (requestedUserId !== currentUserId) {
    return res.status(403).json({ error: 'You can only view your own contacts.' });
  }

  try {
    const rows = await all(
      `SELECT
        u.id,
        u.username,
        u.email,
        (
          SELECT MAX(m.created_at)
          FROM messages m
          WHERE (m.sender_id = u.id AND m.receiver_id = ?)
             OR (m.sender_id = ? AND m.receiver_id = u.id)
        ) AS last_message_time
       FROM contacts c
       JOIN users u ON c.contact_id = u.id
       WHERE c.user_id = ?`,
      [currentUserId, currentUserId, currentUserId]
    );
    res.json(rows || []);
  } catch (err) {
    console.error('[API Error] Contacts fetch failed:', err.message);
    res.status(500).json({ error: 'Database error fetching contacts' });
  }
});

// 1d. Add Contact API
// user na contact list ma navo friend add karva mate aa route che
app.post('/api/contacts', authenticateToken, async (req, res) => {
  const currentUserId = Number(req.user.id);
  const body = req.body || {};
  const contactId = Number(body.contactId !== undefined ? body.contactId : body.contact_id);

  if (!Number.isSafeInteger(contactId) || contactId < 1) {
    return res.status(400).json({ error: 'Invalid contact ID.' });
  }
  if (contactId === currentUserId) {
    return res.status(400).json({ error: 'You cannot add yourself as a contact.' });
  }

  try {
    const targetUser = await get('SELECT id, username, email FROM users WHERE id = ?', [contactId]);
    if (!targetUser) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const existing = await get(
      'SELECT id FROM contacts WHERE user_id = ? AND contact_id = ?',
      [currentUserId, contactId]
    );
    if (existing) {
      return res.status(409).json({ error: 'Contact already added.' });
    }

    await run('INSERT INTO contacts (user_id, contact_id) VALUES (?, ?)', [currentUserId, contactId]);
    const lastMsg = await get(
      `SELECT MAX(created_at) AS last_message_time
       FROM messages
       WHERE (sender_id = ? AND receiver_id = ?)
          OR (sender_id = ? AND receiver_id = ?)`,
      [currentUserId, contactId, contactId, currentUserId]
    );

    res.status(201).json({
      message: 'Contact added',
      contact: {
        id: targetUser.id,
        username: targetUser.username,
        email: targetUser.email,
        last_message_time: lastMsg ? lastMsg.last_message_time : null,
      },
    });
  } catch (err) {
    console.error('[API Error] Add contact failed:', err.message);
    res.status(500).json({ error: 'Database error adding contact' });
  }
});

// 1e. Remove Contact API
// sidebar mathi koi contact ne delete karva mate aa route che
app.delete('/api/contacts/:userId/:contactId', authenticateToken, async (req, res) => {
  const userId = Number(req.params.userId);
  const contactId = Number(req.params.contactId);
  const currentUserId = Number(req.user.id);

  if (userId !== currentUserId) {
    return res.status(403).json({ error: 'You can only remove your own contacts.' });
  }
  if (!Number.isSafeInteger(contactId) || contactId < 1) {
    return res.status(400).json({ error: 'Invalid contact ID.' });
  }

  try {
    await run('DELETE FROM contacts WHERE user_id = ? AND contact_id = ?', [currentUserId, contactId]);
    res.json({ message: 'Contact removed' });
  } catch (err) {
    console.error('[API Error] Remove contact failed:', err.message);
    res.status(500).json({ error: 'Database error removing contact' });
  }
});

// 1f. E2EE Public Key Upload & Fetch APIs
// user ni E2EE public key database ma save kari bijao ne notify kare che
app.post('/api/users/public-key', authenticateToken, async (req, res) => {
  const currentUserId = Number(req.user.id);
  const { userId, publicKey } = req.body || {};

  if (userId !== undefined && Number(userId) !== currentUserId) {
    return res.status(403).json({ error: 'You can only update your own public key.' });
  }
  const keyStr = typeof publicKey === 'string' ? publicKey.trim() : '';
  if (!keyStr || keyStr.length > 4096) {
    return res.status(400).json({ error: 'Invalid public key.' });
  }

  try {
    const parsed = JSON.parse(keyStr);
    if (!parsed || parsed.kty !== 'EC') {
      return res.status(400).json({ error: 'Public key must be a valid EC JWK.' });
    }
    await run('UPDATE users SET public_key = ? WHERE id = ?', [keyStr, currentUserId]);
    io.emit('user_public_key_updated', { userId: currentUserId });
    res.json({ message: 'Public key saved', userId: currentUserId });
  } catch (err) {
    console.error('[E2EE Error] Save public key failed:', err.message);
    res.status(400).json({ error: 'Invalid public key format.' });
  }
});

// same vala user ni public key lavva mate aa route che jethi shared secret key bani sake
app.get('/api/users/:userId/public-key', authenticateToken, async (req, res) => {
  const targetUserId = Number(req.params.userId);
  if (!Number.isSafeInteger(targetUserId) || targetUserId < 1) {
    return res.status(400).json({ error: 'Invalid user ID.' });
  }

  try {
    const row = await get('SELECT id, public_key FROM users WHERE id = ?', [targetUserId]);
    if (!row) {
      return res.status(404).json({ error: 'User not found.' });
    }
    res.json({ userId: row.id, publicKey: row.public_key || null });
  } catch (err) {
    console.error('[E2EE Error] Fetch public key failed:', err.message);
    res.status(500).json({ error: 'Database error fetching public key.' });
  }
});

// 2. Chat History API (Do users ke purane messages lana)
// be users vacche ni 1-to-1 chat history database mathi order ma lavva mate
app.get('/api/messages/:userId1/:userId2', authenticateToken, async (req, res) => {
  const firstUserId = Number(req.params.userId1);
  const secondUserId = Number(req.params.userId2);
  const authenticatedUserId = Number(req.user.id);
  let otherUserId;

  if (firstUserId === authenticatedUserId) {
    otherUserId = secondUserId;
  } else if (secondUserId === authenticatedUserId) {
    otherUserId = firstUserId;
  } else {
    return res.status(403).json({ error: 'You can only view your own conversations.' });
  }
  if (!Number.isSafeInteger(otherUserId) || otherUserId < 1) {
    return res.status(400).json({ error: 'Invalid user ID.' });
  }
  
  const query = `
    SELECT * FROM messages 
    WHERE (sender_id = ? AND receiver_id = ?) 
       OR (sender_id = ? AND receiver_id = ?)
    ORDER BY created_at ASC, id ASC
  `;

  try {
    const rows = await all(query, [authenticatedUserId, otherUserId, otherUserId, authenticatedUserId]);
    res.json(rows || []);
  } catch (err) {
    console.error('[API Error] Messages fetch failed:', err.message);
    res.status(500).json({ error: 'Database error fetching messages' });
  }
});

// 2b. Clear / Delete Entire 1-to-1 Chat API
// be users vacche ni aakhi chat delete kari banne na screen par clear kare che
app.delete('/api/messages/:userId/:otherUserId', authenticateToken, async (req, res) => {
  const userId = Number(req.params.userId);
  const otherUserId = Number(req.params.otherUserId);
  const authenticatedUserId = Number(req.user.id);

  if (userId !== authenticatedUserId) {
    return res.status(403).json({ error: 'You can only clear your own conversations.' });
  }
  if (!Number.isSafeInteger(otherUserId) || otherUserId < 1) {
    return res.status(400).json({ error: 'Invalid recipient user ID.' });
  }

  try {
    const result = await run(
      `DELETE FROM messages
       WHERE (sender_id = ? AND receiver_id = ?)
          OR (sender_id = ? AND receiver_id = ?)`,
      [authenticatedUserId, otherUserId, otherUserId, authenticatedUserId]
    );
    emitToUser(authenticatedUserId, 'chat_cleared', { peerUserId: otherUserId });
    emitToUser(otherUserId, 'chat_cleared', { peerUserId: authenticatedUserId });
    res.json({ message: 'Chat cleared', deletedCount: result.changes });
  } catch (err) {
    console.error('[API Error] Clear chat failed:', err.message);
    res.status(500).json({ error: 'Database error clearing chat' });
  }
});

// 3. Group Create API
// navo group banavi selected members ne add kare che ane emna sidebar ma turant dekhade che
app.post('/api/groups', authenticateToken, async (req, res) => {
  const { name, member_ids } = req.body || {};
  const createdBy = req.user.id;
  const groupName = typeof name === 'string' ? name.trim() : '';
  if (!groupName || groupName.length > 60) {
    return res.status(400).json({ error: 'Group name must be between 1 and 60 characters.' });
  }

  try {
    const groupResult = await run('INSERT INTO groups (name, created_by) VALUES (?, ?)', [groupName, createdBy]);
    const groupId = groupResult.lastID;
    const createdAt = new Date().toISOString();

    // Creator ko group member banana
    await run('INSERT INTO group_members (group_id, user_id) VALUES (?, ?)', [groupId, createdBy]);
    joinUserSocketsToGroup(createdBy, groupId);

    const addedMembers = [];
    // Baaki selected members ko add karna
    if (Array.isArray(member_ids)) {
      for (const mId of member_ids) {
        const memberId = Number(mId);
        if (!Number.isSafeInteger(memberId) || memberId < 1 || memberId === Number(createdBy)) continue;
        const member = await get('SELECT id FROM users WHERE id = ?', [memberId]);
        if (member) {
          const ins = await run('INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)', [groupId, memberId]);
          if (ins.changes > 0) addedMembers.push(memberId);
        }
      }
    }

    const groupPayload = {
      id: groupId,
      name: groupName,
      created_by: Number(createdBy),
      created_at: createdAt,
      last_message_time: null,
    };
    addedMembers.forEach((memberId) => {
      joinUserSocketsToGroup(memberId, groupId);
      emitToUser(memberId, 'group_added', { group: groupPayload });
    });

    res.status(201).json({ message: 'Group created', groupId, name: groupName, group: groupPayload });
  } catch (err) {
    console.error('[Group Error]:', err.message);
    res.status(500).json({ error: 'Group creation failed' });
  }
});

    // File Upload Endpoint
    // upload thayeli file ni signature check kari safe hoy to eno URL frontend ne aape che
    app.post('/api/upload', authenticateToken, upload.single('file'), async (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Koi file upload nahi hui' });
  }

      try {
        if (!(await hasValidFileSignature(req.file))) {
          await fs.promises.unlink(req.file.path);
          return res.status(400).json({ error: 'File content does not match its file type.' });
        }
      } catch (err) {
        await fs.promises.unlink(req.file.path).catch(() => {});
        return next(err);
      }

  const fileUrl = `/uploads/${req.file.filename}`;
  res.json({
    message: 'File upload ho gayi',
    fileUrl: fileUrl,
    fileName: req.file.originalname,
    fileSize: req.file.size,
    fileType: req.file.mimetype
  });
}); 

// upload size limit, khoti file type ke kharab JSON body na errors JSON format ma handle kare che
app.use((err, req, res, next) => {
  if (!err) return next();
  if (err instanceof multer.MulterError || err.code === 'LIMIT_UNEXPECTED_FILE_TYPE') {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ error: err.message || 'File upload failed.' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }
  console.error('[Express Error]:', err.message);
  return res.status(500).json({ error: 'Internal server error.' });
});


// 4. User ke groups fetch karna
// login user je je group ma member hoy te badha groups lavva mate
app.get('/api/users/:userId/groups', authenticateToken, async (req, res) => {
  try {
    const query = `
      SELECT
        g.id,
        g.name,
        g.created_by,
        g.created_at,
        (
          SELECT MAX(gm2.created_at)
          FROM group_messages gm2
          WHERE gm2.group_id = g.id
        ) AS last_message_time
      FROM groups g
      JOIN group_members gm ON g.id = gm.group_id
      WHERE gm.user_id = ?
    `;
    const groups = await all(query, [req.user.id]);
    res.json(groups || []);
  } catch (err) {
    res.status(500).json({ error: 'Groups load failed' });
  }
});

// 5. Group chat history fetch karna
// group ma jodayela member mate juna group messages lavva mate
app.get('/api/groups/:groupId/messages', authenticateToken, async (req, res) => {
  const groupId = Number(req.params.groupId);
  if (!Number.isSafeInteger(groupId) || groupId < 1) {
    return res.status(400).json({ error: 'Invalid group ID.' });
  }
  try {
    const membership = await get(
      'SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, req.user.id]
    );
    if (!membership) {
      return res.status(403).json({ error: 'You are not a member of this group.' });
    }

    const query = `
      SELECT gm.id, gm.group_id, gm.sender_id, gm.message, gm.transcript, gm.status, gm.is_edited, gm.is_deleted, gm.created_at, u.username as sender_name
      FROM group_messages gm
      JOIN users u ON gm.sender_id = u.id
      WHERE gm.group_id = ?
      ORDER BY gm.created_at ASC, gm.id ASC
    `;
    const messages = await all(query, [groupId]);
    res.json(messages || []);
  } catch (err) {
    res.status(500).json({ error: 'Group messages load failed' });
  }
});

// 5b. Group members list fetch karna
// group na badha members ane admin ni mahiti mokalva mate
app.get('/api/groups/:groupId/members', authenticateToken, async (req, res) => {
  const groupId = Number(req.params.groupId);
  const currentUserId = Number(req.user.id);
  if (!Number.isSafeInteger(groupId) || groupId < 1) {
    return res.status(400).json({ error: 'Invalid group ID.' });
  }

  try {
    const membership = await get(
      'SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, currentUserId]
    );
    if (!membership) {
      return res.status(403).json({ error: 'You are not a member of this group.' });
    }

    const group = await get('SELECT id, name, created_by FROM groups WHERE id = ?', [groupId]);
    if (!group) {
      return res.status(404).json({ error: 'Group not found.' });
    }

    const members = await all(
      `SELECT u.id, u.username, u.email
       FROM group_members gm
       JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = ?
       ORDER BY (u.id = ?) DESC, u.username ASC`,
      [groupId, group.created_by]
    );
    res.json({ group, members });
  } catch (err) {
    console.error('[Group Error] Members load failed:', err.message);
    res.status(500).json({ error: 'Failed to load group members' });
  }
});

// 5c. Admin: Add member to existing group
// group admin biji koi vyakti ne group ma add kari sake te mate
app.post('/api/groups/:groupId/members', authenticateToken, async (req, res) => {
  const groupId = Number(req.params.groupId);
  const targetUserId = Number(req.body && req.body.user_id);
  const currentUserId = Number(req.user.id);

  if (!Number.isSafeInteger(groupId) || groupId < 1 || !Number.isSafeInteger(targetUserId) || targetUserId < 1) {
    return res.status(400).json({ error: 'Invalid group or user ID.' });
  }

  try {
    const group = await get('SELECT id, name, created_by, created_at FROM groups WHERE id = ?', [groupId]);
    if (!group) {
      return res.status(404).json({ error: 'Group not found.' });
    }
    if (Number(group.created_by) !== currentUserId) {
      return res.status(403).json({ error: 'Only the group admin can add members.' });
    }

    const targetUser = await get('SELECT id, username, email FROM users WHERE id = ?', [targetUserId]);
    if (!targetUser) {
      return res.status(404).json({ error: 'User not found.' });
    }

    await run('INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)', [groupId, targetUserId]);
    joinUserSocketsToGroup(targetUserId, groupId);

    const lastMsg = await get(
      'SELECT MAX(created_at) AS last_message_time FROM group_messages WHERE group_id = ?',
      [groupId]
    );
    emitToUser(targetUserId, 'group_added', {
      group: {
        id: group.id,
        name: group.name,
        created_by: group.created_by,
        created_at: group.created_at,
        last_message_time: lastMsg ? lastMsg.last_message_time : null,
      },
    });

    res.status(201).json({ message: 'Member added', member: targetUser });
  } catch (err) {
    console.error('[Group Error] Add member failed:', err.message);
    res.status(500).json({ error: 'Failed to add member' });
  }
});

// 6. Leave Group / Admin Remove Member API
// member pote group chhode athva admin koi member ne group mathi remove kare te mate
app.delete('/api/groups/:groupId/members/:userId', authenticateToken, async (req, res) => {
  const groupId = Number(req.params.groupId);
  const targetUserId = Number(req.params.userId);
  const currentUserId = Number(req.user.id);

  if (!Number.isSafeInteger(groupId) || groupId < 1 || !Number.isSafeInteger(targetUserId) || targetUserId < 1) {
    return res.status(400).json({ error: 'Invalid group or user ID.' });
  }

  try {
    const group = await get('SELECT id, created_by FROM groups WHERE id = ?', [groupId]);
    if (!group) {
      return res.status(404).json({ error: 'Group not found.' });
    }

    const isSelfLeave = targetUserId === currentUserId;
    const isAdminRemove = Number(group.created_by) === currentUserId && targetUserId !== currentUserId;
    if (!isSelfLeave && !isAdminRemove) {
      return res.status(403).json({ error: 'Only the group admin can remove other members.' });
    }

    const result = await run(
      'DELETE FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, targetUserId]
    );
    if (result.changes === 0) {
      return res.status(404).json({ error: 'User is not a member of this group.' });
    }

    if (isAdminRemove) {
      const targetSockets = onlineUsers.get(targetUserId);
      if (targetSockets) {
        for (const sid of targetSockets) {
          const s = io.sockets.sockets.get(sid);
          if (s) s.leave(`group_${groupId}`);
        }
      }
      emitToUser(targetUserId, 'group_removed', { groupId });
    }

    res.json({ message: isSelfLeave ? 'Left group successfully' : 'Member removed', groupId, userId: targetUserId });
  } catch (err) {
    console.error('[Group Error] Remove/leave group failed:', err.message);
    res.status(500).json({ error: 'Failed to update group membership' });
  }
});

// 7. Translation API (English, Hindi, Gujarati) with lightweight in-memory cache
// ek j text varamvar translate na karvo pade te mate memory cache rakhyo che
const translationCache = new Map();
const MAX_TRANSLATION_CACHE = 200;

// text athva voice transcript ne English, Hindi ke Gujarati ma translate karva mate API
app.post('/api/translate', authenticateToken, async (req, res) => {
  const { text, targetLang } = req.body || {};
  const cleanText = typeof text === 'string' ? text.trim() : '';
  const allowedLangs = new Set(['en', 'hi', 'gu']);

  if (!cleanText || cleanText.length > 5000) {
    return res.status(400).json({ error: 'Text to translate must be between 1 and 5000 characters.' });
  }
  if (!allowedLangs.has(targetLang)) {
    return res.status(400).json({ error: 'Unsupported target language. Use en, hi, or gu.' });
  }

  const cacheKey = `${targetLang}:${cleanText}`;
  if (translationCache.has(cacheKey)) {
    return res.json({ translatedText: translationCache.get(cacheKey), targetLang, cached: true });
  }

  try {
    let translatedText = '';

    // Primary: clients5.google.com (avoids gtx 429 rate limits)
    const primaryController = new AbortController();
    const primaryTimer = setTimeout(() => primaryController.abort(), 3500);
    try {
      const primaryUrl = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=${encodeURIComponent(targetLang)}&q=${encodeURIComponent(cleanText)}`;
      const primaryRes = await fetch(primaryUrl, { signal: primaryController.signal });
      if (primaryRes.ok) {
        const primaryData = await primaryRes.json();
        if (Array.isArray(primaryData)) {
          if (typeof primaryData[0] === 'string') {
            translatedText = primaryData[0];
          } else if (Array.isArray(primaryData[0])) {
            translatedText = primaryData
              .map((item) => (Array.isArray(item) ? item[0] : ''))
              .join('');
          }
        }
      }
    } catch (primaryErr) {
      console.warn('[Translate Primary Warn]:', primaryErr.message);
    } finally {
      clearTimeout(primaryTimer);
    }

    // Fallback: translate.googleapis.com
    if (!translatedText) {
      const fallbackController = new AbortController();
      const fallbackTimer = setTimeout(() => fallbackController.abort(), 3500);
      try {
        const fallbackUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(cleanText)}`;
        const fallbackRes = await fetch(fallbackUrl, { signal: fallbackController.signal });
        if (!fallbackRes.ok) {
          throw new Error(`Translation service returned ${fallbackRes.status}`);
        }
        const fallbackData = await fallbackRes.json();
        translatedText = Array.isArray(fallbackData) && Array.isArray(fallbackData[0])
          ? fallbackData[0].map((segment) => (Array.isArray(segment) ? segment[0] : '')).join('')
          : '';
      } finally {
        clearTimeout(fallbackTimer);
      }
    }

    if (!translatedText) {
      throw new Error('Empty translation response.');
    }

    if (translationCache.size >= MAX_TRANSLATION_CACHE) {
      const oldestKey = translationCache.keys().next().value;
      translationCache.delete(oldestKey);
    }
    translationCache.set(cacheKey, translatedText);

    res.json({ translatedText, targetLang });
  } catch (err) {
    console.error('[Translate Error]:', err.message);
    res.status(502).json({ error: 'Translation failed. Check your internet connection and try again.' });
  }
});

// ==========================================
// REAL-TIME SOCKET.IO LOGIC
// ==========================================
// Socket.IO connection thaye te pehla browser cookie mathi user ni olakh verify kariye chiye
io.use(async (socket, next) => {
  const token = getTokenFromCookieHeader(socket.handshake.headers.cookie);
  const verification = await verifyTokenString(token);
  if (!verification.valid) {
    return next(new Error('Authentication required.'));
  }

  socket.data.user = verification.user;
  socket.data.sessionToken = token;
  return next();
});

const onlineUsers = new Map(); // userId -> Set of socketIds for tabs/devices
const activeCalls = new Map(); // socketId -> peerUserId

// badha connected users ne hal kon online che enu list mokle che
function emitOnlineUsers() {
  io.emit('online_users_list', Array.from(onlineUsers.keys()));
}

// koi ek specific user na badha khullela tabs/devices par socket event mokle che
function emitToUser(userId, eventName, payload) {
  const userSockets = onlineUsers.get(Number(userId));
  if (userSockets && userSockets.size) {
    io.to(Array.from(userSockets)).emit(eventName, payload);
  }
}

// user na online sockets ne group na room ma add kare che jethi live group message male
function joinUserSocketsToGroup(userId, groupId) {
  const userSockets = onlineUsers.get(Number(userId));
  if (!userSockets) return;
  for (const sid of userSockets) {
    const s = io.sockets.sockets.get(sid);
    if (s) s.join(`group_${groupId}`);
  }
}

// socket event na acknowledgement callback ma jawab mokalva mate helper
function sendAck(ack, payload) {
  if (typeof ack === 'function') {
    ack(payload);
  }
}

// user offline hato tyare aavela messages ne have online thata delivered mark kare che
async function markPendingMessagesDelivered(userId) {
  try {
    const pendingSenders = await all(
      "SELECT DISTINCT sender_id FROM messages WHERE receiver_id = ? AND status = 'sent'",
      [userId]
    );
    if (!pendingSenders.length) return;

    await run(
      "UPDATE messages SET status = 'delivered' WHERE receiver_id = ? AND status = 'sent'",
      [userId]
    );

    pendingSenders.forEach(({ sender_id }) => {
      emitToUser(sender_id, 'messages_delivered', { receiver_id: userId });
    });

    const pendingGroupRows = await all(
      `SELECT DISTINCT gm.group_id
       FROM group_messages gm
       JOIN group_members mem ON gm.group_id = mem.group_id
       WHERE mem.user_id = ? AND gm.sender_id != ? AND gm.status = 'sent'`,
      [userId, userId]
    );
    if (pendingGroupRows.length > 0) {
      await run(
        `UPDATE group_messages
         SET status = 'delivered'
         WHERE sender_id != ? AND status = 'sent'
           AND group_id IN (SELECT group_id FROM group_members WHERE user_id = ?)`,
        [userId, userId]
      );
      pendingGroupRows.forEach(({ group_id }) => {
        io.to(`group_${group_id}`).emit('group_messages_delivered', { group_id });
      });
    }
  } catch (err) {
    console.error('[Socket Error] Failed to mark pending messages delivered:', err.message);
  }
}

// user socket thi connect thaye etle ene online list ane eni badhi groups ma join kare che
async function registerSocket(socket) {
  const userId = Number(socket.data.user.id);
  let userSockets = onlineUsers.get(userId);
  const wasOffline = !userSockets;
  if (!userSockets) {
    userSockets = new Set();
    onlineUsers.set(userId, userSockets);
  }
  userSockets.add(socket.id);

  // Auto-join all group rooms this user belongs to so group messages arrive immediately
  try {
    const groups = await all('SELECT group_id FROM group_members WHERE user_id = ?', [userId]);
    for (const row of groups) {
      socket.join(`group_${row.group_id}`);
    }
  } catch (err) {
    console.error('[Socket Error] Auto-join groups failed:', err.message);
  }

  if (wasOffline) {
    console.log(`[Socket] User ${userId} Online hai`);
    emitOnlineUsers();
    markPendingMessagesDelivered(userId);
  } else {
    socket.emit('online_users_list', Array.from(onlineUsers.keys()));
  }
}

// dar socket event pehla check kare che ke user no login session haju valid che ke expire thai gayo
async function verifySocketSession(socket) {
  const verification = await verifyTokenString(socket.data.sessionToken);
  if (verification.valid) return true;

  socket.emit('session_expired', { message: 'Your session expired. Please log in again.' });
  socket.disconnect(true);
  return false;
}

// jyare koi client Socket.IO thi server sathe connect thaye tyare aa badha events chalu thay che
io.on('connection', (socket) => {
  console.log('[Socket] Authenticated client connected, ID:', socket.id);
  registerSocket(socket);

  // Keep the existing event for old clients, but bind identity to the cookie session.
  socket.on('register_user', async () => {
    if (await verifySocketSession(socket)) registerSocket(socket);
  });

  // 1-to-1 private message database ma save kari samne vala user ne real-time mokle che
  socket.on('send_private_message', async (payload, ack) => {
    if (!(await verifySocketSession(socket))) return sendAck(ack, { ok: false, error: 'Session expired.' });
    const data = payload && typeof payload === 'object' ? payload : {};
    const senderId = Number(socket.data.user.id);
    const receiverId = Number(data.receiver_id);
    const isEncrypted = Boolean(data.isEncrypted && typeof data.iv === 'string' && data.iv.trim());
    const ivValue = isEncrypted ? data.iv.trim().slice(0, 255) : null;
    const rawMessage = typeof data.content === 'string' ? data.content : data.message;
    const message = typeof rawMessage === 'string' ? rawMessage.trim() : '';
    const transcript = typeof data.transcript === 'string' && data.transcript.trim()
      ? data.transcript.trim().slice(0, 5000)
      : null;

    if (!Number.isSafeInteger(receiverId) || receiverId < 1 || !message || message.length > 10000) {
      const errMsg = 'Invalid message or recipient.';
      socket.emit('message_error', { error: errMsg });
      return sendAck(ack, { ok: false, error: errMsg });
    }

    try {
      const receiver = await get('SELECT id FROM users WHERE id = ?', [receiverId]);
      if (!receiver) {
        const errMsg = 'Recipient not found.';
        socket.emit('message_error', { error: errMsg });
        return sendAck(ack, { ok: false, error: errMsg });
      }

      const recipientSockets = onlineUsers.get(receiverId);
      const isRecipientOnline = Boolean(recipientSockets && recipientSockets.size);
      const initialStatus = isRecipientOnline ? 'delivered' : 'sent';

      const result = await run(
        'INSERT INTO messages (sender_id, receiver_id, message, status, transcript, is_encrypted, iv) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [senderId, receiverId, message, initialStatus, transcript, isEncrypted ? 1 : 0, ivValue]
      );

      // Ensure sender is in receiver's contacts so incoming messages are never lost
      await run('INSERT OR IGNORE INTO contacts (user_id, contact_id) VALUES (?, ?)', [receiverId, senderId]);

      const savedMessage = {
        id: result.lastID,
        sender_id: senderId,
        sender_name: socket.data.user.username,
        receiver_id: receiverId,
        message,
        transcript,
        is_encrypted: isEncrypted ? 1 : 0,
        iv: ivValue,
        status: initialStatus,
        is_edited: 0,
        is_deleted: 0,
        created_at: new Date().toISOString(),
      };

      if (isRecipientOnline) {
        io.to(Array.from(recipientSockets)).emit('receive_private_message', savedMessage);
      }
      socket.emit('message_sent_confirm', savedMessage);
      sendAck(ack, { ok: true, message: savedMessage });
    } catch (err) {
      console.error('[Socket Error] Message save failed:', err.message);
      const errMsg = 'Message could not be sent.';
      socket.emit('message_error', { error: errMsg });
      sendAck(ack, { ok: false, error: errMsg });
    }
  });

  // user chat khole tyare badha unread messages ne read (blue tick) mark kari sender ne batave che
  socket.on('mark_messages_read', async (payload) => {
    if (!(await verifySocketSession(socket))) return;
    const data = payload && typeof payload === 'object' ? payload : {};
    const readerId = Number(socket.data.user.id);
    const senderId = Number(data.sender_id);
    if (!Number.isSafeInteger(senderId) || senderId < 1) return;

    try {
      const result = await run(
        "UPDATE messages SET status = 'read' WHERE sender_id = ? AND receiver_id = ? AND status != 'read'",
        [senderId, readerId]
      );
      if (result.changes > 0) {
        emitToUser(senderId, 'messages_read', { reader_id: readerId, sender_id: senderId });
      }
    } catch (err) {
      console.error('[Socket Error] mark_messages_read failed:', err.message);
    }
  });

  // sender potano j message edit kare to database update kari chat ma badhane dekhade che
  socket.on('edit_message', async (payload) => {
    if (!(await verifySocketSession(socket))) return;
    const data = payload && typeof payload === 'object' ? payload : {};
    const userId = Number(socket.data.user.id);
    const chatType = data.chat_type === 'group' ? 'group' : 'private';
    const messageId = Number(data.message_id);
    const isEncrypted = Boolean(data.isEncrypted && typeof data.iv === 'string' && data.iv.trim());
    const ivValue = isEncrypted ? data.iv.trim().slice(0, 255) : null;
    const rawText = typeof data.content === 'string' ? data.content : data.message;
    const newText = typeof rawText === 'string' ? rawText.trim() : '';

    if (!Number.isSafeInteger(messageId) || messageId < 1 || !newText || newText.length > 10000) {
      return socket.emit('message_error', { error: 'Invalid message edit request.' });
    }

    try {
      if (chatType === 'group') {
        const row = await get('SELECT id, group_id, sender_id, message, is_deleted FROM group_messages WHERE id = ?', [messageId]);
        if (!row || Number(row.sender_id) !== userId) {
          return socket.emit('message_error', { error: 'You can only edit your own messages.' });
        }
        if (row.is_deleted || String(row.message || '').startsWith('chat-attachment:')) {
          return socket.emit('message_error', { error: 'This message cannot be edited.' });
        }

        await run('UPDATE group_messages SET message = ?, is_edited = 1 WHERE id = ? AND sender_id = ?', [newText, messageId, userId]);
        io.to(`group_${row.group_id}`).emit('message_edited', {
          chat_type: 'group',
          group_id: row.group_id,
          message_id: messageId,
          message: newText,
          is_edited: 1,
        });
      } else {
        const row = await get('SELECT id, sender_id, receiver_id, message, is_deleted FROM messages WHERE id = ?', [messageId]);
        if (!row || Number(row.sender_id) !== userId) {
          return socket.emit('message_error', { error: 'You can only edit your own messages.' });
        }
        if (row.is_deleted || String(row.message || '').startsWith('chat-attachment:')) {
          return socket.emit('message_error', { error: 'This message cannot be edited.' });
        }

        await run(
          'UPDATE messages SET message = ?, is_edited = 1, is_encrypted = ?, iv = ? WHERE id = ? AND sender_id = ?',
          [newText, isEncrypted ? 1 : 0, ivValue, messageId, userId]
        );
        const updatePayload = {
          chat_type: 'private',
          sender_id: row.sender_id,
          receiver_id: row.receiver_id,
          message_id: messageId,
          message: newText,
          is_encrypted: isEncrypted ? 1 : 0,
          iv: ivValue,
          is_edited: 1,
        };
        emitToUser(row.sender_id, 'message_edited', updatePayload);
        emitToUser(row.receiver_id, 'message_edited', updatePayload);
      }
    } catch (err) {
      console.error('[Socket Error] edit_message failed:', err.message);
      socket.emit('message_error', { error: 'Message could not be edited.' });
    }
  });

  // sender potano message delete kare to soft-delete kari badha screen mathi hatave che
  socket.on('delete_message', async (payload) => {
    if (!(await verifySocketSession(socket))) return;
    const data = payload && typeof payload === 'object' ? payload : {};
    const userId = Number(socket.data.user.id);
    const chatType = data.chat_type === 'group' ? 'group' : 'private';
    const messageId = Number(data.message_id);

    if (!Number.isSafeInteger(messageId) || messageId < 1) {
      return socket.emit('message_error', { error: 'Invalid message delete request.' });
    }

    try {
      if (chatType === 'group') {
        const row = await get('SELECT id, group_id, sender_id FROM group_messages WHERE id = ?', [messageId]);
        if (!row || Number(row.sender_id) !== userId) {
          return socket.emit('message_error', { error: 'You can only delete your own messages.' });
        }

        await run(
          "UPDATE group_messages SET message = '', file_url = NULL, file_name = NULL, is_deleted = 1, is_edited = 0 WHERE id = ? AND sender_id = ?",
          [messageId, userId]
        );
        io.to(`group_${row.group_id}`).emit('message_deleted', {
          chat_type: 'group',
          group_id: row.group_id,
          message_id: messageId,
          is_deleted: 1,
        });
      } else {
        const row = await get('SELECT id, sender_id, receiver_id FROM messages WHERE id = ?', [messageId]);
        if (!row || Number(row.sender_id) !== userId) {
          return socket.emit('message_error', { error: 'You can only delete your own messages.' });
        }

        await run(
          "UPDATE messages SET message = '', file_url = NULL, file_name = NULL, is_deleted = 1, is_edited = 0, is_encrypted = 0, iv = NULL WHERE id = ? AND sender_id = ?",
          [messageId, userId]
        );
        const deletePayload = {
          chat_type: 'private',
          sender_id: row.sender_id,
          receiver_id: row.receiver_id,
          message_id: messageId,
          is_deleted: 1,
        };
        emitToUser(row.sender_id, 'message_deleted', deletePayload);
        emitToUser(row.receiver_id, 'message_deleted', deletePayload);
      }
    } catch (err) {
      console.error('[Socket Error] delete_message failed:', err.message);
      socket.emit('message_error', { error: 'Message could not be deleted.' });
    }
  });

  // group member hoy to j ene group na Socket.IO room ma join karva de che
  socket.on('join_group', async (groupIdValue) => {
    if (!(await verifySocketSession(socket))) return;
    const groupId = Number(groupIdValue);
    if (!Number.isSafeInteger(groupId) || groupId < 1) return;

    try {
      const membership = await get(
        'SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?',
        [groupId, socket.data.user.id]
      );
      if (!membership) {
        return socket.emit('group_error', { error: 'You are not a member of this group.' });
      }
      await socket.join(`group_${groupId}`);
    } catch (err) {
      console.error('[Group Socket Error] Join failed:', err.message);
      socket.emit('group_error', { error: 'Could not join this group.' });
    }
  });

  // user group chhode tyare eno socket group room mathi bahar nikali de che
  socket.on('leave_group', async (groupIdValue) => {
    if (!(await verifySocketSession(socket))) return;
    const groupId = Number(groupIdValue);
    if (!Number.isSafeInteger(groupId) || groupId < 1) return;
    await socket.leave(`group_${groupId}`);
  });

  // group message save kari group na badha connected members ne ek sathe broadcast kare che
  socket.on('send_group_message', async (payload, ack) => {
    if (!(await verifySocketSession(socket))) return sendAck(ack, { ok: false, error: 'Session expired.' });
    const data = payload && typeof payload === 'object' ? payload : {};
    const groupId = Number(data.group_id);
    const senderId = Number(socket.data.user.id);
    const message = typeof data.message === 'string' ? data.message.trim() : '';
    const transcript = typeof data.transcript === 'string' && data.transcript.trim()
      ? data.transcript.trim().slice(0, 5000)
      : null;
    if (!Number.isSafeInteger(groupId) || groupId < 1 || !message || message.length > 10000) {
      const errMsg = 'Invalid group message.';
      socket.emit('message_error', { error: errMsg });
      return sendAck(ack, { ok: false, error: errMsg });
    }

    try {
      const membership = await get(
        'SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?',
        [groupId, senderId]
      );
      if (!membership) {
        const errMsg = 'You are not a member of this group.';
        socket.emit('group_error', { error: errMsg });
        return sendAck(ack, { ok: false, error: errMsg });
      }

      await socket.join(`group_${groupId}`);
      const members = await all(
        'SELECT user_id FROM group_members WHERE group_id = ? AND user_id != ?',
        [groupId, senderId]
      );
      const hasOnlineMember = members.some((m) => {
        const s = onlineUsers.get(Number(m.user_id));
        return Boolean(s && s.size > 0);
      });
      const initialStatus = hasOnlineMember ? 'delivered' : 'sent';

      const result = await run(
        'INSERT INTO group_messages (group_id, sender_id, message, status, transcript) VALUES (?, ?, ?, ?, ?)',
        [groupId, senderId, message, initialStatus, transcript]
      );
      const savedGroupMessage = {
        id: result.lastID,
        group_id: groupId,
        sender_id: senderId,
        sender_name: socket.data.user.username,
        message,
        transcript,
        status: initialStatus,
        is_edited: 0,
        is_deleted: 0,
        created_at: new Date().toISOString(),
      };
      io.to(`group_${groupId}`).emit('receive_group_message', savedGroupMessage);
      sendAck(ack, { ok: true, message: savedGroupMessage });
    } catch (err) {
      console.error('[Group Socket Error] Message save failed:', err.message);
      const errMsg = 'Group message could not be sent.';
      socket.emit('message_error', { error: errMsg });
      sendAck(ack, { ok: false, error: errMsg });
    }
  });

  // Lightweight typing indicator relay (no DB access)
  // user type karvanu chalu kare tyare samne vala ne typing dot dekhava mate event mokle che
  socket.on('typing_start', (payload) => {
    const data = payload && typeof payload === 'object' ? payload : {};
    const fromUserId = Number(socket.data.user.id);
    const fromUsername = socket.data.user.username;
    if (data.chat_type === 'group') {
      const groupId = Number(data.group_id);
      if (!Number.isSafeInteger(groupId) || groupId < 1 || !socket.rooms.has(`group_${groupId}`)) return;
      socket.to(`group_${groupId}`).emit('typing_status', {
        chat_type: 'group',
        group_id: groupId,
        user_id: fromUserId,
        username: fromUsername,
        is_typing: true,
      });
    } else {
      const receiverId = Number(data.receiver_id);
      if (!Number.isSafeInteger(receiverId) || receiverId < 1) return;
      emitToUser(receiverId, 'typing_status', {
        chat_type: 'private',
        user_id: fromUserId,
        username: fromUsername,
        is_typing: true,
      });
    }
  });

  // user type karvanu bandh kare tyare typing indicator chhupava mate
  socket.on('typing_stop', (payload) => {
    const data = payload && typeof payload === 'object' ? payload : {};
    const fromUserId = Number(socket.data.user.id);
    const fromUsername = socket.data.user.username;
    if (data.chat_type === 'group') {
      const groupId = Number(data.group_id);
      if (!Number.isSafeInteger(groupId) || groupId < 1 || !socket.rooms.has(`group_${groupId}`)) return;
      socket.to(`group_${groupId}`).emit('typing_status', {
        chat_type: 'group',
        group_id: groupId,
        user_id: fromUserId,
        username: fromUsername,
        is_typing: false,
      });
    } else {
      const receiverId = Number(data.receiver_id);
      if (!Number.isSafeInteger(receiverId) || receiverId < 1) return;
      emitToUser(receiverId, 'typing_status', {
        chat_type: 'private',
        user_id: fromUserId,
        username: fromUsername,
        is_typing: false,
      });
    }
  });

  // group chat khuli hoy tyare group messages ne read mark kari members ne batave che
  socket.on('mark_group_messages_read', async (payload) => {
    if (!(await verifySocketSession(socket))) return;
    const data = payload && typeof payload === 'object' ? payload : {};
    const groupId = Number(data.group_id);
    const readerId = Number(socket.data.user.id);
    if (!Number.isSafeInteger(groupId) || groupId < 1) return;

    try {
      const membership = await get(
        'SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?',
        [groupId, readerId]
      );
      if (!membership) return;

      const result = await run(
        "UPDATE group_messages SET status = 'read' WHERE group_id = ? AND sender_id != ? AND status != 'read'",
        [groupId, readerId]
      );
      if (result.changes > 0) {
        io.to(`group_${groupId}`).emit('group_messages_read', {
          group_id: groupId,
          reader_id: readerId,
        });
      }
    } catch (err) {
      console.error('[Group Socket Error] mark_group_messages_read failed:', err.message);
    }
  });

  // ==========================================
  // WEBRTC 1-TO-1 CALL SIGNALING
  // ==========================================
  // audio ke video call start karva WebRTC offer samne vala user sudhi pahochade che
  socket.on('call:initiate', async (payload) => {
    if (!(await verifySocketSession(socket))) return;
    const data = payload && typeof payload === 'object' ? payload : {};
    const fromUserId = Number(socket.data.user.id);
    const toUserId = Number(data.toUserId);
    const callType = data.callType === 'video' ? 'video' : 'audio';

    if (!Number.isSafeInteger(toUserId) || toUserId < 1 || !data.offer) return;

    const recipientSockets = onlineUsers.get(toUserId);
    if (!recipientSockets || recipientSockets.size === 0) {
      return socket.emit('call:user_offline', { toUserId });
    }

    activeCalls.set(socket.id, toUserId);
    io.to(Array.from(recipientSockets)).emit('call:incoming', {
      fromUserId,
      fromUsername: socket.data.user.username,
      callType,
      offer: data.offer,
    });
  });

  // samne valo call accept kare tyare enu WebRTC answer caller ne mokle che ane bija tabs bandh kare che
  socket.on('call:answer', async (payload) => {
    if (!(await verifySocketSession(socket))) return;
    const data = payload && typeof payload === 'object' ? payload : {};
    const fromUserId = Number(socket.data.user.id);
    const toUserId = Number(data.toUserId);
    if (!Number.isSafeInteger(toUserId) || toUserId < 1 || !data.answer) return;

    activeCalls.set(socket.id, toUserId);
    emitToUser(toUserId, 'call:answered', {
      fromUserId,
      answer: data.answer,
    });
    const mySockets = onlineUsers.get(fromUserId);
    if (mySockets) {
      for (const sid of mySockets) {
        if (sid !== socket.id) {
          io.to(sid).emit('call:answered_elsewhere', { fromUserId: toUserId });
        }
      }
    }
  });

  // P2P direct audio/video connection jova mate WebRTC ICE network candidates relay kare che
  socket.on('call:ice_candidate', async (payload) => {
    if (!(await verifySocketSession(socket))) return;
    const data = payload && typeof payload === 'object' ? payload : {};
    const fromUserId = Number(socket.data.user.id);
    const toUserId = Number(data.toUserId);
    if (!Number.isSafeInteger(toUserId) || toUserId < 1 || !data.candidate) return;

    emitToUser(toUserId, 'call:ice_candidate', {
      fromUserId,
      candidate: data.candidate,
    });
  });

  // user call decline kare to caller ne call:rejected mokle che
  socket.on('call:reject', async (payload) => {
    if (!(await verifySocketSession(socket))) return;
    const data = payload && typeof payload === 'object' ? payload : {};
    const fromUserId = Number(socket.data.user.id);
    const toUserId = Number(data.toUserId);
    if (activeCalls.get(socket.id) === toUserId) {
      activeCalls.delete(socket.id);
    }
    if (!Number.isSafeInteger(toUserId) || toUserId < 1) return;

    emitToUser(toUserId, 'call:rejected', { fromUserId });
  });

  // user pela thi j bija call par hoy to caller ne busy batave che
  socket.on('call:busy', async (payload) => {
    if (!(await verifySocketSession(socket))) return;
    const data = payload && typeof payload === 'object' ? payload : {};
    const fromUserId = Number(socket.data.user.id);
    const toUserId = Number(data.toUserId);
    if (!Number.isSafeInteger(toUserId) || toUserId < 1) return;

    emitToUser(toUserId, 'call:busy', { fromUserId });
  });

  // koi ek user call kape tyare active call clear kari samne vala no call pan bandh kare che
  socket.on('call:end', async (payload) => {
    if (!(await verifySocketSession(socket))) return;
    const data = payload && typeof payload === 'object' ? payload : {};
    const fromUserId = Number(socket.data.user.id);
    const toUserId = Number(data.toUserId);
    activeCalls.delete(socket.id);
    if (!Number.isSafeInteger(toUserId) || toUserId < 1) return;

    const peerSockets = onlineUsers.get(toUserId);
    if (peerSockets) {
      for (const sid of peerSockets) {
        if (activeCalls.get(sid) === fromUserId) activeCalls.delete(sid);
      }
    }
    emitToUser(toUserId, 'call:ended', { fromUserId });
  });

  // user browser bandh kare ke net disconnect thaye tyare active call end kari offline batave che
  socket.on('disconnect', () => {
    const userId = Number(socket.data.user.id);

    if (activeCalls.has(socket.id)) {
      const peerUserId = activeCalls.get(socket.id);
      activeCalls.delete(socket.id);
      const peerSockets = onlineUsers.get(peerUserId);
      if (peerSockets) {
        for (const sid of peerSockets) {
          if (activeCalls.get(sid) === userId) activeCalls.delete(sid);
        }
      }
      emitToUser(peerUserId, 'call:ended', { fromUserId: userId, reason: 'disconnected' });
    }

    const userSockets = onlineUsers.get(userId);
    if (!userSockets) return;

    userSockets.delete(socket.id);
    if (userSockets.size === 0) {
      onlineUsers.delete(userId);
      console.log(`[Socket] User ${userId} Offline ho gaya`);
      emitOnlineUsers();
    }
  });
});



// achanak error aave to server crash na thaye te mate global error listener
process.on('unhandledRejection', (reason) => {
  console.error('[Unhandled Rejection]:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[Uncaught Exception]:', err);
});

// Server Listen (wait for SQLite initialization to finish first)
// SQLite database ready thay etle server port par start thay che ane localhost + hotspot IP batave che
dbReady.then(() => {
  server.listen(PORT, () => {
    console.log(`=================================`);
    console.log(`Server running at http://localhost:${PORT}`);
    const nets = os.networkInterfaces();
    for (const iface of Object.values(nets)) {
      for (const addr of iface || []) {
        if (addr.family === 'IPv4' && !addr.internal) {
          console.log(`LAN / Hotspot URL: http://${addr.address}:${PORT}`);
        }
      }
    }
    console.log(`=================================`);
  });
});