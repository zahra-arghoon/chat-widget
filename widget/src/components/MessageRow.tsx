import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { formatTime } from '../format';
import {
  AlertIcon,
  CheckIcon,
  ClockIcon,
  DoubleCheckIcon,
  EditIcon,
  MoreIcon,
  RetryIcon,
  TrashIcon,
} from '../icons';
import type { ChatMessage } from '../types';

const URL_RE = /(https?:\/\/[^\s]+|www\.[^\s]+)/g;

function linkify(text: string): ReactNode[] {
  return text.split(URL_RE).map((part, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
    const href = part.startsWith('http') ? part : `https://${part}`;
    return (
      <a key={i} href={href} target="_blank" rel="noopener noreferrer" dir="ltr">
        {part}
      </a>
    );
  });
}

type Props = {
  message: ChatMessage;
  mine: boolean;
  first: boolean;
  last: boolean;
  initial: string;
  canChange: boolean;
  onRetry: () => void;
  onEdit: (text: string) => Promise<void>;
  onDelete: () => Promise<void>;
};

export function MessageRow({ message, mine, first, last, initial, canChange, onRetry, onEdit, onDelete }: Props) {
  const [menu, setMenu] = useState<'closed' | 'open' | 'confirm'>('closed');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.text || '');
  const [busy, setBusy] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const editRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (menu === 'closed') return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.composedPath()[0] as Node)) setMenu('closed');
    };
    const root = wrapRef.current?.getRootNode() as Document | ShadowRoot | undefined;
    root?.addEventListener('pointerdown', onDown as EventListener);
    return () => root?.removeEventListener('pointerdown', onDown as EventListener);
  }, [menu]);

  useEffect(() => {
    if (!editing) return;
    const el = editRef.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [editing]);

  async function saveEdit() {
    const text = draft.trim();
    if (!text || text === message.text) {
      setEditing(false);
      return;
    }
    setBusy(true);
    try {
      await onEdit(text);
      setEditing(false);
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    setBusy(true);
    try {
      await onDelete();
      setMenu('closed');
    } finally {
      setBusy(false);
    }
  }

  const deleted = Boolean(message.deletedAt);
  const classes = ['row', mine && 'mine', first && 'first', last && 'last'].filter(Boolean).join(' ');
  const bubbleClass = [
    'bubble',
    deleted && 'deleted',
    message.status === 'failed' && 'failed',
    message.status === 'sending' && 'pending',
  ]
    .filter(Boolean)
    .join(' ');

  const status = !mine || deleted ? null : message.status === 'sending' ? (
    <ClockIcon size={13} aria-label="در حال ارسال" />
  ) : message.status === 'failed' ? (
    <AlertIcon size={13} />
  ) : message.readAt ? (
    <DoubleCheckIcon size={15} className="read" aria-label="خوانده شد" />
  ) : (
    <CheckIcon size={14} aria-label="ارسال شد" />
  );

  const bubble = (
    <div className={bubbleClass} dir={editing ? undefined : 'auto'}>
      {editing ? (
        <div className="edit-box">
          <textarea
            ref={editRef}
            value={draft}
            rows={Math.min(5, Math.max(2, draft.split('\n').length))}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void saveEdit();
              }
              if (e.key === 'Escape') {
                e.stopPropagation();
                setEditing(false);
                setDraft(message.text || '');
              }
            }}
            aria-label="ویرایش پیام"
            dir="auto"
          />
          <div className="edit-actions">
            <button type="button" onClick={() => { setEditing(false); setDraft(message.text || ''); }}>
              انصراف
            </button>
            <button type="button" className="save" disabled={busy} onClick={() => void saveEdit()}>
              {busy ? '…' : 'ذخیره'}
            </button>
          </div>
        </div>
      ) : (
        <>
          {deleted ? 'این پیام حذف شد' : message.text ? linkify(message.text) : message.fileId ? '📎 فایل پیوست' : ''}
          <div className="meta">
            {message.editedAt && !deleted && <span>ویرایش‌شده ·</span>}
            <span>{formatTime(message.createdAt)}</span>
            {status}
          </div>
        </>
      )}
    </div>
  );

  return (
    <div className={classes}>
      {!mine && <div className="row-avatar">{last && <div aria-hidden="true">{initial}</div>}</div>}
      <div className="stack">
        <div className="actions-wrap" ref={wrapRef}>
          {bubble}
          {canChange && !editing && (
            <button
              type="button"
              className="more"
              aria-label="گزینه‌های پیام"
              aria-haspopup="menu"
              aria-expanded={menu !== 'closed'}
              onClick={() => setMenu(menu === 'closed' ? 'open' : 'closed')}
            >
              <MoreIcon size={16} />
            </button>
          )}
          {menu !== 'closed' && (
            <div className="menu" role="menu" onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setMenu('closed'))}>
              {menu === 'open' ? (
                <>
                  <button type="button" role="menuitem" autoFocus onClick={() => { setMenu('closed'); setDraft(message.text || ''); setEditing(true); }}>
                    <EditIcon size={16} /> ویرایش
                  </button>
                  <button type="button" role="menuitem" className="danger" onClick={() => setMenu('confirm')}>
                    <TrashIcon size={16} /> حذف
                  </button>
                </>
              ) : (
                <>
                  <div className="confirm">این پیام حذف شود؟</div>
                  <div className="confirm-row">
                    <button type="button" className="danger" autoFocus disabled={busy} onClick={() => void confirmDelete()}>
                      {busy ? '…' : 'حذف'}
                    </button>
                    <button type="button" onClick={() => setMenu('closed')}>انصراف</button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
        {message.status === 'failed' && (
          <div className="failed-note">
            ارسال نشد —
            <button type="button" onClick={onRetry}>
              <RetryIcon size={13} /> تلاش دوباره
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
