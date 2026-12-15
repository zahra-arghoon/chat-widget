import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SendIcon, SmileIcon } from '../icons';

const EMOJI = ['😊', '😂', '🙏', '👍', '❤️', '😍', '🤔', '😅', '👋', '🎉', '🙌', '😢', '😮', '😎', '🔥', '✅', '👌', '💯', '🌹', '☕', '📦', '💳', '⏳', '❓'];

type Props = {
  disabled?: boolean;
  autoFocus: boolean;
  onSend: (text: string) => void;
};

export function Composer({ disabled, autoFocus, onSend }: Props) {
  const [text, setText] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [text]);

  useEffect(() => {
    if (autoFocus) ref.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  useEffect(() => {
    if (!emojiOpen) return;
    const root = wrapRef.current?.getRootNode() as ShadowRoot | Document | undefined;
    const onDown = (e: Event) => {
      if (!wrapRef.current?.contains((e as PointerEvent).composedPath()[0] as Node)) setEmojiOpen(false);
    };
    root?.addEventListener('pointerdown', onDown);
    return () => root?.removeEventListener('pointerdown', onDown);
  }, [emojiOpen]);

  function submit() {
    const value = text.trim();
    if (!value || disabled) return;
    onSend(value);
    setText('');
    setEmojiOpen(false);
    ref.current?.focus();
  }

  function insertEmoji(emoji: string) {
    const el = ref.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    const next = text.slice(0, start) + emoji + text.slice(end);
    setText(next);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  }

  return (
    <div className="composer" ref={wrapRef}>
      {emojiOpen && (
        <div className="emoji-pop" role="dialog" aria-label="انتخاب ایموجی">
          {EMOJI.map((e) => (
            <button key={e} type="button" onClick={() => insertEmoji(e)} aria-label={e}>
              {e}
            </button>
          ))}
        </div>
      )}
      <div className="composer-box">
        <textarea
          ref={ref}
          rows={1}
          value={text}
          dir="auto"
          placeholder="پیام خود را بنویسید…"
          aria-label="متن پیام"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
            if (e.key === 'Escape' && emojiOpen) {
              e.stopPropagation();
              setEmojiOpen(false);
            }
          }}
        />
        <button
          type="button"
          className="tool"
          aria-label="ایموجی"
          aria-expanded={emojiOpen}
          onClick={() => setEmojiOpen((v) => !v)}
        >
          <SmileIcon />
        </button>
        <button type="button" className="send" aria-label="ارسال" disabled={!text.trim() || disabled} onClick={submit}>
          <SendIcon size={19} />
        </button>
      </div>
      <div className="footer">
        قدرت‌گرفته از <b>گفتینو</b>
      </div>
    </div>
  );
}
