export type UserRole = 'user' | 'admin';
export type ItemType = 'Lost' | 'Found';
export type ItemStatus = 'Available' | 'Claim Pending' | 'Approved' | 'Returned';
export type ClaimStatus = 'Pending' | 'Approved' | 'Rejected';

export const ITEM_CATEGORIES = [
  'Electronics',
  'ID & Cards',
  'Bags & Luggage',
  'Keys',
  'Books & Stationery',
  'Accessories',
  'Clothing',
  'Other',
] as const;

export const ITEM_STATUSES: ItemStatus[] = [
  'Available',
  'Claim Pending',
  'Approved',
  'Returned',
];

export interface User {
  user_id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  created_at: string;
}

export interface ItemReport {
  item_id: string;
  user_id: string;
  item_name: string;
  category: string;
  description: string;
  item_type: ItemType;
  date: string;
  location: string;
  image_url: string;
  identifying_features: string;
  status: ItemStatus;
  created_at: string;
  reporter_name?: string;
  reporter_email?: string;
  reporter_contact?: {
    email: string;
    phone: string;
  } | null;
}

export interface SmartMatchItem {
  item: ItemReport;
  score: number;
  reasons: string[];
}

export interface SmartMatchPair {
  pairId: string;
  lostItem: ItemReport;
  foundItem: ItemReport;
  score: number;
  reasons: string[];
}

export interface ClaimRecord {
  claim_id: string;
  item_id: string;
  claimant_id: string;
  claim_description: string;
  claim_status: ClaimStatus;
  created_at: string;
  item_name?: string;
  item_type?: ItemType;
  category?: string;
  item_status?: ItemStatus;
  location?: string;
  image_url?: string;
  claimant_name?: string;
  claimant_email?: string | null;
  claimant_phone?: string | null;
  owner_name?: string;
  owner_email?: string | null;
  owner_phone?: string | null;
}

export interface NotificationRecord {
  notification_id: string;
  user_id: string;
  message: string;
  related_item_id: string | null;
  is_read: number;
  created_at: string;
}

export interface PlatformStats {
  totalLost: number;
  totalFound: number;
  totalReturned: number;
  totalAvailable: number;
  totalUsers: number;
  activeMatches: number;
}

export interface ContactMessage {
  message_id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  created_at: string;
}

export type PageRoute =
  | 'home'
  | 'browse'
  | 'matches'
  | 'report'
  | 'dashboard'
  | 'admin'
  | 'auth';
