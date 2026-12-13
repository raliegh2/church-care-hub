export const LOCAL_CRM_KEY: string;
export const LOCAL_ORG: string;
export const LOCAL_USER: string;
export function isLocalCrmPath(pathname: string): boolean;
export function seedLocalCrm(): unknown;
export function resetLocalCrm(): void;
export function localCrmRequest<T>(route: string, method?: string, input?: unknown, signal?: AbortSignal): Promise<T>;
export function localDirectoryFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
