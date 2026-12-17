import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import path from 'node:path';

const dbPath = path.resolve(process.cwd(), 'lostlink.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS users (
    user_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('user', 'admin')),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS items (
    item_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    item_name TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    item_type TEXT NOT NULL CHECK (item_type IN ('Lost', 'Found')),
    date TEXT NOT NULL,
    location TEXT NOT NULL,
    image_url TEXT NOT NULL DEFAULT '',
    identifying_features TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL CHECK (status IN ('Available', 'Claim Pending', 'Approved', 'Returned')),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS claims (
    claim_id TEXT PRIMARY KEY,
    item_id TEXT NOT NULL REFERENCES items(item_id) ON DELETE CASCADE,
    claimant_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    claim_description TEXT NOT NULL,
    claim_status TEXT NOT NULL CHECK (claim_status IN ('Pending', 'Approved', 'Rejected')),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS notifications (
    notification_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    related_item_id TEXT,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS contact_messages (
    message_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_meta (
    meta_key TEXT PRIMARY KEY,
    meta_value TEXT NOT NULL
  );
`);

function hashSamplePassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function seedInitialSampleData(): void {
  const seeded = db
    .prepare(`SELECT meta_value FROM app_meta WHERE meta_key = 'sample_seeded'`)
    .get() as { meta_value?: string } | undefined;

  if (seeded?.meta_value === '1') {
    return;
  }

  const existingItems = db
    .prepare(`SELECT COUNT(*) as count FROM items`)
    .get() as { count: number };

  if (existingItems.count > 0) {
    db.prepare(
      `INSERT OR REPLACE INTO app_meta (meta_key, meta_value) VALUES ('sample_seeded', '1')`
    ).run();
    return;
  }

  const now = new Date();
  const daysAgo = (days: number): string => {
    const d = new Date(now.getTime() - days * 86400000);
    return d.toISOString().slice(0, 10);
  };
  const isoAgo = (days: number): string => {
    return new Date(now.getTime() - days * 86400000).toISOString();
  };

  const sampleUsers = [
    {
      user_id: 'usr-sample-aarav',
      name: 'Aarav Sharma',
      email: 'aarav.sharma@campus.edu',
      phone: '+91 98765 43210',
      password_hash: hashSamplePassword('Student#2026'),
      role: 'user',
      created_at: isoAgo(12),
    },
    {
      user_id: 'usr-sample-meera',
      name: 'Meera Nair',
      email: 'meera.nair@campus.edu',
      phone: '+91 98450 11223',
      password_hash: hashSamplePassword('Student#2026'),
      role: 'user',
      created_at: isoAgo(10),
    },
    {
      user_id: 'usr-sample-rohan',
      name: 'Rohan Verma',
      email: 'rohan.verma@campus.edu',
      phone: '+91 97310 66554',
      password_hash: hashSamplePassword('Student#2026'),
      role: 'user',
      created_at: isoAgo(9),
    },
  ];

  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (user_id, name, email, phone, password_hash, role, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  for (const u of sampleUsers) {
    insertUser.run(u.user_id, u.name, u.email, u.phone, u.password_hash, u.role, u.created_at);
  }

  const sampleItems = [
    {
      item_id: 'itm-lost-headphones',
      user_id: 'usr-sample-aarav',
      item_name: 'Sony Midnight Blue Wireless Headphones',
      category: 'Electronics',
      description:
        'Matte midnight blue over-ear Bluetooth headphones left on a study desk near the window outlets.',
      item_type: 'Lost',
      date: daysAgo(3),
      location: 'Central Library 2nd Floor',
      image_url: '/src/assets/images/item_headphones_1797518646755.jpg',
      identifying_features: 'Small scuff on right earcup rim and subtle initial sticker inside headband',
      status: 'Available',
      created_at: isoAgo(3),
    },
    {
      item_id: 'itm-found-headphones',
      user_id: 'usr-sample-meera',
      item_name: 'Blue Wireless Over-Ear Headphones',
      category: 'Electronics',
      description:
        'Found dark navy blue Bluetooth over-ear headphones on a reading table near power sockets.',
      item_type: 'Found',
      date: daysAgo(2),
      location: 'Central Library Reading Room',
      image_url: '/src/assets/images/item_headphones_1797518646755.jpg',
      identifying_features: 'Right earcup has a light scratch; turned in to library reception',
      status: 'Available',
      created_at: isoAgo(2),
    },
    {
      item_id: 'itm-lost-calculator',
      user_id: 'usr-sample-rohan',
      item_name: 'TI-84 Plus Graphing Calculator',
      category: 'Electronics',
      description:
        'Dark gray scientific graphing calculator misplaced along with a silver metal pen after signals lab.',
      item_type: 'Lost',
      date: daysAgo(4),
      location: 'Engineering Block B Lab 204',
      image_url: '/src/assets/images/item_calculator_1797518647407.jpg',
      identifying_features: 'Name label scratched off back cover; silver knurled pen attached',
      status: 'Available',
      created_at: isoAgo(4),
    },
    {
      item_id: 'itm-found-calculator',
      user_id: 'usr-sample-aarav',
      item_name: 'Scientific Graphing Calculator and Silver Pen',
      category: 'Electronics',
      description:
        'Found a dark gray TI-84 graphing calculator with a metallic silver pen at workstation 12.',
      item_type: 'Found',
      date: daysAgo(4),
      location: 'Engineering Block B CSE Lab',
      image_url: '/src/assets/images/item_calculator_1797518647407.jpg',
      identifying_features: 'Silver knurled pen beside it; sinusoidal graph on screen history',
      status: 'Available',
      created_at: isoAgo(4),
    },
    {
      item_id: 'itm-lost-wallet',
      user_id: 'usr-sample-meera',
      item_name: 'Navy Leather Cardholder Wallet & Keys',
      category: 'ID & Cards',
      description:
        'Slim dark navy leather card wallet holding student ID and two keys on a brushed steel carabiner.',
      item_type: 'Lost',
      date: daysAgo(5),
      location: 'Student Union Cafeteria',
      image_url: '/src/assets/images/item_wallet_1797518647313.jpg',
      identifying_features: 'Engraved steel tag on keyring and blue transit card in front slot',
      status: 'Claim Pending',
      created_at: isoAgo(5),
    },
    {
      item_id: 'itm-found-wallet',
      user_id: 'usr-sample-rohan',
      item_name: 'Dark Blue Card Wallet with Silver Keyring',
      category: 'ID & Cards',
      description:
        'Found a navy leather cardholder next to a silver carabiner with brass and silver keys outside cafeteria.',
      item_type: 'Found',
      date: daysAgo(5),
      location: 'Student Union Patio',
      image_url: '/src/assets/images/item_wallet_1797518647313.jpg',
      identifying_features: 'Includes campus ID card and engraved metal key tag',
      status: 'Available',
      created_at: isoAgo(5),
    },
    {
      item_id: 'itm-returned-backpack',
      user_id: 'usr-sample-aarav',
      item_name: 'Slate Blue Canvas Laptop Backpack',
      category: 'Bags & Luggage',
      description:
        'Structured slate-blue and charcoal canvas commuter backpack with 15-inch laptop sleeve and notebooks.',
      item_type: 'Found',
      date: daysAgo(8),
      location: 'Main Auditorium Lobby',
      image_url: '/src/assets/images/item_backpack_1797518646417.jpg',
      identifying_features: 'Charcoal top flap with dual metal hooks and side water bottle pocket',
      status: 'Returned',
      created_at: isoAgo(8),
    },
    {
      item_id: 'itm-lost-textbook',
      user_id: 'usr-sample-meera',
      item_name: 'Database System Concepts 7th Edition',
      category: 'Books & Stationery',
      description:
        'Hardcover textbook with blue sticky tabs on normalization and transaction chapters.',
      item_type: 'Lost',
      date: daysAgo(6),
      location: 'Academic Block C Lecture Hall 3',
      image_url: '',
      identifying_features: 'Handwritten ER diagram note tucked inside chapter 6',
      status: 'Available',
      created_at: isoAgo(6),
    },
  ];

  const insertItem = db.prepare(`
    INSERT INTO items (
      item_id, user_id, item_name, category, description, item_type,
      date, location, image_url, identifying_features, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const item of sampleItems) {
    insertItem.run(
      item.item_id,
      item.user_id,
      item.item_name,
      item.category,
      item.description,
      item.item_type,
      item.date,
      item.location,
      item.image_url,
      item.identifying_features,
      item.status,
      item.created_at
    );
  }

  db.prepare(`
    INSERT INTO claims (claim_id, item_id, claimant_id, claim_description, claim_status, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    'clm-sample-1',
    'itm-returned-backpack',
    'usr-sample-rohan',
    'Contains my algorithms notebook and blue USB-C charger inside the front zippered pocket.',
    'Approved',
    isoAgo(7)
  );

  db.prepare(`
    INSERT INTO claims (claim_id, item_id, claimant_id, claim_description, claim_status, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    'clm-sample-2',
    'itm-lost-wallet',
    'usr-sample-rohan',
    'Found a matching navy leather wallet near the Student Union patio; can verify the key tag engraving.',
    'Pending',
    isoAgo(4)
  );

  db.prepare(`
    INSERT INTO notifications (notification_id, user_id, message, related_item_id, is_read, created_at)
    VALUES (?, ?, ?, ?, 0, ?)
  `).run(
    'ntf-sample-1',
    'usr-sample-aarav',
    'Possible Match (91%): "Blue Wireless Over-Ear Headphones" reported Found near Central Library Reading Room.',
    'itm-found-headphones',
    isoAgo(2)
  );

  db.prepare(
    `INSERT OR REPLACE INTO app_meta (meta_key, meta_value) VALUES ('sample_seeded', '1')`
  ).run();
}
