import { useState, type FormEvent } from 'react';
import type { VisitorField } from '../api';
import { normalizeDigits } from '../format';

const LABELS: Record<VisitorField, { label: string; placeholder: string; type: string; ltr?: boolean }> = {
  name: { label: 'نام شما', placeholder: 'مثلاً مریم رضایی', type: 'text' },
  email: { label: 'ایمیل', placeholder: 'you@example.com', type: 'email', ltr: true },
  phone: { label: 'شماره تماس', placeholder: '۰۹۱۲ ۳۴۵ ۶۷۸۹', type: 'tel', ltr: true },
};

function validate(field: VisitorField, value: string): string | null {
  const v = value.trim();
  if (!v) return 'این فیلد لازم است.';
  if (field === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'ایمیل معتبر نیست.';
  if (field === 'phone' && normalizeDigits(v).replace(/\D/g, '').length < 8) return 'شماره تماس معتبر نیست.';
  if (field === 'name' && v.length < 2) return 'نام خیلی کوتاه است.';
  return null;
}

type Props = {
  fields: VisitorField[];
  busy: boolean;
  onSubmit: (values: Partial<Record<VisitorField, string>>) => void;
};

export function Prechat({ fields, busy, onSubmit }: Props) {
  const [values, setValues] = useState<Partial<Record<VisitorField, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<VisitorField, boolean>>>({});

  function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(Object.fromEntries(fields.map((f) => [f, true])));
    if (fields.some((f) => validate(f, values[f] || ''))) return;
    onSubmit(
      Object.fromEntries(
        fields.map((f) => {
          const v = (values[f] || '').trim();
          return [f, f === 'phone' ? normalizeDigits(v).replace(/[^\d+]/g, '') : v];
        }),
      ),
    );
  }

  return (
    <form className="prechat" onSubmit={submit} noValidate>
      <h3>قبل از شروع، خودتان را معرفی کنید</h3>
      <p>تا اگر از گفتگو خارج شدید هم بتوانیم پاسخ‌تان را بدهیم.</p>
      {fields.map((field, i) => {
        const meta = LABELS[field];
        const error = touched[field] ? validate(field, values[field] || '') : null;
        return (
          <label key={field} className={`field ${error ? 'invalid' : ''}`}>
            <span>{meta.label}</span>
            <input
              type={meta.type}
              dir={meta.ltr ? 'ltr' : undefined}
              placeholder={meta.placeholder}
              autoComplete={field === 'name' ? 'name' : field === 'email' ? 'email' : 'tel'}
              autoFocus={i === 0}
              value={values[field] || ''}
              aria-invalid={Boolean(error)}
              onChange={(e) => setValues((c) => ({ ...c, [field]: e.target.value }))}
              onBlur={() => setTouched((c) => ({ ...c, [field]: true }))}
            />
            {error && <em>{error}</em>}
          </label>
        );
      })}
      <button className="primary" type="submit" disabled={busy}>
        {busy && <span className="btn-spin" aria-hidden="true" />}
        شروع گفتگو
      </button>
    </form>
  );
}
