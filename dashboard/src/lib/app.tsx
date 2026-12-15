import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  API_URL,
  api,
  getToken,
  setRefreshToken,
  setToken,
  type AuthUser,
  type OperatorAvailabilityStatus,
  type SiteDetails,
  type SiteMembersResponse,
  type SiteSummary,
} from '../api';
import { useToast } from '../ui/overlay';
import { toMessage } from './errors';

export type Me = AuthUser & { sites?: Array<{ siteId: string; role: string; siteName?: string }> };
export type Member = SiteMembersResponse['members'][number];

type AppState = {
  user: Me;
  setUser: (u: Me) => void;
  logout: () => Promise<void>;
  sites: SiteSummary[];
  siteId: string;
  setSiteId: (id: string) => void;
  site: SiteDetails | null;
  refreshSites: () => Promise<SiteSummary[]>;
  refreshSite: () => Promise<void>;
  isAdmin: boolean;
  isOwner: boolean;
  members: Member[];
  pendingInvites: SiteMembersResponse['pendingInvites'];
  refreshMembers: () => Promise<void>;
  statuses: Record<string, OperatorAvailabilityStatus>;
  myStatus: OperatorAvailabilityStatus;
  setMyStatus: (s: OperatorAvailabilityStatus) => Promise<void>;
  socket: Socket | null;
  memberName: (userId?: string | null) => string;
};

const AppContext = createContext<AppState | null>(null);

const SITE_KEY = 'goftino_site';

export function AppProvider({ user: initialUser, onLoggedOut, children }: { user: Me; onLoggedOut: () => void; children: ReactNode }) {
  const toast = useToast();
  const [user, setUser] = useState<Me>(initialUser);
  const [sites, setSites] = useState<SiteSummary[]>([]);
  const [siteId, setSiteIdState] = useState(() => localStorage.getItem(SITE_KEY) || '');
  const [site, setSite] = useState<SiteDetails | null>(null);
  const [membersData, setMembersData] = useState<SiteMembersResponse>({ members: [], pendingInvites: [] });
  const [statuses, setStatuses] = useState<Record<string, OperatorAvailabilityStatus>>({});
  const [myStatus, setMyStatusState] = useState<OperatorAvailabilityStatus>('offline');
  const [socket, setSocket] = useState<Socket | null>(null);
  const siteIdRef = useRef(siteId);
  siteIdRef.current = siteId;

  const setSiteId = useCallback((id: string) => {
    localStorage.setItem(SITE_KEY, id);
    setSiteIdState(id);
  }, []);

  const refreshSites = useCallback(async () => {
    const list = await api.sites();
    setSites(list);
    if (!list.some((s) => s.id === siteIdRef.current)) setSiteId(list[0]?.id || '');
    return list;
  }, [setSiteId]);

  const refreshSite = useCallback(async () => {
    if (!siteIdRef.current) return;
    setSite(await api.site(siteIdRef.current));
  }, []);

  const refreshMembers = useCallback(async () => {
    const id = siteIdRef.current;
    if (!id) return;
    const [m, st] = await Promise.all([
      api.members(id).catch(() => ({ members: [], pendingInvites: [] })),
      api.operatorStatuses(id).catch(() => []),
    ]);
    if (id !== siteIdRef.current) return;
    setMembersData(m);
    setStatuses(Object.fromEntries(st.map((s) => [s.siteMemberId, s.status])));
  }, []);

  useEffect(() => {
    refreshSites().catch((e) => toast.error(toMessage(e)));
  }, [refreshSites, toast]);

  useEffect(() => {
    setSite(null);
    setMembersData({ members: [], pendingInvites: [] });
    if (!siteId) return;
    api.site(siteId).then((s) => siteIdRef.current === s.id && setSite(s)).catch((e) => toast.error(toMessage(e)));
    api.operatorStatus(siteId).then((r) => setMyStatusState(r.status)).catch(() => setMyStatusState('offline'));
    void refreshMembers();
  }, [siteId, refreshMembers, toast]);

  /* One socket per login. The auth callback reads the latest access token on every (re)connect. */
  useEffect(() => {
    const s = io(`${API_URL}/realtime`, {
      auth: (cb) => cb({ token: getToken() }),
      transports: ['websocket', 'polling'],
    });
    setSocket(s);
    return () => {
      s.disconnect();
      setSocket(null);
    };
  }, []);

  useEffect(() => {
    if (!socket || !siteId) return;
    const join = () => socket.emit('join_site', { siteId });
    join();
    socket.on('connected', join);
    const onStatus = () => void refreshMembers();
    socket.on('operator_status_updated', onStatus);
    return () => {
      socket.off('connected', join);
      socket.off('operator_status_updated', onStatus);
    };
  }, [socket, siteId, refreshMembers]);

  const setMyStatus = useCallback(
    async (status: OperatorAvailabilityStatus) => {
      if (!siteIdRef.current) return;
      const previous = myStatus;
      setMyStatusState(status);
      try {
        await api.updateStatus(siteIdRef.current, status);
      } catch (e) {
        setMyStatusState(previous);
        toast.error(toMessage(e));
      }
    },
    [myStatus, toast],
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      /* the session is cleared locally regardless */
    }
    setToken(null);
    setRefreshToken(null);
    onLoggedOut();
  }, [onLoggedOut]);

  const activeSite = sites.find((s) => s.id === siteId);
  const isAdmin = activeSite?.role === 'admin';
  const isOwner = Boolean(site && site.ownerId === user.id);

  const memberName = useCallback(
    (userId?: string | null) => {
      if (!userId) return 'بدون مسئول';
      if (userId === user.id) return 'شما';
      const m = membersData.members.find((x) => x.userId === userId);
      return m?.name || m?.email || 'همکار';
    },
    [membersData.members, user.id],
  );

  const value = useMemo<AppState>(
    () => ({
      user,
      setUser,
      logout,
      sites,
      siteId,
      setSiteId,
      site,
      refreshSites,
      refreshSite,
      isAdmin,
      isOwner,
      members: membersData.members,
      pendingInvites: membersData.pendingInvites,
      refreshMembers,
      statuses,
      myStatus,
      setMyStatus,
      socket,
      memberName,
    }),
    [user, logout, sites, siteId, setSiteId, site, refreshSites, refreshSite, isAdmin, isOwner, membersData, refreshMembers, statuses, myStatus, setMyStatus, socket, memberName],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

/** Subscribe to a socket event for the lifetime of the component. */
export function useSocketEvent<T>(event: string, handler: (payload: T) => void) {
  const { socket } = useApp();
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!socket) return;
    const fn = (p: T) => ref.current(p);
    socket.on(event, fn);
    return () => {
      socket.off(event, fn);
    };
  }, [socket, event]);
}

export type Theme = 'light' | 'dark';

export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('goftino_theme') as Theme | null;
    if (saved) return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return [
    theme,
    (t) => {
      localStorage.setItem('goftino_theme', t);
      setTheme(t);
    },
  ];
}
