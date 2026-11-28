import { createAuthClient } from "better-auth/react";

// Same-origin: the browser only ever talks to this app's /api/auth routes.
export const authClient = createAuthClient();
