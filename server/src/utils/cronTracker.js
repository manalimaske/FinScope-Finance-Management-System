class CronTracker {
  constructor() {
    this.jobs = {
      recurring: {
        lastRunAt: null,
        status: 'idle',
        lastDurationMs: null,
        lastError: null,
        details: null,
      },
      recurringReminders: {
        lastRunAt: null,
        status: 'idle',
        lastDurationMs: null,
        lastError: null,
        details: null,
      },
      monthlySummaries: {
        lastRunAt: null,
        status: 'idle',
        lastDurationMs: null,
        lastError: null,
        details: null,
      },
    };
  }

  recordRun(jobName, { durationMs = 0, error = null, details = null } = {}) {
    if (!this.jobs[jobName]) {
      this.jobs[jobName] = {};
    }
    this.jobs[jobName] = {
      lastRunAt: new Date().toISOString(),
      status: error ? 'error' : 'success',
      lastDurationMs: durationMs,
      lastError: error ? error.message || String(error) : null,
      details,
    };
  }

  getStats() {
    return { ...this.jobs };
  }
}

export const cronTracker = new CronTracker();
