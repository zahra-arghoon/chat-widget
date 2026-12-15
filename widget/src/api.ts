type GoftinoConfig = {
  siteKey: string;
  apiUrl?: string;
};

export type SenderType = 'visitor' | 'operator' | 'system' | 'internal';

export type VisitorMessage = {
  id: string;
  text: string | null;
  senderType: SenderType;
  fileId: string | null;
  editedAt: string | null;
  readAt: string | null;
  deletedAt: string | null;
  createdAt: string;
};

export type VisitorConversation = {
  id: string;
  status: 'open' | 'resolved' | 'closed';
  title: string | null;
  updatedAt: string;
};

export type VisitorField = 'name' | 'email' | 'phone';

export type WidgetSettings = {
  title?: string;
  subtitle?: string;
  position?: 'right' | 'left';
  quickReplies?: string[];
  teaser?: string;
};

export type PublicSite = {
  id: string;
  name: string;
  siteKey: string;
  config: {
    welcomeMessage?: string;
    color?: string;
    prechatEnabled?: boolean;
    requiredVisitorFields?: VisitorField[];
    autoOpenDelay?: number;
    widgetSettings?: WidgetSettings;
  } | null;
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
    Goftino?: { open(): void; close(): void; toggle(): void };
  }
}

const DEFAULT_API = 'http://localhost:3000';

export function getConfig(): Required<GoftinoConfig> {
  const cfg = window.GoftinoConfig || {
    siteKey: new URLSearchParams(window.location.search).get('siteKey') || '',
  };
  return {
    siteKey: cfg.siteKey,
    apiUrl: (cfg.apiUrl || import.meta.env.VITE_API_URL || DEFAULT_API).replace(/\/$/, ''),
  };
}

const publicIdKey = (siteKey: string) => `goftino:visitor:${siteKey}:public-id`;

export function getStoredPublicId() {
  try {
    return localStorage.getItem(publicIdKey(getConfig().siteKey));
  } catch {
    return null;
  }
}

function storePublicId(publicId: string) {
  try {
    localStorage.setItem(publicIdKey(getConfig().siteKey), publicId);
  } catch {
    /* storage unavailable (private mode) — the visitor stays anonymous */
  }
}

const ERRORS: Record<string, string> = {
  'Failed to fetch': 'اتصال به سرور برقرار نشد. اینترنت خود را بررسی کنید.',
  'Site not found': 'این گفتگو در دسترس نیست.',
};

async function readError(res: Response, fallback: string): Promise<never> {
  const body = await res.json().catch(() => ({}));
  const raw = Array.isArray(body.message) ? body.message[0] : body.message;
  throw new Error(ERRORS[raw] || fallback);
}

async function call<T>(path: string, init: RequestInit, fallback: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${getConfig().apiUrl}${path}`, init);
  } catch {
    throw new Error(ERRORS['Failed to fetch']);
  }
  if (!res.ok) await readError(res, fallback);
  return res.json() as Promise<T>;
}

const json = (token?: string): HeadersInit => ({
  'Content-Type': 'application/json',
  ...(token ? { 'x-visitor-session-token': token } : {}),
});

export function loadPublicSite() {
  return call<PublicSite>(
    `/sites/public/${encodeURIComponent(getConfig().siteKey)}`,
    {},
    'این گفتگو در دسترس نیست.',
  );
}

export async function identifyVisitor(meta?: Partial<Record<VisitorField, string>>) {
  const data = await call<IdentifyVisitorResponse>(
    '/visitor-auth/identify',
    {
      method: 'POST',
      headers: json(),
      body: JSON.stringify({
        siteKey: getConfig().siteKey,
        visitorPublicId: getStoredPublicId() || undefined,
        userAgent: navigator.userAgent,
        ...meta,
      }),
    },
    'شروع گفتگو ممکن نشد. دوباره تلاش کنید.',
  );
  storePublicId(data.visitor.publicId);
  return data;
}

export function sendVisitorMessage(input: { siteId: string; sessionToken: string; text: string }) {
  return call<{ conversation: VisitorConversation; message: VisitorMessage }>(
    '/conversations/visitor/message',
    {
      method: 'POST',
      headers: json(input.sessionToken),
      body: JSON.stringify({ siteId: input.siteId, text: input.text }),
    },
    'پیام ارسال نشد.',
  );
}

export function updateVisitorMessage(input: { id: string; sessionToken: string; text: string }) {
  return call<VisitorMessage>(
    `/conversations/visitor/messages/${input.id}`,
    { method: 'PATCH', headers: json(input.sessionToken), body: JSON.stringify({ text: input.text }) },
    'ویرایش پیام ممکن نشد.',
  );
}

export function deleteVisitorMessage(input: { id: string; sessionToken: string }) {
  return call<VisitorMessage>(
    `/conversations/visitor/messages/${input.id}`,
    { method: 'DELETE', headers: json(input.sessionToken) },
    'حذف پیام ممکن نشد.',
  );
}

export function markVisitorMessagesRead(input: { conversationId: string; sessionToken: string }) {
  return call<VisitorMessage[]>(
    '/conversations/visitor/messages/read',
    {
      method: 'POST',
      headers: json(input.sessionToken),
      body: JSON.stringify({ conversationId: input.conversationId }),
    },
    '',
  );
}
