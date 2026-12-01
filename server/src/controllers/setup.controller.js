import { requestContext } from '../utils/requestContext.js';
import { sendSuccess } from '../utils/response.js';

export function createSetupController({ setupService }) {
  return {
    async completeSetup(req, res) {
      const result = await setupService.completeSetup(
        req.auth.userId,
        req.body,
        requestContext(req),
      );
      sendSuccess(res, result);
    },

    async skipSetup(req, res) {
      const user = await setupService.skipSetup(req.auth.userId, requestContext(req));
      sendSuccess(res, { user });
    },
  };
}
