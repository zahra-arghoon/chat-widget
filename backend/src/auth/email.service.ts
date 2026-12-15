import { Injectable, Logger } from '@nestjs/common';

export interface SendEmailInput {
  to: string;
  subject: string;
  template: string;
  data: Record<string, unknown>;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger('name');

  async send(input: SendEmailInput): Promise<void> {
    this.logger.log(
      [
        '--- Email ---',
        `To: ${input.to}`,
        `Subject: ${input.subject}`,
        `Template: ${input.template}`,
        `Data: ${JSON.stringify(input.data, null, 2)}`,
        '-------------',
      ].join('\n'),
    );
  }
}
