import { useMemo, useState } from 'react';
import { useApp, type Member } from '../lib/app';
import { displayName } from '../lib/format';
import { CheckIcon, SearchIcon } from '../ui/icons';
import { Avatar, Button, Input, STATUS_LABEL } from '../ui/kit';
import { Modal } from '../ui/overlay';

/** Pick a site member from a searchable list — never type user IDs. */
export function MemberPicker({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  exclude = [],
  allowNone,
  noneLabel = 'هیچ‌کدام',
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  confirmLabel: string;
  exclude?: string[];
  allowNone?: boolean;
  noneLabel?: string;
  onPick: (member: Member | null) => Promise<void>;
}) {
  const { members, statuses, user } = useApp();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members
      .filter((m) => !exclude.includes(m.userId))
      .filter((m) => !q || `${m.name || ''} ${m.email || ''}`.toLowerCase().includes(q));
  }, [members, exclude, query]);

  const close = () => {
    if (busy) return;
    setSelected(null);
    setQuery('');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="ghost" onClick={close} disabled={busy}>
            انصراف
          </Button>
          <Button
            variant="primary"
            loading={busy}
            disabled={!selected && !allowNone}
            onClick={async () => {
              setBusy(true);
              try {
                await onPick(members.find((m) => m.userId === selected) || null);
                setSelected(null);
                setQuery('');
                onClose();
              } catch {
                /* reported by the caller */
              } finally {
                setBusy(false);
              }
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <Input placeholder="جستجوی نام یا ایمیل…" value={query} onChange={(e) => setQuery(e.target.value)} leading={<SearchIcon size={17} />} />
      <div className="picker-list" role="listbox" aria-label="اعضای تیم">
        {allowNone && (
          <button type="button" role="option" aria-selected={selected === null} className={`picker-item ${selected === null ? 'is-selected' : ''}`} onClick={() => setSelected(null)}>
            <span className="picker-none">—</span>
            <span className="picker-text">
              <span className="person-name">{noneLabel}</span>
            </span>
            {selected === null && <CheckIcon size={18} />}
          </button>
        )}
        {list.map((m) => {
          const name = displayName(m, 'همکار');
          const st = statuses[m.id] || 'offline';
          return (
            <button
              key={m.userId}
              type="button"
              role="option"
              aria-selected={selected === m.userId}
              className={`picker-item ${selected === m.userId ? 'is-selected' : ''}`}
              onClick={() => setSelected(m.userId)}
              onDoubleClick={() => setSelected(m.userId)}
            >
              <Avatar name={name} seed={m.userId} size={34} status={st} />
              <span className="picker-text">
                <span className="person-name">
                  {name}
                  {m.userId === user.id && <span className="subtle"> (شما)</span>}
                </span>
                <span className="person-sub">
                  {m.role === 'admin' ? 'مدیر' : 'اپراتور'} · {STATUS_LABEL[st]}
                </span>
              </span>
              {selected === m.userId && <CheckIcon size={18} />}
            </button>
          );
        })}
        {!list.length && <div className="subtle" style={{ padding: 16, textAlign: 'center' }}>همکاری پیدا نشد.</div>}
      </div>
    </Modal>
  );
}

type EventItem = { type: string; metadata: Record<string, unknown>; actor: { id: string; name: string; email: string } | null };

const STATUS_FA: Record<string, string> = { open: 'باز', resolved: 'حل‌شده', closed: 'بسته' };

/** Human Persian sentence for a timeline event. */
export function describeEvent(e: EventItem, memberName: (id?: string | null) => string) {
  const actor = e.actor ? (e.actor.name || e.actor.email) : null;
  const m = e.metadata || {};
  const who = (id: unknown) => memberName(typeof id === 'string' ? id : null);
  switch (e.type) {
    case 'conversation_created':
      return 'گفتگو شروع شد';
    case 'assigned':
      return who(m.operatorId) === 'شما' ? 'شما مسئول گفتگو شدید' : `${who(m.operatorId)} مسئول گفتگو شد`;
    case 'reassigned':
      return `${actor ?? 'سیستم'} گفتگو را به ${who(m.to)} سپرد`;
    case 'participant_join_requested':
      return `${actor ?? 'همکار'} ${m.type === 'takeover' ? 'درخواست واگذاری گفتگو' : 'درخواست کمک در گفتگو'} داد`;
    case 'participant_join_approved':
      return `درخواست ${who(m.requesterUserId)} پذیرفته شد`;
    case 'participant_join_rejected':
      return `درخواست ${who(m.requesterUserId)} رد شد`;
    case 'participant_removed':
      return `${who(m.userId)} از گفتگو خارج شد`;
    case 'status_changed':
      return `${actor ? `${actor} ` : ''}وضعیت را به «${STATUS_FA[String(m.to)] || String(m.to)}» تغییر داد`.replace(/^وضعیت/, 'وضعیت گفتگو');
    case 'priority_changed':
      return `${actor ?? ''} اولویت را تغییر داد`.trim();
    case 'tag_added':
      return 'برچسب اضافه شد';
    case 'tag_removed':
      return 'برچسب حذف شد';
    case 'internal_note_created':
      return null;
    default:
      return e.type.replaceAll('_', ' ');
  }
}

export const CONVO_STATUS: Record<string, { label: string; tone: 'accent' | 'neutral' | 'info' }> = {
  open: { label: 'باز', tone: 'accent' },
  resolved: { label: 'حل‌شده', tone: 'info' },
  closed: { label: 'بسته', tone: 'neutral' },
};
