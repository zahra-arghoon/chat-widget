const MESSAGES: Array<[RegExp, string]> = [
  [/Invalid email or password/i, 'ایمیل یا رمز عبور درست نیست.'],
  [/Email already (exists|in use)/i, 'این ایمیل قبلاً ثبت شده است.'],
  [/Session has expired|Refresh token is invalid/i, 'نشست شما منقضی شده است. دوباره وارد شوید.'],
  [/Current password is incorrect/i, 'رمز عبور فعلی درست نیست.'],
  [/Invite has expired/i, 'این دعوت‌نامه منقضی شده است.'],
  [/Invite not found or already used/i, 'این دعوت‌نامه پیدا نشد یا قبلاً استفاده شده است.'],
  [/Invite email does not match/i, 'ایمیل دعوت‌نامه با حساب شما یکی نیست.'],
  [/Please wait before resending/i, 'کمی صبر کنید و دوباره ارسال کنید.'],
  [/already a member/i, 'این کاربر قبلاً عضو این سایت است.'],
  [/already a participant/i, 'شما قبلاً در این گفتگو حضور دارید.'],
  [/already allowed to reply/i, 'شما همین حالا هم اجازهٔ پاسخ دارید.'],
  [/already been answered/i, 'به این پیام پاسخ داده شده و دیگر قابل تغییر نیست.'],
  [/only change your own messages/i, 'فقط پیام‌های خودتان را می‌توانید تغییر دهید.'],
  [/Deleted messages cannot be changed/i, 'پیام حذف‌شده قابل تغییر نیست.'],
  [/Only an admin can add participants/i, 'فقط مدیر می‌تواند همکار اضافه کند.'],
  [/Only the site owner can delete the site/i, 'فقط مالک سایت می‌تواند آن را حذف کند.'],
  [/Only the current assignee can mark/i, 'فقط مسئول گفتگو می‌تواند پیام‌ها را خوانده‌شده کند.'],
  [/cannot remove yourself/i, 'نمی‌توانید خودتان را از سایت حذف کنید.'],
  [/can not change your own role/i, 'نمی‌توانید نقش خودتان را تغییر دهید.'],
  [/Only the assignee or an active participant can reply/i, 'فقط مسئول گفتگو یا همکار حاضر در آن می‌تواند پاسخ دهد.'],
  [/must be reassigned/i, 'این عضو گفتگوی باز دارد؛ یک همکار جایگزین انتخاب کنید.'],
  [/site owner cannot be removed/i, 'مالک سایت را نمی‌توان حذف کرد؛ ابتدا مالکیت را منتقل کنید.'],
  [/away/i, 'وضعیت شما «دور» است؛ برای گرفتن گفتگوی جدید آنلاین شوید.'],
  [/No access to this site|Forbidden/i, 'اجازهٔ این کار را ندارید.'],
  [/not found/i, 'مورد مورد نظر پیدا نشد.'],
  [/Failed to fetch|NetworkError|Load failed/i, 'اتصال به سرور برقرار نشد.'],
  [/password must be|password.*(longer|length)/i, 'رمز عبور باید حداقل ۸ کاراکتر و شامل حرف و عدد باشد.'],
  [/email must be an email/i, 'ایمیل معتبر نیست.'],
];

export function toMessage(err: unknown, fallback = 'خطایی رخ داد. دوباره تلاش کنید.') {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  if (!raw) return fallback;
  for (const [re, text] of MESSAGES) if (re.test(raw)) return text;
  return /[؀-ۿ]/.test(raw) ? raw : `${fallback} (${raw})`;
}
