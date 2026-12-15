import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { api, getToken, setRefreshToken, setToken, type InboxResponse, type InviteDetails, type OperatorAvailabilityStatus } from './api';
import { AppProvider, useApp, useSocketEvent, useTheme, type Me } from './lib/app';
import { toMessage } from './lib/errors';
import { displayName, siteColor } from './lib/format';
import {
  BellIcon,
  CheckIcon,
  ChevronDownIcon,
  GlobeIcon,
  InboxIcon,
  LogoutIcon,
  Logo,
  MoonIcon,
  PaletteIcon,
  PlusIcon,
  SunIcon,
  UserIcon,
  UsersIcon,
  VisitorsIcon,
} from './ui/icons';
import { Avatar, Spinner, STATUS_LABEL } from './ui/kit';
import { MenuItem, Popover, ToastProvider, useToast } from './ui/overlay';
import { AuthView, InviteView } from './views/Auth';
import { AccountView } from './views/Account';
import { AttentionView } from './views/Attention';
import { InboxView } from './views/Inbox';
import { SitesView, CreateSiteModal } from './views/Sites';
import { TeamView } from './views/Team';
import { VisitorsView } from './views/Visitors';
import { WidgetView } from './views/Widget';

type View = 'inbox' | 'attention' | 'visitors' | 'team' | 'widget' | 'sites' | 'account';
const VIEWS: View[] = ['inbox', 'attention', 'visitors', 'team', 'widget', 'sites', 'account'];

const TITLES: Record<View, string> = {
  inbox: 'صندوق گفتگو',
  attention: 'نیاز به توجه',
  visitors: 'بازدیدکنندگان',
  team: 'تیم',
  widget: 'ظاهر ویجت',
  sites: 'سایت‌ها',
  account: 'حساب کاربری',
};

const readView = (): View => {
  const v = window.location.hash.replace(/^#\/?/, '') as View;
  return VIEWS.includes(v) ? v : 'inbox';
};

export default function App() {
  return (
    <ToastProvider>
      <Root />
    </ToastProvider>
  );
}

function Root() {
  useTheme();
  const toast = useToast();
  const [inviteToken] = useState(() => new URLSearchParams(window.location.search).get('token'));
  const [invite, setInvite] = useState<InviteDetails | null>(null);
  const [inviteError, setInviteError] = useState('');
  const [user, setUser] = useState<Me | null>(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    (async () => {
      if (inviteToken) {
        try {
          setInvite(await api.validateInvite(inviteToken));
        } catch (e) {
          setInviteError(toMessage(e));
        }
      }
      if (getToken()) {
        try {
          let me = (await api.me()) as Me;
          if (inviteToken) {
            try {
              const res = await api.acceptInvite(inviteToken);
              window.history.replaceState({}, '', window.location.pathname);
              me = (await api.me()) as Me;
              toast.success(`به «${res.siteName || 'سایت'}» پیوستید.`);
            } catch (e) {
              toast.error(toMessage(e));
            }
          }
          setUser(me);
        } catch {
          setToken(null);
          setRefreshToken(null);
        }
      }
      setBooting(false);
    })();
  }, [inviteToken, toast]);

  const onLoggedOut = useCallback(() => setUser(null), []);

  if (booting) {
    return (
      <div className="loading-screen">
        <Spinner size={26} />
      </div>
    );
  }
  if (!user) {
    if (inviteToken) return <InviteView token={inviteToken} details={invite} loadError={inviteError} onAuthed={setUser} />;
    return <AuthView onAuthed={setUser} />;
  }
  return (
    <AppProvider key={user.id} user={user} onLoggedOut={onLoggedOut}>
      <Shell />
    </AppProvider>
  );
}

const emptyInbox: InboxResponse = { queue: [], assignedToMe: [], participating: [], otherOperators: [] };

function Shell() {
  const app = useApp();
  const { siteId, isAdmin, sites } = app;
  const [view, setViewState] = useState<View>(readView);
  const [inbox, setInbox] = useState<InboxResponse>(emptyInbox);
  const [inboxLoading, setInboxLoading] = useState(true);
  const [attentionCount, setAttentionCount] = useState(0);
  const [creatingSite, setCreatingSite] = useState(false);

  useEffect(() => {
    const onHash = () => setViewState(readView());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const setView = (v: View) => {
    window.location.hash = `/${v}`;
    setViewState(v);
  };

  const reloadInbox = useCallback(async () => {
    if (!siteId) return;
    try {
      const data = await api.inbox(siteId);
      setInbox(data);
    } finally {
      setInboxLoading(false);
    }
  }, [siteId]);

  const reloadAttention = useCallback(async () => {
    if (!siteId || !isAdmin) return setAttentionCount(0);
    const res = await api.attention(siteId).catch(() => null);
    setAttentionCount(res ? res.groups.reduce((n, g) => n + g.waitingConversationCount, 0) : 0);
  }, [siteId, isAdmin]);

  useEffect(() => {
    setInbox(emptyInbox);
    setInboxLoading(true);
    void reloadInbox();
    void reloadAttention();
  }, [reloadInbox, reloadAttention]);

  useSocketEvent('conversation_updated', () => {
    void reloadInbox();
    void reloadAttention();
  });
  useSocketEvent('attention_updated', () => void reloadAttention());

  const needsMe = [...inbox.assignedToMe, ...inbox.queue].filter((c) => c.needsAnswer).length;

  useEffect(() => {
    document.title = needsMe ? `(${needsMe.toLocaleString('fa-IR')}) گفتینو` : 'گفتینو — داشبورد';
  }, [needsMe]);

  const nav: Array<{ id: View; icon: ReactNode; count?: number; warn?: boolean; hidden?: boolean }> = [
    { id: 'inbox', icon: <InboxIcon size={22} />, count: needsMe },
    { id: 'attention', icon: <BellIcon size={22} />, count: attentionCount, warn: true, hidden: !isAdmin },
    { id: 'visitors', icon: <VisitorsIcon size={22} /> },
    { id: 'team', icon: <UsersIcon size={22} /> },
    { id: 'widget', icon: <PaletteIcon size={22} /> },
    { id: 'sites', icon: <GlobeIcon size={22} /> },
  ];

  const current = view === 'attention' && !isAdmin ? 'inbox' : view;

  return (
    <div className="shell">
      <nav className="rail" aria-label="منوی اصلی">
        <div className="rail-logo">
          <Logo size={34} />
        </div>
        <div className="rail-nav">
          {nav
            .filter((n) => !n.hidden)
            .map((n) => (
              <button
                key={n.id}
                type="button"
                className={`rail-btn ${current === n.id ? 'is-active' : ''}`}
                aria-label={TITLES[n.id]}
                aria-current={current === n.id ? 'page' : undefined}
                data-tip={TITLES[n.id]}
                onClick={() => setView(n.id)}
              >
                {n.icon}
                {!!n.count && <span className={`rail-count ${n.warn ? 'warn' : ''}`}>{n.count > 99 ? '+۹۹' : n.count.toLocaleString('fa-IR')}</span>}
              </button>
            ))}
        </div>
        <RailBottom onAccount={() => setView('account')} />
      </nav>

      <div className="main">
        <header className="topbar">
          <SiteSwitcher onCreate={() => setCreatingSite(true)} />
          <span className="topbar-sep" />
          <h1 className="topbar-title">{TITLES[current]}</h1>
          <span className="topbar-spacer" />
          <AvailabilityPill />
        </header>
        <main className="view" id="main">
          {!sites.length ? (
            <NoSites onCreate={() => setCreatingSite(true)} />
          ) : !siteId ? null : current === 'inbox' ? (
            <InboxView inbox={inbox} loading={inboxLoading} reload={reloadInbox} />
          ) : current === 'attention' ? (
            <AttentionView onChanged={() => void reloadInbox()} />
          ) : current === 'visitors' ? (
            <VisitorsView />
          ) : current === 'team' ? (
            <TeamView />
          ) : current === 'widget' ? (
            <WidgetView />
          ) : current === 'sites' ? (
            <SitesView onCreate={() => setCreatingSite(true)} />
          ) : (
            <AccountView />
          )}
        </main>
      </div>
      <CreateSiteModal open={creatingSite} onClose={() => setCreatingSite(false)} />
    </div>
  );
}

function NoSites({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="page">
      <div className="card" style={{ textAlign: 'center', padding: 48 }}>
        <h2 className="page-title">هنوز سایتی ندارید</h2>
        <p className="page-sub" style={{ marginBottom: 20 }}>یک سایت بسازید تا ویجت گفتگو را روی آن نصب کنید.</p>
        <button type="button" className="btn btn-primary btn-md" onClick={onCreate}>
          <PlusIcon size={18} /> ساخت سایت
        </button>
      </div>
    </div>
  );
}

function SiteSwitcher({ onCreate }: { onCreate: () => void }) {
  const { sites, siteId, setSiteId } = useApp();
  const active = sites.find((s) => s.id === siteId);
  return (
    <Popover
      width={280}
      trigger={(p) => (
        <button type="button" className="site-switch" {...p} aria-label="تغییر سایت" aria-haspopup="menu">
          <span className="site-mark" style={{ background: siteColor(active?.color) }}>
            {active?.name.charAt(0) || '؟'}
          </span>
          <span style={{ textAlign: 'start' }}>
            <span className="site-switch-name" style={{ display: 'block' }}>
              {active?.name || 'انتخاب سایت'}
            </span>
          </span>
          <ChevronDownIcon size={16} />
        </button>
      )}
    >
      {(close) => (
        <div role="menu">
          <div className="menu-title">سایت‌های شما</div>
          {sites.map((s) => (
            <MenuItem
              key={s.id}
              active={s.id === siteId}
              icon={<span className="dot" style={{ background: siteColor(s.color), width: 10, height: 10 }} />}
              hint={s.id === siteId ? <CheckIcon size={16} /> : s.role === 'admin' ? 'مدیر' : 'اپراتور'}
              onClick={() => {
                setSiteId(s.id);
                close();
              }}
            >
              {s.name}
            </MenuItem>
          ))}
          <div className="menu-sep" />
          <MenuItem
            icon={<PlusIcon size={18} />}
            onClick={() => {
              close();
              onCreate();
            }}
          >
            سایت جدید
          </MenuItem>
        </div>
      )}
    </Popover>
  );
}

const STATUS_ORDER: OperatorAvailabilityStatus[] = ['online', 'away', 'offline'];
const STATUS_DESC: Record<OperatorAvailabilityStatus, string> = {
  online: 'گفتگوهای جدید به شما می‌رسد',
  away: 'گفتگوی جدید نمی‌گیرید',
  offline: 'در دسترس نیستید',
};

function AvailabilityPill() {
  const { myStatus, setMyStatus } = useApp();
  const toast = useToast();
  return (
    <Popover
      align="end"
      width={260}
      trigger={(p) => (
        <button type="button" className="status-pill" {...p} aria-label={`وضعیت شما: ${STATUS_LABEL[myStatus]}`}>
          <span className={`dot status-${myStatus}`} />
          {STATUS_LABEL[myStatus]}
          <ChevronDownIcon size={15} />
        </button>
      )}
    >
      {(close) => (
        <div role="menu">
          <div className="menu-title">وضعیت حضور در این سایت</div>
          {STATUS_ORDER.map((s) => (
            <MenuItem
              key={s}
              active={s === myStatus}
              icon={<span className={`dot status-${s}`} style={{ width: 10, height: 10 }} />}
              onClick={async () => {
                close();
                if (s === myStatus) return;
                await setMyStatus(s);
                toast.success(`وضعیت شما «${STATUS_LABEL[s]}» شد.`);
              }}
            >
              <span style={{ display: 'flex', flexDirection: 'column' }}>
                <span>{STATUS_LABEL[s]}</span>
                <span className="subtle" style={{ fontSize: 12 }}>
                  {STATUS_DESC[s]}
                </span>
              </span>
            </MenuItem>
          ))}
        </div>
      )}
    </Popover>
  );
}

function RailBottom({ onAccount }: { onAccount: () => void }) {
  const { user, logout, myStatus } = useApp();
  const [theme, setTheme] = useTheme();
  const name = displayName(user, 'شما');
  return (
    <div className="rail-bottom">
      <button
        type="button"
        className="rail-btn"
        aria-label={theme === 'dark' ? 'حالت روشن' : 'حالت تاریک'}
        data-tip={theme === 'dark' ? 'حالت روشن' : 'حالت تاریک'}
        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      >
        {theme === 'dark' ? <SunIcon size={21} /> : <MoonIcon size={21} />}
      </button>
      <Popover
        side="side"
        align="end"
        width={240}
        trigger={(p) => (
          <button type="button" className="rail-avatar" {...p} aria-label="حساب کاربری">
            <Avatar name={name} seed={user.id} size={36} status={myStatus} />
          </button>
        )}
      >
        {(close) => (
          <div role="menu">
            <div style={{ padding: '8px 10px 10px', display: 'flex', gap: 10, alignItems: 'center' }}>
              <Avatar name={name} seed={user.id} size={36} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700 }}>{user.name || 'بدون نام'}</div>
                <div className="subtle ltr" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {user.email}
                </div>
              </div>
            </div>
            <div className="menu-sep" />
            <MenuItem icon={<UserIcon size={18} />} onClick={() => { close(); onAccount(); }}>
              حساب کاربری
            </MenuItem>
            <MenuItem icon={<LogoutIcon size={18} />} tone="danger" onClick={() => { close(); void logout(); }}>
              خروج
            </MenuItem>
          </div>
        )}
      </Popover>
    </div>
  );
}
