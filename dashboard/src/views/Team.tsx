import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { useApp, type Member } from '../lib/app';
import { toMessage } from '../lib/errors';
import { displayName, formatRelative } from '../lib/format';
import { ClockIcon, MailIcon, TrashIcon, UserPlusIcon } from '../ui/icons';
import { Avatar, Badge, Button, Card, EmptyState, IconButton, Input, Select, STATUS_LABEL } from '../ui/kit';
import { useToast } from '../ui/overlay';
import { MemberPicker } from './shared';

const ROLE_FA: Record<string, string> = { admin: 'مدیر', operator: 'اپراتور' };

export function TeamView() {
  const { siteId, members, pendingInvites, refreshMembers, statuses, user, isAdmin, site } = useApp();
  const toast = useToast();
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<Member | null>(null);

  async function invite(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setInviting(true);
    try {
      await api.inviteMember(siteId, { email: String(f.get('email')), role: String(f.get('role')) });
      await refreshMembers();
      form.reset();
      toast.success('دعوت‌نامه ارسال شد.');
    } catch (err) {
      toast.error(toMessage(err));
    } finally {
      setInviting(false);
    }
  }

  async function run(fn: () => Promise<unknown>, success: string) {
    try {
      await fn();
      await refreshMembers();
      toast.success(success);
    } catch (e) {
      toast.error(toMessage(e));
      throw e;
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h2 className="page-title">تیم پشتیبانی</h2>
          <p className="page-sub">اعضایی که به گفتگوهای این سایت دسترسی دارند.</p>
        </div>
      </div>

      {isAdmin && (
        <Card title="دعوت عضو جدید" description="یک ایمیل دعوت با لینک پیوستن برای همکارتان فرستاده می‌شود.">
          <form onSubmit={invite} style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 260px' }}>
              <Input label="ایمیل" name="email" type="email" required dir="ltr" placeholder="teammate@company.com" leading={<MailIcon size={17} />} />
            </div>
            <div style={{ width: 160 }}>
              <Select label="نقش" name="role" defaultValue="operator">
                <option value="operator">اپراتور</option>
                <option value="admin">مدیر</option>
              </Select>
            </div>
            <Button type="submit" variant="primary" loading={inviting} icon={<UserPlusIcon size={17} />}>
              ارسال دعوت
            </Button>
          </form>
        </Card>
      )}

      <Card title="اعضا" description={`${members.length.toLocaleString('fa-IR')} عضو فعال`}>
        <div className="table-wrap" style={{ boxShadow: 'none' }}>
          <table className="table">
            <thead>
              <tr>
                <th>عضو</th>
                <th>وضعیت</th>
                <th>نقش</th>
                <th aria-label="عملیات" />
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const name = displayName(m, 'همکار');
                const st = statuses[m.id] || 'offline';
                const self = m.userId === user.id;
                const owner = site?.ownerId === m.userId;
                return (
                  <tr key={m.id}>
                    <td>
                      <div className="person">
                        <Avatar name={name} seed={m.userId} size={36} status={st} />
                        <div style={{ minWidth: 0 }}>
                          <div className="person-name">
                            {name} {self && <span className="subtle">(شما)</span>} {owner && <Badge tone="accent">مالک</Badge>}
                          </div>
                          <div className="person-sub ltr" style={{ textAlign: 'right' }}>{m.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <span className={`dot status-${st}`} />
                        {STATUS_LABEL[st]}
                      </span>
                    </td>
                    <td style={{ width: 150 }}>
                      {isAdmin && !self && !owner ? (
                        <Select
                          aria-label={`نقش ${name}`}
                          value={m.role}
                          onChange={(e) => void run(() => api.updateMemberRole(siteId, m.userId, e.target.value), `نقش ${name} تغییر کرد.`).catch(() => undefined)}
                        >
                          <option value="operator">اپراتور</option>
                          <option value="admin">مدیر</option>
                        </Select>
                      ) : (
                        <Badge tone={m.role === 'admin' ? 'info' : 'neutral'}>{ROLE_FA[m.role] || m.role}</Badge>
                      )}
                    </td>
                    <td style={{ width: 60 }}>
                      {isAdmin && !self && !owner && (
                        <IconButton label={`حذف ${name}`} onClick={() => setRemoving(m)}>
                          <TrashIcon size={18} />
                        </IconButton>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="دعوت‌های در انتظار">
        {pendingInvites.length ? (
          <div className="table-wrap" style={{ boxShadow: 'none' }}>
            <table className="table">
              <tbody>
                {pendingInvites.map((inv) => (
                  <tr key={inv.id}>
                    <td>
                      <div className="person">
                        <span className="avatar" style={{ width: 36, height: 36, background: 'var(--hover)', color: 'var(--text-3)' }}>
                          <MailIcon size={18} />
                        </span>
                        <div>
                          <div className="person-name ltr" style={{ textAlign: 'right' }}>{inv.email}</div>
                          <div className="person-sub">
                            {ROLE_FA[inv.role] || inv.role} · ارسال {formatRelative(inv.lastSentAt)}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="subtle" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                        <ClockIcon size={15} /> انقضا {formatRelative(inv.expiresAt)}
                      </span>
                    </td>
                    <td>
                      {isAdmin && (
                        <div className="cell-actions">
                          <Button size="sm" onClick={() => void run(() => api.resendInvite(siteId, inv.id), 'دعوت‌نامه دوباره ارسال شد.').catch(() => undefined)}>
                            ارسال دوباره
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => void run(() => api.revokeInvite(siteId, inv.id), 'دعوت‌نامه لغو شد.').catch(() => undefined)}>
                            لغو
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="دعوت در انتظاری نیست">دعوت‌هایی که هنوز پذیرفته نشده‌اند این‌جا دیده می‌شوند.</EmptyState>
        )}
      </Card>

      <MemberPicker
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={`حذف ${removing ? displayName(removing, 'همکار') : ''} از تیم`}
        description="اگر این عضو گفتگوی باز دارد، باید آن‌ها را به همکار دیگری بسپارید."
        confirmLabel="حذف عضو"
        allowNone
        noneLabel="بدون جایگزین (گفتگوی بازی ندارد)"
        exclude={removing ? [removing.userId] : []}
        onPick={async (target) => {
          if (!removing) return;
          await run(() => api.removeMember(siteId, removing.userId, target?.userId), 'عضو از تیم حذف شد.');
        }}
      />
    </div>
  );
}
