import { isLocalCrm } from './crmMode';
import { localCrmRequest } from './localCrm.mjs';

export interface CrmStaff { id: string; display_name: string; role: string }
export interface CrmTask {
  id: string; visitor_id: string | null; member_id: string | null; title: string;
  due_date: string; priority: 'normal' | 'high'; status: 'open' | 'in_progress' | 'completed' | 'cancelled';
  assigned_to: string; assigned_name: string; person_name: string; person_type: 'visitor' | 'member'; version: number;
}
export interface CrmEvent { id: string; action: string; detail: string; created_at: string; actor_name: string }
export async function crmRequest<T>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
  if (isLocalCrm) return localCrmRequest<T>(path, method, body, signal);
  const response = await fetch('/api/rest/v1/crm/' + path, {
    method, credentials: 'same-origin', cache: 'no-store', signal: signal || AbortSignal.timeout(15000),
    ...(body === undefined ? {} : {headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.message || 'The CRM could not be reached. Please retry.');
  return data as T;
}
