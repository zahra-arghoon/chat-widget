import { useCallback, useEffect, useState } from 'react';
import { api, type AttentionResponse } from '../api';
import { useApp, useSocketEvent } from '../lib/app';
import { toMessage } from '../lib/errors';
import { displayName, fa, formatDuration } from '../lib/format';
import { AlertIcon, ArchiveIcon, CheckCircleIcon, ChevronDownIcon, ClockIcon, SwapIcon, UserPlusIcon, UsersIcon } from '../ui/icons';
import { Avatar, Badge, Button, EmptyState, Skeleton, STATUS_LABEL } from '../ui/kit';
import { ConfirmModal, useToast } from '../ui/overlay';
import { MemberPicker } from './shared';

export function AttentionView({ onChanged }: { onChanged: () => void }) {
  const { siteId } = useApp();
  const toast = useToast();
  const [data, setData] = useState<AttentionResponse | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [picker, setPicker] = useState<null | { kind: 'assign' | 'participant'; conversationId: string; exclude: string[] }>(null);
  const [closing, setClosing] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.attention(siteId);
      setData(res);
      setExpanded((cur) => (cur.size ? cur : new Set(res.groups.slice(0, 2).map((g) => g.key))));
    } catch (e) {
      toast.error(toMessage(e));
    }
  }, [siteId, toast]);

  useEffect(() => {
    setData(null);
    void load();
  }, [load]);

  useSocketEvent('attention_updated', () => void load());
  useSocketEvent('conversation_updated', () => void load());
  useSocketEvent('operator_status_updated', () => void load());

  async function act(fn: () => Promise<unknown>, success: string) {
    try {
      await fn();
      toast.success(success);
      onChanged();
      await load();
    } catch (e) {
      toast.error(toMessage(e));
      throw e;
    }
  }

  const groups = data?.groups || [];
  const waiting = groups.reduce((n, g) => n + g.waitingConversationCount, 0);
  const oldest = groups.reduce((n, g) => Math.max(n, g.oldestWaitSeconds), 0);
  const away = groups.filter((g) => g.operator && g.status !== 'online').length;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h2 className="page-title">نیاز به توجه</h2>
          <p className="page-sub">
            گفتگوهایی که بیش از {data ? formatDuration(data.thresholdSeconds) : '…'} منتظر پاسخ مانده‌اند، به تفکیک مسئول.
          </p>
        </div>
      </div>

      <div className="stats">
        <div className="stat">
          <div className="stat-label">
            <ClockIcon size={16} /> گفتگوهای منتظر
          </div>
          <div className="stat-value">{data ? fa(waiting) : '—'}</div>
        </div>
        <div className="stat">
          <div className="stat-label">
            <AlertIcon size={16} /> طولانی‌ترین انتظار
          </div>
          <div className="stat-value" style={{ fontSize: oldest ? 20 : 26 }}>
            {data ? (oldest ? formatDuration(oldest) : '—') : '—'}
          </div>
        </div>
        <div className="stat">
          <div className="stat-label">
            <UsersIcon size={16} /> مسئولانِ غیرآنلاین
          </div>
          <div className="stat-value">{data ? fa(away) : '—'}</div>
        </div>
      </div>

      {!data ? (
        <div className="group" style={{ padding: 18, display: 'grid', gap: 12 }}>
          <Skeleton width="40%" />
          <Skeleton width="70%" />
        </div>
      ) : !groups.length ? (
        <div className="card">
          <EmptyState icon={<CheckCircleIcon size={26} />} title="همه‌چیز مرتب است ✨">
            هیچ گفتگویی بیش از حد مجاز منتظر نمانده است.
          </EmptyState>
        </div>
      ) : (
        groups.map((g) => {
          const open = expanded.has(g.key);
          const name = g.operator ? displayName(g.operator, 'همکار') : 'بدون مسئول (صف)';
          return (
            <section key={g.key} className="group">
              <button
                type="button"
                className="group-head"
                aria-expanded={open}
                onClick={() =>
                  setExpanded((cur) => {
                    const next = new Set(cur);
                    if (next.has(g.key)) next.delete(g.key);
                    else next.add(g.key);
                    return next;
                  })
                }
              >
                {g.operator ? (
                  <Avatar name={name} seed={g.operator.id} size={40} status={g.status || 'offline'} />
                ) : (
                  <span className="avatar" style={{ width: 40, height: 40, background: 'var(--warn-soft)', color: 'var(--warn)' }}>
                    <ClockIcon size={20} />
                  </span>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700 }}>{name}</div>
                  <div className="subtle" style={{ fontSize: 12.5 }}>
                    {g.status ? `${STATUS_LABEL[g.status]} · ` : ''}قدیمی‌ترین: {formatDuration(g.oldestWaitSeconds)}
                  </div>
                </div>
                <Badge tone="warn">{fa(g.waitingConversationCount)} گفتگو</Badge>
                <ChevronDownIcon size={18} className="chev" />
              </button>
              {open && (
                <div className="group-rows">
                  {g.conversations.map((c) => (
                    <div key={c.id} className="att-row">
                      <Avatar name={displayName(c.visitor)} seed={c.visitor?.publicId || c.id} size={34} />
                      <div className="att-body">
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <strong>{displayName(c.visitor)}</strong>
                          {c.assigneeAway && !c.hasActiveParticipant && <Badge tone="danger">مسئول در دسترس نیست</Badge>}
                        </div>
                        <div className="convo-snippet" dir="auto">
                          {c.lastMessage.text || '📎 فایل'}
                        </div>
                      </div>
                      <span className="att-wait">{formatDuration(c.waitSeconds)}</span>
                      <div className="cell-actions">
                        <Button size="sm" icon={<SwapIcon size={15} />} onClick={() => setPicker({ kind: 'assign', conversationId: c.id, exclude: g.operator ? [g.operator.id] : [] })}>
                          واگذاری
                        </Button>
                        <Button size="sm" variant="ghost" icon={<UserPlusIcon size={15} />} onClick={() => setPicker({ kind: 'participant', conversationId: c.id, exclude: g.operator ? [g.operator.id] : [] })}>
                          همکار
                        </Button>
                        <Button size="sm" variant="ghost" icon={<CheckCircleIcon size={15} />} onClick={() => void act(() => api.updateConversation(c.id, { status: 'resolved' }), 'گفتگو حل‌شده علامت خورد.').catch(() => undefined)}>
                          حل شد
                        </Button>
                        <Button size="sm" variant="ghost" icon={<ArchiveIcon size={15} />} aria-label="بستن گفتگو" onClick={() => setClosing(c.id)} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })
      )}

      <MemberPicker
        open={picker?.kind === 'assign'}
        onClose={() => setPicker(null)}
        title="واگذاری گفتگو"
        confirmLabel="واگذاری"
        exclude={picker?.exclude}
        onPick={async (m) => {
          if (m && picker) await act(() => api.assignConversation(picker.conversationId, m.userId), `گفتگو به ${m.name || m.email} سپرده شد.`);
        }}
      />
      <MemberPicker
        open={picker?.kind === 'participant'}
        onClose={() => setPicker(null)}
        title="افزودن همکار به گفتگو"
        confirmLabel="افزودن"
        exclude={picker?.exclude}
        onPick={async (m) => {
          if (m && picker) await act(() => api.addConversationParticipant(picker.conversationId, m.userId), `${m.name || m.email} اضافه شد.`);
        }}
      />
      <ConfirmModal
        open={!!closing}
        onClose={() => setClosing(null)}
        title="بستن گفتگو؟"
        description="گفتگوی بسته‌شده دیگر پاسخ نمی‌گیرد."
        confirmLabel="بستن"
        onConfirm={() => act(() => api.updateConversation(closing!, { status: 'closed' }), 'گفتگو بسته شد.')}
      />
    </div>
  );
}
