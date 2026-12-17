import type {
  ClaimRecord,
  ContactMessage,
  ItemReport,
  ItemStatus,
  ItemType,
  NotificationRecord,
  PlatformStats,
  SmartMatchItem,
  SmartMatchPair,
  User,
} from './types';

// Keep auth bearer token strictly in JS memory (never in localStorage/sessionStorage)
let memoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (memoryAuthToken) {
    headers.set('Authorization', `Bearer ${memoryAuthToken}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof data?.error === 'string' ? data.error : 'Request failed.';
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  getStats: () => apiRequest<PlatformStats>('/api/stats'),

  getAdminStatus: () =>
    apiRequest<{ adminExists: boolean; envPasscodeConfigured: boolean }>('/api/auth/admin-status'),

  register: (payload: { name: string; email: string; phone: string; password: string }) =>
    apiRequest<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    apiRequest<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminSetup: (payload: { name: string; email: string; phone: string; password: string }) =>
    apiRequest<{ token: string; user: User }>('/api/auth/admin-setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminPasscodeLogin: (payload: { email: string; passcode: string; name?: string }) =>
    apiRequest<{ token: string; user: User }>('/api/auth/admin-passcode-login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => apiRequest<{ user: User; unreadNotifications: number }>('/api/auth/me'),

  uploadImage: (file: File) => {
    const form = new FormData();
    form.append('image', file);
    return apiRequest<{ image_url: string }>('/api/upload', {
      method: 'POST',
      body: form,
    });
  },

  listItems: (params: {
    q?: string;
    type?: string;
    category?: string;
    location?: string;
    dateFrom?: string;
    dateTo?: string;
    status?: string;
    sort?: string;
    mine?: boolean;
  } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== false) {
        qs.set(k, String(v));
      }
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<{ items: ItemReport[] }>(`/api/items${suffix}`);
  },

  getItemDetails: (itemId: string) =>
    apiRequest<{ item: ItemReport; matches: SmartMatchItem[]; claims: ClaimRecord[] }>(
      `/api/items/${encodeURIComponent(itemId)}`
    ),

  createItem: (payload: {
    item_name: string;
    category: string;
    description: string;
    item_type: ItemType;
    date: string;
    location: string;
    image_url: string;
    identifying_features: string;
  }) =>
    apiRequest<{ item: ItemReport; matches: SmartMatchItem[] }>('/api/items', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateItem: (
    itemId: string,
    payload: Partial<{
      item_name: string;
      category: string;
      description: string;
      date: string;
      location: string;
      image_url: string;
      identifying_features: string;
      status: ItemStatus;
    }>
  ) =>
    apiRequest<{ item: ItemReport }>(`/api/items/${encodeURIComponent(itemId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteItem: (itemId: string) =>
    apiRequest<{ deleted: boolean }>(`/api/items/${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
    }),

  markReturned: (itemId: string) =>
    apiRequest<{ status: ItemStatus }>(`/api/items/${encodeURIComponent(itemId)}/return`, {
      method: 'POST',
    }),

  getSmartMatches: (mine = false) =>
    apiRequest<{ matches: SmartMatchPair[] }>(`/api/matches${mine ? '?mine=true' : ''}`),

  getMyClaims: () =>
    apiRequest<{ outgoing: ClaimRecord[]; incoming: ClaimRecord[] }>('/api/claims'),

  submitClaim: (payload: { item_id: string; claim_description: string }) =>
    apiRequest<{ claim: ClaimRecord }>('/api/claims', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reviewClaim: (claimId: string, claim_status: 'Approved' | 'Rejected') =>
    apiRequest<{ claim_id: string; claim_status: string }>(
      `/api/claims/${encodeURIComponent(claimId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ claim_status }),
      }
    ),

  getNotifications: () =>
    apiRequest<{ notifications: NotificationRecord[] }>('/api/notifications'),

  markNotificationRead: (notificationId: string) =>
    apiRequest<{ ok: boolean }>(`/api/notifications/${encodeURIComponent(notificationId)}/read`, {
      method: 'PATCH',
    }),

  markAllNotificationsRead: () =>
    apiRequest<{ ok: boolean }>('/api/notifications/read-all', {
      method: 'POST',
    }),

  getAdminOverview: () =>
    apiRequest<{
      users: User[];
      items: ItemReport[];
      claims: ClaimRecord[];
      messages: ContactMessage[];
    }>('/api/admin/overview'),

  adminUpdateItemStatus: (itemId: string, status: ItemStatus) =>
    apiRequest<{ item_id: string; status: ItemStatus }>(
      `/api/admin/items/${encodeURIComponent(itemId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }
    ),

  adminDeleteUser: (userId: string) =>
    apiRequest<{ deleted: boolean }>(`/api/admin/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    }),

  sendContact: (payload: { name: string; email: string; subject: string; message: string }) =>
    apiRequest<{ received: boolean }>('/api/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
