import { useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  getConfig,
  getStoredPublicId,
  deleteVisitorMessage,
  identifyVisitor,
  loadPublicSite,
  markVisitorMessagesRead,
  sendVisitorMessage,
  updateVisitorMessage,
  type VisitorMessage,
} from './api';

const styles = `
:host, .goftino-root {
  all: initial;
  font-family: "Segoe UI", "Helvetica Neue", Arial, sans-serif;
}
.goftino-root {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 2147483646;
  color: #102018;
}
.launcher {
  width: 56px;
  height: 56px;
  border-radius: 999px;
  border: none;
  cursor: pointer;
  background: var(--goftino-color, #0d9488);
  color: white;
  font-size: 22px;
  box-shadow: 0 10px 30px rgba(0,0,0,.2);
}
.panel {
  width: min(360px, calc(100vw - 32px));
  height: 480px;
  margin-bottom: 12px;
  border-radius: 18px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: #fff;
  box-shadow: 0 18px 50px rgba(0,0,0,.22);
  border: 1px solid rgba(0,0,0,.08);
}
.header {
  padding: 14px 16px;
  background: var(--goftino-color, #0d9488);
  color: #fff;
}
.header strong {
  display: block;
  font-size: 16px;
}
.header span {
  opacity: .9;
  font-size: 12px;
}
.messages {
  flex: 1;
  overflow: auto;
  padding: 12px;
  background: #f4f7f6;
}
.bubble {
  max-width: 80%;
  margin-bottom: 8px;
  padding: 10px 12px;
  border-radius: 14px;
  background: #fff;
  font-size: 14px;
  line-height: 1.35;
  box-shadow: 0 1px 2px rgba(0,0,0,.05);
}
.bubble.me {
  margin-left: auto;
  background: #d9f5f1;
}
.composer {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
  padding: 10px;
  border-top: 1px solid rgba(0,0,0,.06);
}
.composer input, .composer button, .prechat input {
  font: inherit;
}
.composer input, .prechat input {
  border: 1px solid rgba(0,0,0,.12);
  border-radius: 10px;
  padding: 10px;
}
.composer button, .prechat button {
  border: none;
  border-radius: 10px;
  padding: 10px 14px;
  background: var(--goftino-color, #0d9488);
  color: #fff;
  cursor: pointer;
}
.prechat {
  padding: 16px;
  display: grid;
  gap: 8px;
}
.error {
  color: #b91c1c;
  font-size: 12px;
  padding: 0 12px 8px;
}
`;

type LocalMessage = {
  id: string;
  text: string;
  mine: boolean;
  senderType: VisitorMessage['senderType'];
  editedAt: string | null;
  deletedAt: string | null;
};

type VisitorField = 'name' | 'email' | 'phone';

export default function WidgetApp() {
  const [open, setOpen] = useState(false);
  const [siteName, setSiteName] = useState('Support');
  const [welcome, setWelcome] = useState('Hi! How can we help?');
  const [color, setColor] = useState('#0d9488');
  const [requiredFields, setRequiredFields] = useState<
    Array<'name' | 'email' | 'phone'>
  >([]);
  const [ready, setReady] = useState(false);
  const [siteId, setSiteId] = useState('');
  const [sessionToken, setSessionToken] = useState('');
  const [conversationId, setConversationId] = useState('');
  const [profile, setProfile] = useState<Partial<Record<VisitorField, string>>>(
    {},
  );
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<LocalMessage[]>([]);
  const [error, setError] = useState('');
  const [identified, setIdentified] = useState(false);
  const [identifying, setIdentifying] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const messagesRef = useRef<HTMLDivElement | null>(null);

  const config = useMemo(() => getConfig(), []);

  useEffect(() => {
    if (!config.siteKey) {
      setError('Missing siteKey. Set window.GoftinoConfig.siteKey');
      return;
    }
    loadPublicSite()
      .then((site) => {
        setSiteName(site.name);
        setSiteId(site.id);
        setWelcome(site.config?.welcomeMessage || 'Hi! How can we help?');
        setColor(site.config?.color || '#0d9488');
        setRequiredFields(site.config?.requiredVisitorFields || []);
        setReady(true);
      })
      .catch((e) => setError(e.message || 'Failed to load site'));
  }, [config.siteKey]);

  async function ensureIdentity(meta?: {
    name?: string;
    email?: string;
    phone?: string;
  }) {
    setIdentifying(true);
    try {
      const data = await identifyVisitor(meta);
      setSessionToken(data.sessionToken);
      setSiteId(data.siteId);
      setConversationId(data.conversation?.id || '');
      if (data.messages.length) {
        setMessages(data.messages.map(toLocalMessage));
      }
      setIdentified(true);
      return data;
    } finally {
      setIdentifying(false);
    }
  }

  function toLocalMessage(message: VisitorMessage): LocalMessage {
    return {
      id: message.id,
      text: message.text || (message.fileId ? 'Attachment' : ''),
      mine: message.senderType === 'visitor',
      senderType: message.senderType,
      editedAt: message.editedAt,
      deletedAt: message.deletedAt,
    };
  }

  useEffect(() => {
    if (!open || !sessionToken || !conversationId) return;

    const socket = io(`${config.apiUrl}/realtime`, {
      auth: { visitorSessionToken: sessionToken },
      autoConnect: false,
    });
    socketRef.current = socket;
    socket.on('connected', () => {
      socket.emit('join_conversation', { conversationId }, (result: { ok: boolean }) => {
        if (!result.ok) setError('Unable to join the conversation');
        else void markVisitorMessagesRead({ conversationId, sessionToken }).catch(() => undefined);
      });
    });
    socket.on('message', (message: VisitorMessage) => {
      if (message.senderType === 'visitor') return;
      setMessages((current) =>
        current.some((item) => item.id === message.id)
          ? current
          : [...current, toLocalMessage(message)],
      );
      void markVisitorMessagesRead({ conversationId, sessionToken }).catch(() => undefined);
    });
    socket.on('message_updated', (message: VisitorMessage) => {
      setMessages((current) => current.map((item) =>
        item.id === message.id ? toLocalMessage(message) : item,
      ));
    });
    socket.connect();

    return () => {
      socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [config.apiUrl, conversationId, open, sessionToken]);

  useEffect(() => {
    messagesRef.current?.scrollTo({
      top: messagesRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages]);

  useEffect(() => {
    if (!open || !ready || identified) return;
    setMessages((current) =>
      current.length
        ? current
        : [{ id: 'welcome', text: welcome, mine: false, senderType: 'system', editedAt: null, deletedAt: null }],
    );
    if (getStoredPublicId()) {
      void ensureIdentity().catch((e) =>
        setError(e instanceof Error ? e.message : 'Identify failed'),
      );
    }
  }, [open, ready, identified, welcome]);

  async function startWithPrechat() {
    try {
      await ensureIdentity(profile);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Identify failed');
    }
  }

  async function send() {
    if (!draft.trim()) return;
    try {
      let currentSiteId = siteId;
      let currentSessionToken = sessionToken;
      if (!identified) {
        const data = await ensureIdentity(profile);
        currentSiteId = data.siteId;
        currentSessionToken = data.sessionToken;
      }
      const text = draft.trim();
      const localId = `local-${Date.now()}`;
      setDraft('');
      setMessages((prev) => [
        ...prev,
        { id: localId, text, mine: true, senderType: 'visitor', editedAt: null, deletedAt: null },
      ]);
      const result = await sendVisitorMessage({
        siteId: currentSiteId,
        sessionToken: currentSessionToken,
        text,
      });
      setConversationId(result.conversation.id);
      setMessages((current) => {
        const localIndex = current.findIndex((message) => message.id === localId);
        return localIndex >= 0
          ? current.map((message, index) => index === localIndex ? toLocalMessage(result.message) : message)
          : [...current, toLocalMessage(result.message)];
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Send failed');
    }
  }

  async function editMessage(message: LocalMessage) {
    if (!sessionToken) return;
    const text = window.prompt('Edit message', message.text);
    if (!text?.trim()) return;
    try {
      const updated = await updateVisitorMessage({ id: message.id, sessionToken, text: text.trim() });
      setMessages((current) => current.map((item) => item.id === updated.id ? toLocalMessage(updated) : item));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not edit message');
    }
  }

  async function deleteMessage(message: LocalMessage) {
    if (!sessionToken || !window.confirm('Delete this message?')) return;
    try {
      const updated = await deleteVisitorMessage({ id: message.id, sessionToken });
      setMessages((current) => current.map((item) => item.id === updated.id ? toLocalMessage(updated) : item));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete message');
    }
  }

  return (
    <div className="goftino-root" style={{ ['--goftino-color' as string]: color }}>
      <style>{styles}</style>
      {open && (
        <div className="panel">
          <div className="header">
            <strong>{siteName}</strong>
            <span>We typically reply in a few minutes</span>
          </div>
          {error && <div className="error">{error}</div>}
          {requiredFields.length > 0 && !identified && !getStoredPublicId() ? (
            <div className="prechat">
              {requiredFields.map((field) => (
                <input
                  key={field}
                  type={field === 'email' ? 'email' : 'text'}
                  placeholder={
                    field === 'phone'
                      ? 'Phone number'
                      : field === 'email'
                        ? 'Email'
                        : 'Your name'
                  }
                  value={profile[field] || ''}
                  onChange={(e) =>
                    setProfile((current) => ({
                      ...current,
                      [field]: e.target.value,
                    }))
                  }
                  required
                />
              ))}
              <button
                type="button"
                onClick={startWithPrechat}
                disabled={!ready || identifying}
              >
                Start chat
              </button>
            </div>
          ) : (
            <>
              <div ref={messagesRef} className="messages">
                {messages.map((m, index) => {
                  const answered = messages.slice(index + 1).some(
                    (later) => later.senderType === 'operator',
                  );
                  const canChange = m.mine && !m.deletedAt && !answered && !m.id.startsWith('local-');
                  return (
                    <div key={m.id} className={`bubble ${m.mine ? 'me' : ''}`}>
                      {m.deletedAt ? 'This message was deleted' : m.text}
                      {m.editedAt && !m.deletedAt && <small> · edited</small>}
                      {canChange && (
                        <div style={{ marginTop: '6px', display: 'flex', gap: '6px' }}>
                          <button type="button" onClick={() => void editMessage(m)}>Edit</button>
                          <button type="button" onClick={() => void deleteMessage(m)}>Delete</button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="composer">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Type a message..."
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') send();
                  }}
                />
                <button
                  type="button"
                  onClick={send}
                  disabled={!ready || identifying}
                >
                  Send
                </button>
              </div>
            </>
          )}
        </div>
      )}
      <button className="launcher" type="button" onClick={() => setOpen((current) => !current)}>
        {open ? '×' : '💬'}
      </button>
    </div>
  );
}
