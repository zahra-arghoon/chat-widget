type GoftinoConfig = {
  siteKey: string;
  apiUrl?: string;
};

export type VisitorMessage = {
  id: string;
  text: string | null;
  senderType: 'visitor' | 'operator' | 'system' | 'internal';
  fileId: string | null;
  editedAt: string | null;
  readAt: string | null;
  deletedAt: string | null;
  createdAt: string;
};

export type VisitorConversation = {
  id: string;
  status: 'open' | 'pending' | 'resolved' | 'closed';
  title: string | null;
  updatedAt: string;
};

export type IdentifyVisitorResponse = {
  visitor: {
    publicId: string;
    name?: string;
    email?: string;
    phone?: string;
    siteId: string;
  };
  sessionToken: string;
  siteId: string;
  conversation: VisitorConversation | null;
  messages: VisitorMessage[];
};

declare global {
  interface Window {
    GoftinoConfig?: GoftinoConfig;
  }
}

const DEFAULT_API = 'http://localhost:3000';

function getConfig(): Required<GoftinoConfig> {
  const cfg = window.GoftinoConfig || {
    siteKey: new URLSearchParams(window.location.search).get('siteKey') || '',
  };
  return {
    siteKey: cfg.siteKey,
    apiUrl: cfg.apiUrl || import.meta.env.VITE_API_URL || DEFAULT_API,
  };
}

const publicIdKey = (siteKey: string) =>
  `goftino:visitor:${siteKey}:public-id`;

export function getStoredPublicId() {
  return localStorage.getItem(publicIdKey(getConfig().siteKey));
}

export function storePublicId(publicId: string) {
  localStorage.setItem(publicIdKey(getConfig().siteKey), publicId);
}

export async function identifyVisitor(meta?: {
  name?: string;
  email?: string;
  phone?: string;
}) {
  const { siteKey, apiUrl } = getConfig();
  const res = await fetch(`${apiUrl}/visitor-auth/identify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      siteKey,
      visitorPublicId: getStoredPublicId() || undefined,
      userAgent: navigator.userAgent,
      ...meta,
    }),
  });
  if (!res.ok) {
    throw new Error('Failed to identify visitor');
  }
  const data = await res.json();
  storePublicId(data.visitor.publicId);
  return data as IdentifyVisitorResponse;
}

export async function sendVisitorMessage(input: {
  siteId: string;
  sessionToken: string;
  text: string;
}) {
  const { apiUrl } = getConfig();
  const res = await fetch(`${apiUrl}/conversations/visitor/message`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-visitor-session-token': input.sessionToken,
    },
    body: JSON.stringify({ siteId: input.siteId, text: input.text }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || 'Failed to send message');
  }
  return res.json() as Promise<{
    conversation: VisitorConversation;
    message: VisitorMessage;
  }>;
}

export async function updateVisitorMessage(input: {
  id: string;
  sessionToken: string;
  text: string;
}) {
  const { apiUrl } = getConfig();
  const res = await fetch(`${apiUrl}/conversations/visitor/messages/${input.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'x-visitor-session-token': input.sessionToken },
    body: JSON.stringify({ text: input.text }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Failed to edit message');
  return res.json() as Promise<VisitorMessage>;
}

export async function deleteVisitorMessage(input: { id: string; sessionToken: string }) {
  const { apiUrl } = getConfig();
  const res = await fetch(`${apiUrl}/conversations/visitor/messages/${input.id}`, {
    method: 'DELETE',
    headers: { 'x-visitor-session-token': input.sessionToken },
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Failed to delete message');
  return res.json() as Promise<VisitorMessage>;
}

export async function markVisitorMessagesRead(input: {
  conversationId: string;
  sessionToken: string;
}) {
  const { apiUrl } = getConfig();
  const res = await fetch(`${apiUrl}/conversations/visitor/messages/read`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-visitor-session-token': input.sessionToken },
    body: JSON.stringify({ conversationId: input.conversationId }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Failed to mark messages read');
  return res.json() as Promise<VisitorMessage[]>;
}

export async function loadPublicSite() {
  const { siteKey, apiUrl } = getConfig();
  const res = await fetch(`${apiUrl}/sites/public/${siteKey}`);
  if (!res.ok) throw new Error('Site not found');
  return res.json() as Promise<{
    id: string;
    name: string;
    siteKey: string;
    config: {
      welcomeMessage?: string;
      color?: string;
      prechatEnabled?: boolean;
      requiredVisitorFields?: Array<'name' | 'email' | 'phone'>;
    } | null;
  }>;
}

export { getConfig };
