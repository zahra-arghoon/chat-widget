import type { VisitorMessage } from './api';

export type ChatMessage = VisitorMessage & {
  status: 'sending' | 'sent' | 'failed';
};

export const fromServer = (m: VisitorMessage): ChatMessage => ({ ...m, status: 'sent' });
