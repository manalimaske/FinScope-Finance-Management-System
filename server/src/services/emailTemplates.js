const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
}

function layout(paragraphs, action) {
  const text = [...paragraphs, ...(action ? [`${action.label}: ${action.url}`] : [])].join('\n\n');
  const html = [
    ...paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`),
    action
      ? `<p><a href="${escapeHtml(action.url)}">${escapeHtml(action.label)}</a></p>` +
        `<p style="font-size:12px">If the button does not work, copy this link into your browser:<br>${escapeHtml(action.url)}</p>`
      : '',
  ].join('\n');
  return { text, html };
}

// Tokens go in the URL fragment (#token=...), which browsers never send to servers,
// so they do not end up in server or proxy logs.

export function verificationEmail({ name, appUrl, token }) {
  return {
    subject: 'Verify your FinScope email',
    ...layout(
      [
        `Hi ${name},`,
        'Please confirm your email address to finish creating your FinScope account. This link expires in 24 hours.',
        'If you did not sign up, you can ignore this email.',
      ],
      { label: 'Verify email', url: `${appUrl}/verify-email#token=${token}` },
    ),
  };
}

export function alreadyRegisteredEmail({ name, appUrl }) {
  return {
    subject: 'You already have a FinScope account',
    ...layout(
      [
        `Hi ${name},`,
        'Someone tried to create a FinScope account with this email address, but you already have one.',
        'If it was you, sign in or reset your password. If not, you can ignore this email; your account is unchanged.',
      ],
      { label: 'Sign in', url: `${appUrl}/login` },
    ),
  };
}

export function passwordResetEmail({ name, appUrl, token }) {
  return {
    subject: 'Reset your FinScope password',
    ...layout(
      [
        `Hi ${name},`,
        'We received a request to reset your password. This link expires in 1 hour and can be used once.',
        'If you did not ask for this, ignore this email; your password stays the same.',
      ],
      { label: 'Reset password', url: `${appUrl}/reset-password#token=${token}` },
    ),
  };
}

export function changeEmailVerification({ name, appUrl, token }) {
  return {
    subject: 'Confirm your new FinScope email',
    ...layout(
      [
        `Hi ${name},`,
        'We received a request to change your FinScope email to this address. This link expires in 24 hours.',
        'If you did not request this change, please ignore this email.',
      ],
      {
        label: 'Confirm new email',
        url: `${appUrl}/verify-email#token=${token}&type=change_email`,
      },
    ),
  };
}

export function notificationEmail({ name, title, message, appUrl, actionUrl, actionLabel }) {
  const action = actionUrl
    ? {
        label: actionLabel || 'View in FinScope',
        url: actionUrl.startsWith('http') ? actionUrl : `${appUrl}${actionUrl}`,
      }
    : { label: 'Open FinScope', url: `${appUrl}/app/notifications` };

  return {
    subject: `FinScope: ${title}`,
    ...layout([`Hi ${name},`, message], action),
  };
}
