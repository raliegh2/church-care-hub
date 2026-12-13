import { isLocalCrmPath } from './localCrm.mjs';

// A dedicated entry route keeps the test workspace separate from authenticated care.
export const isLocalCrm = isLocalCrmPath(window.location.pathname);
