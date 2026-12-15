import { useState, type FormEvent, type ReactNode } from 'react';
import { api, setRefreshToken, setToken, type InviteDetails } from '../api';
import { toMessage } from '../lib/errors';
import type { Me } from '../lib/app';
import { AlertIcon, EyeIcon, EyeOffIcon, Logo, MailIcon } from '../ui/icons';
import { Button, Input } from '../ui/kit';

const ROLE_FA: Record<string, string> = { admin: 'مدیر', operator: 'اپراتور' };

function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <div className="auth-form-side">
        <div className="auth-brand-row">
          <Logo size={34} /> گفتینو
        </div>
        <div className="auth-center">{children}</div>
        <div className="auth-foot">© گفتینو — پشتیبانی آنلاین برای کسب‌وکارهای ایرانی</div>
      </div>
      <aside className="auth-art" aria-hidden="true">
        <div>
          <h2>هر مشتری، یک گفتگوی گرم و به‌موقع.</h2>
          <p>پیام‌های بازدیدکنندگان سایت‌تان را در یک صندوق مشترک ببینید، بین تیم تقسیم کنید و هیچ سوالی را بی‌پاسخ نگذارید.</p>
        </div>
        <div className="auth-demo">
          <div className="auth-bubble v" style={{ animationDelay: '.4s' }}>سلام، سفارشم کی ارسال می‌شه؟</div>
          <div className="auth-bubble o" style={{ animationDelay: '1.4s' }}>سلام! همین امروز ارسال شد 📦 کد رهگیری رو براتون پیامک کردیم.</div>
          <div className="auth-bubble v" style={{ animationDelay: '2.5s' }}>عالیه، ممنون از پاسخ سریع‌تون 🌷</div>
          <div className="auth-typing">
            <i />
            <i />
            <i />
          </div>
        </div>
        <div className="auth-stats">
          <div>
            <b>هم‌زمان</b>پیام‌ها بدون رفرش می‌رسند
          </div>
          <div>
            <b>تیمی</b>واگذاری، همکاری و یادداشت داخلی
          </div>
        </div>
      </aside>
    </div>
  );
}

function PasswordInput({ label, name, autoComplete, hint }: { label: string; name: string; autoComplete: string; hint?: string }) {
  const [show, setShow] = useState(false);
  return (
    <Input
      label={label}
      name={name}
      type={show ? 'text' : 'password'}
      autoComplete={autoComplete}
      required
      minLength={8}
      dir="ltr"
      hint={hint}
      trailing={
        <button type="button" className="icon-btn icon-btn-sm" aria-label={show ? 'پنهان کردن رمز' : 'نمایش رمز'} onClick={() => setShow((v) => !v)}>
          {show ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
        </button>
      }
    />
  );
}

function ErrorBox({ error }: { error: string }) {
  if (!error) return null;
  return (
    <div className="auth-error" role="alert">
      <AlertIcon size={18} />
      <span>{error}</span>
    </div>
  );
}

async function finishLogin(tokens: { access_token: string; refresh_token: string }) {
  setRefreshToken(tokens.refresh_token);
  setToken(tokens.access_token);
  return (await api.me()) as Me;
}

export function AuthView({ onAuthed }: { onAuthed: (me: Me) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError('');
    setBusy(true);
    try {
      const tokens =
        mode === 'login'
          ? await api.login(String(f.get('email')), String(f.get('password')))
          : await api.registerOwner({
              email: String(f.get('email')),
              password: String(f.get('password')),
              name: String(f.get('name') || ''),
              siteName: String(f.get('siteName')),
              domain: String(f.get('domain')),
            });
      onAuthed(await finishLogin(tokens));
    } catch (err) {
      setError(toMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthFrame>
      <form key={mode} className="auth-form" onSubmit={submit}>
        <div>
          <h1 className="auth-title">{mode === 'login' ? 'خوش برگشتید 👋' : 'شروع رایگان با گفتینو'}</h1>
        </div>
        <p className="auth-sub">{mode === 'login' ? 'برای ورود به داشبورد پشتیبانی، اطلاعات حساب‌تان را وارد کنید.' : 'حساب مالک و اولین سایت‌تان را در کمتر از یک دقیقه بسازید.'}</p>
        {mode === 'register' && (
          <>
            <Input label="نام شما" name="name" autoComplete="name" placeholder="مثلاً سارا احمدی" />
            <div className="form-grid two">
              <Input label="نام سایت" name="siteName" required placeholder="فروشگاه من" />
              <Input label="دامنه" name="domain" required placeholder="example.com" dir="ltr" />
            </div>
          </>
        )}
        <Input label="ایمیل" name="email" type="email" autoComplete="email" required dir="ltr" placeholder="you@company.com" leading={<MailIcon size={17} />} autoFocus />
        <PasswordInput
          label="رمز عبور"
          name="password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          hint={mode === 'register' ? 'حداقل ۸ کاراکتر' : undefined}
        />
        <ErrorBox error={error} />
        <Button type="submit" variant="primary" size="lg" block loading={busy}>
          {mode === 'login' ? 'ورود به داشبورد' : 'ساخت حساب'}
        </Button>
        <div className="auth-alt">
          {mode === 'login' ? 'حساب ندارید؟ ' : 'قبلاً ثبت‌نام کرده‌اید؟ '}
          <button type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
            {mode === 'login' ? 'ثبت‌نام کنید' : 'وارد شوید'}
          </button>
        </div>
      </form>
    </AuthFrame>
  );
}

export function InviteView({
  token,
  details,
  loadError,
  onAuthed,
}: {
  token: string;
  details: InviteDetails | null;
  loadError: string;
  onAuthed: (me: Me) => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!details) {
    return (
      <AuthFrame>
        <div className="auth-form">
          <h1 className="auth-title">دعوت‌نامه در دسترس نیست</h1>
          <ErrorBox error={loadError || 'این دعوت‌نامه نامعتبر است یا منقضی شده است.'} />
          <Button variant="secondary" size="lg" onClick={() => (window.location.href = window.location.pathname)}>
            رفتن به صفحهٔ ورود
          </Button>
        </div>
      </AuthFrame>
    );
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError('');
    setBusy(true);
    try {
      let me: Me;
      if (details!.requiresLogin) {
        me = await finishLogin(await api.login(details!.email, String(f.get('password'))));
        await api.acceptInvite(token);
        me = (await api.me()) as Me;
      } else {
        me = await finishLogin(await api.completeInvite(token, String(f.get('password')), String(f.get('name'))));
      }
      window.history.replaceState({}, '', window.location.pathname);
      onAuthed(me);
    } catch (err) {
      setError(toMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthFrame>
      <form className="auth-form" onSubmit={submit}>
        <h1 className="auth-title">پیوستن به «{details.siteName}»</h1>
        <p className="auth-sub">
          به عنوان <b>{ROLE_FA[details.role] || details.role}</b> دعوت شده‌اید.{' '}
          {details.requiresLogin ? 'برای پذیرفتن دعوت وارد حساب‌تان شوید.' : 'برای شروع، حساب‌تان را بسازید.'}
        </p>
        <Input label="ایمیل" value={details.email} readOnly dir="ltr" leading={<MailIcon size={17} />} />
        {!details.requiresLogin && <Input label="نام شما" name="name" required autoComplete="name" autoFocus />}
        <PasswordInput
          label={details.requiresLogin ? 'رمز عبور' : 'یک رمز عبور انتخاب کنید'}
          name="password"
          autoComplete={details.requiresLogin ? 'current-password' : 'new-password'}
          hint={details.requiresLogin ? undefined : 'حداقل ۸ کاراکتر'}
        />
        <ErrorBox error={error} />
        <Button type="submit" variant="primary" size="lg" block loading={busy}>
          {details.requiresLogin ? 'ورود و پیوستن' : 'ساخت حساب و پیوستن'}
        </Button>
      </form>
    </AuthFrame>
  );
}
