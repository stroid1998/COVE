import {
  User,
  Task,
  CreateTaskPayload,
  AiParsedTaskDraft,
  IntegrationProviderStatus,
  Tier
} from '../types';
import { SecureTokenStorage } from './secureStorage';

// Resolve API base URL:
// 1. Explicit EXPO_PUBLIC_API_URL
// 2. On Web: if origin is available (e.g. deployed on Vercel), fall back to same origin /api
// 3. Fallback to localhost:4000/api
const getApiBase = (): string => {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location && window.location.origin) {
    return `${window.location.origin}/api`;
  }
  return 'http://localhost:4000/api';
};

const API_BASE = getApiBase();
let currentAuthToken: string | null = null;

export const setApiAuthToken = async (token: string | null) => {
  currentAuthToken = token;
  if (token) {
    await SecureTokenStorage.setToken(token);
  } else {
    await SecureTokenStorage.removeToken();
  }
};

export const clearApiAuthToken = async () => {
  currentAuthToken = null;
  await SecureTokenStorage.removeToken();
};

export const getApiAuthToken = async (): Promise<string | null> => {
  if (currentAuthToken) return currentAuthToken;
  currentAuthToken = await SecureTokenStorage.getToken();
  return currentAuthToken;
};

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T | null> {
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> || {})
    };

    const token = await getApiAuthToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers
    });
    if (!res.ok) {
      console.warn(`[CoveApi] Request failed ${endpoint}: ${res.status}`);
      const error: any = new Error(`Request failed with status ${res.status}`);
      error.status = res.status;
      error.isClientError = res.status >= 400 && res.status < 500;
      throw error;
    }
    const json = await res.json();
    return json.data !== undefined ? json.data : json;
  } catch (error: any) {
    if (error?.status) {
      throw error; // Re-throw HTTP errors with status code so caller can inspect status (e.g. 401)
    }
    console.warn(`[CoveApi] Network error for ${endpoint}:`, error);
    return null;
  }
}

export const CapacityApi = {
  async verifyEmail(token: string): Promise<{ success: boolean; message?: string } | null> {
    return request<{ success: boolean; message?: string }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token })
    });
  },

  async resendVerification(email: string): Promise<{ success: boolean; message?: string } | null> {
    return request<{ success: boolean; message?: string }>('/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  },
  async login(email: string, password: string): Promise<{ user: User; token: string } | null> {
    if (!password) {
      throw new Error('Password required');
    }
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      if (res.status === 403) {
        const body = await res.json();
        throw Object.assign(new Error(body.error), { status: 403 });
      }
      if (!res.ok) return null;
      const data = await res.json();
      if (data.token) {
        await setApiAuthToken(data.token);
      }
      return data;
    } catch (e) {
      if ((e as any)?.status === 403) throw e;
      console.warn('[CoveApi] Login error:', e);
      return null;
    }
  },

  async register(email: string, password: string, name?: string): Promise<{ user: User; token: string } | null> {
    if (!password || password.length < 8) {
      throw new Error('Password must be at least 8 characters');
    }
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name })
      });
      if (res.status === 403) {
        const body = await res.json();
        throw Object.assign(new Error(body.error), { status: 403 });
      }
      if (!res.ok) return null;
      const data = await res.json();
      if (data.token) {
        await setApiAuthToken(data.token);
      }
      return data;
    } catch (e) {
      console.warn('[CoveApi] Registration error:', e);
      return null;
    }
  },

  async forgotPassword(email: string): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch(`${API_BASE}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      return {
        success: res.ok,
        message: data.message || (res.ok ? 'Password reset instructions have been sent.' : 'Failed to request reset.')
      };
    } catch (e: any) {
      console.warn('[CoveApi] Forgot password error:', e);
      return { success: false, message: e?.message || 'Network error requesting password reset.' };
    }
  },

  async resetPassword(email: string, code: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch(`${API_BASE}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code, newPassword })
      });
      const data = await res.json();
      return {
        success: res.ok,
        message: data.message || (res.ok ? 'Password has been reset successfully.' : (data.error || 'Failed to reset password.'))
      };
    } catch (e: any) {
      console.warn('[CoveApi] Reset password error:', e);
      return { success: false, message: e?.message || 'Network error resetting password.' };
    }
  },

  async getUser(): Promise<User | null> {
    return request<User>('/user');
  },

  async updateRamBudget(ram: number, capacityBaseUnits?: number): Promise<User | null> {
    return request<User>('/user/ram', {
      method: 'PATCH',
      body: JSON.stringify({ ram, capacityBaseUnits })
    });
  },

  async toggleBadDay(enabled?: boolean): Promise<{ user: User; active: boolean } | null> {
    return request<{ user: User; active: boolean }>('/user/bad-day-toggle', {
      method: 'POST',
      body: JSON.stringify({ enabled })
    });
  },

  async upgradeSubscription(tier: Tier): Promise<User | null> {
    return request<User>('/user/upgrade', {
      method: 'POST',
      body: JSON.stringify({ tier })
    });
  },

  async deleteAccount(): Promise<boolean> {
    try {
      const token = await getApiAuthToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch(`${API_BASE}/user`, {
        method: 'DELETE',
        headers
      });
      await clearApiAuthToken();
      return res.ok;
    } catch {
      return false;
    }
  },

  async getTasks(timelineOnly: boolean = false, plannedDate?: string): Promise<Task[] | null> {
    const params = new URLSearchParams();
    if (timelineOnly) params.append('timelineOnly', 'true');
    if (plannedDate) params.append('plannedDate', plannedDate);
    const query = params.toString() ? `?${params.toString()}` : '';
    return request<Task[]>(`/tasks${query}`);
  },

  async createTask(payload: CreateTaskPayload): Promise<Task | null> {
    return request<Task>('/tasks', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async updateTask(id: string, updates: Partial<Task>): Promise<Task | null> {
    return request<Task>(`/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
  },

  async deleteTask(id: string): Promise<boolean> {
    try {
      const token = await getApiAuthToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch(`${API_BASE}/tasks/${id}`, {
        method: 'DELETE',
        headers
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async toggleTaskCompletion(id: string, isCompleted?: boolean): Promise<{ task: Task; totalXp: number } | null> {
    return request<{ task: Task; totalXp: number }>(`/tasks/${id}/toggle`, {
      method: 'PATCH',
      body: JSON.stringify(typeof isCompleted === 'boolean' ? { isCompleted } : {})
    });
  },

  async snowplowTasks(plannedDate?: string, timezoneOffsetMinutes?: number): Promise<{ rolledOverCount: number; parkedToInboxCount?: number } | null> {
    return request<{ rolledOverCount: number; parkedToInboxCount?: number }>('/tasks/snowplow', {
      method: 'POST',
      body: JSON.stringify({ plannedDate, timezoneOffsetMinutes: timezoneOffsetMinutes ?? new Date().getTimezoneOffset() })
    });
  },

  async triggerHyperfocus(taskId: string, extraMinutes: number = 15, timezoneOffsetMinutes?: number): Promise<{ success: boolean } | null> {
    return request<{ success: boolean }>('/tasks/hyperfocus', {
      method: 'POST',
      body: JSON.stringify({ taskId, extraMinutes, timezoneOffsetMinutes: timezoneOffsetMinutes ?? new Date().getTimezoneOffset() })
    });
  },

  async breakdownTask(title: string, category?: string): Promise<{ steps: string[] } | null> {
    const res = await request<{ steps: string[] }>('/ai/breakdown-task', {
      method: 'POST',
      body: JSON.stringify({ title, category })
    });
    return res;
  },

  async parseTaskWithAi(prompt: string): Promise<{ success: boolean; data?: AiParsedTaskDraft; aiSparksRemaining?: number }> {
    const res = await request<{ data: AiParsedTaskDraft; aiSparksRemaining: number }>('/ai/parse-task', {
      method: 'POST',
      body: JSON.stringify({ prompt })
    });
    if (res && res.data) {
      return { success: true, data: res.data, aiSparksRemaining: res.aiSparksRemaining };
    }
    return { success: false };
  },

  async getIntegrationStatus(provider: string): Promise<IntegrationProviderStatus | null> {
    return request<IntegrationProviderStatus>(`/integrations/${provider}/status`);
  },

  async claimReferralReward(): Promise<{ success: boolean; xpAwarded?: number; totalXp?: number; message: string; cooldownRemainingHours?: number } | null> {
    return request<{ success: boolean; xpAwarded?: number; totalXp?: number; message: string; cooldownRemainingHours?: number }>('/user/referral-claim', {
      method: 'POST'
    });
  },

  async triggerIntegrationSync(provider: string): Promise<{ syncedCount: number } | null> {
    return request<{ syncedCount: number }>(`/integrations/${provider}/sync`, {
      method: 'POST'
    });
  },

  async getPublicAnnouncement(): Promise<{ announcement: string | null; maintenanceMode: boolean } | null> {
    try {
      const origin = API_BASE.replace(/\/api\/?$/, '');
      const res = await fetch(`${origin}/founder-vault/public/announcement`);
      if (res.status === 403) {
        const body = await res.json();
        throw Object.assign(new Error(body.error), { status: 403 });
      }
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }
};


// Rebranded alias for forward compatibility
export const CoveApi = CapacityApi;
