// Password policy shared by client (instant feedback) and server (enforcement).

export const PASSWORD_MIN_LENGTH = 8;
// bcrypt only uses the first 72 bytes of a password, so longer ones are rejected rather
// than silently truncated.
export const PASSWORD_MAX_BYTES = 72;

export function passwordByteLength(password) {
  return new TextEncoder().encode(password).length;
}

/** Returns the list of rules the password breaks (empty when it is acceptable). */
export function passwordIssues(password) {
  if (typeof password !== 'string') {
    return ['Password is required'];
  }
  const issues = [];
  if (password.length < PASSWORD_MIN_LENGTH) {
    issues.push(`Use at least ${PASSWORD_MIN_LENGTH} characters`);
  }
  if (passwordByteLength(password) > PASSWORD_MAX_BYTES) {
    issues.push(`Use at most ${PASSWORD_MAX_BYTES} bytes (about 72 letters or digits)`);
  }
  if (!/\p{L}/u.test(password)) {
    issues.push('Include at least one letter');
  }
  if (!/\p{Nd}/u.test(password)) {
    issues.push('Include at least one number');
  }
  return issues;
}
