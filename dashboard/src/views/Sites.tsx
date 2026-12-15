import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { useApp } from '../lib/app';
import { toMessage } from '../lib/errors';
import { siteColor } from '../lib/format';
import { CheckIcon, CopyIcon, GlobeIcon, KeyIcon, PlusIcon, SwapIcon, TrashIcon } from '../ui/icons';
import { Badge, Button, Card, Input } from '../ui/kit';
import { ConfirmModal, Modal, useToast } from '../ui/overlay';
import { MemberPicker } from './shared';

const SWATCHES = ['#0E7C66', '#2563EB', '#4F46E5', '#7C3AED', '#DB2777', '#EA580C'];

export function CreateSiteModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { refreshSites, setSiteId } = useApp();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [color, setColor] = useState(SWATCHES[0]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const site = await api.createSite({ name: String(f.get('name')), domain: String(f.get('domain')), color });
      await refreshSites();
      if (site?.id) setSiteId(site.id);
      toast.success('سایت ساخته شد. حالا ویجت را روی آن نصب کنید.');
      onClose();
    } catch (err) {
      toast.error(toMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => !busy && onClose()}
      title="سایت جدید"
      description="هر سایت ویجت، تیم و صندوق گفتگوی جداگانه دارد."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            انصراف
          </Button>
          <Button variant="primary" type="submit" form="create-site" loading={busy}>
            ساخت سایت
          </Button>
        </>
      }
    >
      <form id="create-site" className="form-grid" onSubmit={submit}>
        <Input label="نام سایت" name="name" required placeholder="فروشگاه من" maxLength={60} />
        <Input label="دامنه" name="domain" required placeholder="example.com" dir="ltr" leading={<GlobeIcon size={17} />} />
        <div className="field">
          <span className="field-label">رنگ</span>
          <div className="swatches">
            {SWATCHES.map((c) => (
              <button key={c} type="button" className={`swatch ${c === color ? 'is-active' : ''}`} style={{ background: c }} aria-label={c} aria-pressed={c === color} onClick={() => setColor(c)} />
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function SitesView({ onCreate }: { onCreate: () => void }) {
  const { sites, siteId, setSiteId, site, isAdmin, isOwner, refreshSites, refreshSite, user } = useApp();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [confirmKey, setConfirmKey] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [transfer, setTransfer] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [typed, setTyped] = useState('');

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setSaving(true);
    try {
      await api.updateSite(siteId, { name: String(f.get('name')), domain: String(f.get('domain')) });
      await Promise.all([refreshSites(), refreshSite()]);
      toast.success('اطلاعات سایت ذخیره شد.');
    } catch (err) {
      toast.error(toMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const active = sites.find((s) => s.id === siteId);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h2 className="page-title">سایت‌ها</h2>
          <p className="page-sub">سایت فعال را انتخاب کنید یا سایت تازه‌ای بسازید.</p>
        </div>
        <Button variant="primary" icon={<PlusIcon size={18} />} onClick={onCreate}>
          سایت جدید
        </Button>
      </div>

      <div className="site-grid">
        {sites.map((s) => (
          <button key={s.id} type="button" className={`site-card ${s.id === siteId ? 'is-active' : ''}`} onClick={() => setSiteId(s.id)} aria-pressed={s.id === siteId}>
            <div className="site-card-top">
              <span className="site-mark" style={{ background: siteColor(s.color) }}>
                {s.name.charAt(0)}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700 }}>{s.name}</div>
                <div className="subtle ltr" style={{ fontSize: 12.5, textAlign: 'right' }}>
                  {s.domain}
                </div>
              </div>
              {s.id === siteId && <CheckIcon size={18} style={{ color: 'var(--accent)' }} />}
            </div>
            <div>
              <Badge tone={s.role === 'admin' ? 'info' : 'neutral'}>{s.role === 'admin' ? 'مدیر' : 'اپراتور'}</Badge>
            </div>
          </button>
        ))}
        <button type="button" className="site-card site-card-new" onClick={onCreate}>
          <PlusIcon size={22} />
          افزودن سایت
        </button>
      </div>

      {site && active && (
        <>
          <Card title={`تنظیمات «${active.name}»`} description="نام و دامنه‌ای که ویجت روی آن نصب می‌شود.">
            <form key={site.id + site.name + site.domain} className="form-grid two" onSubmit={save}>
              <Input label="نام سایت" name="name" defaultValue={site.name} required disabled={!isAdmin} />
              <Input label="دامنه" name="domain" defaultValue={site.domain} required dir="ltr" disabled={!isAdmin} leading={<GlobeIcon size={17} />} />
              {isAdmin && (
                <div className="form-actions">
                  <Button type="submit" variant="primary" loading={saving}>
                    ذخیره
                  </Button>
                </div>
              )}
            </form>
          </Card>

          {isAdmin && (
            <Card title="منطقهٔ حساس" tone="danger" description="این تغییرات روی کل تیم و سایت اثر می‌گذارند.">
              <div className="danger-row">
                <div>
                  <strong>ساخت کلید API جدید</strong>
                  <span>کلید فعلی بلافاصله از کار می‌افتد و یکپارچه‌سازی‌های قبلی قطع می‌شوند.</span>
                </div>
                <Button variant="secondary" icon={<KeyIcon size={17} />} onClick={() => setConfirmKey(true)}>
                  کلید جدید
                </Button>
              </div>
              {isOwner && (
                <div className="danger-row">
                  <div>
                    <strong>انتقال مالکیت</strong>
                    <span>مالکیت سایت به یکی از اعضای تیم منتقل می‌شود.</span>
                  </div>
                  <Button variant="secondary" icon={<SwapIcon size={17} />} onClick={() => setTransfer(true)}>
                    انتقال
                  </Button>
                </div>
              )}
              {isOwner && (
                <div className="danger-row">
                  <div>
                    <strong>حذف سایت</strong>
                    <span>سایت، گفتگوها و بازدیدکنندگانش برای همیشه حذف می‌شوند.</span>
                  </div>
                  <Button variant="danger-soft" icon={<TrashIcon size={17} />} onClick={() => setDeleting(true)}>
                    حذف سایت
                  </Button>
                </div>
              )}
            </Card>
          )}
        </>
      )}

      <ConfirmModal
        open={confirmKey}
        onClose={() => setConfirmKey(false)}
        title="کلید API جدید بسازیم؟"
        description="کلید فعلی دیگر کار نمی‌کند. ادامه می‌دهید؟"
        confirmLabel="ساخت کلید جدید"
        onConfirm={async () => {
          try {
            const res = await api.regenerateSiteApiKey(siteId);
            setNewKey(res.apiKey);
          } catch (e) {
            toast.error(toMessage(e));
            throw e;
          }
        }}
      />
      <Modal
        open={!!newKey}
        onClose={() => setNewKey(null)}
        title="کلید API جدید"
        description="این کلید را همین حالا کپی و در جای امنی نگه دارید."
        footer={
          <Button variant="primary" onClick={() => setNewKey(null)}>
            تمام
          </Button>
        }
      >
        <KeyBox value={newKey || ''} />
      </Modal>
      <MemberPicker
        open={transfer}
        onClose={() => setTransfer(false)}
        title="انتقال مالکیت سایت"
        description="مالک جدید کنترل کامل سایت را خواهد داشت و شما مدیر باقی می‌مانید."
        confirmLabel="انتقال مالکیت"
        exclude={[user.id]}
        onPick={async (m) => {
          if (!m) return;
          try {
            await api.transferSiteOwnership(siteId, m.userId);
            await Promise.all([refreshSites(), refreshSite()]);
            toast.success(`مالکیت به ${m.name || m.email} منتقل شد.`);
          } catch (e) {
            toast.error(toMessage(e));
            throw e;
          }
        }}
      />
      <ConfirmModal
        open={deleting}
        onClose={() => {
          setDeleting(false);
          setTyped('');
        }}
        title={`حذف «${active?.name}»`}
        description="این کار برگشت‌پذیر نیست. برای تأیید، نام سایت را بنویسید."
        confirmLabel="حذف همیشگی"
        confirmDisabled={typed.trim() !== active?.name}
        onConfirm={async () => {
          try {
            await api.deleteSite(siteId);
            await refreshSites();
            toast.success('سایت حذف شد.');
            setTyped('');
          } catch (e) {
            toast.error(toMessage(e));
            throw e;
          }
        }}
      >
        <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={active?.name} aria-label="نام سایت برای تأیید" data-autofocus />
      </ConfirmModal>
    </div>
  );
}

function KeyBox({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="key-box">
      <code>{value}</code>
      <Button
        size="sm"
        icon={copied ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
        onClick={async () => {
          await navigator.clipboard.writeText(value).catch(() => undefined);
          setCopied(true);
        }}
      >
        {copied ? 'کپی شد' : 'کپی'}
      </Button>
    </div>
  );
}
