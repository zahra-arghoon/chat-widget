import { useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { api, API_URL, type SiteConfig } from '../api';
import { useApp } from '../lib/app';
import { onColor, safeColor, shade } from '../lib/color';
import { toMessage } from '../lib/errors';
import { CheckIcon, CloseIcon, CopyIcon, EyeIcon, InfoIcon, SendIcon } from '../ui/icons';
import { Button, Card, Input, Segmented, Skeleton, Switch, Textarea } from '../ui/kit';
import { useToast } from '../ui/overlay';

const SWATCHES = ['#0E7C66', '#2563EB', '#4F46E5', '#7C3AED', '#DB2777', '#E11D48', '#EA580C', '#17181B'];
const DEFAULT_WELCOME = 'سلام! 👋 خوشحال می‌شویم کمکتان کنیم. سوالتان را بپرسید.';
const DEFAULT_SUBTITLE = 'معمولاً در چند دقیقه پاسخ می‌دهیم';
const WIDGET_URL = import.meta.env.VITE_WIDGET_URL || 'http://localhost:4174/goftino-widget.js';

type Field = 'name' | 'email' | 'phone';

type Form = {
  color: string;
  title: string;
  subtitle: string;
  welcomeMessage: string;
  teaserOn: boolean;
  teaser: string;
  quickReplies: string[];
  position: 'right' | 'left';
  required: Field[];
  autoOpenDelay: number;
  thresholdMinutes: number;
};

function toForm(c: SiteConfig): Form {
  const ws = (c.widgetSettings || {}) as Record<string, unknown>;
  return {
    color: safeColor(c.color),
    title: typeof ws.title === 'string' ? ws.title : '',
    subtitle: typeof ws.subtitle === 'string' ? ws.subtitle : '',
    welcomeMessage: c.welcomeMessage || '',
    teaserOn: ws.teaser !== '',
    teaser: typeof ws.teaser === 'string' ? ws.teaser : '',
    quickReplies: Array.isArray(ws.quickReplies) ? ws.quickReplies.filter((x): x is string => typeof x === 'string') : [],
    position: ws.position === 'left' ? 'left' : 'right',
    required: (c.requiredVisitorFields || []) as Field[],
    autoOpenDelay: c.autoOpenDelay || 0,
    thresholdMinutes: Math.round((c.waitThresholdSeconds || 900) / 60),
  };
}

export function WidgetView() {
  const { siteId, site, isAdmin, refreshSites } = useApp();
  const toast = useToast();
  const [config, setConfig] = useState<SiteConfig | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setConfig(null);
    setForm(null);
    api
      .siteConfig(siteId)
      .then((c) => {
        setConfig(c);
        setForm(toForm(c));
      })
      .catch((e) => toast.error(toMessage(e)));
  }, [siteId, toast]);

  const dirty = useMemo(() => !!config && !!form && JSON.stringify(toForm(config)) !== JSON.stringify(form), [config, form]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (!form || !config) {
    return (
      <div className="page">
        <div className="ws-layout">
          <Card>
            <div style={{ display: 'grid', gap: 16 }}>
              <Skeleton width="30%" height={16} />
              <Skeleton height={40} />
              <Skeleton height={40} />
              <Skeleton height={88} />
            </div>
          </Card>
          <Skeleton height={640} radius={20} />
        </div>
      </div>
    );
  }

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const hexValid = /^#[0-9a-f]{6}$/i.test(form.color);

  async function save() {
    if (!form || !config) return;
    if (!hexValid) return toast.error('کد رنگ معتبر نیست؛ مثلاً ‎#0E7C66‎');
    setSaving(true);
    try {
      const widgetSettings: Record<string, unknown> = { ...(config.widgetSettings || {}) };
      const put = (k: string, v: unknown) => {
        if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) delete widgetSettings[k];
        else widgetSettings[k] = v;
      };
      put('title', form.title.trim());
      put('subtitle', form.subtitle.trim());
      put('position', form.position);
      put('quickReplies', form.quickReplies);
      if (!form.teaserOn) widgetSettings.teaser = '';
      else put('teaser', form.teaser.trim());

      const next = await api.updateSiteConfig(siteId, {
        color: form.color,
        welcomeMessage: form.welcomeMessage.trim(),
        requiredVisitorFields: form.required,
        prechatEnabled: form.required.length > 0,
        autoOpenDelay: Math.max(0, Math.round(form.autoOpenDelay)),
        waitThresholdSeconds: Math.min(10080, Math.max(1, Math.round(form.thresholdMinutes))) * 60,
        widgetSettings,
      });
      setConfig(next);
      setForm(toForm(next));
      void refreshSites();
      toast.success('تنظیمات ویجت ذخیره شد و روی سایت اعمال می‌شود.');
    } catch (e) {
      toast.error(toMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const snippet = `<script>
  window.GoftinoConfig = {
    siteKey: "${site?.siteKey || '…'}",
    apiUrl: "${API_URL}"
  };
</script>
<script src="${WIDGET_URL}" async></script>`;

  return (
    <div className="page" style={{ maxWidth: 1240 }}>
      <div className="page-head">
        <div>
          <h2 className="page-title">ظاهر ویجت</h2>
          <p className="page-sub">ویجت گفتگو را هم‌رنگ برند خودتان کنید. پیش‌نمایش هم‌زمان به‌روز می‌شود.</p>
        </div>
      </div>

      {!isAdmin && (
        <div className="thread-banner" style={{ margin: '0 0 16px' }}>
          <InfoIcon size={18} />
          <span>فقط مدیران سایت می‌توانند تنظیمات ویجت را تغییر دهند.</span>
        </div>
      )}

      <div className="ws-layout">
        <fieldset disabled={!isAdmin} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <Card title="برند" description="رنگ اصلی دکمه، سربرگ و پیام‌های بازدیدکننده.">
            <div className="swatches" role="radiogroup" aria-label="رنگ برند">
              {SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={form.color.toLowerCase() === c.toLowerCase()}
                  aria-label={c}
                  className={`swatch ${form.color.toLowerCase() === c.toLowerCase() ? 'is-active' : ''}`}
                  style={{ background: c }}
                  onClick={() => set('color', c)}
                />
              ))}
              <label className={`swatch swatch-custom ${!SWATCHES.some((c) => c.toLowerCase() === form.color.toLowerCase()) ? 'is-active' : ''}`} title="رنگ دلخواه">
                <input type="color" value={hexValid ? form.color : '#0E7C66'} onChange={(e) => set('color', e.target.value.toUpperCase())} aria-label="انتخاب رنگ دلخواه" />
              </label>
              <Input
                className="mono"
                value={form.color}
                onChange={(e) => set('color', e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`)}
                dir="ltr"
                aria-label="کد رنگ"
                error={hexValid ? null : 'نامعتبر'}
                style={{ width: 110 }}
              />
            </div>
            <div className="form-grid two" style={{ marginTop: 18 }}>
              <Input label="عنوان" placeholder={site?.name || 'پشتیبانی'} value={form.title} onChange={(e) => set('title', e.target.value)} hint="خالی = نام سایت" maxLength={40} />
              <Input label="زیرعنوان" placeholder={DEFAULT_SUBTITLE} value={form.subtitle} onChange={(e) => set('subtitle', e.target.value)} maxLength={60} />
            </div>
            <div style={{ marginTop: 16 }}>
              <span className="field-label">جایگاه دکمه</span>
              <div style={{ marginTop: 6 }}>
                <Segmented
                  label="جایگاه دکمه"
                  value={form.position}
                  onChange={(v) => set('position', v)}
                  options={[
                    { value: 'right', label: 'گوشهٔ راست' },
                    { value: 'left', label: 'گوشهٔ چپ' },
                  ]}
                />
              </div>
            </div>
          </Card>

          <Card title="پیام‌ها" description="اولین چیزی که بازدیدکننده می‌بیند.">
            <div className="form-grid">
              <Textarea
                label="پیام خوشامد"
                placeholder={DEFAULT_WELCOME}
                value={form.welcomeMessage}
                onChange={(e) => set('welcomeMessage', e.target.value)}
                rows={3}
                maxLength={400}
              />
              <div>
                <Switch
                  checked={form.teaserOn}
                  onChange={(v) => set('teaserOn', v)}
                  label="پیام کنار دکمه"
                  description="چند ثانیه پس از ورود، یک حباب کوچک کنار دکمهٔ گفتگو ظاهر می‌شود."
                />
                {form.teaserOn && (
                  <Input placeholder={form.welcomeMessage || DEFAULT_WELCOME} value={form.teaser} onChange={(e) => set('teaser', e.target.value)} hint="خالی = همان پیام خوشامد" maxLength={120} />
                )}
              </div>
              <ChipsInput label="پاسخ‌های سریع" hint="دکمه‌هایی که بازدیدکننده پیش از اولین پیام می‌تواند بزند. Enter برای افزودن." values={form.quickReplies} onChange={(v) => set('quickReplies', v)} />
            </div>
          </Card>

          <Card title="رفتار" description="قبل از گفتگو چه بپرسیم و کی ویجت را باز کنیم.">
            <div className="field-label" style={{ marginBottom: 2 }}>اطلاعات لازم پیش از گفتگو</div>
            {(
              [
                ['name', 'نام', 'از بازدیدکننده نامش پرسیده می‌شود'],
                ['email', 'ایمیل', 'برای پیگیری پاسخ پس از بستن صفحه'],
                ['phone', 'شماره تماس', 'برای تماس تلفنی در صورت نیاز'],
              ] as Array<[Field, string, string]>
            ).map(([f, label, desc]) => (
              <Switch
                key={f}
                label={label}
                description={desc}
                checked={form.required.includes(f)}
                onChange={(v) => set('required', v ? [...form.required, f] : form.required.filter((x) => x !== f))}
              />
            ))}
            <div className="form-grid two" style={{ marginTop: 12 }}>
              <Input
                label="باز شدن خودکار"
                type="number"
                min={0}
                max={600}
                value={form.autoOpenDelay}
                onChange={(e) => set('autoOpenDelay', Number(e.target.value))}
                hint={form.autoOpenDelay > 0 ? `${form.autoOpenDelay.toLocaleString('fa-IR')} ثانیه پس از ورود (یک بار در هر بازدید)` : '۰ = خاموش'}
                trailing={<span className="subtle" style={{ paddingLeft: 10, fontSize: 12 }}>ثانیه</span>}
              />
              <Input
                label="آستانهٔ «نیاز به توجه»"
                type="number"
                min={1}
                max={10080}
                value={form.thresholdMinutes}
                onChange={(e) => set('thresholdMinutes', Number(e.target.value))}
                hint="پس از این مدت انتظار، گفتگو به مدیران هشدار داده می‌شود."
                trailing={<span className="subtle" style={{ paddingLeft: 10, fontSize: 12 }}>دقیقه</span>}
              />
            </div>
          </Card>

          <Card title="نصب روی سایت" description="این کد را پیش از تگ ‎</body>‎ در همهٔ صفحه‌های سایت قرار دهید.">
            <CodeBlock code={snippet} />
            <p className="subtle" style={{ fontSize: 12.5, marginTop: 10 }}>
              کلید سایت: <span className="mono">{site?.siteKey}</span> — فایل ویجت با <span className="mono">npm run build:embed</span> در پوشهٔ widget ساخته می‌شود.
            </p>
          </Card>

          {dirty && (
            <div className="savebar" role="region" aria-label="ذخیرهٔ تغییرات">
              <span>تغییرات ذخیره‌نشده دارید.</span>
              <Button variant="ghost" size="sm" onClick={() => setForm(toForm(config))} disabled={saving}>
                بازنشانی
              </Button>
              <Button variant="primary" size="sm" loading={saving} onClick={() => void save()}>
                ذخیرهٔ تغییرات
              </Button>
            </div>
          )}
        </fieldset>

        <div className="ws-preview">
          <WidgetPreview form={form} siteName={site?.name || 'پشتیبانی'} />
        </div>
      </div>
    </div>
  );
}

function ChipsInput({ label, hint, values, onChange }: { label: string; hint: string; values: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState('');
  const add = () => {
    const v = text.trim();
    if (v && !values.includes(v) && values.length < 6) onChange([...values, v]);
    setText('');
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === '،') {
      e.preventDefault();
      add();
    } else if (e.key === 'Backspace' && !text && values.length) {
      onChange(values.slice(0, -1));
    }
  };
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="chips-input">
        {values.map((v) => (
          <span key={v} className="chip">
            {v}
            <button type="button" aria-label={`حذف ${v}`} onClick={() => onChange(values.filter((x) => x !== v))}>
              <CloseIcon size={12} />
            </button>
          </span>
        ))}
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
          onBlur={add}
          placeholder={values.length >= 6 ? 'حداکثر ۶ مورد' : 'مثلاً «پیگیری سفارش»'}
          disabled={values.length >= 6}
          aria-label={label}
        />
      </div>
      <div className="field-hint">{hint}</div>
    </div>
  );
}

function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const toast = useToast();
  return (
    <div className="code">
      <div className="code-copy">
        <Button
          size="sm"
          icon={copied ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1800);
            } catch {
              toast.error('کپی ممکن نشد؛ متن را دستی انتخاب کنید.');
            }
          }}
        >
          {copied ? 'کپی شد' : 'کپی'}
        </Button>
      </div>
      {code}
    </div>
  );
}

function WidgetPreview({ form, siteName }: { form: Form; siteName: string }) {
  const [state, setState] = useState<'open' | 'closed'>('open');
  const color = safeColor(form.color);
  const style = { '--wp-brand': color, '--wp-dark': shade(color, -0.28), '--wp-on': onColor(color) } as CSSProperties;
  const title = form.title.trim() || siteName;
  const welcome = form.welcomeMessage.trim() || DEFAULT_WELCOME;
  const teaser = form.teaser.trim() || welcome;
  const LABEL: Record<Field, string> = { name: 'نام شما', email: 'ایمیل', phone: 'شماره تماس' };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <span className="field-label" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
          <EyeIcon size={16} /> پیش‌نمایش زنده
        </span>
        <Segmented
          label="حالت پیش‌نمایش"
          size="sm"
          value={state}
          onChange={setState}
          options={[
            { value: 'open', label: 'باز' },
            { value: 'closed', label: 'بسته' },
          ]}
        />
      </div>
      <div className="wp-stage" style={style}>
        <div className={`wp ${form.position}`} dir="rtl">
          {state === 'open' ? (
            <div className="wp-panel">
              <div className="wp-head">
                <div className="wp-av">{title.charAt(0)}</div>
                <div style={{ minWidth: 0 }}>
                  <div className="wp-title">{title}</div>
                  <div className="wp-sub">{form.subtitle.trim() || DEFAULT_SUBTITLE}</div>
                </div>
              </div>
              <div className="wp-body">
                <div className="wp-msg them">{welcome}</div>
                {form.required.length > 0 ? (
                  <div className="wp-form">
                    <b>قبل از شروع، خودتان را معرفی کنید</b>
                    {form.required.map((f) => (
                      <div key={f} className="wp-input">
                        {LABEL[f]}
                      </div>
                    ))}
                    <div className="wp-btn">شروع گفتگو</div>
                  </div>
                ) : form.quickReplies.length ? (
                  <div className="wp-chips">
                    {form.quickReplies.map((q) => (
                      <span key={q} className="wp-chip">
                        {q}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="wp-msg me">سلام، وقت بخیر 🙂</div>
                )}
              </div>
              {form.required.length === 0 && (
                <div className="wp-composer">
                  <div>
                    پیام خود را بنویسید…
                    <span className="wp-send">
                      <SendIcon size={15} />
                    </span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            form.teaserOn && <div className="wp-teaser">{teaser}</div>
          )}
          <div className="wp-launcher" aria-hidden="true">
            {state === 'open' ? (
              <CloseIcon size={24} />
            ) : (
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 11.5c0 4.14-3.58 7.5-8 7.5-1.2 0-2.34-.25-3.36-.69L4 19.5l1.1-3.6A7.17 7.17 0 0 1 4 11.5C4 7.36 7.58 4 12 4s8 3.36 8 7.5Z" />
              </svg>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
