import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { db, seedInitialSampleData } from './server/db.ts';
import {
  type AuthedRequest,
  hashPassword,
  isValidEmail,
  isValidPhone,
  optionalAuth,
  requireAdmin,
  requireAuth,
  sanitizeText,
  signAuthToken,
  validatePasswordStrength,
  verifyAdminPasscode,
  verifyPassword,
} from './server/auth.ts';
import { findMatchesForItem, type MatchableItem } from './server/matching.ts';

seedInitialSampleData();

const app = express();
const PORT = process.env.PORT || 3000;
const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

const VALID_CATEGORIES = new Set([
  'Electronics',
  'ID & Cards',
  'Bags & Luggage',
  'Keys',
  'Books & Stationery',
  'Accessories',
  'Clothing',
  'Other',
]);

const VALID_STATUSES = new Set(['Available', 'Claim Pending', 'Approved', 'Returned']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.mimetype)) {
      cb(new Error('Only JPEG, PNG, WebP, and GIF images are allowed.'));
      return;
    }
    cb(null, true);
  },
});

function detectImageExtension(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }
  // GIF: GIF87a / GIF89a
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38
  ) {
    return 'gif';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function isValidImageUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/uploads/') || url.startsWith('/src/assets/images/')) {
    return !url.includes('..');
  }
  return false;
}

app.use(
  '/uploads',
  express.static(UPLOAD_DIR, {
    fallthrough: false,
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=86400');
    },
  })
);

app.use('/uploads', (_err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  res.status(404).json({ error: 'Image not found.' });
});

// Health & Statistics
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'lostlink-api' });
});

app.get('/api/stats', (_req, res) => {
  const lost = db.prepare(`SELECT COUNT(*) as c FROM items WHERE item_type = 'Lost'`).get() as { c: number };
  const found = db.prepare(`SELECT COUNT(*) as c FROM items WHERE item_type = 'Found'`).get() as { c: number };
  const returned = db.prepare(`SELECT COUNT(*) as c FROM items WHERE status = 'Returned'`).get() as { c: number };
  const available = db.prepare(`SELECT COUNT(*) as c FROM items WHERE status = 'Available'`).get() as { c: number };
  const users = db.prepare(`SELECT COUNT(*) as c FROM users`).get() as { c: number };

  const allActive = db
    .prepare(`SELECT * FROM items WHERE status != 'Returned'`)
    .all() as unknown as MatchableItem[];

  let matchPairs = 0;
  const lostItems = allActive.filter((i) => i.item_type === 'Lost');
  for (const l of lostItems) {
    const m = findMatchesForItem(l, allActive, 45);
    matchPairs += m.length;
  }

  res.json({
    totalLost: lost.c,
    totalFound: found.c,
    totalReturned: returned.c,
    totalAvailable: available.c,
    totalUsers: users.c,
    activeMatches: matchPairs,
  });
});

// Auth Endpoints
app.get('/api/auth/admin-status', (_req, res) => {
  const row = db
    .prepare(`SELECT COUNT(*) as count FROM users WHERE role = 'admin'`)
    .get() as { count: number };
  res.json({
    adminExists: row.count > 0,
    envPasscodeConfigured: Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.length > 0),
  });
});

app.post('/api/auth/register', (req, res) => {
  const name = sanitizeText(req.body?.name, 80);
  const email = sanitizeText(req.body?.email, 160).toLowerCase();
  const phone = sanitizeText(req.body?.phone, 30);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (!isValidPhone(phone)) {
    res.status(400).json({ error: 'Please provide a valid phone number (7 to 15 digits).' });
    return;
  }
  const pwErr = validatePasswordStrength(password);
  if (pwErr) {
    res.status(400).json({ error: pwErr });
    return;
  }

  const existing = db.prepare(`SELECT user_id FROM users WHERE email = ?`).get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const userId = `usr-${crypto.randomUUID()}`;
  const createdAt = new Date().toISOString();
  const passwordHash = hashPassword(password);

  db.prepare(
    `INSERT INTO users (user_id, name, email, phone, password_hash, role, created_at)
     VALUES (?, ?, ?, ?, ?, 'user', ?)`
  ).run(userId, name, email, phone, passwordHash, createdAt);

  const token = signAuthToken(userId, 'user');
  res.status(201).json({
    token,
    user: { user_id: userId, name, email, phone, role: 'user', created_at: createdAt },
  });
});

app.post('/api/auth/login', (req, res) => {
  const email = sanitizeText(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!isValidEmail(email) || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const userRow = db
    .prepare(
      `SELECT user_id, name, email, phone, password_hash, role, created_at FROM users WHERE email = ?`
    )
    .get(email) as
    | {
        user_id: string;
        name: string;
        email: string;
        phone: string;
        password_hash: string;
        role: 'user' | 'admin';
        created_at: string;
      }
    | undefined;

  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = signAuthToken(userRow.user_id, userRow.role);
  res.json({
    token,
    user: {
      user_id: userRow.user_id,
      name: userRow.name,
      email: userRow.email,
      phone: userRow.phone,
      role: userRow.role,
      created_at: userRow.created_at,
    },
  });
});

app.post('/api/auth/admin-setup', (req, res) => {
  if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.length > 0) {
    res.status(403).json({
      error: 'Admin passcode is configured on the server. Use Admin Passcode Sign In.',
    });
    return;
  }

  const adminCount = db
    .prepare(`SELECT COUNT(*) as count FROM users WHERE role = 'admin'`)
    .get() as { count: number };

  if (adminCount.count > 0) {
    res.status(403).json({ error: 'Administrator account has already been claimed. Please sign in.' });
    return;
  }

  const name = sanitizeText(req.body?.name, 80);
  const email = sanitizeText(req.body?.email, 160).toLowerCase();
  const phone = sanitizeText(req.body?.phone, 30);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (name.length < 2 || !isValidEmail(email) || !isValidPhone(phone)) {
    res.status(400).json({ error: 'Please provide a valid name, email, and phone number.' });
    return;
  }
  const pwErr = validatePasswordStrength(password);
  if (pwErr) {
    res.status(400).json({ error: pwErr });
    return;
  }

  const existingEmail = db.prepare(`SELECT user_id FROM users WHERE email = ?`).get(email);
  if (existingEmail) {
    res.status(409).json({ error: 'This email is already registered as a regular user.' });
    return;
  }

  const userId = `adm-${crypto.randomUUID()}`;
  const createdAt = new Date().toISOString();
  const passwordHash = hashPassword(password);

  db.prepare(
    `INSERT INTO users (user_id, name, email, phone, password_hash, role, created_at)
     VALUES (?, ?, ?, ?, ?, 'admin', ?)`
  ).run(userId, name, email, phone, passwordHash, createdAt);

  const token = signAuthToken(userId, 'admin');
  res.status(201).json({
    token,
    user: { user_id: userId, name, email, phone, role: 'admin', created_at: createdAt },
  });
});

app.post('/api/auth/admin-passcode-login', (req, res) => {
  const email = sanitizeText(req.body?.email, 160).toLowerCase();
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
  const name = sanitizeText(req.body?.name, 80) || 'LostLink Administrator';

  if (!process.env.ADMIN_PASSCODE) {
    res.status(400).json({ error: 'Server ADMIN_PASSCODE is not configured.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid administrator email address (e.g., admin@campus.edu).' });
    return;
  }
  if (!verifyAdminPasscode(passcode)) {
    res.status(401).json({ error: 'Incorrect server admin passcode. Verify the ADMIN_PASSCODE secret value.' });
    return;
  }

  let adminUser = db
    .prepare(`SELECT user_id, name, email, phone, role, created_at FROM users WHERE email = ?`)
    .get(email) as
    | {
        user_id: string;
        name: string;
        email: string;
        phone: string;
        role: 'user' | 'admin';
        created_at: string;
      }
    | undefined;

  if (!adminUser) {
    const userId = `adm-${crypto.randomUUID()}`;
    const createdAt = new Date().toISOString();
    const randomHash = hashPassword(crypto.randomBytes(24).toString('hex') + 'A1a');
    db.prepare(
      `INSERT INTO users (user_id, name, email, phone, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, ?, 'admin', ?)`
    ).run(userId, name, email, '+91 00000 00000', randomHash, createdAt);
    adminUser = {
      user_id: userId,
      name,
      email,
      phone: '+91 00000 00000',
      role: 'admin',
      created_at: createdAt,
    };
  } else if (adminUser.role !== 'admin') {
    db.prepare(`UPDATE users SET role = 'admin' WHERE user_id = ?`).run(adminUser.user_id);
    adminUser.role = 'admin';
  }

  const token = signAuthToken(adminUser.user_id, 'admin');
  res.json({ token, user: adminUser });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const unread = db
    .prepare(`SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0`)
    .get(req.user!.user_id) as { count: number };
  res.json({ user: req.user, unreadNotifications: unread.count });
});

// Image Upload Endpoint
app.post(
  '/api/upload',
  requireAuth,
  (req, res, next) => {
    upload.single('image')(req, res, (err: unknown) => {
      if (err) {
        const message = err instanceof Error ? err.message : 'File upload failed.';
        res.status(400).json({ error: message });
        return;
      }
      next();
    });
  },
  (req: AuthedRequest, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'No image file provided.' });
      return;
    }
    const ext = detectImageExtension(req.file.buffer);
    if (!ext) {
      res.status(400).json({ error: 'Invalid or corrupted image file signature.' });
      return;
    }

    const filename = `${crypto.randomUUID()}.${ext}`;
    const resolvedTarget = path.resolve(UPLOAD_DIR, filename);
    if (!resolvedTarget.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }

    fs.writeFileSync(resolvedTarget, req.file.buffer);
    res.status(201).json({ image_url: `/uploads/${filename}` });
  }
);

// Items Endpoints
app.get('/api/items', optionalAuth, (req: AuthedRequest, res) => {
  const q = sanitizeText(req.query.q, 120).toLowerCase();
  const type = sanitizeText(req.query.type, 20);
  const category = sanitizeText(req.query.category, 60);
  const location = sanitizeText(req.query.location, 100).toLowerCase();
  const dateFrom = sanitizeText(req.query.dateFrom, 20);
  const dateTo = sanitizeText(req.query.dateTo, 20);
  const status = sanitizeText(req.query.status, 30);
  const sort = sanitizeText(req.query.sort, 20);
  const mine = req.query.mine === 'true';

  if (mine && !req.user) {
    res.status(401).json({ error: 'Sign in required to view your reports.' });
    return;
  }

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (mine && req.user) {
    conditions.push('i.user_id = ?');
    params.push(req.user.user_id);
  }
  if (type === 'Lost' || type === 'Found') {
    conditions.push('i.item_type = ?');
    params.push(type);
  }
  if (category && category !== 'All') {
    conditions.push('i.category = ?');
    params.push(category);
  }
  if (status && status !== 'All') {
    conditions.push('i.status = ?');
    params.push(status);
  }
  if (dateFrom) {
    conditions.push('i.date >= ?');
    params.push(dateFrom);
  }
  if (dateTo) {
    conditions.push('i.date <= ?');
    params.push(dateTo);
  }
  if (location) {
    conditions.push('LOWER(i.location) LIKE ?');
    params.push(`%${location}%`);
  }
  if (q) {
    conditions.push(
      '(LOWER(i.item_name) LIKE ? OR LOWER(i.description) LIKE ? OR LOWER(i.identifying_features) LIKE ? OR LOWER(i.location) LIKE ?)'
    );
    const pattern = `%${q}%`;
    params.push(pattern, pattern, pattern, pattern);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  let orderSql = 'ORDER BY i.created_at DESC';
  if (sort === 'oldest') orderSql = 'ORDER BY i.created_at ASC';
  if (sort === 'date_desc') orderSql = 'ORDER BY i.date DESC';
  if (sort === 'name_asc') orderSql = 'ORDER BY LOWER(i.item_name) ASC';

  const rows = db
    .prepare(
      `SELECT i.*, u.name as reporter_name
       FROM items i
       JOIN users u ON i.user_id = u.user_id
       ${whereSql}
       ${orderSql}
       LIMIT 200`
    )
    .all(...params);

  res.json({ items: rows });
});

app.get('/api/items/:id', optionalAuth, (req: AuthedRequest, res) => {
  const itemId = sanitizeText(req.params.id, 80);
  const item = db
    .prepare(
      `SELECT i.*, u.name as reporter_name, u.email as reporter_email, u.phone as reporter_phone
       FROM items i
       JOIN users u ON i.user_id = u.user_id
       WHERE i.item_id = ?`
    )
    .get(itemId) as
    | (MatchableItem & {
        reporter_name: string;
        reporter_email: string;
        reporter_phone: string;
      })
    | undefined;

  if (!item) {
    res.status(404).json({ error: 'Item report not found.' });
    return;
  }

  const requester = req.user;
  const isOwner = requester?.user_id === item.user_id;
  const isAdmin = requester?.role === 'admin';

  // Check if requester has an approved claim on this item
  let hasApprovedClaim = false;
  if (requester) {
    const approved = db
      .prepare(
        `SELECT claim_id FROM claims WHERE item_id = ? AND claimant_id = ? AND claim_status = 'Approved'`
      )
      .get(itemId, requester.user_id);
    hasApprovedClaim = Boolean(approved);
  }

  const safeItem = {
    item_id: item.item_id,
    user_id: item.user_id,
    item_name: item.item_name,
    category: item.category,
    description: item.description,
    item_type: item.item_type,
    date: item.date,
    location: item.location,
    image_url: item.image_url,
    identifying_features: item.identifying_features,
    status: item.status,
    created_at: item.created_at,
    reporter_name: item.reporter_name,
    reporter_contact:
      isOwner || isAdmin || hasApprovedClaim
        ? { email: item.reporter_email, phone: item.reporter_phone }
        : null,
  };

  // Fetch smart matches for this item
  const candidates = db
    .prepare(
      `SELECT i.*, u.name as reporter_name
       FROM items i
       JOIN users u ON i.user_id = u.user_id
       WHERE i.item_type != ? AND i.status != 'Returned'`
    )
    .all(item.item_type) as unknown as MatchableItem[];

  const matches = findMatchesForItem(item, candidates, 30).slice(0, 6);

  // Claims visible to owner, admin, or the claimant themselves
  let claims: unknown[] = [];
  if (isOwner || isAdmin) {
    claims = db
      .prepare(
        `SELECT c.*, u.name as claimant_name,
                CASE WHEN c.claim_status = 'Approved' OR ? = 1 THEN u.email ELSE NULL END as claimant_email,
                CASE WHEN c.claim_status = 'Approved' OR ? = 1 THEN u.phone ELSE NULL END as claimant_phone
         FROM claims c
         JOIN users u ON c.claimant_id = u.user_id
         WHERE c.item_id = ?
         ORDER BY c.created_at DESC`
      )
      .all(isAdmin ? 1 : 0, isAdmin ? 1 : 0, itemId);
  } else if (requester) {
    claims = db
      .prepare(
        `SELECT c.*, u.name as claimant_name
         FROM claims c
         JOIN users u ON c.claimant_id = u.user_id
         WHERE c.item_id = ? AND c.claimant_id = ?
         ORDER BY c.created_at DESC`
      )
      .all(itemId, requester.user_id);
  }

  res.json({ item: safeItem, matches, claims });
});

app.post('/api/items', requireAuth, (req: AuthedRequest, res) => {
  const itemName = sanitizeText(req.body?.item_name, 120);
  const category = sanitizeText(req.body?.category, 60);
  const description = sanitizeText(req.body?.description, 1200);
  const itemType = req.body?.item_type === 'Lost' || req.body?.item_type === 'Found' ? req.body.item_type : null;
  const date = sanitizeText(req.body?.date, 20);
  const location = sanitizeText(req.body?.location, 160);
  const imageUrl = sanitizeText(req.body?.image_url, 300);
  const identifyingFeatures = sanitizeText(req.body?.identifying_features, 500);

  if (itemName.length < 2) {
    res.status(400).json({ error: 'Item name is required (at least 2 characters).' });
    return;
  }
  if (!VALID_CATEGORIES.has(category)) {
    res.status(400).json({ error: 'Please select a valid item category.' });
    return;
  }
  if (description.length < 10) {
    res.status(400).json({ error: 'Please provide a detailed description (at least 10 characters).' });
    return;
  }
  if (!itemType) {
    res.status(400).json({ error: 'Item type must be Lost or Found.' });
    return;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({ error: 'Please enter a valid date.' });
    return;
  }
  if (location.length < 2) {
    res.status(400).json({ error: 'Location is required.' });
    return;
  }
  if (!isValidImageUrl(imageUrl)) {
    res.status(400).json({ error: 'Invalid image reference.' });
    return;
  }

  const itemId = `itm-${crypto.randomUUID()}`;
  const createdAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO items (
      item_id, user_id, item_name, category, description, item_type,
      date, location, image_url, identifying_features, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Available', ?)`
  ).run(
    itemId,
    req.user!.user_id,
    itemName,
    category,
    description,
    itemType,
    date,
    location,
    imageUrl,
    identifyingFeatures,
    createdAt
  );

  const createdItem: MatchableItem = {
    item_id: itemId,
    user_id: req.user!.user_id,
    item_name: itemName,
    category,
    description,
    item_type: itemType,
    date,
    location,
    image_url: imageUrl,
    identifying_features: identifyingFeatures,
    status: 'Available',
    created_at: createdAt,
    reporter_name: req.user!.name,
  };

  // Run Smart Matching against opposite type
  const candidates = db
    .prepare(
      `SELECT i.*, u.name as reporter_name
       FROM items i
       JOIN users u ON i.user_id = u.user_id
       WHERE i.item_type != ? AND i.status != 'Returned' AND i.user_id != ?`
    )
    .all(itemType, req.user!.user_id) as unknown as MatchableItem[];

  const matches = findMatchesForItem(createdItem, candidates, 45).slice(0, 5);

  const insertNotif = db.prepare(
    `INSERT INTO notifications (notification_id, user_id, message, related_item_id, is_read, created_at)
     VALUES (?, ?, ?, ?, 0, ?)`
  );

  for (const m of matches) {
    insertNotif.run(
      `ntf-${crypto.randomUUID()}`,
      req.user!.user_id,
      `Possible Match (${m.score}%): "${m.item.item_name}" (${m.item.item_type}) near ${m.item.location}.`,
      m.item.item_id,
      createdAt
    );
    insertNotif.run(
      `ntf-${crypto.randomUUID()}`,
      m.item.user_id,
      `Possible Match (${m.score}%): New ${itemType} report "${itemName}" matches your listing "${m.item.item_name}".`,
      itemId,
      createdAt
    );
  }

  res.status(201).json({ item: createdItem, matches });
});

app.put('/api/items/:id', requireAuth, (req: AuthedRequest, res) => {
  const itemId = sanitizeText(req.params.id, 80);
  const existing = db
    .prepare(`SELECT * FROM items WHERE item_id = ?`)
    .get(itemId) as MatchableItem | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Item report not found.' });
    return;
  }

  if (existing.user_id !== req.user!.user_id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'You are only authorized to edit your own reports.' });
    return;
  }

  const itemName = sanitizeText(req.body?.item_name ?? existing.item_name, 120);
  const category = sanitizeText(req.body?.category ?? existing.category, 60);
  const description = sanitizeText(req.body?.description ?? existing.description, 1200);
  const date = sanitizeText(req.body?.date ?? existing.date, 20);
  const location = sanitizeText(req.body?.location ?? existing.location, 160);
  const identifyingFeatures = sanitizeText(
    req.body?.identifying_features ?? existing.identifying_features,
    500
  );
  const imageUrl = sanitizeText(req.body?.image_url ?? existing.image_url, 300);
  const nextStatus = sanitizeText(req.body?.status ?? existing.status, 30);

  if (itemName.length < 2 || !VALID_CATEGORIES.has(category) || description.length < 10) {
    res.status(400).json({ error: 'Invalid item fields provided.' });
    return;
  }
  if (!VALID_STATUSES.has(nextStatus)) {
    res.status(400).json({ error: 'Invalid status value.' });
    return;
  }
  if (!isValidImageUrl(imageUrl)) {
    res.status(400).json({ error: 'Invalid image reference.' });
    return;
  }

  db.prepare(
    `UPDATE items
     SET item_name = ?, category = ?, description = ?, date = ?, location = ?,
         image_url = ?, identifying_features = ?, status = ?
     WHERE item_id = ?`
  ).run(
    itemName,
    category,
    description,
    date,
    location,
    imageUrl,
    identifyingFeatures,
    nextStatus,
    itemId
  );

  const updated = db.prepare(`SELECT * FROM items WHERE item_id = ?`).get(itemId);
  res.json({ item: updated });
});

app.delete('/api/items/:id', requireAuth, (req: AuthedRequest, res) => {
  const itemId = sanitizeText(req.params.id, 80);
  const existing = db
    .prepare(`SELECT user_id FROM items WHERE item_id = ?`)
    .get(itemId) as { user_id: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Item report not found.' });
    return;
  }
  if (existing.user_id !== req.user!.user_id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'You are only authorized to delete your own reports.' });
    return;
  }

  db.prepare(`DELETE FROM items WHERE item_id = ?`).run(itemId);
  res.json({ deleted: true, item_id: itemId });
});

app.post('/api/items/:id/return', requireAuth, (req: AuthedRequest, res) => {
  const itemId = sanitizeText(req.params.id, 80);
  const existing = db
    .prepare(`SELECT * FROM items WHERE item_id = ?`)
    .get(itemId) as MatchableItem | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Item not found.' });
    return;
  }
  if (existing.user_id !== req.user!.user_id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Only the item reporter or an administrator can mark it as Returned.' });
    return;
  }

  db.prepare(`UPDATE items SET status = 'Returned' WHERE item_id = ?`).run(itemId);

  const approvedClaim = db
    .prepare(`SELECT claimant_id FROM claims WHERE item_id = ? AND claim_status = 'Approved'`)
    .get(itemId) as { claimant_id: string } | undefined;

  if (approvedClaim) {
    db.prepare(
      `INSERT INTO notifications (notification_id, user_id, message, related_item_id, is_read, created_at)
       VALUES (?, ?, ?, ?, 0, ?)`
    ).run(
      `ntf-${crypto.randomUUID()}`,
      approvedClaim.claimant_id,
      `Recovery Complete: "${existing.item_name}" has been marked as Returned.`,
      itemId,
      new Date().toISOString()
    );
  }

  res.json({ status: 'Returned', item_id: itemId });
});

// Smart Matching Feed
app.get('/api/matches', optionalAuth, (req: AuthedRequest, res) => {
  const mine = req.query.mine === 'true';
  if (mine && !req.user) {
    res.status(401).json({ error: 'Please sign in to view your personalized matches.' });
    return;
  }

  const activeItems = db
    .prepare(
      `SELECT i.*, u.name as reporter_name
       FROM items i
       JOIN users u ON i.user_id = u.user_id
       WHERE i.status != 'Returned'
       ORDER BY i.created_at DESC`
    )
    .all() as unknown as MatchableItem[];

  const pairs: {
    pairId: string;
    lostItem: MatchableItem;
    foundItem: MatchableItem;
    score: number;
    reasons: string[];
  }[] = [];

  const lostItems = activeItems.filter((i) => i.item_type === 'Lost');
  const foundItems = activeItems.filter((i) => i.item_type === 'Found');

  for (const lost of lostItems) {
    const matches = findMatchesForItem(lost, foundItems, 35);
    for (const match of matches) {
      if (
        mine &&
        req.user &&
        lost.user_id !== req.user.user_id &&
        match.item.user_id !== req.user.user_id
      ) {
        continue;
      }
      pairs.push({
        pairId: `${lost.item_id}__${match.item.item_id}`,
        lostItem: lost,
        foundItem: match.item,
        score: match.score,
        reasons: match.reasons,
      });
    }
  }

  pairs.sort((a, b) => b.score - a.score);
  res.json({ matches: pairs.slice(0, 30) });
});

// Claims Endpoints
app.get('/api/claims', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.user_id;
  const isAdmin = req.user!.role === 'admin';
  const scope = req.query.scope === 'all';

  if (scope && isAdmin) {
    const allClaims = db
      .prepare(
        `SELECT c.*, i.item_name, i.item_type, i.category, i.status as item_status, i.location, i.user_id as owner_id,
                owner.name as owner_name, owner.email as owner_email, owner.phone as owner_phone,
                claimant.name as claimant_name, claimant.email as claimant_email, claimant.phone as claimant_phone
         FROM claims c
         JOIN items i ON c.item_id = i.item_id
         JOIN users owner ON i.user_id = owner.user_id
         JOIN users claimant ON c.claimant_id = claimant.user_id
         ORDER BY c.created_at DESC`
      )
      .all();
    res.json({ claims: allClaims });
    return;
  }

  const outgoing = db
    .prepare(
      `SELECT c.*, i.item_name, i.item_type, i.category, i.status as item_status, i.location, i.image_url,
              owner.name as owner_name,
              CASE WHEN c.claim_status = 'Approved' THEN owner.email ELSE NULL END as owner_email,
              CASE WHEN c.claim_status = 'Approved' THEN owner.phone ELSE NULL END as owner_phone
       FROM claims c
       JOIN items i ON c.item_id = i.item_id
       JOIN users owner ON i.user_id = owner.user_id
       WHERE c.claimant_id = ?
       ORDER BY c.created_at DESC`
    )
    .all(uid);

  const incoming = db
    .prepare(
      `SELECT c.*, i.item_name, i.item_type, i.category, i.status as item_status, i.location, i.image_url,
              claimant.name as claimant_name,
              CASE WHEN c.claim_status = 'Approved' THEN claimant.email ELSE NULL END as claimant_email,
              CASE WHEN c.claim_status = 'Approved' THEN claimant.phone ELSE NULL END as claimant_phone
       FROM claims c
       JOIN items i ON c.item_id = i.item_id
       JOIN users claimant ON c.claimant_id = claimant.user_id
       WHERE i.user_id = ?
       ORDER BY c.created_at DESC`
    )
    .all(uid);

  res.json({ outgoing, incoming });
});

app.post('/api/claims', requireAuth, (req: AuthedRequest, res) => {
  const itemId = sanitizeText(req.body?.item_id, 80);
  const claimDescription = sanitizeText(req.body?.claim_description, 1000);

  if (!itemId) {
    res.status(400).json({ error: 'Item ID is required.' });
    return;
  }
  if (claimDescription.length < 15) {
    res.status(400).json({
      error: 'Please provide specific identifying details (at least 15 characters) to verify ownership.',
    });
    return;
  }

  const item = db
    .prepare(`SELECT * FROM items WHERE item_id = ?`)
    .get(itemId) as MatchableItem | undefined;

  if (!item) {
    res.status(404).json({ error: 'Item report not found.' });
    return;
  }
  if (item.user_id === req.user!.user_id) {
    res.status(400).json({ error: 'You cannot submit a claim on your own report.' });
    return;
  }
  if (item.status === 'Returned' || item.status === 'Approved') {
    res.status(400).json({ error: `This item is already marked as ${item.status}.` });
    return;
  }

  const dup = db
    .prepare(
      `SELECT claim_id FROM claims WHERE item_id = ? AND claimant_id = ? AND claim_status = 'Pending'`
    )
    .get(itemId, req.user!.user_id);

  if (dup) {
    res.status(409).json({ error: 'You already have a pending claim for this item.' });
    return;
  }

  const claimId = `clm-${crypto.randomUUID()}`;
  const createdAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO claims (claim_id, item_id, claimant_id, claim_description, claim_status, created_at)
     VALUES (?, ?, ?, ?, 'Pending', ?)`
  ).run(claimId, itemId, req.user!.user_id, claimDescription, createdAt);

  if (item.status === 'Available') {
    db.prepare(`UPDATE items SET status = 'Claim Pending' WHERE item_id = ?`).run(itemId);
  }

  db.prepare(
    `INSERT INTO notifications (notification_id, user_id, message, related_item_id, is_read, created_at)
     VALUES (?, ?, ?, ?, 0, ?)`
  ).run(
    `ntf-${crypto.randomUUID()}`,
    item.user_id,
    `New Claim Submitted: ${req.user!.name} submitted verification details for "${item.item_name}".`,
    itemId,
    createdAt
  );

  res.status(201).json({
    claim: {
      claim_id: claimId,
      item_id: itemId,
      claimant_id: req.user!.user_id,
      claim_description: claimDescription,
      claim_status: 'Pending',
      created_at: createdAt,
    },
  });
});

app.patch('/api/claims/:id', requireAuth, (req: AuthedRequest, res) => {
  const claimId = sanitizeText(req.params.id, 80);
  const decision = req.body?.claim_status;
  if (decision !== 'Approved' && decision !== 'Rejected') {
    res.status(400).json({ error: 'Decision must be Approved or Rejected.' });
    return;
  }

  const claim = db
    .prepare(
      `SELECT c.*, i.user_id as owner_id, i.item_name, i.status as item_status
       FROM claims c
       JOIN items i ON c.item_id = i.item_id
       WHERE c.claim_id = ?`
    )
    .get(claimId) as
    | {
        claim_id: string;
        item_id: string;
        claimant_id: string;
        claim_status: string;
        owner_id: string;
        item_name: string;
        item_status: string;
      }
    | undefined;

  if (!claim) {
    res.status(404).json({ error: 'Claim not found.' });
    return;
  }

  if (claim.owner_id !== req.user!.user_id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Only the item reporter or an administrator can review this claim.' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(`UPDATE claims SET claim_status = ? WHERE claim_id = ?`).run(decision, claimId);

  if (decision === 'Approved') {
    db.prepare(
      `UPDATE claims SET claim_status = 'Rejected' WHERE item_id = ? AND claim_id != ? AND claim_status = 'Pending'`
    ).run(claim.item_id, claimId);
    db.prepare(`UPDATE items SET status = 'Approved' WHERE item_id = ?`).run(claim.item_id);
    db.prepare(
      `INSERT INTO notifications (notification_id, user_id, message, related_item_id, is_read, created_at)
       VALUES (?, ?, ?, ?, 0, ?)`
    ).run(
      `ntf-${crypto.randomUUID()}`,
      claim.claimant_id,
      `Claim Approved: Your claim for "${claim.item_name}" was approved. Contact details are now unlocked in your dashboard.`,
      claim.item_id,
      now
    );
  } else {
    const remainingPending = db
      .prepare(`SELECT COUNT(*) as c FROM claims WHERE item_id = ? AND claim_status = 'Pending'`)
      .get(claim.item_id) as { c: number };
    if (remainingPending.c === 0 && claim.item_status === 'Claim Pending') {
      db.prepare(`UPDATE items SET status = 'Available' WHERE item_id = ?`).run(claim.item_id);
    }
    db.prepare(
      `INSERT INTO notifications (notification_id, user_id, message, related_item_id, is_read, created_at)
       VALUES (?, ?, ?, ?, 0, ?)`
    ).run(
      `ntf-${crypto.randomUUID()}`,
      claim.claimant_id,
      `Claim Update: Your claim for "${claim.item_name}" was declined.`,
      claim.item_id,
      now
    );
  }

  res.json({ claim_id: claimId, claim_status: decision });
});

// Notifications Endpoints
app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`
    )
    .all(req.user!.user_id);
  res.json({ notifications: rows });
});

app.patch('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
  const notifId = sanitizeText(req.params.id, 80);
  db.prepare(
    `UPDATE notifications SET is_read = 1 WHERE notification_id = ? AND user_id = ?`
  ).run(notifId, req.user!.user_id);
  res.json({ ok: true });
});

app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE user_id = ?`).run(req.user!.user_id);
  res.json({ ok: true });
});

// Admin Dashboard Endpoints
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const users = db
    .prepare(
      `SELECT user_id, name, email, phone, role, created_at FROM users ORDER BY created_at DESC`
    )
    .all();

  const items = db
    .prepare(
      `SELECT i.*, u.name as reporter_name, u.email as reporter_email
       FROM items i
       JOIN users u ON i.user_id = u.user_id
       ORDER BY i.created_at DESC`
    )
    .all();

  const claims = db
    .prepare(
      `SELECT c.*, i.item_name, i.item_type, i.status as item_status,
              claimant.name as claimant_name, claimant.email as claimant_email,
              owner.name as owner_name
       FROM claims c
       JOIN items i ON c.item_id = i.item_id
       JOIN users claimant ON c.claimant_id = claimant.user_id
       JOIN users owner ON i.user_id = owner.user_id
       ORDER BY c.created_at DESC`
    )
    .all();

  const messages = db
    .prepare(`SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 30`)
    .all();

  res.json({ users, items, claims, messages });
});

app.patch('/api/admin/items/:id/status', requireAdmin, (req, res) => {
  const itemId = sanitizeText(req.params.id, 80);
  const status = sanitizeText(req.body?.status, 30);
  if (!VALID_STATUSES.has(status)) {
    res.status(400).json({ error: 'Invalid status value.' });
    return;
  }
  const existing = db.prepare(`SELECT item_id FROM items WHERE item_id = ?`).get(itemId);
  if (!existing) {
    res.status(404).json({ error: 'Item not found.' });
    return;
  }
  db.prepare(`UPDATE items SET status = ? WHERE item_id = ?`).run(status, itemId);
  res.json({ item_id: itemId, status });
});

app.delete('/api/admin/users/:id', requireAdmin, (req: AuthedRequest, res) => {
  const targetId = sanitizeText(req.params.id, 80);
  if (targetId === req.user!.user_id) {
    res.status(400).json({ error: 'You cannot delete your own active administrator account.' });
    return;
  }
  const existing = db.prepare(`SELECT user_id FROM users WHERE user_id = ?`).get(targetId);
  if (!existing) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  db.prepare(`DELETE FROM users WHERE user_id = ?`).run(targetId);
  res.json({ deleted: true, user_id: targetId });
});

// Public Contact Form
app.post('/api/contact', (req, res) => {
  const name = sanitizeText(req.body?.name, 80);
  const email = sanitizeText(req.body?.email, 160).toLowerCase();
  const subject = sanitizeText(req.body?.subject, 120);
  const message = sanitizeText(req.body?.message, 1500);

  if (name.length < 2 || !isValidEmail(email) || subject.length < 3 || message.length < 10) {
    res.status(400).json({ error: 'Please complete all contact fields accurately.' });
    return;
  }

  db.prepare(
    `INSERT INTO contact_messages (message_id, name, email, subject, message, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(`msg-${crypto.randomUUID()}`, name, email, subject, message, new Date().toISOString());

  res.status(201).json({ received: true });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LOSTLINK server listening on http://localhost:${PORT}`);
  });
}

startServer();
