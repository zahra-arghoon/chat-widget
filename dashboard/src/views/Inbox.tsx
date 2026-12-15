import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  api,
  type ConversationDetails,
  type ConversationHistoryItem,
  type ConversationMessage,
  type InboxItem,
  type InboxResponse,
  type Visitor,
  type VisitorSession,
} from '../api';
import { useApp, useSocketEvent } from '../lib/app';
import { toMessage } from '../lib/errors';
import {
  displayName,
  formatDateTime,
  formatDay,
  formatListTime,
  formatRelative,
  formatTime,
  parseDevice,
  sameDay,
} from '../lib/format';
import {
  ArchiveIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  CheckIcon,
  ClockIcon,
  DeviceIcon,
  DoubleCheckIcon,
  EditIcon,
  HandIcon,
  InboxIcon,
  LockIcon,
  MailIcon,
  MoreIcon,
  PanelIcon,
  PhoneIcon,
  SearchIcon,
  SendIcon,
  SwapIcon,
  TrashIcon,
  UserIcon,
  UserPlusIcon,
} from '../ui/icons';
import { Avatar, Badge, Button, EmptyState, IconButton, Input, Kbd, Segmented, Skeleton } from '../ui/kit';
import { ConfirmModal, MenuItem, Popover, useToast } from '../ui/overlay';
import { CONVO_STATUS, MemberPicker, describeEvent } from './shared';

type Tab = keyof InboxResponse;

const TABS: Array<{ value: Tab; label: string }> = [
  { value: 'assignedToMe', label: 'من' },
  { value: 'queue', label: 'صف' },
  { value: 'participating', label: 'همکاری' },
  { value: 'otherOperators', label: 'دیگران' },
];

const drafts = new Map<string, string>();

export function InboxView({ inbox, loading, reload }: { inbox: InboxResponse; loading: boolean; reload: () => Promise<void> }) {
  const [tab, setTab] = useState<Tab>('assignedToMe');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(() => sessionStorage.getItem('goftino_convo'));
  const [showInfo, setShowInfo] = useState(() => localStorage.getItem('goftino_info') !== '0');
  const searchRef = useRef<HTMLInputElement>(null);
  const autoTabbed = useRef(false);

  useEffect(() => {
    if (loading || autoTabbed.current) return;
    autoTabbed.current = true;
    if (!inbox.assignedToMe.length && inbox.queue.length) setTab('queue');
  }, [loading, inbox]);

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    if (id) sessionStorage.setItem('goftino_convo', id);
    else sessionStorage.removeItem('goftino_convo');
  }, []);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const items = [...inbox[tab]].sort((a, b) => {
      if (a.needsAnswer !== b.needsAnswer) return a.needsAnswer ? -1 : 1;
      return +new Date(b.lastMessage?.createdAt || b.updatedAt) - +new Date(a.lastMessage?.createdAt || a.updatedAt);
    });
    if (!q) return items;
    return items.filter((c) =>
      `${c.visitor?.name || ''} ${c.visitor?.email || ''} ${c.lastMessage?.text || ''}`.toLowerCase().includes(q),
    );
  }, [inbox, tab, query]);

  const all = useMemo(() => Object.values(inbox).flat() as InboxItem[], [inbox]);
  const selected = all.find((c) => c.id === selectedId) || null;
  const participating = inbox.participating.some((c) => c.id === selectedId);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing = /INPUT|TEXTAREA|SELECT/.test(target.tagName);
      if (e.key === '/' && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        const idx = list.findIndex((c) => c.id === selectedId);
        const next = list[Math.max(0, Math.min(list.length - 1, idx + (e.key === 'ArrowDown' ? 1 : -1)))];
        if (next) select(next.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [list, selectedId, select]);

  const toggleInfo = () => {
    localStorage.setItem('goftino_info', showInfo ? '0' : '1');
    setShowInfo(!showInfo);
  };

  return (
    <div className={`inbox ${selected && showInfo ? 'with-info' : ''} ${selected ? 'has-selection' : ''}`}>
      <aside className="convo-list" aria-label="فهرست گفتگوها">
        <div className="convo-list-head">
          <Input
            ref={searchRef}
            placeholder="جستجو در گفتگوها…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            leading={<SearchIcon size={17} />}
            trailing={!query ? <Kbd>/</Kbd> : undefined}
            aria-label="جستجو"
          />
          <Segmented
            label="دسته‌بندی گفتگوها"
            size="sm"
            value={tab}
            onChange={setTab}
            options={TABS.map((t) => ({ ...t, count: inbox[t.value].length }))}
          />
        </div>
        <div className="convo-items">
          {loading ? (
            Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="convo" style={{ cursor: 'default' }}>
                <Skeleton width={38} height={38} radius={19} />
                <div className="convo-body" style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4 }}>
                  <Skeleton width="55%" />
                  <Skeleton width="85%" height={10} />
                </div>
              </div>
            ))
          ) : list.length ? (
            list.map((c) => <ConversationRow key={c.id} item={c} active={c.id === selectedId} onClick={() => select(c.id)} />)
          ) : (
            <EmptyState icon={<InboxIcon size={24} />} title={query ? 'نتیجه‌ای پیدا نشد' : EMPTY_TEXT[tab].title}>
              {query ? 'عبارت دیگری را امتحان کنید.' : EMPTY_TEXT[tab].text}
            </EmptyState>
          )}
        </div>
      </aside>

      {selected ? (
        <Thread
          key={selected.id}
          conversation={selected}
          participating={participating}
          reloadInbox={reload}
          infoOpen={showInfo}
          onToggleInfo={toggleInfo}
          onBack={() => select(null)}
        />
      ) : (
        <section className="thread">
          <div className="thread-empty">
            <EmptyState icon={<ChatArt />} title="یک گفتگو را انتخاب کنید">
              پیام‌های بازدیدکنندگان این‌جا نمایش داده می‌شود. گفتگوهای «منتظر پاسخ» بالای فهرست می‌آیند.
              <div className="hints">
                <span>
                  <Kbd>/</Kbd> جستجو
                </span>
                <span>
                  <Kbd>Alt</Kbd>+<Kbd>↑↓</Kbd> گفتگوی قبلی/بعدی
                </span>
                <span>
                  <Kbd>Enter</Kbd> ارسال
                </span>
              </div>
            </EmptyState>
          </div>
        </section>
      )}

      {selected && showInfo && <InfoPanel conversation={selected} onClose={toggleInfo} />}
    </div>
  );
}

const EMPTY_TEXT: Record<Tab, { title: string; text: string }> = {
  assignedToMe: { title: 'گفتگوی بازی ندارید', text: 'وقتی به پیامی از «صف» پاسخ دهید، آن گفتگو به شما سپرده می‌شود.' },
  queue: { title: 'صف خالی است 🎉', text: 'هیچ بازدیدکننده‌ای منتظر نیست.' },
  participating: { title: 'در گفتگویی همکاری نمی‌کنید', text: 'با «درخواست کمک» می‌توانید به گفتگوی همکاران بپیوندید.' },
  otherOperators: { title: 'گفتگویی برای همکاران نیست', text: 'گفتگوهای سپرده‌شده به دیگر اعضای تیم این‌جا دیده می‌شود.' },
};

function ChatArt() {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 11.5c0 3.6-3.4 6.5-7.5 6.5-.9 0-1.8-.1-2.6-.4L7 19l.9-2.8A6.2 6.2 0 0 1 6 11.5C6 7.9 9.4 5 13.5 5S21 7.9 21 11.5Z" />
      <path d="M3.5 14.5A5 5 0 0 1 3 12.3c0-2 1.2-3.8 3-4.8" />
    </svg>
  );
}

function ConversationRow({ item, active, onClick }: { item: InboxItem; active: boolean; onClick: () => void }) {
  const { user } = useApp();
  const name = displayName(item.visitor);
  const last = item.lastMessage;
  const prefix = last?.senderType === 'operator' ? 'شما: ' : last?.senderType === 'internal' ? 'یادداشت: ' : '';
  const status = CONVO_STATUS[item.status];
  return (
    <button type="button" className={`convo ${active ? 'is-active' : ''} ${item.needsAnswer ? 'needs' : ''}`} onClick={onClick} aria-current={active || undefined}>
      <Avatar name={name} seed={item.visitor?.publicId || item.id} size={38} />
      <div className="convo-body">
        <div className="convo-top">
          <span className="convo-name">{name}</span>
          <span className="convo-time">{formatListTime(last?.createdAt || item.updatedAt)}</span>
        </div>
        <div className="convo-snippet" dir="auto">
          {last ? prefix + (last.text || '📎 فایل') : 'بدون پیام'}
        </div>
        <div className="convo-foot">
          {item.needsAnswer && (
            <Badge tone="warn" dot>
              منتظر پاسخ
            </Badge>
          )}
          {status && item.status !== 'open' && <Badge tone={status.tone}>{status.label}</Badge>}
          {item.assignedOperator && item.assignedOperator.id !== user.id && (
            <span className="convo-assignee">
              <Avatar name={displayName(item.assignedOperator, 'همکار')} seed={item.assignedOperator.id} size={18} />
              {item.assignedOperator.name || item.assignedOperator.email}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

/* =================== Thread =================== */

type Pending = { tempId: string; text: string; internal: boolean; createdAt: string };

function Thread({
  conversation,
  participating,
  reloadInbox,
  infoOpen,
  onToggleInfo,
  onBack,
}: {
  conversation: InboxItem;
  participating: boolean;
  reloadInbox: () => Promise<void>;
  infoOpen: boolean;
  onToggleInfo: () => void;
  onBack: () => void;
}) {
  const { user, isAdmin, socket, memberName } = useApp();
  const toast = useToast();
  const id = conversation.id;
  const [history, setHistory] = useState<ConversationHistoryItem[] | null>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [picker, setPicker] = useState<null | 'assign' | 'participant'>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [deleting, setDeleting] = useState<ConversationMessage | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);

  const assigneeId = conversation.assignedOperator?.id || null;
  const mine = assigneeId === user.id;
  const canWrite = conversation.status !== 'closed' && (!assigneeId || mine || participating);
  const canManage = mine || isAdmin;
  const name = displayName(conversation.visitor);

  const load = useCallback(async () => {
    try {
      const { items } = await api.history(id);
      setHistory(items);
      return items;
    } catch (e) {
      toast.error(toMessage(e));
      setHistory([]);
      return [];
    }
  }, [id, toast]);

  const markRead = useCallback(
    (items: ConversationHistoryItem[]) => {
      if (!mine) return;
      const unread = items.some((i) => i.type === 'message' && i.message.senderType === 'visitor' && !i.message.readAt);
      if (unread) void api.markMessagesRead(id).then(() => reloadInbox()).catch(() => undefined);
    },
    [id, mine, reloadInbox],
  );

  useEffect(() => {
    void load().then(markRead);
  }, [load, markRead]);

  useEffect(() => {
    if (!socket) return;
    const join = () => socket.emit('join_conversation', { conversationId: id });
    join();
    socket.on('connected', join);
    return () => {
      socket.off('connected', join);
    };
  }, [socket, id]);

  useSocketEvent<ConversationMessage>('message', (m) => {
    if (m.conversationId !== id) return;
    setHistory((cur) =>
      !cur || cur.some((i) => i.type === 'message' && i.message.id === m.id)
        ? cur
        : [...cur, { type: 'message' as const, createdAt: m.createdAt, message: m }],
    );
    if (m.senderType === 'visitor') markRead([{ type: 'message', createdAt: m.createdAt, message: m }]);
  });
  useSocketEvent<ConversationMessage>('message_updated', (m) => {
    if (m.conversationId !== id) return;
    setHistory((cur) => cur && cur.map((i) => (i.type === 'message' && i.message.id === m.id ? { ...i, message: m } : i)));
  });
  useSocketEvent<{ conversationId: string }>('timeline_updated', (p) => {
    if (p?.conversationId === id) void load();
  });

  /* keep the view pinned to the newest message when the reader is already at the bottom */
  const count = (history?.length || 0) + pending.length;
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && nearBottom.current) el.scrollTop = el.scrollHeight;
  }, [count]);

  async function send(text: string, internal: boolean) {
    const tempId = `tmp-${Date.now()}`;
    nearBottom.current = true;
    setPending((p) => [...p, { tempId, text, internal, createdAt: new Date().toISOString() }]);
    try {
      const m = await api.sendMessage(id, text, internal);
      setHistory((cur) =>
        cur && !cur.some((i) => i.type === 'message' && i.message.id === m.id)
          ? [...cur, { type: 'message', createdAt: m.createdAt, message: m }]
          : cur,
      );
      void reloadInbox();
      return true;
    } catch (e) {
      toast.error(toMessage(e));
      return false;
    } finally {
      setPending((p) => p.filter((x) => x.tempId !== tempId));
    }
  }

  async function act(fn: () => Promise<unknown>, success: string) {
    try {
      await fn();
      toast.success(success);
      void reloadInbox();
      void load();
    } catch (e) {
      toast.error(toMessage(e));
      throw e;
    }
  }

  const items = history || [];
  const handledRequests = new Set(
    items
      .filter((i) => i.type === 'event' && /participant_join_(approved|rejected)/.test(i.event.type))
      .map((i) => (i.type === 'event' ? String(i.event.metadata?.requestId) : '')),
  );

  return (
    <section className="thread" aria-label={`گفتگو با ${name}`}>
      <header className="thread-head">
        <IconButton label="بازگشت به فهرست" className="only-mobile" onClick={onBack}>
          <ArrowRightIcon size={20} />
        </IconButton>
        <Avatar name={name} seed={conversation.visitor?.publicId || id} size={40} />
        <div className="thread-who">
          <div className="thread-name">{name}</div>
          <div className="thread-meta">
            <Badge tone={CONVO_STATUS[conversation.status]?.tone || 'neutral'} dot>
              {CONVO_STATUS[conversation.status]?.label || conversation.status}
            </Badge>
            <span>·</span>
            <span>{assigneeId ? `مسئول: ${memberName(assigneeId)}` : 'در صف — بدون مسئول'}</span>
          </div>
        </div>
        <div className="thread-actions">
          {canManage && conversation.status === 'open' && (
            <Button variant="secondary" size="sm" icon={<CheckCircleIcon size={17} />} onClick={() => void act(() => api.updateConversation(id, { status: 'resolved' }), 'گفتگو حل‌شده علامت خورد.').catch(() => undefined)}>
              حل شد
            </Button>
          )}
          <Popover
            align="end"
            width={240}
            trigger={(p) => (
              <IconButton label="گزینه‌های بیشتر" {...p}>
                <MoreIcon size={20} />
              </IconButton>
            )}
          >
            {(close) => (
              <div role="menu">
                {assigneeId && !mine && !participating && (
                  <>
                    <MenuItem icon={<HandIcon size={18} />} onClick={() => { close(); void act(() => api.requestConversationJoin(id, 'join'), 'درخواست کمک برای مسئول گفتگو ارسال شد.').catch(() => undefined); }}>
                      درخواست کمک
                    </MenuItem>
                    <MenuItem icon={<SwapIcon size={18} />} onClick={() => { close(); void act(() => api.requestConversationJoin(id, 'takeover'), 'درخواست واگذاری ارسال شد.').catch(() => undefined); }}>
                      درخواست واگذاری به من
                    </MenuItem>
                  </>
                )}
                {isAdmin && (
                  <>
                    <MenuItem icon={<SwapIcon size={18} />} onClick={() => { close(); setPicker('assign'); }}>
                      واگذاری به…
                    </MenuItem>
                    <MenuItem icon={<UserPlusIcon size={18} />} onClick={() => { close(); setPicker('participant'); }}>
                      افزودن همکار…
                    </MenuItem>
                  </>
                )}
                {canManage && conversation.status !== 'closed' && (
                  <MenuItem icon={<ArchiveIcon size={18} />} onClick={() => { close(); setConfirmClose(true); }}>
                    بستن گفتگو
                  </MenuItem>
                )}
                <div className="menu-sep" />
                <MenuItem icon={<PanelIcon size={18} />} onClick={() => { close(); onToggleInfo(); }}>
                  {infoOpen ? 'پنهان کردن جزئیات' : 'نمایش جزئیات'}
                </MenuItem>
              </div>
            )}
          </Popover>
          {!infoOpen && (
            <IconButton label="جزئیات بازدیدکننده" onClick={onToggleInfo}>
              <PanelIcon size={20} />
            </IconButton>
          )}
        </div>
      </header>

      <div
        className="thread-scroll"
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
        }}
      >
        <div className="thread-inner" role="log" aria-live="polite">
          {history === null ? (
            <ThreadSkeleton />
          ) : (
            items.map((item, index) => {
              const prev = items[index - 1];
              const daySep = !prev || !sameDay(prev.createdAt, item.createdAt);
              let node: ReactNode;
              if (item.type === 'event') {
                if (item.event.type === 'message_edited' || item.event.type === 'message_deleted') return null;
                const text = describeEvent(item.event, memberName);
                if (!text) return null;
                const requestId = String(item.event.metadata?.requestId || '');
                const isOpenRequest =
                  item.event.type === 'participant_join_requested' && canManage && item.event.actor?.id !== user.id && !handledRequests.has(requestId);
                node = (
                  <div className="event">
                    <span className="event-pill">
                      <ClockIcon size={13} />
                      {text}
                      <span className="subtle">{formatTime(item.createdAt)}</span>
                      {isOpenRequest && (
                        <>
                          <Button size="sm" variant="primary" onClick={() => void act(() => api.approveJoinRequest(id, requestId), 'درخواست پذیرفته شد.').catch(() => undefined)}>
                            پذیرفتن
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => void act(() => api.rejectJoinRequest(id, requestId), 'درخواست رد شد.').catch(() => undefined)}>
                            رد
                          </Button>
                        </>
                      )}
                    </span>
                  </div>
                );
              } else {
                const m = item.message;
                const prevMsg = prev?.type === 'message' ? prev.message : null;
                const nextItem = items[index + 1];
                const nextMsg = nextItem?.type === 'message' ? nextItem.message : null;
                const sameAuthor = (a: ConversationMessage | null, b: ConversationMessage | null) =>
                  !!a && !!b && (a.senderType === 'visitor') === (b.senderType === 'visitor') && a.senderId === b.senderId &&
                  Math.abs(+new Date(a.createdAt) - +new Date(b.createdAt)) < 5 * 60 * 1000;
                const first = daySep || !sameAuthor(prevMsg, m);
                const last = !nextMsg || !sameAuthor(m, nextMsg) || !sameDay(m.createdAt, nextMsg.createdAt);
                const laterReply = items.slice(index + 1).some(
                  (n) => n.type === 'message' && ((m.senderType === 'operator' && n.message.senderType === 'visitor') || (m.senderType === 'visitor' && n.message.senderType === 'operator')),
                );
                const canChange = m.senderId === user.id && !m.deletedAt && (m.senderType === 'internal' || (m.senderType === 'operator' && !laterReply));
                node = (
                  <MessageBubble
                    message={m}
                    first={first}
                    last={last}
                    visitorName={name}
                    visitorSeed={conversation.visitor?.publicId || id}
                    canChange={canChange}
                    onDelete={() => setDeleting(m)}
                  />
                );
              }
              return (
                <Fragment key={item.type === 'message' ? item.message.id : `e-${item.event.id}`}>
                  {daySep && <div className="day-sep">{formatDay(item.createdAt)}</div>}
                  {node}
                </Fragment>
              );
            })
          )}
          {pending.map((p) => (
            <div key={p.tempId} className="msg from-team first">
              <div className="msg-avatar" />
              <div className="msg-col">
                <div className={`bubble is-pending ${p.internal ? 'is-note' : ''}`} dir="auto">
                  {p.text}
                  <div className="bubble-meta">
                    <ClockIcon size={12} /> در حال ارسال
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {canWrite ? (
        <Composer conversationId={id} onSend={send} visitorName={name} />
      ) : (
        <div className="composer">
          <div className="composer-locked">
            <LockIcon size={18} />
            <span>
              {conversation.status === 'closed'
                ? 'این گفتگو بسته شده است.'
                : `این گفتگو به ${memberName(assigneeId)} سپرده شده. برای پاسخ دادن، درخواست کمک یا واگذاری بدهید.`}
            </span>
            {conversation.status !== 'closed' && (
              <>
                <Button size="sm" icon={<HandIcon size={16} />} onClick={() => void act(() => api.requestConversationJoin(id, 'join'), 'درخواست کمک ارسال شد.').catch(() => undefined)}>
                  درخواست کمک
                </Button>
                <Button size="sm" variant="ghost" onClick={() => void act(() => api.requestConversationJoin(id, 'takeover'), 'درخواست واگذاری ارسال شد.').catch(() => undefined)}>
                  واگذاری به من
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      <MemberPicker
        open={picker === 'assign'}
        onClose={() => setPicker(null)}
        title="واگذاری گفتگو"
        description="گفتگو به عضو انتخاب‌شده سپرده می‌شود."
        confirmLabel="واگذاری"
        exclude={assigneeId ? [assigneeId] : []}
        onPick={async (m) => {
          if (m) await act(() => api.assignConversation(id, m.userId), `گفتگو به ${m.name || m.email} سپرده شد.`);
        }}
      />
      <MemberPicker
        open={picker === 'participant'}
        onClose={() => setPicker(null)}
        title="افزودن همکار به گفتگو"
        description="همکار می‌تواند در کنار مسئول، به بازدیدکننده پاسخ دهد."
        confirmLabel="افزودن"
        exclude={assigneeId ? [assigneeId] : []}
        onPick={async (m) => {
          if (m) await act(() => api.addConversationParticipant(id, m.userId), `${m.name || m.email} به گفتگو اضافه شد.`);
        }}
      />
      <ConfirmModal
        open={confirmClose}
        onClose={() => setConfirmClose(false)}
        title="بستن گفتگو؟"
        description="گفتگوی بسته‌شده دیگر پاسخ نمی‌گیرد. اگر فقط مشکل حل شده، «حل شد» را بزنید."
        confirmLabel="بستن گفتگو"
        onConfirm={() => act(() => api.updateConversation(id, { status: 'closed' }), 'گفتگو بسته شد.')}
      />
      <ConfirmModal
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="حذف پیام؟"
        description="پیام برای بازدیدکننده هم «حذف‌شده» نمایش داده می‌شود."
        confirmLabel="حذف پیام"
        onConfirm={async () => {
          if (!deleting) return;
          try {
            const m = await api.deleteMessage(id, deleting.id);
            setHistory((cur) => cur && cur.map((i) => (i.type === 'message' && i.message.id === m.id ? { ...i, message: m } : i)));
            toast.success('پیام حذف شد.');
          } catch (e) {
            toast.error(toMessage(e));
            throw e;
          }
        }}
      />
    </section>
  );
}

function ThreadSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, paddingTop: 12 }}>
      {[60, 40, 70, 35].map((w, i) => (
        <div key={i} style={{ display: 'flex', justifyContent: i % 2 ? 'flex-end' : 'flex-start' }}>
          <Skeleton width={`${w}%`} height={44} radius={16} />
        </div>
      ))}
    </div>
  );
}

const URL_RE = /(https?:\/\/[^\s]+)/g;
function linkify(text: string) {
  return text.split(URL_RE).map((part, i) =>
    i % 2 ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer" dir="ltr">
        {part}
      </a>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

function MessageBubble({
  message: m,
  first,
  last,
  visitorName,
  visitorSeed,
  canChange,
  onDelete,
}: {
  message: ConversationMessage;
  first: boolean;
  last: boolean;
  visitorName: string;
  visitorSeed: string;
  canChange: boolean;
  onDelete: () => void;
}) {
  const { memberName, user } = useApp();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(m.text || '');
  const [busy, setBusy] = useState(false);
  const fromVisitor = m.senderType === 'visitor';
  const isNote = m.senderType === 'internal';
  const author = fromVisitor ? visitorName : m.senderType === 'system' ? 'سیستم' : memberName(m.senderId);
  const avatarName = m.senderId === user.id ? displayName(user, 'شما') : author;

  async function save() {
    const value = text.trim();
    if (!value || value === m.text) return setEditing(false);
    setBusy(true);
    try {
      await api.updateMessage(m.conversationId, m.id, value);
      setEditing(false);
    } catch (e) {
      toast.error(toMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`msg ${fromVisitor ? 'from-visitor' : 'from-team'} ${first ? 'first' : ''}`}>
      <div className="msg-avatar">
        {last && (fromVisitor ? <Avatar name={visitorName} seed={visitorSeed} size={30} /> : <Avatar name={avatarName} seed={m.senderId || 'system'} size={30} />)}
      </div>
      <div className="msg-col">
        {first && <div className="msg-author">{author}</div>}
        <div className="msg-row">
          <div className={`bubble ${isNote ? 'is-note' : ''} ${m.deletedAt ? 'is-deleted' : ''}`} dir={editing ? undefined : 'auto'}>
            {isNote && !m.deletedAt && (
              <div className="note-tag">
                <LockIcon size={12} /> یادداشت داخلی
              </div>
            )}
            {editing ? (
              <div className="msg-edit">
                <textarea
                  className="input textarea"
                  value={text}
                  autoFocus
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void save();
                    }
                    if (e.key === 'Escape') {
                      setEditing(false);
                      setText(m.text || '');
                    }
                  }}
                />
                <div className="msg-edit-actions">
                  <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setText(m.text || ''); }}>
                    انصراف
                  </Button>
                  <Button size="sm" variant="primary" loading={busy} onClick={() => void save()}>
                    ذخیره
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {m.deletedAt ? 'این پیام حذف شد' : m.text ? linkify(m.text) : m.fileId ? '📎 فایل پیوست' : ''}
                <div className="bubble-meta">
                  {m.editedAt && !m.deletedAt && <span>ویرایش‌شده ·</span>}
                  <span>{formatTime(m.createdAt)}</span>
                  {m.senderType === 'operator' && !m.deletedAt &&
                    (m.readAt ? (
                      <span className="is-read" title="خوانده شد">
                        <DoubleCheckIcon size={15} />
                      </span>
                    ) : (
                      <span title="ارسال شد">
                        <CheckIcon size={14} />
                      </span>
                    ))}
                </div>
              </>
            )}
          </div>
          {canChange && !editing && (
            <div className="msg-tools">
              <IconButton size="sm" label="ویرایش" tip={false} onClick={() => { setText(m.text || ''); setEditing(true); }}>
                <EditIcon size={16} />
              </IconButton>
              <IconButton size="sm" label="حذف" tip={false} onClick={onDelete}>
                <TrashIcon size={16} />
              </IconButton>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Composer({ conversationId, onSend, visitorName }: { conversationId: string; onSend: (text: string, internal: boolean) => Promise<boolean>; visitorName: string }) {
  const [mode, setMode] = useState<'reply' | 'note'>('reply');
  const [text, setText] = useState(() => drafts.get(conversationId) || '');
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, [conversationId]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [text]);

  const update = (v: string) => {
    setText(v);
    drafts.set(conversationId, v);
  };

  async function submit() {
    const value = text.trim();
    if (!value) return;
    update('');
    const ok = await onSend(value, mode === 'note');
    if (!ok) update(value);
    ref.current?.focus();
  }

  const isNote = mode === 'note';
  return (
    <div className="composer">
      <div className={`composer-inner ${isNote ? 'is-note' : ''}`}>
        <div className="composer-tabs" role="tablist" aria-label="نوع پیام">
          <button type="button" role="tab" aria-selected={!isNote} className={`composer-tab ${!isNote ? 'is-active' : ''}`} onClick={() => setMode('reply')}>
            <SendIcon size={15} /> پاسخ
          </button>
          <button type="button" role="tab" aria-selected={isNote} className={`composer-tab ${isNote ? 'is-active' : ''}`} onClick={() => setMode('note')}>
            <LockIcon size={15} /> یادداشت داخلی
          </button>
        </div>
        <textarea
          ref={ref}
          rows={2}
          dir="auto"
          value={text}
          aria-label={isNote ? 'یادداشت داخلی' : 'پاسخ به بازدیدکننده'}
          placeholder={isNote ? 'یادداشتی که فقط تیم می‌بیند…' : `پاسخ به ${visitorName}…`}
          onChange={(e) => update(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (!e.shiftKey || e.metaKey || e.ctrlKey) && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void submit();
            }
          }}
        />
        <div className="composer-foot">
          <span className="composer-hint">
            <Kbd>Enter</Kbd> ارسال · <Kbd>Shift</Kbd>+<Kbd>Enter</Kbd> خط جدید
          </span>
          <Button variant="primary" size="sm" icon={isNote ? <LockIcon size={15} /> : <SendIcon size={15} />} disabled={!text.trim()} onClick={() => void submit()}>
            {isNote ? 'ثبت یادداشت' : 'ارسال'}
          </Button>
        </div>
      </div>
    </div>
  );
}

/* =================== Info panel =================== */

function InfoPanel({ conversation, onClose }: { conversation: InboxItem; onClose: () => void }) {
  const { memberName } = useApp();
  const [visitor, setVisitor] = useState<Visitor | null>(null);
  const [sessions, setSessions] = useState<VisitorSession[] | null>(null);
  const [details, setDetails] = useState<ConversationDetails | null>(null);
  const visitorId = conversation.visitor?.id;

  useEffect(() => {
    setVisitor(null);
    setSessions(null);
    if (!visitorId) return;
    api.visitor(visitorId).then(setVisitor).catch(() => undefined);
    api.visitorSessions(visitorId).then(setSessions).catch(() => setSessions([]));
  }, [visitorId]);

  useEffect(() => {
    api.conversation(conversation.id).then(setDetails).catch(() => undefined);
  }, [conversation.id, conversation.status, conversation.assignedOperator?.id]);

  const name = displayName(visitor || conversation.visitor);
  const live = sessions?.some((s) => !s.endedAt);
  const participants = details?.participants?.filter((p) => !p.endedAt && p.role === 'participant') || [];

  return (
    <aside className="info-panel" aria-label="جزئیات بازدیدکننده">
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: -6 }}>
        <IconButton size="sm" label="بستن جزئیات" tip={false} onClick={onClose}>
          <PanelIcon size={18} />
        </IconButton>
      </div>
      <div className="info-head">
        <Avatar name={name} seed={conversation.visitor?.publicId || conversation.id} size={64} />
        <div>
          <div className="info-name">{name}</div>
          <div className="subtle" style={{ fontSize: 12.5 }}>
            {live ? (
              <span style={{ color: 'var(--online)', fontWeight: 600 }}>● هم‌اکنون در سایت</span>
            ) : (
              `آخرین بازدید ${formatRelative(visitor?.lastSeenAt)}`
            )}
          </div>
        </div>
      </div>

      <div className="info-section">
        <div className="info-title">اطلاعات تماس</div>
        <div className="info-row">
          <MailIcon size={16} />
          <span className="v ltr" style={{ textAlign: 'right' }}>{visitor?.email || <span className="subtle">ثبت نشده</span>}</span>
        </div>
        <div className="info-row">
          <PhoneIcon size={16} />
          <span className="v ltr" style={{ textAlign: 'right' }}>{visitor?.phone || <span className="subtle">ثبت نشده</span>}</span>
        </div>
        <div className="info-row">
          <UserIcon size={16} />
          <span className="v mono subtle">{conversation.visitor?.publicId.slice(0, 12)}</span>
        </div>
      </div>

      <div className="info-section">
        <div className="info-title">گفتگو</div>
        <div className="info-row">
          <span className="k">شروع</span>
          <span className="v">{formatDateTime(details?.createdAt)}</span>
        </div>
        <div className="info-row">
          <span className="k">مسئول</span>
          <span className="v">{memberName(conversation.assignedOperator?.id)}</span>
        </div>
        <div className="info-row">
          <span className="k">اولویت</span>
          <span className="v">{PRIORITY_FA[conversation.priority] || conversation.priority}</span>
        </div>
        {participants.length > 0 && (
          <div className="info-row" style={{ alignItems: 'flex-start' }}>
            <span className="k">همکاران</span>
            <span className="v" style={{ whiteSpace: 'normal' }}>{participants.map((p) => memberName(p.userId)).join('، ')}</span>
          </div>
        )}
      </div>

      <div className="info-section">
        <div className="info-title">بازدیدها</div>
        {sessions === null ? (
          <Skeleton height={40} />
        ) : sessions.length ? (
          sessions.slice(0, 5).map((s) => (
            <div key={s.id} className="session">
              <span className={`session-dot ${!s.endedAt ? 'live' : ''}`} />
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <DeviceIcon size={14} />
                  {[s.browser, s.os].filter(Boolean).join(' · ') || parseDevice(s.userAgent) || 'دستگاه نامشخص'}
                </div>
                <div className="subtle">
                  {formatRelative(s.createdAt)}
                  {s.country ? ` · ${s.country}` : ''}
                  {s.ip ? <span className="ltr"> · {s.ip}</span> : null}
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="subtle">بازدیدی ثبت نشده است.</div>
        )}
      </div>
    </aside>
  );
}

const PRIORITY_FA: Record<string, string> = { low: 'کم', normal: 'معمولی', medium: 'متوسط', high: 'زیاد', urgent: 'فوری' };
