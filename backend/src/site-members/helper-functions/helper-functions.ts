export function maskPhone(phone: string): string {
  if (!phone) return phone;

  const visibleDigits = 2;

  if (phone.length <= visibleDigits * 2) {
    return '*'.repeat(phone.length);
  }

  const start = phone.slice(0, visibleDigits);
  const end = phone.slice(-visibleDigits);
  const masked = '*'.repeat(phone.length - visibleDigits * 2);

  return `${start}${masked}${end}`;
}
