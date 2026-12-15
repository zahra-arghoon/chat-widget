import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { useApp } from '../lib/app';
import { toMessage } from '../lib/errors';
import { displayName } from '../lib/format';
import { LockIcon, MailIcon, PhoneIcon, TrashIcon, UserIcon } from '../ui/icons';
import { Avatar, Button, Card, Input } from '../ui/kit';
import { ConfirmModal, useToast } from '../ui/overlay';

export function AccountView() {
  const { user, setUser, logout } = useApp();
  const toast = useToast();
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [pwError, setPwError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setSavingProfile(true);
    try {
      const updated = await api.updateMe({
        name: String(f.get('name') || '') || undefined,
        email: String(f.get('email') || '') || undefined,
        phone: String(f.get('phone') || '') || undefined,
      });
      setUser({ ...user, ...updated });
      toast.success('پروفایل ذخیره شد.');
    } catch (err) {
      toast.error(toMessage(err));
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const password = String(f.get('password'));
    if (password !== String(f.get('confirm'))) return setPwError('تکرار رمز با رمز جدید یکی نیست.');
    setPwError('');
    setSavingPassword(true);
    try {
      await api.updateMe({ password });
      form.reset();
      toast.success('رمز عبور تغییر کرد.');
    } catch (err) {
      toast.error(toMessage(err));
    } finally {
      setSavingPassword(false);
    }
  }

  const name = displayName(user, 'شما');

  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <div className="page-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Avatar name={name} seed={user.id} size={56} />
          <div>
            <h2 className="page-title">{user.name || 'حساب کاربری'}</h2>
            <p className="page-sub ltr" style={{ textAlign: 'right' }}>{user.email}</p>
          </div>
        </div>
      </div>

      <Card title="پروفایل" description="نام شما برای همکاران و در گفتگوها نمایش داده می‌شود.">
        <form className="form-grid" onSubmit={saveProfile}>
          <Input label="نام" name="name" defaultValue={user.name || ''} leading={<UserIcon size={17} />} autoComplete="name" />
          <div className="form-grid two">
            <Input label="ایمیل" name="email" type="email" required dir="ltr" defaultValue={user.email} leading={<MailIcon size={17} />} autoComplete="email" />
            <Input label="تلفن" name="phone" dir="ltr" defaultValue={user.phone || ''} leading={<PhoneIcon size={17} />} autoComplete="tel" />
          </div>
          <div className="form-actions">
            <Button type="submit" variant="primary" loading={savingProfile}>
              ذخیرهٔ پروفایل
            </Button>
          </div>
        </form>
      </Card>

      <Card title="رمز عبور" description="حداقل ۸ کاراکتر، ترکیبی از حرف و عدد.">
        <form className="form-grid" onSubmit={savePassword}>
          <div className="form-grid two">
            <Input label="رمز جدید" name="password" type="password" required minLength={8} dir="ltr" leading={<LockIcon size={17} />} autoComplete="new-password" />
            <Input label="تکرار رمز جدید" name="confirm" type="password" required minLength={8} dir="ltr" leading={<LockIcon size={17} />} autoComplete="new-password" error={pwError || null} />
          </div>
          <div className="form-actions">
            <Button type="submit" variant="secondary" loading={savingPassword}>
              تغییر رمز
            </Button>
          </div>
        </form>
      </Card>

      <Card title="حذف حساب" tone="danger">
        <div className="danger-row">
          <div>
            <strong>حذف همیشگی حساب کاربری</strong>
            <span>دسترسی شما به همهٔ سایت‌ها قطع می‌شود و این کار برگشت‌پذیر نیست.</span>
          </div>
          <Button variant="danger-soft" icon={<TrashIcon size={17} />} onClick={() => setConfirmDelete(true)}>
            حذف حساب
          </Button>
        </div>
      </Card>

      <ConfirmModal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="حساب‌تان حذف شود؟"
        description="این کار برگشت‌پذیر نیست."
        confirmLabel="حذف حساب"
        onConfirm={async () => {
          try {
            await api.deleteAccount();
            await logout();
          } catch (e) {
            toast.error(toMessage(e));
            throw e;
          }
        }}
      />
    </div>
  );
}
