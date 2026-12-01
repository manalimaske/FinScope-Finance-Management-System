import nodemailer from 'nodemailer';

/**
 * Creates the app's mailer: { send({ to, subject, text, html }) }.
 * - smtp: real delivery through Nodemailer.
 * - console: development only (refused in production by config validation); writes the
 *   message to the server log so links can be opened locally.
 */
export function createMailer(mailConfig, logger) {
  if (mailConfig.transport === 'console') {
    return {
      async send(message) {
        logger.info('Email (console transport)', {
          to: message.to,
          subject: message.subject,
          text: message.text,
        });
      },
    };
  }

  const { host, port, secure, user, pass } = mailConfig.smtp;
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: user ? { user, pass } : undefined,
  });
  return {
    async send(message) {
      await transporter.sendMail({ from: mailConfig.from, ...message });
    },
  };
}
