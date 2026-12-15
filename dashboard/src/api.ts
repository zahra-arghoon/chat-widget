const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
};

export type AuthTokens = {
  access_token: string;
  refresh_token: string;
  user: AuthUser;
};

export type SiteMembersResponse = {
  members: Array<{
    id: string;
    userId: string;
    status: 'active';
    role: string;
    email?: string;
    name?: string;
  }>;
  pendingInvites: Array<{
    id: string;
    email: string;
    role: string;
    expiresAt: string;
    lastSentAt: string;
  }>;
};

export type InviteDetails = {
  email: string;
  siteName: string;
  role: string;
  requiresLogin: boolean;
};

export type Visitor = {
  id: string;
  publicId: string;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  firstSeenAt?: string;
  lastSeenAt?: string;
};

export type VisitorSession = {
  id: string;
  userAgent?: string | null;
  ip?: string | null;
  country?: string | null;
  device?: string | null;
  browser?: string | null;
  os?: string | null;
  socketConnectionId?: string | null;
  createdAt: string;
  endedAt?: string | null;
};

export type SiteConfig = {
  welcomeMessage: string;
  prechatEnabled: boolean;
  requiredVisitorFields: Array<'name' | 'email' | 'phone'>;
  color: string;
  autoOpenDelay: number;
  waitThresholdSeconds: number;
  widgetSettings: Record<string, unknown>;
};

export type SiteSummary = { id: string; name: string; domain: string; color: string; role: string };
export type SiteDetails = { id: string; name: string; domain: string; ownerId: string; siteKey: string; apiKey: string; config: SiteConfig };
export type ConversationDetails = {
  id: string;
  status: string;
  priority: string;
  createdAt: string;
  updatedAt: string;
  assignedOperatorId: string | null;
  visitor: Visitor | null;
  participants?: Array<{ id: string; userId: string; role: string; endedAt: string | null }>;
};

export type InboxItem = {
  id: string;
  status: string;
  priority: string;
  title?: string | null;
  updatedAt: string;
  needsAnswer: boolean;
  visitor?: {
    id: string;
    name?: string | null;
    email?: string | null;
    publicId: string;
  } | null;
  assignedOperator?: { id: string; name?: string | null; email: string } | null;
  lastMessage?: { text?: string | null; senderType: string; createdAt: string } | null;
};

export type InboxResponse = {
  queue: InboxItem[];
  assignedToMe: InboxItem[];
  participating: InboxItem[];
  otherOperators: InboxItem[];
};

export type AttentionConversation = {
  id: string;
  status: string;
  priority: string;
  title?: string | null;
  visitor?: InboxItem['visitor'];
  lastMessage: { text?: string | null; createdAt: string };
  waitingSince: string;
  waitSeconds: number;
  assigneeAway: boolean;
  hasActiveParticipant: boolean;
};

export type AttentionGroup = {
  key: string;
  operator: { id: string; name?: string | null; email: string } | null;
  status: 'online' | 'offline' | 'away' | null;
  waitingConversationCount: number;
  oldestWaitSeconds: number;
  oldestWaitingSince: string;
  conversations: AttentionConversation[];
};

export type AttentionResponse = {
  thresholdSeconds: number;
  groups: AttentionGroup[];
};

export type OperatorAvailabilityStatus = 'online' | 'offline' | 'away';

export type ConversationMessage = {
  id: string;
  conversationId: string;
  senderId: string | null;
  senderType: 'visitor' | 'operator' | 'internal' | 'system';
  text: string | null;
  fileId: string | null;
  createdAt: string;
  editedAt: string | null;
  readAt: string | null;
  deletedAt: string | null;
};

export type ConversationHistoryItem =
  | { type: 'message'; createdAt: string; message: ConversationMessage }
  | {
      type: 'event';
      createdAt: string;
      event: {
        id: string;
        type: string;
        metadata: Record<string, unknown>;
        createdAt: string;
        actor: { id: string; name: string; email: string } | null;
      };
    };

export function getToken() {
  return localStorage.getItem('goftino_token');
}

function getRefreshToken() {
  return localStorage.getItem('goftino_refresh_token');
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem('goftino_token', token);
  else localStorage.removeItem('goftino_token');
  window.dispatchEvent(new Event('goftino-token'));
}

export function setRefreshToken(token: string | null) {
  if (token) localStorage.setItem('goftino_refresh_token', token);
  else localStorage.removeItem('goftino_refresh_token');
}

async function refreshAccessToken(): Promise<void> {
  const accessToken = getToken();
  const refreshToken = getRefreshToken();
  if (!refreshToken) throw new Error('Session has expired');

  const res = await fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (getToken() !== accessToken) return;
  if (!res.ok) {
    setToken(null);
    setRefreshToken(null);
    throw new Error('Session has expired');
  }
  const tokens = (await res.json()) as AuthTokens;
  if (getToken() !== accessToken) return;
  setRefreshToken(tokens.refresh_token);
  setToken(tokens.access_token);
}

let refreshInFlight: Promise<void> | undefined;

async function request<T>(
  path: string,
  options: RequestInit = {},
  retryAfterRefresh = true,
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (
    res.status === 401 &&
    retryAfterRefresh &&
    path !== '/auth/refresh' &&
    path !== '/auth/logout' &&
    path !== '/auth/login' && token &&
    getRefreshToken()
  ) {
    if (getToken() === token) {
      refreshInFlight ??= refreshAccessToken().finally(() => { refreshInFlight = undefined; });
      await refreshInFlight;
    }
    if (!getToken()) throw new Error('Session has expired');
    return request<T>(path, options, false);
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const message = Array.isArray(body.message) ? body.message.join(' · ') : body.message;
    throw new Error(message || `Request failed (${res.status})`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  validateInvite: (token: string) =>
    request<InviteDetails>(
      `/auth/invites/validate?token=${encodeURIComponent(token)}`,
    ),
  login: (email: string, password: string) =>
    request<AuthTokens>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  completeInvite: (token: string, password: string, name?: string) =>
    request<AuthTokens>('/auth/complete-invite', {
      method: 'POST',
      body: JSON.stringify({ token, password, name }),
    }),
  acceptInvite: (token: string) =>
    request<{ message: string; siteId: string; siteName?: string; role: string }>(
      '/auth/accept-invite',
      {
        method: 'POST',
        body: JSON.stringify({ token }),
      },
    ),
  registerOwner: (payload: Record<string, unknown>) =>
    request<AuthTokens>('/users/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () =>
    request<
      AuthUser & {
        sites: Array<{ siteId: string; role: string; siteName?: string }>;
      }
    >('/auth/me'),
  sites: () =>
    request<SiteSummary[]>(
      '/sites',
    ),
  site: (id: string) =>
    request<SiteDetails>(
      `/sites/${id}`,
    ),
  createSite: (payload: { name: string; domain: string; color?: string }) =>
    request<SiteDetails>('/sites', { method: 'POST', body: JSON.stringify(payload) }),
  updateSite: (id: string, payload: { name?: string; domain?: string }) =>
    request(`/sites/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteSite: (id: string) =>
    request<void>(`/sites/${id}`, { method: 'DELETE' }),
  regenerateSiteApiKey: (id: string) =>
    request<{ apiKey: string }>(`/sites/${id}/regenerate-api-key`, { method: 'POST' }),
  transferSiteOwnership: (id: string, newOwnerId: string) =>
    request(`/sites/${id}/transfer-ownership`, {
      method: 'POST',
      body: JSON.stringify({ newOwnerId }),
    }),
  siteConfig: (id: string) => request<SiteConfig>(`/sites/${id}/config`),
  updateSiteConfig: (id: string, payload: Partial<SiteConfig>) =>
    request<SiteConfig>(`/sites/${id}/config`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  inbox: (siteId: string) =>
    request<InboxResponse>(`/conversations?siteId=${siteId}`),
  attention: (siteId: string) =>
    request<AttentionResponse>(`/conversations/attention?siteId=${siteId}`),
  assignConversation: (id: string, operatorId: string) =>
    request(`/conversations/${id}/assign`, {
      method: 'POST',
      body: JSON.stringify({ operatorId }),
    }),
  bulkAssignConversations: (siteId: string, operatorId: string, conversationIds: string[]) =>
    request('/conversations/bulk-assign', {
      method: 'POST',
      body: JSON.stringify({ siteId, operatorId, conversationIds }),
    }),
  bulkTransferConversations: (siteId: string, fromOperatorId: string, newOperatorId: string) =>
    request('/conversations/bulk-transfer', {
      method: 'POST',
      body: JSON.stringify({ siteId, fromOperatorId, newOperatorId }),
    }),
  addConversationParticipant: (id: string, userId: string) =>
    request(`/conversations/${id}/participants`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),
  updateConversation: (id: string, payload: { status?: 'resolved' | 'closed' }) =>
    request(`/conversations/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  conversation: (id: string) => request<ConversationDetails>(`/conversations/${id}`),
  requestConversationJoin: (id: string, type: 'join' | 'takeover') =>
    request(`/conversations/${id}/join-requests`, {
      method: 'POST',
      body: JSON.stringify({ type }),
    }),
  approveJoinRequest: (id: string, requestId: string) =>
    request(`/conversations/${id}/join-requests/${requestId}/approve`, { method: 'POST' }),
  rejectJoinRequest: (id: string, requestId: string) =>
    request(`/conversations/${id}/join-requests/${requestId}/reject`, { method: 'POST' }),
  messages: (conversationId: string) =>
    request<ConversationMessage[]>(`/conversations/${conversationId}/messages`),
  history: (conversationId: string) =>
    request<{ items: ConversationHistoryItem[] }>(`/conversations/${conversationId}/history`),
  sendMessage: (conversationId: string, text: string, internal = false) =>
    request<ConversationMessage>(`/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({
        text,
        senderType: internal ? 'internal' : 'operator',
      }),
    }),
  updateMessage: (conversationId: string, id: string, text: string) =>
    request<ConversationMessage>(`/conversations/${conversationId}/messages/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ text }),
    }),
  deleteMessage: (conversationId: string, id: string) =>
    request<ConversationMessage>(`/conversations/${conversationId}/messages/${id}`, {
      method: 'DELETE',
    }),
  markMessagesRead: (conversationId: string) =>
    request<ConversationMessage[]>(`/conversations/${conversationId}/messages/read`, {
      method: 'POST',
    }),
  members: (siteId: string) =>
    request<SiteMembersResponse>(`/sites/${siteId}/members`),
  inviteMember: (
    siteId: string,
    payload: { email: string; role?: string },
  ) =>
    request<{
      invite: {
        id: string;
        email: string;
        role: string;
        expiresAt: string;
        status: 'pending';
      };
    }>(`/sites/${siteId}/members`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  resendInvite: (siteId: string, inviteId: string) =>
    request<{
      invite: {
        id: string;
        email: string;
        role: string;
        expiresAt: string;
        lastSentAt: string;
        status: 'pending';
      };
    }>(`/sites/${siteId}/invites/${inviteId}/resend`, {
      method: 'POST',
    }),
  revokeInvite: (siteId: string, inviteId: string) =>
    request<void>(`/sites/${siteId}/invites/${inviteId}`, {
      method: 'DELETE',
    }),
  updateMemberRole: (siteId: string, memberId: string, role: string) =>
    request(`/sites/${siteId}/members/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  removeMember: (
    siteId: string,
    memberId: string,
    reassignToUserId?: string,
  ) =>
    request<void>(`/sites/${siteId}/members/${memberId}`, {
      method: 'DELETE',
      body: JSON.stringify({ reassignToUserId }),
    }),
  visitors: (siteId: string) => request<Visitor[]>(`/visitors?siteId=${siteId}`),
  visitor: (id: string) => request<Visitor>(`/visitors/${id}`),
  updateVisitor: (
    id: string,
    payload: Partial<Pick<Visitor, 'name' | 'email' | 'phone'>>,
  ) =>
    request<Visitor>(`/visitors/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteVisitor: (id: string) =>
    request<void>(`/visitors/${id}`, { method: 'DELETE' }),
  visitorSessions: (id: string) =>
    request<VisitorSession[]>(`/visitors/${id}/sessions`),
  updateMe: (payload: {
    name?: string;
    email?: string;
    phone?: string;
    password?: string;
  }) =>
    request<AuthUser>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteAccount: () => request<void>('/users/me', { method: 'DELETE' }),
  logout: () =>
    request<{ message: string }>(
      '/auth/logout',
      {
        method: 'POST',
        body: JSON.stringify({ refreshToken: getRefreshToken() }),
      },
      false,
    ),
  updateStatus: (siteId: string, status: 'online' | 'offline' | 'away') =>
    request('/operator-status/me', {
      method: 'PUT',
      body: JSON.stringify({ siteId, status }),
    }),
  operatorStatuses: (siteId: string) =>
    request<Array<{ siteMemberId: string; status: OperatorAvailabilityStatus }>>(`/operator-status?siteId=${encodeURIComponent(siteId)}`),
  operatorStatus: (siteId: string) =>
    request<{ status: OperatorAvailabilityStatus }>(`/operator-status/me?siteId=${siteId}`),
};

export { API_URL };
