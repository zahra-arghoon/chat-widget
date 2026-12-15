import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  API_URL,
  api,
  setRefreshToken,
  setToken,
  type AuthUser,
  type AttentionResponse,
  type ConversationHistoryItem,
  type InboxResponse,
  type InviteDetails,
  type SiteConfig,
  type SiteMembersResponse,
  type Visitor,
  type VisitorSession,
  type OperatorAvailabilityStatus,
} from './api';
import './index.css';

type View = 'inbox' | 'attention' | 'sites' | 'members' | 'visitors' | 'settings' | 'account';
type InboxTab = keyof InboxResponse;

const emptyInbox: InboxResponse = {
  queue: [],
  assignedToMe: [],
  participating: [],
  otherOperators: [],
};

function getInviteTokenFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get('token');
}

function clearInviteTokenFromUrl() {
  const url = new URL(window.location.href);
  url.searchParams.delete('token');
  window.history.replaceState({}, '', url.pathname);
}

export default function App() {
  const [inviteToken] = useState(() => getInviteTokenFromUrl());
  const [inviteDetails, setInviteDetails] = useState<InviteDetails | null>(null);
  const [inviteLoading, setInviteLoading] = useState(Boolean(inviteToken));
  const [user, setUser] = useState<
    (AuthUser & {
      sites?: Array<{ siteId: string; role: string; siteName?: string }>;
    }) | null
  >(null);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');
  const [view, setView] = useState<View>('inbox');
  const [sites, setSites] = useState<
    Array<{ id: string; name: string; domain: string; siteKey: string; role?: string }>
  >([]);
  const [siteId, setSiteId] = useState('');
  const [inbox, setInbox] = useState<InboxResponse>(emptyInbox);
  const [inboxTab, setInboxTab] = useState<InboxTab>('assignedToMe');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [history, setHistory] = useState<ConversationHistoryItem[]>([]);
  const [draft, setDraft] = useState('');
  const [membersData, setMembersData] = useState<SiteMembersResponse>({
    members: [],
    pendingInvites: [],
  });
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [selectedVisitor, setSelectedVisitor] = useState<Visitor | null>(null);
  const [visitorSessions, setVisitorSessions] = useState<VisitorSession[]>([]);
  const [siteConfig, setSiteConfig] = useState<SiteConfig | null>(null);
  const [attention, setAttention] = useState<AttentionResponse>({ thresholdSeconds: 900, groups: [] });
  const [expandedAttentionGroup, setExpandedAttentionGroup] = useState<string | null>(null);
  const [operatorStatus, setOperatorStatus] = useState<OperatorAvailabilityStatus>('offline');
  const messagesRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!inviteToken) return;
    api
      .validateInvite(inviteToken)
      .then(setInviteDetails)
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Invalid invite'),
      )
      .finally(() => setInviteLoading(false));
  }, [inviteToken]);

  useEffect(() => {
    const token = localStorage.getItem('goftino_token');
    if (!token) return;
    api
      .me()
      .then(async (me) => {
        setUser(me);
        if (inviteToken) {
          try {
            await api.acceptInvite(inviteToken);
            clearInviteTokenFromUrl();
            setUser(await api.me());
          } catch (err) {
            setError(
              err instanceof Error ? err.message : 'Could not accept invite',
            );
          }
        }
      })
      .catch(() => {
        setToken(null);
        setRefreshToken(null);
      });
  }, [inviteToken]);

  useEffect(() => {
    if (!user) return;
    api.sites().then((list) => {
      setSites(list);
      if (!siteId && list[0]) setSiteId(list[0].id);
    });
  }, [user]);

  useEffect(() => {
    if (!siteId || !user) return;
    api.operatorStatus(siteId).then((result) => setOperatorStatus(result.status)).catch(() => setOperatorStatus('offline'));
    api
      .inbox(siteId)
      .then(setInbox)
      .catch((e) => setError(String(e.message || e)));
  }, [siteId, user]);

  useEffect(() => {
    if (!selectedId) return;
    api
      .history(selectedId)
      .then(({ items }) => {
        setHistory(items);
        const selectedConversation = Object.values(inbox)
          .flat()
          .find((conversation) => conversation.id === selectedId);
        if (selectedConversation?.assignedOperator?.id === user?.id) {
          void api
            .markMessagesRead(selectedId)
            .then(() => {
              if (siteId) return api.inbox(siteId).then(setInbox);
            })
            .catch(() => undefined);
        }
      })
      .catch((e) => setError(String(e.message || e)));
  }, [selectedId, siteId]);

  useEffect(() => {
    if (!user) return;
    const token = localStorage.getItem('goftino_token');
    if (!token) return;

    const socket: Socket = io(`${API_URL}/realtime`, {
      auth: { token },
      autoConnect: false,
    });
    socket.on('connected', () => {
      if (siteId) socket.emit('join_site', { siteId });
      if (selectedId) socket.emit('join_conversation', { conversationId: selectedId });
    });
    socket.on('message', (message: Extract<ConversationHistoryItem, { type: 'message' }>['message']) => {
      if (message.conversationId !== selectedId) return;
      setHistory((current) =>
        current.some((item) => item.type === 'message' && item.message.id === message.id)
          ? current
          : [...current, { type: 'message', createdAt: message.createdAt, message }],
      );
    });
    socket.on('message_updated', (message: Extract<ConversationHistoryItem, { type: 'message' }>['message']) => {
      if (message.conversationId !== selectedId) return;
      setHistory((current) => current.map((item) =>
        item.type === 'message' && item.message.id === message.id
          ? { ...item, createdAt: message.createdAt, message }
          : item,
      ));
    });
    socket.on('timeline_updated', ({ conversationId }: { conversationId: string }) => {
      if (conversationId === selectedId) {
        void api.history(conversationId).then(({ items }) => setHistory(items)).catch(() => undefined);
      }
    });
    socket.on('conversation_updated', () => {
      if (siteId) void api.inbox(siteId).then(setInbox).catch(() => undefined);
      if (siteId && view === 'attention') void api.attention(siteId).then(setAttention).catch(() => undefined);
    });
    socket.on('operator_status_updated', () => {
      if (siteId && view === 'attention') void api.attention(siteId).then(setAttention).catch(() => undefined);
    });
    socket.on('attention_updated', () => {
      if (siteId && view === 'attention') void api.attention(siteId).then(setAttention).catch(() => undefined);
    });
    socket.connect();

    return () => {
      socket.disconnect();
    };
  }, [selectedId, siteId, user, view]);

  useEffect(() => {
    messagesRef.current?.scrollTo({
      top: messagesRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [history]);

  useEffect(() => {
    if (view !== 'members' || !siteId) return;
    api
      .members(siteId)
      .then(setMembersData)
      .catch((e) => setError(String(e.message || e)));
  }, [view, siteId]);

  useEffect(() => {
    if (view !== 'attention' || !siteId) return;
    api.attention(siteId).then(setAttention).catch((e) => setError(String(e.message || e)));
  }, [view, siteId]);

  useEffect(() => {
    if (view !== 'visitors' || !siteId) return;
    api.visitors(siteId).then(setVisitors).catch((e) => setError(String(e.message || e)));
  }, [view, siteId]);

  useEffect(() => {
    if (view !== 'settings' || !siteId) return;
    api.siteConfig(siteId).then(setSiteConfig).catch((e) => setError(String(e.message || e)));
  }, [view, siteId]);

  const selected = useMemo(
    () =>
      Object.values(inbox)
        .flat()
        .find((conversation) => conversation.id === selectedId) || null,
    [inbox, selectedId],
  );
  const activeSite = sites.find((site) => site.id === siteId);
  const isAdmin = activeSite?.role === 'admin';

  async function onAuth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const form = new FormData(e.currentTarget);
    try {
      if (mode === 'login' || inviteDetails?.requiresLogin) {
        const result = await api.login(
          String(form.get('email')),
          String(form.get('password')),
        );
        setToken(result.access_token);
        setRefreshToken(result.refresh_token);
        const me = await api.me();
        setUser(me);
        if (inviteToken && inviteDetails?.requiresLogin) {
          await api.acceptInvite(inviteToken);
          clearInviteTokenFromUrl();
          setUser(await api.me());
        }
      } else {
        const result = await api.registerOwner({
          email: String(form.get('email')),
          password: String(form.get('password')),
          name: String(form.get('name') || ''),
          siteName: String(form.get('siteName')),
          domain: String(form.get('domain')),
        });
        setToken(result.access_token);
        setRefreshToken(result.refresh_token);
        setUser(await api.me());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    }
  }

  async function onCompleteInvite(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!inviteToken) return;
    setError('');
    const form = new FormData(e.currentTarget);
    try {
      const result = await api.completeInvite(
        inviteToken,
        String(form.get('password')),
        String(form.get('name')),
      );
      setToken(result.access_token);
      setRefreshToken(result.refresh_token);
      clearInviteTokenFromUrl();
      setUser(await api.me());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete invite');
    }
  }

  async function send(internal = false) {
    if (!selectedId || !draft.trim()) return;
    await api.sendMessage(selectedId, draft.trim(), internal);
    setDraft('');
    setHistory((await api.history(selectedId)).items);
    if (siteId) setInbox(await api.inbox(siteId));
  }

  async function requestConversationJoin(
    conversationId: string,
    type: 'join' | 'takeover',
  ) {
    try {
      await api.requestConversationJoin(conversationId, type);
      setError('Request sent to the assignee or an admin.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send request');
    }
  }

  async function refreshAttention() {
    if (siteId) setAttention(await api.attention(siteId));
  }

  async function assignAttentionConversation(conversationId: string) {
    const operatorId = window.prompt('Assign to operator user ID:');
    if (!operatorId) return;
    try {
      await api.assignConversation(conversationId, operatorId);
      await refreshAttention();
      if (siteId) setInbox(await api.inbox(siteId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not assign conversation');
    }
  }

  async function addAttentionParticipant(conversationId: string) {
    const userId = window.prompt('Add participant user ID:');
    if (!userId) return;
    try {
      await api.addConversationParticipant(conversationId, userId);
      await refreshAttention();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add participant');
    }
  }

  async function changeAttentionConversationStatus(conversationId: string, status: 'resolved' | 'closed') {
    try {
      await api.updateConversation(conversationId, { status });
      await refreshAttention();
      if (siteId) setInbox(await api.inbox(siteId));
    } catch (err) {
      setError(err instanceof Error ? err.message : `Could not ${status} conversation`);
    }
  }

  async function updateOperatorAvailability(status: OperatorAvailabilityStatus) {
    if (!siteId) return;
    try {
      await api.updateStatus(siteId, status);
      setOperatorStatus(status);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update availability');
    }
  }

  async function editMessage(messageId: string, currentText: string | null) {
    if (!selectedId) return;
    const text = window.prompt('Edit message', currentText || '');
    if (!text?.trim()) return;
    try {
      await api.updateMessage(selectedId, messageId, text.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not edit message');
    }
  }

  async function deleteMessage(messageId: string) {
    if (!selectedId || !window.confirm('Delete this message?')) return;
    try {
      await api.deleteMessage(selectedId, messageId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete message');
    }
  }

  async function onInviteMember(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!siteId) return;
    setError('');
    const form = new FormData(e.currentTarget);
    try {
      await api.inviteMember(siteId, {
        email: String(form.get('email')),
        role: String(form.get('role') || 'operator'),
      });
      setMembersData(await api.members(siteId));
      e.currentTarget.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invite failed');
    }
  }

  async function handleResendInvite(inviteId: string) {
    if (!siteId) return;
    try {
      await api.resendInvite(siteId, inviteId);
      setMembersData(await api.members(siteId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Resend failed');
    }
  }

  async function handleRevokeInvite(inviteId: string) {
    if (!siteId) return;
    try {
      await api.revokeInvite(siteId, inviteId);
      setMembersData(await api.members(siteId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Revoke failed');
    }
  }

  async function refreshSites() {
    const list = await api.sites();
    setSites(list);
    if (!list.some((site) => site.id === siteId)) setSiteId(list[0]?.id || '');
  }

  async function onCreateSite(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      await api.createSite({
        name: String(form.get('name')),
        domain: String(form.get('domain')),
        color: String(form.get('color') || '') || undefined,
      });
      await refreshSites();
      e.currentTarget.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create site');
    }
  }

  async function onSaveSite(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!siteId) return;
    const form = new FormData(e.currentTarget);
    try {
      await api.updateSite(siteId, {
        name: String(form.get('name')),
        domain: String(form.get('domain')),
      });
      await refreshSites();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update site');
    }
  }

  async function onSaveConfig(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!siteId || !siteConfig) return;
    const form = new FormData(e.currentTarget);
    const fields = ['name', 'email', 'phone'].filter((field) =>
      form.get(`required-${field}`),
    ) as SiteConfig['requiredVisitorFields'];
    try {
      const config = await api.updateSiteConfig(siteId, {
        welcomeMessage: String(form.get('welcomeMessage') || ''),
        color: String(form.get('color') || ''),
        autoOpenDelay: Number(form.get('autoOpenDelay') || 0),
        adminAttentionWaitThresholdSeconds: Number(form.get('adminAttentionWaitThresholdSeconds') || 900),
        requiredVisitorFields: fields,
      });
      setSiteConfig(config);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update configuration');
    }
  }

  async function handleRegenerateApiKey() {
    if (!siteId || !window.confirm('Regenerate this site API key? Existing integrations will stop working.')) return;
    try {
      const site = await api.regenerateSiteApiKey(siteId);
      window.prompt('Copy the new API key now:', site.apiKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not regenerate API key');
    }
  }

  async function handleTransferOwnership() {
    if (!siteId) return;
    const newOwnerId = window.prompt('Enter the user ID of an active site member:');
    if (!newOwnerId) return;
    try {
      await api.transferSiteOwnership(siteId, newOwnerId);
      await refreshSites();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not transfer ownership');
    }
  }

  async function handleDeleteSite() {
    if (!siteId || !window.confirm('Delete this site and all related data? This cannot be undone.')) return;
    try {
      await api.deleteSite(siteId);
      await refreshSites();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete site');
    }
  }

  async function handleUpdateMemberRole(memberId: string, role: string) {
    if (!siteId) return;
    try {
      await api.updateMemberRole(siteId, memberId, role);
      setMembersData(await api.members(siteId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update member role');
    }
  }

  async function handleRemoveMember(memberId: string) {
    if (!siteId || !window.confirm('Remove this member?')) return;
    const reassignToUserId = window.prompt(
      'Replacement user ID for active conversations (leave blank if none):',
    ) || undefined;
    try {
      await api.removeMember(siteId, memberId, reassignToUserId);
      setMembersData(await api.members(siteId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove member');
    }
  }

  async function selectVisitor(visitorId: string) {
    try {
      const [visitor, sessions] = await Promise.all([
        api.visitor(visitorId),
        api.visitorSessions(visitorId),
      ]);
      setSelectedVisitor(visitor);
      setVisitorSessions(sessions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load visitor');
    }
  }

  async function onSaveVisitor(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedVisitor) return;
    const form = new FormData(e.currentTarget);
    try {
      const visitor = await api.updateVisitor(selectedVisitor.id, {
        name: String(form.get('name') || '') || undefined,
        email: String(form.get('email') || '') || undefined,
        phone: String(form.get('phone') || '') || undefined,
      });
      setSelectedVisitor(visitor);
      setVisitors((items) => items.map((item) => item.id === visitor.id ? visitor : item));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update visitor');
    }
  }

  async function handleDeleteVisitor() {
    if (!selectedVisitor || !window.confirm('Delete this visitor?')) return;
    try {
      await api.deleteVisitor(selectedVisitor.id);
      setVisitors((items) => items.filter((item) => item.id !== selectedVisitor.id));
      setSelectedVisitor(null);
      setVisitorSessions([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete visitor');
    }
  }

  async function onSaveAccount(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      const updated = await api.updateMe({
        name: String(form.get('name') || '') || undefined,
        email: String(form.get('email') || '') || undefined,
        phone: String(form.get('phone') || '') || undefined,
        password: String(form.get('password') || '') || undefined,
      });
      setUser((current) => current ? { ...current, ...updated } : current);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update account');
    }
  }

  async function handleDeleteAccount() {
    if (!window.confirm('Delete your account? This cannot be undone.')) return;
    try {
      await api.deleteAccount();
      setToken(null);
      setRefreshToken(null);
      setUser(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete account');
    }
  }

  async function handleLogout() {
    try {
      await api.logout();
    } finally {
      setToken(null);
      setRefreshToken(null);
      setUser(null);
    }
  }

  if (!user && inviteToken) {
    if (inviteLoading) {
      return <div className="auth-page">Loading invite…</div>;
    }

    if (!inviteDetails) {
      return (
        <div className="auth-page">
          <div className="panel auth-card">
            <h1>Invite unavailable</h1>
            <p className="error">{error || 'This invite is invalid or expired.'}</p>
          </div>
        </div>
      );
    }

    if (inviteDetails?.requiresLogin) {
      return (
        <div className="auth-page">
          <form className="panel auth-card" onSubmit={onAuth}>
            <h1>Join {inviteDetails.siteName}</h1>
            <p className="muted">
              Log in with {inviteDetails.email} to join as {inviteDetails.role}.
            </p>
            <input
              name="email"
              type="email"
              value={inviteDetails.email}
              readOnly
              required
            />
            <input
              name="password"
              type="password"
              placeholder="Password"
              required
              minLength={8}
            />
            {error && <div className="error">{error}</div>}
            <button type="submit">Log in and join site</button>
          </form>
        </div>
      );
    }

    return (
      <div className="auth-page">
        <form className="panel auth-card" onSubmit={onCompleteInvite}>
          <h1>Join {inviteDetails?.siteName ?? 'team'}</h1>
          <p className="muted">
            Create an account for {inviteDetails?.email} to join as{' '}
            {inviteDetails?.role}.
          </p>
          <input name="name" placeholder="Your name" required />
          <input
            name="password"
            type="password"
            placeholder="Password (min 8 chars)"
            required
            minLength={8}
          />
          {error && <div className="error">{error}</div>}
          <button type="submit">Complete signup</button>
        </form>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="auth-page">
        <form className="panel auth-card" onSubmit={onAuth}>
          <h1>Goftino</h1>
          <p className="muted">
            {mode === 'login'
              ? 'Sign in to your operator dashboard.'
              : 'Create an owner account and your first site.'}
          </p>
          {mode === 'register' && (
            <>
              <input name="name" placeholder="Your name" />
              <input name="siteName" placeholder="Site name" required />
              <input name="domain" placeholder="example.com" required />
            </>
          )}
          <input name="email" type="email" placeholder="Email" required />
          <input
            name="password"
            type="password"
            placeholder="Password"
            required
            minLength={8}
          />
          {error && <div className="error">{error}</div>}
          <button type="submit">
            {mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
          >
            {mode === 'login' ? 'Need an account?' : 'Already registered?'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <h1 className="brand">Goftino</h1>
        <p className="muted" style={{ marginTop: 0 }}>
          {user.email}
        </p>
        <button
          className={`nav-btn ${view === 'inbox' ? 'active' : ''}`}
          onClick={() => setView('inbox')}
        >
          Inbox
        </button>
        {isAdmin && (
          <button
            className={`nav-btn ${view === 'attention' ? 'active' : ''}`}
            onClick={() => setView('attention')}
          >
            Attention
          </button>
        )}
        <button
          className={`nav-btn ${view === 'sites' ? 'active' : ''}`}
          onClick={() => setView('sites')}
        >
          Sites
        </button>
        <button
          className={`nav-btn ${view === 'members' ? 'active' : ''}`}
          onClick={() => setView('members')}
        >
          Operators
        </button>
        <button
          className={`nav-btn ${view === 'visitors' ? 'active' : ''}`}
          onClick={() => setView('visitors')}
        >
          Visitors
        </button>
        <button
          className={`nav-btn ${view === 'settings' ? 'active' : ''}`}
          onClick={() => setView('settings')}
        >
          Settings
        </button>
        <button
          className={`nav-btn ${view === 'account' ? 'active' : ''}`}
          onClick={() => setView('account')}
        >
          Account
        </button>
        <button
          className="nav-btn"
          onClick={() => void handleLogout()}
        >
          Sign out
        </button>
      </aside>

      <main className="main">
        {error && <p className="error">{error}</p>}

        <div className="site-select">
          <select value={siteId} onChange={(e) => setSiteId(e.target.value)}>
            {sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
          </select>
        </div>

        {view === 'sites' && (
          <div className="panel">
            <h2>Sites</h2>
            <form onSubmit={onCreateSite} style={{ marginBottom: '1rem' }}>
              <input name="name" placeholder="New site name" required />
              <input name="domain" placeholder="example.com" required />
              <input name="color" placeholder="#4F46E5 (optional)" />
              <button type="submit">Create site</button>
            </form>
            {sites.map((site) => (
              <button
                key={site.id}
                type="button"
                className={`list-item ${site.id === siteId ? 'active' : ''}`}
                onClick={() => setSiteId(site.id)}
              >
                <strong>{site.name}</strong>
                <div className="muted">{site.domain}</div>
                <div className="muted">siteKey: {site.siteKey}</div>
              </button>
            ))}
          </div>
        )}

        {view === 'members' && (
          <div className="panel">
            <h2>Site members</h2>
            <form onSubmit={onInviteMember} style={{ marginBottom: '1rem' }}>
              <input name="email" type="email" placeholder="Email" required />
              <select name="role" defaultValue="operator">
                <option value="operator">Operator</option>
                <option value="admin">Admin</option>
              </select>
              <button type="submit">Send invite</button>
            </form>
            <h3>Active</h3>
            {membersData.members.map((member) => (
              <div key={member.id} style={{ marginBottom: '0.5rem', display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <span>{member.name || member.email} · {member.role}</span>
                <select
                  value={member.role}
                  onChange={(e) => handleUpdateMemberRole(member.userId, e.target.value)}
                >
                  <option value="operator">Operator</option>
                  <option value="admin">Admin</option>
                </select>
                <button type="button" className="secondary" onClick={() => handleRemoveMember(member.userId)}>
                  Remove
                </button>
              </div>
            ))}
            {!membersData.members.length && (
              <p className="muted">No active members.</p>
            )}

            <h3>Pending invites</h3>
            {membersData.pendingInvites.map((invite) => (
              <div
                key={invite.id}
                style={{
                  marginBottom: '0.75rem',
                  display: 'flex',
                  gap: '0.5rem',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                }}
              >
                <span>
                  {invite.email} · {invite.role} · expires{' '}
                  {new Date(invite.expiresAt).toLocaleDateString()}
                </span>
                <button type="button" onClick={() => handleResendInvite(invite.id)}>
                  Resend
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => handleRevokeInvite(invite.id)}
                >
                  Cancel
                </button>
              </div>
            ))}
            {!membersData.pendingInvites.length && (
              <p className="muted">No pending invites.</p>
            )}
          </div>
        )}

        {view === 'visitors' && (
          <div className="inbox-layout">
            <div className="panel">
              <h2>Visitors</h2>
              {visitors.map((visitor) => (
                <button
                  key={visitor.id}
                  className={`list-item ${selectedVisitor?.id === visitor.id ? 'active' : ''}`}
                  onClick={() => void selectVisitor(visitor.id)}
                >
                  <div>{visitor.name || visitor.email || visitor.publicId}</div>
                  <div className="muted">{visitor.lastSeenAt ? `Last seen ${new Date(visitor.lastSeenAt).toLocaleString()}` : 'No activity yet'}</div>
                </button>
              ))}
              {!visitors.length && <p className="muted">No visitors yet.</p>}
            </div>
            <div className="panel">
              {selectedVisitor ? (
                <>
                  <h2>{selectedVisitor.name || selectedVisitor.publicId}</h2>
                  <form onSubmit={onSaveVisitor}>
                    <input name="name" defaultValue={selectedVisitor.name || ''} placeholder="Name" />
                    <input name="email" type="email" defaultValue={selectedVisitor.email || ''} placeholder="Email" />
                    <input name="phone" defaultValue={selectedVisitor.phone || ''} placeholder="Phone" />
                    <button type="submit">Save visitor</button>
                    <button type="button" className="secondary" onClick={() => void handleDeleteVisitor()}>
                      Delete visitor
                    </button>
                  </form>
                  <h3>Visit sessions</h3>
                  {visitorSessions.map((session) => (
                    <div key={session.id} style={{ marginBottom: '0.75rem' }}>
                      <strong>{session.endedAt ? 'Ended' : 'Active'}</strong> · {new Date(session.createdAt).toLocaleString()}
                      <div className="muted">{[session.device, session.browser, session.os, session.country].filter(Boolean).join(' · ') || session.userAgent || 'Unknown device'}</div>
                    </div>
                  ))}
                  {!visitorSessions.length && <p className="muted">No sessions.</p>}
                </>
              ) : <p className="muted">Select a visitor.</p>}
            </div>
          </div>
        )}

        {view === 'settings' && activeSite && (
          <div className="panel">
            <h2>Site settings</h2>
            <form onSubmit={onSaveSite}>
              <input name="name" defaultValue={activeSite.name} placeholder="Site name" required />
              <input name="domain" defaultValue={activeSite.domain} placeholder="Domain" required />
              <button type="submit">Save site</button>
            </form>
            {siteConfig && (
              <form onSubmit={onSaveConfig} style={{ marginTop: '1rem' }}>
                <input name="welcomeMessage" defaultValue={siteConfig.welcomeMessage} placeholder="Welcome message" />
                <input name="color" defaultValue={siteConfig.color} placeholder="#4F46E5" />
                <input name="autoOpenDelay" type="number" min="0" defaultValue={siteConfig.autoOpenDelay} placeholder="Auto-open delay" />
                <input name="adminAttentionWaitThresholdSeconds" type="number" min="60" max="604800" defaultValue={siteConfig.adminAttentionWaitThresholdSeconds} placeholder="Admin attention threshold (seconds)" />
                <label><input type="checkbox" name="required-name" defaultChecked={siteConfig.requiredVisitorFields.includes('name')} /> Require name</label>
                <label><input type="checkbox" name="required-email" defaultChecked={siteConfig.requiredVisitorFields.includes('email')} /> Require email</label>
                <label><input type="checkbox" name="required-phone" defaultChecked={siteConfig.requiredVisitorFields.includes('phone')} /> Require phone</label>
                <button type="submit">Save widget settings</button>
              </form>
            )}
            <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button type="button" onClick={() => void handleRegenerateApiKey()}>Regenerate API key</button>
              <button type="button" className="secondary" onClick={() => void handleTransferOwnership()}>Transfer ownership</button>
              <button type="button" className="secondary" onClick={() => void handleDeleteSite()}>Delete site</button>
            </div>
          </div>
        )}

        {view === 'account' && (
          <div className="panel">
            <h2>Account</h2>
            <label style={{ display: 'block', marginBottom: '1rem' }}>
              Availability for this site
              <select value={operatorStatus} onChange={(e) => void updateOperatorAvailability(e.target.value as OperatorAvailabilityStatus)} style={{ marginLeft: '0.5rem' }}>
                <option value="online">Online</option>
                <option value="away">Away</option>
                <option value="offline">Offline</option>
              </select>
            </label>
            <form onSubmit={onSaveAccount}>
              <input name="name" defaultValue={user.name || ''} placeholder="Name" />
              <input name="email" type="email" defaultValue={user.email} placeholder="Email" required />
              <input name="phone" placeholder="Phone" />
              <input name="password" type="password" minLength={8} placeholder="New password (optional)" />
              <button type="submit">Save account</button>
            </form>
            <button type="button" className="secondary" style={{ marginTop: '1rem' }} onClick={() => void handleDeleteAccount()}>
              Delete account
            </button>
          </div>
        )}

        {view === 'attention' && isAdmin && (
          <div className="panel">
            <h2>Admin attention</h2>
            <p className="muted">Visitor conversations waiting at least {Math.round(attention.thresholdSeconds / 60)} minutes for an answer.</p>
            {attention.groups.map((group) => {
              const expanded = expandedAttentionGroup === group.key;
              const operatorName = group.operator?.name || group.operator?.email || 'Unassigned';
              return (
                <section key={group.key} style={{ borderTop: '1px solid #e5e7eb', padding: '0.85rem 0' }}>
                  <button
                    type="button"
                    className="list-item"
                    style={{ width: '100%', textAlign: 'left' }}
                    onClick={() => setExpandedAttentionGroup(expanded ? null : group.key)}
                  >
                    <strong>{operatorName}</strong>{group.status ? ` · ${group.status}` : ''}
                    <div className="muted">{group.waitingConversationCount} waiting · oldest wait {Math.ceil(group.oldestWaitSeconds / 60)} minutes</div>
                  </button>
                  {expanded && group.conversations.map((conversation) => (
                    <div key={conversation.id} style={{ margin: '0.65rem 0 0 1rem', padding: '0.65rem', background: '#f8fafc', borderRadius: '0.4rem' }}>
                      <strong>{conversation.visitor?.name || conversation.visitor?.email || conversation.visitor?.publicId || 'Visitor'}</strong>
                      <div className="muted">Waiting {Math.ceil(conversation.waitSeconds / 60)} minutes · {conversation.lastMessage.text || 'Attachment'}</div>
                      {conversation.assigneeAway && !conversation.hasActiveParticipant && <div className="error">Assignee is away and has no participant.</div>}
                      <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.45rem', flexWrap: 'wrap' }}>
                        <button type="button" className="secondary" onClick={() => void assignAttentionConversation(conversation.id)}>Reassign</button>
                        <button type="button" className="secondary" onClick={() => void addAttentionParticipant(conversation.id)}>Add participant</button>
                        <button type="button" className="secondary" onClick={() => void changeAttentionConversationStatus(conversation.id, 'resolved')}>Resolve</button>
                        <button type="button" className="secondary" onClick={() => void changeAttentionConversationStatus(conversation.id, 'closed')}>Close</button>
                      </div>
                    </div>
                  ))}
                </section>
              );
            })}
            {!attention.groups.length && <p className="muted">No conversations currently need attention.</p>}
          </div>
        )}

        {view === 'inbox' && (
          <div className="inbox-layout">
            <div className="panel">
              <h2>Conversations</h2>
              <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                {([
                  ['queue', 'Queue'],
                  ['assignedToMe', 'Assigned to me'],
                  ['participating', 'Participating'],
                  ['otherOperators', 'Other operators'],
                ] as Array<[InboxTab, string]>).map(([tab, label]) => (
                  <button
                    key={tab}
                    type="button"
                    className={`secondary ${inboxTab === tab ? 'active' : ''}`}
                    onClick={() => setInboxTab(tab)}
                  >
                    {label} ({inbox[tab].length})
                  </button>
                ))}
              </div>
              {inbox[inboxTab].map((item) => (
                <button
                  key={item.id}
                  className={`list-item ${selectedId === item.id ? 'active' : ''}`}
                  onClick={() => setSelectedId(item.id)}
                >
                  <div>
                    {item.visitor?.name || item.visitor?.email || item.visitor?.publicId || 'Visitor'}
                  </div>
                  <div className="muted">
                    {item.lastMessage?.text || item.lastMessage?.senderType || 'No messages'} · {new Date(item.lastMessage?.createdAt || item.updatedAt).toLocaleTimeString()}
                  </div>
                  {item.needsAnswer && (
                    <span
                      style={{
                        display: 'inline-flex',
                        padding: '0.15rem 0.45rem',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: '999px',
                        background: '#e11d48',
                        color: '#fff',
                        fontSize: '0.75rem',
                        marginTop: '0.35rem',
                      }}
                    >
                      Needs answer
                    </span>
                  )}
                </button>
              ))}
              {!inbox[inboxTab].length && <p className="muted">No conversations in this list.</p>}
            </div>

            <div className="panel">
              {selected ? (
                <>
                  <h2>{selected.visitor?.name || 'Conversation'}</h2>
                  <p className="muted">
                    {selected.status} · assigned to{' '}
                    {selected.assignedOperator?.name ||
                      selected.assignedOperator?.email ||
                      'unassigned'}
                  </p>
                  {selected.assignedOperator && selected.assignedOperator.id !== user?.id && (
                    <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
                      <button type="button" className="secondary" onClick={() => void requestConversationJoin(selected.id, 'join')}>
                        Request to help
                      </button>
                      <button type="button" className="secondary" onClick={() => void requestConversationJoin(selected.id, 'takeover')}>
                        Request takeover
                      </button>
                    </div>
                  )}
                  <div ref={messagesRef} className="messages">
                    {history.map((item, index) => {
                      if (item.type === 'event') {
                        if (
                          item.event.type === 'message_edited' ||
                          item.event.type === 'message_deleted'
                        ) {
                          return null;
                        }
                        return (
                          <div key={`event-${item.event.id}`} className="muted" style={{ fontSize: '0.75rem', textAlign: 'center' }}>
                            {item.event.type.replaceAll('_', ' ')}{item.event.actor ? ` by ${item.event.actor.name || item.event.actor.email}` : ''}
                          </div>
                        );
                      }
                      const message = item.message;
                      const laterReply = history.slice(index + 1).some((next) =>
                        next.type === 'message' &&
                        ((message.senderType === 'operator' && next.message.senderType === 'visitor') ||
                          (message.senderType === 'visitor' && next.message.senderType === 'operator')),
                      );
                      const canChange = message.senderId === user?.id && !message.deletedAt &&
                        (message.senderType === 'internal' || (message.senderType === 'operator' && !laterReply));
                      return (
                        <div
                          key={message.id}
                          className={`bubble ${message.senderType === 'operator' ? 'operator' : ''} ${message.senderType === 'internal' ? 'internal' : ''}`}
                        >
                          <div className="muted" style={{ fontSize: '0.75rem' }}>
                            {message.senderType}{message.editedAt && !message.deletedAt ? ' · edited' : ''}
                          </div>
                          {message.deletedAt ? 'This message was deleted' : message.text || (message.fileId ? 'Attachment' : '')}
                          {canChange && (
                            <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.45rem' }}>
                              <button type="button" className="secondary" onClick={() => void editMessage(message.id, message.text)}>Edit</button>
                              <button type="button" className="secondary" onClick={() => void deleteMessage(message.id)}>Delete</button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="composer">
                    <input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Reply to visitor..."
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') send(false);
                      }}
                    />
                    <button type="button" onClick={() => send(false)}>
                      Send
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => send(true)}
                    >
                      Note
                    </button>
                  </div>
                </>
              ) : (
                <p className="muted">Select a conversation.</p>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
