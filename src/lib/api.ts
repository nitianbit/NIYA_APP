import { getApiBaseUrl } from './config';

export type Member = {
  id?: string;
  memberId?: string;
  fullName: string;
  relation: string;
  gender?: string;
  dateOfBirth?: number | null;
};

export type Overview = {
  profile: {
    id: string;
    fullName: string;
    employeeCode: string;
    email: string;
    phone: string;
    gender: string;
    dateOfBirth: number | null;
    department: string;
    dateOfJoining: number | null;
    corporateName: string;
    corporateLogoUrl?: string;
  };
  claims?: { enabled: boolean; mode: 'fake' | 'demo' | 'mediassist_uat' | 'disabled'; intimation: boolean; reimbursement: boolean; documentHandlingEnabled: boolean };
  family: Member[];
  covers: {
    id: string;
    name: string;
    type: string;
    periodStart: number;
    periodEnd: number;
    sumInsured: number;
    parentCoverLimit: number | null;
    hasBenefitDeck?: boolean;
    members: Member[];
  }[];
};

export type NetworkHospital = { id: string; name: string; address: string; city: string;
  state: string; pincode: string; phone: string; levelOfCare: string };
export type NetworkHospitalList = { ready: boolean; updatedAt: string | null; total: number;
  page: number; pageSize: number; hospitals: NetworkHospital[] };

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) { super(message); }
}

export async function api<T>(path: string, options: {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; formData?: FormData; body?: object; token?: string; idempotencyKey?: string;
  response?: 'blob'; query?: Record<string, string | number | undefined>;
} = {}): Promise<T> {
  const base = getApiBaseUrl();
  if (!path.startsWith('/api/') || path.includes('?') || path.includes('#')) {
    throw new Error('Invalid NIYA API path.');
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.formData || options.response === 'blob' ? 120_000 : 15_000);
  try {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) query.set(key, String(value));
    }
    const qs = query.toString();
    const response = await fetch(`${base}${path}${qs ? `?${qs}` : ''}`, {
      method: options.method ?? 'GET',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}),
        ...(options.body && !options.formData ? { 'Content-Type': 'application/json' } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      ...(options.formData ? { body: options.formData } : options.body ? { body: JSON.stringify(options.body) } : {}),
    });
    if (response.ok && options.response === 'blob') return await response.blob() as T;
    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const message = typeof data === 'object' && data !== null
        ? ('error' in data && typeof data.error === 'string' ? data.error
          : 'message' in data && typeof data.message === 'string' ? data.message
            : 'Something went wrong. Try again.') : 'Something went wrong. Try again.';
      throw new ApiError(message, response.status);
    }
    if (data === null) throw new ApiError('NIYA returned an invalid response. Please try again.', response.status);
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new Error(controller.signal.aborted
      ? 'NIYA took too long to respond. Please try again.'
      : 'Cannot reach NIYA. Check your connection and try again.', { cause: error });
  } finally { clearTimeout(timeout); }
}

export function displayFamilyMembers({ profile, family, covers }: Overview): Member[] {
  if (!covers.length) {
    return [{
      id: profile.id, fullName: profile.fullName, relation: 'Self',
      dateOfBirth: profile.dateOfBirth, gender: profile.gender,
    }, ...family];
  }
  const seen = new Set<string>();
  return covers.flatMap(cover => cover.members).filter(member => {
    const id = member.memberId ?? member.id;
    if (!id) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

export function dateLabel(value?: number | null, fallback = 'Not on file'): string {
  if (!Number.isInteger(value)) return fallback;
  const raw = String(value);
  if (!/^\d{8}$/.test(raw)) return fallback;
  const year = Number(raw.slice(0, 4));
  const month = Number(raw.slice(4, 6));
  const day = Number(raw.slice(6, 8));
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day) return fallback;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
}

export function rupees(value: number): string {
  return `₹${value.toLocaleString('en-IN')}`;
}
