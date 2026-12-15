import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { api, type Visitor, type VisitorSession } from '../api';
import { useApp } from '../lib/app';
import { toMessage } from '../lib/errors';
import { displayName, fa, formatDateTime, formatRelative, parseDevice } from '../lib/format';
import { CloseIcon, DeviceIcon, MailIcon, PhoneIcon, SearchIcon, TrashIcon, UserIcon, VisitorsIcon } from '../ui/icons';
import { Avatar, Button, EmptyState, IconButton, Input, Skeleton } from '../ui/kit';
import { ConfirmModal, useToast } from '../ui/overlay';

export function VisitorsView() {
  const { siteId } = useApp();
  const toast = useToast();
  const [visitors, setVisitors] = useState<Visitor[] | null>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Visitor | null>(null);

  useEffect(() => {
    setVisitors(null);
    api.visitors(siteId).then(setVisitors).catch((e) => {
      toast.error(toMessage(e));
      setVisitors([]);
    });
  }, [siteId, toast]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...(visitors || [])].sort((a, b) => +new Date(b.lastSeenAt || 0) - +new Date(a.lastSeenAt || 0));
    return q ? sorted.filter((v) => `${v.name || ''} ${v.email || ''} ${v.phone || ''} ${v.publicId}`.toLowerCase().includes(q)) : sorted;
  }, [visitors, query]);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h2 className="page-title">بازدیدکنندگان</h2>
          <p className="page-sub">{visitors ? `${fa(visitors.length)} نفر تا امروز با ویجت گفتگو در تماس بوده‌اند.` : 'در حال بارگذاری…'}</p>
        </div>
      </div>
      <div className="table-wrap">
        <div className="table-tools">
          <div style={{ width: 320 }}>
            <Input placeholder="جستجوی نام، ایمیل یا تلفن…" value={query} onChange={(e) => setQuery(e.target.value)} leading={<SearchIcon size={17} />} />
          </div>
        </div>
        {visitors === null ? (
          <div style={{ padding: 16, display: 'grid', gap: 14 }}>
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} height={18} />
            ))}
          </div>
        ) : list.length ? (
          <table className="table">
            <thead>
              <tr>
                <th>بازدیدکننده</th>
                <th>تلفن</th>
                <th>آخرین بازدید</th>
                <th>اولین بازدید</th>
              </tr>
            </thead>
            <tbody>
              {list.map((v) => {
                const name = displayName(v);
                return (
                  <tr
                    key={v.id}
                    className={`clickable ${selected?.id === v.id ? 'is-active' : ''}`}
                    tabIndex={0}
                    onClick={() => setSelected(v)}
                    onKeyDown={(e) => e.key === 'Enter' && setSelected(v)}
                  >
                    <td>
                      <div className="person">
                        <Avatar name={name} seed={v.publicId} size={34} />
                        <div style={{ minWidth: 0 }}>
                          <div className="person-name">{name}</div>
                          <div className="person-sub ltr" style={{ textAlign: 'right' }}>{v.email || '—'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="ltr" style={{ textAlign: 'right' }}>{v.phone || <span className="subtle">—</span>}</td>
                    <td>{formatRelative(v.lastSeenAt)}</td>
                    <td className="subtle">{formatDateTime(v.firstSeenAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <EmptyState icon={<VisitorsIcon size={24} />} title={query ? 'کسی پیدا نشد' : 'هنوز بازدیدکننده‌ای نیامده'}>
            {query ? 'عبارت دیگری را امتحان کنید.' : 'ویجت را روی سایت نصب کنید تا بازدیدکنندگان این‌جا دیده شوند.'}
          </EmptyState>
        )}
      </div>

      {selected && (
        <VisitorDrawer
          key={selected.id}
          visitor={selected}
          onClose={() => setSelected(null)}
          onSaved={(v) => {
            setVisitors((cur) => cur && cur.map((x) => (x.id === v.id ? v : x)));
            setSelected(v);
          }}
          onDeleted={(id) => {
            setVisitors((cur) => cur && cur.filter((x) => x.id !== id));
            setSelected(null);
          }}
        />
      )}
    </div>
  );
}

function VisitorDrawer({ visitor, onClose, onSaved, onDeleted }: { visitor: Visitor; onClose: () => void; onSaved: (v: Visitor) => void; onDeleted: (id: string) => void }) {
  const toast = useToast();
  const [sessions, setSessions] = useState<VisitorSession[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const name = displayName(visitor);

  useEffect(() => {
    api.visitorSessions(visitor.id).then(setSessions).catch(() => setSessions([]));
  }, [visitor.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !confirmDelete && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, confirmDelete]);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setSaving(true);
    try {
      const v = await api.updateVisitor(visitor.id, {
        name: String(f.get('name') || '') || undefined,
        email: String(f.get('email') || '') || undefined,
        phone: String(f.get('phone') || '') || undefined,
      });
      onSaved(v);
      setDirty(false);
      toast.success('اطلاعات بازدیدکننده ذخیره شد.');
    } catch (err) {
      toast.error(toMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return createPortal(
    <>
      <div className="drawer-overlay" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label={`جزئیات ${name}`}>
        <header className="drawer-head">
          <Avatar name={name} seed={visitor.publicId} size={44} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 750, fontSize: 16 }}>{name}</div>
            <div className="subtle" style={{ fontSize: 12.5 }}>آخرین بازدید {formatRelative(visitor.lastSeenAt)}</div>
          </div>
          <IconButton label="بستن" tip={false} onClick={onClose}>
            <CloseIcon size={20} />
          </IconButton>
        </header>
        <div className="drawer-body">
          <form id="visitor-form" className="form-grid" onSubmit={save} onChange={() => setDirty(true)}>
            <Input label="نام" name="name" defaultValue={visitor.name || ''} leading={<UserIcon size={17} />} />
            <Input label="ایمیل" name="email" type="email" dir="ltr" defaultValue={visitor.email || ''} leading={<MailIcon size={17} />} />
            <Input label="تلفن" name="phone" dir="ltr" defaultValue={visitor.phone || ''} leading={<PhoneIcon size={17} />} />
          </form>

          <div className="info-section" style={{ marginTop: 20 }}>
            <div className="info-title">بازدیدها</div>
            {sessions === null ? (
              <Skeleton height={40} />
            ) : sessions.length ? (
              sessions.map((s) => (
                <div key={s.id} className="session">
                  <span className={`session-dot ${!s.endedAt ? 'live' : ''}`} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                      <DeviceIcon size={14} />
                      {[s.device, s.browser, s.os].filter(Boolean).join(' · ') || parseDevice(s.userAgent) || 'دستگاه نامشخص'}
                      {!s.endedAt && <span style={{ color: 'var(--online)', fontSize: 12 }}>· فعال</span>}
                    </div>
                    <div className="subtle">
                      {formatDateTime(s.createdAt)}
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
          <div className="info-section">
            <div className="info-title">شناسه</div>
            <div className="mono subtle" style={{ direction: 'ltr', textAlign: 'right', overflowWrap: 'anywhere' }}>{visitor.publicId}</div>
          </div>
        </div>
        <footer className="drawer-foot">
          <Button variant="primary" type="submit" form="visitor-form" loading={saving} disabled={!dirty}>
            ذخیره
          </Button>
          <span style={{ flex: 1 }} />
          <Button variant="danger-soft" icon={<TrashIcon size={16} />} onClick={() => setConfirmDelete(true)}>
            حذف
          </Button>
        </footer>
      </aside>
      <ConfirmModal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`حذف «${name}»؟`}
        description="اطلاعات این بازدیدکننده حذف می‌شود و قابل بازگشت نیست."
        confirmLabel="حذف بازدیدکننده"
        onConfirm={async () => {
          try {
            await api.deleteVisitor(visitor.id);
            toast.success('بازدیدکننده حذف شد.');
            onDeleted(visitor.id);
          } catch (e) {
            toast.error(toMessage(e));
            throw e;
          }
        }}
      />
    </>,
    document.body,
  );
}
