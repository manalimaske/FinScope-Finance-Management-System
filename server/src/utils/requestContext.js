/** Request details recorded with security events (truncated to the schema limits). */
export function requestContext(req) {
  return {
    ip: req.ip ? String(req.ip).slice(0, 64) : null,
    userAgent: req.get('user-agent')?.slice(0, 300) ?? null,
  };
}
