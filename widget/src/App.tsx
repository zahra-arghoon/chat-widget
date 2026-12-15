import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { io } from 'socket.io-client';
import {
  deleteVisitorMessage,
  getConfig,
  getStoredPublicId,
  identifyVisitor,
  loadPublicSite,
  markVisitorMessagesRead,
  sendVisitorMessage,
  updateVisitorMessage,
  type PublicSite,
  type VisitorField,
  type VisitorMessage,
} from './api';
import { Composer } from './components/Composer';
import { MessageRow } from './components/MessageRow';
import { Prechat } from './components/Prechat';
import { formatDay, onColor, safeColor, sameDay, shade, toFaDigits, withAlpha } from './format';
import { AlertIcon, ArrowDownIcon, ChatIcon, ChevronDownIcon, CloseIcon } from './icons';
import { playChime } from './sound';
import { styles } from './styles';
import { fromServer, type ChatMessage } from './types';

type Session = { siteId: string; sessionToken: string };
type ConnState = 'idle' | 'online' | 'reconnecting';

const DEFAULT_WELCOME = 'سلام! 👋 خوشحال می‌شویم کمکتان کنیم. سوالتان را بپرسید.';
const DEFAULT_SUBTITLE = 'معمولاً در چند دقیقه پاسخ می‌دهیم';
const GROUP_GAP_MS = 5 * 60 * 1000;

const session = {
  get: (k: string) => {
    try {
      return sessionStorage.getItem(`goftino:${k}`);
    } catch {
      return null;
    }
  },
  set: (k: string) => {
    try {
      sessionStorage.setItem(`goftino:${k}`, '1');
    } catch {
      /* ignore */
    }
  },
};

export default function WidgetApp() {
  const config = useMemo(() => getConfig(), []);
  const [site, setSite] = useState<PublicSite | null>(null);
  const [open, setOpen] = useState(false);
  const [teaser, setTeaser] = useState(false);
  const [auth, setAuth] = useState<Session | null>(null);
  const [conversationId, setConversationId] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [identifying, setIdentifying] = useState(false);
  const [error, setError] = useState('');
  const [conn, setConn] = useState<ConnState>('idle');
  const [atBottom, setAtBottom] = useState(true);
  const [hasNewBelow, setHasNewBelow] = useState(false);

  const openRef = useRef(open);
  openRef.current = open;
  const authRef = useRef(auth);
  authRef.current = auth;
  const listRef = useRef<HTMLDivElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);

  const cfg = site?.config;
  const ws = cfg?.widgetSettings || {};
  const color = safeColor(cfg?.color);
  const title = ws.title?.trim() || site?.name || 'پشتیبانی';
  const initial = title.trim().charAt(0) || 'گ';
  const welcome = cfg?.welcomeMessage?.trim() || DEFAULT_WELCOME;
  const requiredFields = cfg?.requiredVisitorFields || [];
  const needsPrechat = requiredFields.length > 0 && !auth && !getStoredPublicId();
  const teaserText = ws.teaser === undefined ? welcome : ws.teaser.trim();
  const position = ws.position === 'left' ? 'left' : 'right';

  /* ---------- bootstrap ---------- */

  const identify = useCallback(async (meta?: Partial<Record<VisitorField, string>>) => {
    setIdentifying(true);
    try {
      const data = await identifyVisitor(meta);
      const next = { siteId: data.siteId, sessionToken: data.sessionToken };
      setAuth(next);
      setConversationId(data.conversation?.id || '');
      const server = data.messages.filter((m) => m.senderType !== 'internal').map(fromServer);
      // keep messages that are still being sent (the first message triggers identify mid-send)
      setMessages((cur) => [...server, ...cur.filter((m) => m.status !== 'sent' && !server.some((x) => x.id === m.id))]);
      return next;
    } finally {
      setIdentifying(false);
    }
  }, []);

  useEffect(() => {
    if (!config.siteKey) {
      setError('کلید سایت (siteKey) تنظیم نشده است.');
      return;
    }
    loadPublicSite()
      .then((s) => {
        setSite(s);
        if (getStoredPublicId()) void identify().catch((e: Error) => setError(e.message));
      })
      .catch((e: Error) => setError(e.message));
  }, [config.siteKey, identify]);

  /* ---------- teaser & auto-open ---------- */

  useEffect(() => {
    if (!site || open || !teaserText || session.get('teaser-dismissed')) return;
    const t = window.setTimeout(() => setTeaser(true), 3500);
    return () => window.clearTimeout(t);
  }, [site, open, teaserText]);

  useEffect(() => {
    const delay = cfg?.autoOpenDelay || 0;
    if (!site || delay <= 0 || session.get('auto-opened')) return;
    const t = window.setTimeout(() => {
      session.set('auto-opened');
      setOpen(true);
    }, delay * 1000);
    return () => window.clearTimeout(t);
  }, [site, cfg?.autoOpenDelay]);

  useEffect(() => {
    if (open) setTeaser(false);
  }, [open]);

  /* ---------- public API & keyboard ---------- */

  useEffect(() => {
    window.Goftino = {
      open: () => setOpen(true),
      close: () => setOpen(false),
      toggle: () => setOpen((v) => !v),
    };
    return () => {
      delete window.Goftino;
    };
  }, []);

  /* ---------- realtime ---------- */

  const markRead = useCallback(() => {
    const a = authRef.current;
    if (!a || !conversationId || !openRef.current || document.hidden) return;
    markVisitorMessagesRead({ conversationId, sessionToken: a.sessionToken })
      .then((updated) => {
        if (!updated?.length) return;
        const byId = new Map(updated.map((m) => [m.id, m]));
        setMessages((cur) => cur.map((m) => (byId.has(m.id) ? { ...m, ...byId.get(m.id)!, status: 'sent' } : m)));
      })
      .catch(() => undefined);
  }, [conversationId]);

  useEffect(() => {
    if (!auth || !conversationId) return;
    const socket = io(`${config.apiUrl}/realtime`, {
      auth: { visitorSessionToken: auth.sessionToken },
      transports: ['websocket', 'polling'],
    });
    let wasOnline = false;
    socket.on('connected', () => {
      socket.emit('join_conversation', { conversationId }, (res: { ok: boolean }) => {
        if (!res?.ok) setError('اتصال به گفتگو برقرار نشد.');
        else {
          wasOnline = true;
          setConn('online');
          markRead();
        }
      });
    });
    socket.on('disconnect', () => {
      if (wasOnline) setConn('reconnecting');
    });
    socket.on('message', (m: VisitorMessage) => {
      if (m.senderType === 'visitor' || m.senderType === 'internal') return;
      setMessages((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, fromServer(m)]));
      if (!openRef.current || document.hidden) playChime();
      markRead();
    });
    socket.on('message_updated', (m: VisitorMessage) => {
      if (m.senderType === 'internal') return;
      setMessages((cur) => cur.map((x) => (x.id === m.id ? { ...x, ...m, status: 'sent' } : x)));
    });
    return () => {
      socket.disconnect();
      setConn('idle');
    };
  }, [auth, conversationId, config.apiUrl, markRead]);

  useEffect(() => {
    if (open) markRead();
    const onVis = () => !document.hidden && markRead();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [open, markRead]);

  /* ---------- scrolling ---------- */

  const scrollToBottom = useCallback((smooth = true) => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    setHasNewBelow(false);
  }, []);

  useEffect(() => {
    if (open) requestAnimationFrame(() => scrollToBottom(false));
  }, [open, scrollToBottom]);

  const lastId = messages[messages.length - 1]?.id;
  useEffect(() => {
    if (!open || !lastId) return;
    const last = messages[messages.length - 1];
    if (atBottom || last.senderType === 'visitor') requestAnimationFrame(() => scrollToBottom());
    else setHasNewBelow(true);
    // only react to new messages, not to scroll position changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastId, open]);

  /* ---------- actions ---------- */

  async function deliver(localId: string, text: string) {
    try {
      const a = authRef.current ?? (await identify());
      const result = await sendVisitorMessage({ siteId: a.siteId, sessionToken: a.sessionToken, text });
      setConversationId(result.conversation.id);
      setMessages((cur) => {
        const withoutDupe = cur.filter((m) => m.id !== result.message.id);
        const sent = fromServer(result.message);
        return withoutDupe.some((m) => m.id === localId)
          ? withoutDupe.map((m) => (m.id === localId ? sent : m))
          : [...withoutDupe, sent];
      });
    } catch (e) {
      setMessages((cur) => cur.map((m) => (m.id === localId ? { ...m, status: 'failed' } : m)));
      setError(e instanceof Error ? e.message : 'پیام ارسال نشد.');
    }
  }

  function send(text: string) {
    setError('');
    const localId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setMessages((cur) => [
      ...cur,
      {
        id: localId,
        text,
        senderType: 'visitor',
        fileId: null,
        editedAt: null,
        readAt: null,
        deletedAt: null,
        createdAt: new Date().toISOString(),
        status: 'sending',
      },
    ]);
    void deliver(localId, text);
  }

  function retry(message: ChatMessage) {
    setMessages((cur) => cur.map((m) => (m.id === message.id ? { ...m, status: 'sending' } : m)));
    void deliver(message.id, message.text || '');
  }

  async function edit(message: ChatMessage, text: string) {
    if (!auth) return;
    try {
      const updated = await updateVisitorMessage({ id: message.id, sessionToken: auth.sessionToken, text });
      setMessages((cur) => cur.map((m) => (m.id === updated.id ? fromServer(updated) : m)));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ویرایش پیام ممکن نشد.');
      throw e;
    }
  }

  async function remove(message: ChatMessage) {
    if (!auth) return;
    try {
      const updated = await deleteVisitorMessage({ id: message.id, sessionToken: auth.sessionToken });
      setMessages((cur) => cur.map((m) => (m.id === updated.id ? fromServer(updated) : m)));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'حذف پیام ممکن نشد.');
      throw e;
    }
  }

  async function startPrechat(values: Partial<Record<VisitorField, string>>) {
    setError('');
    try {
      await identify(values);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'شروع گفتگو ممکن نشد.');
    }
  }

  function close() {
    setOpen(false);
    requestAnimationFrame(() => launcherRef.current?.focus());
  }

  /* ---------- derived ---------- */

  const visible = messages.filter((m) => m.senderType !== 'internal');
  const unread = visible.filter((m) => m.senderType === 'operator' && !m.readAt && !m.deletedAt).length;
  const showQuickReplies = !needsPrechat && !visible.some((m) => m.senderType === 'visitor') && (ws.quickReplies?.length ?? 0) > 0;

  const timeline: ChatMessage[] = [
    {
      id: 'welcome',
      text: welcome,
      senderType: 'system',
      fileId: null,
      editedAt: null,
      readAt: null,
      deletedAt: null,
      createdAt: visible[0]?.createdAt || new Date().toISOString(),
      status: 'sent',
    },
    ...visible,
  ];

  const brandDark = shade(color, -0.28);
  const rootStyle = {
    '--brand': color,
    '--brand-dark': brandDark,
    '--on-brand': onColor(color),
    '--brand-soft': withAlpha(color, 0.12),
  } as CSSProperties;

  if (!site && !error) return null;

  return (
    <div
      className={`root ${position} ${open ? 'is-open' : ''}`}
      style={rootStyle}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) close();
      }}
    >
      <style>{styles}</style>

      {open && (
        <section className="panel" role="dialog" aria-label={`گفتگو با ${title}`}>
          <header className="header">
            <div className="header-row">
              <div className="brand-avatar" aria-hidden="true">
                {initial}
              </div>
              <div className="header-text">
                <div className="title">{title}</div>
                <div className="subtitle">{ws.subtitle?.trim() || DEFAULT_SUBTITLE}</div>
              </div>
              <button type="button" className="icon-btn" aria-label="بستن گفتگو" onClick={close}>
                <ChevronDownIcon size={22} />
              </button>
            </div>
          </header>

          {conn === 'reconnecting' && (
            <div className="conn" role="status">
              <span className="spin" aria-hidden="true" /> در حال اتصال دوباره…
            </div>
          )}
          {error && (
            <div className="banner" role="alert">
              <AlertIcon size={16} />
              <span>{error}</span>
              <button type="button" aria-label="بستن پیام خطا" onClick={() => setError('')}>
                <CloseIcon size={16} />
              </button>
            </div>
          )}

          {!site ? (
            <div className="loading">
              <span className="spin" aria-label="در حال بارگذاری" />
            </div>
          ) : (
            <>
              <div className="scroller">
                <div
                  ref={listRef}
                  className="messages"
                  role="log"
                  aria-live="polite"
                  aria-label="پیام‌ها"
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
                    setAtBottom(near);
                    if (near) setHasNewBelow(false);
                  }}
                >
                  {timeline.map((m, i) => {
                    const prev = timeline[i - 1];
                    const next = timeline[i + 1];
                    const mine = m.senderType === 'visitor';
                    const side = (x?: ChatMessage) => (x ? (x.senderType === 'visitor' ? 'me' : 'them') : null);
                    const newDay = !prev || !sameDay(prev.createdAt, m.createdAt);
                    const breaksWith = (a?: ChatMessage, b?: ChatMessage) =>
                      !a || !b || side(a) !== side(b) || !sameDay(a.createdAt, b.createdAt) ||
                      Math.abs(+new Date(b.createdAt) - +new Date(a.createdAt)) > GROUP_GAP_MS;
                    const answered = mine && timeline.slice(i + 1).some((x) => x.senderType === 'operator');
                    const canChange = mine && m.status === 'sent' && !m.deletedAt && !answered && Boolean(auth);
                    return (
                      <Fragment key={m.id}>
                        {newDay && (
                          <div className="day">
                            <span>{formatDay(m.createdAt)}</span>
                          </div>
                        )}
                        <MessageRow
                          message={m}
                          mine={mine}
                          first={breaksWith(prev, m)}
                          last={breaksWith(m, next)}
                          initial={initial}
                          canChange={canChange}
                          onRetry={() => retry(m)}
                          onEdit={(text) => edit(m, text)}
                          onDelete={() => remove(m)}
                        />
                      </Fragment>
                    );
                  })}

                  {needsPrechat && <Prechat fields={requiredFields} busy={identifying} onSubmit={startPrechat} />}

                  {showQuickReplies && (
                    <div className="quick">
                      {ws.quickReplies!.map((q, i) => (
                        <button key={q} type="button" className="chip" style={{ animationDelay: `${i * 60}ms` }} onClick={() => send(q)}>
                          {q}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {hasNewBelow && (
                  <button type="button" className="new-pill" onClick={() => scrollToBottom()}>
                    پیام جدید <ArrowDownIcon size={14} />
                  </button>
                )}
              </div>

              {!needsPrechat && <Composer autoFocus={open} disabled={identifying} onSend={send} />}
            </>
          )}
        </section>
      )}

      {teaser && !open && (
        <div
          className="teaser"
          role="button"
          tabIndex={0}
          onClick={() => setOpen(true)}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setOpen(true)}
        >
          {teaserText}
          <button
            type="button"
            className="teaser-close"
            aria-label="بستن"
            onClick={(e) => {
              e.stopPropagation();
              setTeaser(false);
              session.set('teaser-dismissed');
            }}
          >
            <CloseIcon size={14} />
          </button>
        </div>
      )}

      <button
        ref={launcherRef}
        type="button"
        className={`launcher ${open ? 'is-open' : ''}`}
        aria-label={open ? 'بستن گفتگو' : unread ? `باز کردن گفتگو، ${toFaDigits(unread)} پیام خوانده‌نشده` : 'گفتگو با پشتیبانی'}
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <span className="ic ic-chat">
          <ChatIcon size={28} />
        </span>
        <span className="ic ic-close">
          <CloseIcon size={26} />
        </span>
        {!open && unread > 0 && <span className="badge">{toFaDigits(unread)}</span>}
      </button>
    </div>
  );
}
