// أدوات الملفات — all file processing happens on the user's device
// (browser). The server only exposes a health check; no file is ever
// uploaded here.

import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";

export const Actions = {
  ping: defineAction({
    description: "Health check for the file-tools app; all processing is on-device.",
    request: z.object({}),
    response: z.object({ ok: z.boolean(), onDevice: z.boolean() }),
    async handler() {
      return { ok: true, onDevice: true };
    },
  }),
} satisfies ActionsModule;
