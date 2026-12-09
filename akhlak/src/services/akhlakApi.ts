import type {
  AcademicYear,
  AkhlakBootstrap,
  AkhlakClass,
  AkhlakSettings,
  AkhlakStudent,
  AkhlakUser,
  GradeBand,
  NobleValue,
  ScoreValue,
  UserRole,
  ValueAspect,
} from '../types/akhlak';

const API_BASE = '/api/akhlak';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers ?? {});
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Permintaan gagal (HTTP ${res.status}).`;
    throw new Error(message);
  }

  return data as T;
}

export const akhlakApi = {
  login(username: string, password: string) {
    return request<{ user: AkhlakUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },

  logout() {
    return request<{ ok: boolean }>('/auth/logout', { method: 'POST' });
  },

  me() {
    return request<{ user: AkhlakUser }>('/auth/me');
  },

  updateProfile(fullName: string) {
    return request<{ user: AkhlakUser }>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ fullName }),
    });
  },

  changePassword(currentPassword: string, newPassword: string) {
    return request<{ ok: boolean }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  bootstrap() {
    return request<AkhlakBootstrap>('/bootstrap');
  },

  saveSettings(settings: AkhlakSettings) {
    return request<{ settings: AkhlakSettings }>('/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  },

  createAcademicYear(payload: Omit<AcademicYear, 'id'>) {
    return request<{ academicYear: AcademicYear }>('/academic-years', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateAcademicYear(id: string, payload: Partial<Omit<AcademicYear, 'id'>>) {
    return request<{ academicYear: AcademicYear }>(`/academic-years/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  createUser(payload: { username: string; fullName: string; password: string; role: UserRole }) {
    return request<{ user: AkhlakUser }>('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateUser(
    id: string,
    payload: { fullName?: string; role?: UserRole; isActive?: boolean; password?: string },
  ) {
    return request<{ user: AkhlakUser }>(`/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  createClass(payload: {
    name: string;
    gradeBand: GradeBand;
    academicYearId: string;
    facilitator1Id: string;
    facilitator2Id: string | null;
  }) {
    return request<{ classItem: AkhlakClass }>('/classes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateClass(
    id: string,
    payload: Partial<{
      name: string;
      gradeBand: GradeBand;
      academicYearId: string;
      facilitator1Id: string;
      facilitator2Id: string | null;
    }>,
  ) {
    return request<{ classItem: AkhlakClass }>(`/classes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteClass(id: string) {
    return request<{ ok: boolean }>(`/classes/${id}`, { method: 'DELETE' });
  },

  createStudent(payload: {
    nis: string;
    fullName: string;
    classId: string;
    status?: 'active' | 'inactive';
  }) {
    return request<{ student: AkhlakStudent }>('/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateStudent(
    id: string,
    payload: Partial<{ nis: string; fullName: string; classId: string; status: 'active' | 'inactive' }>,
  ) {
    return request<{ student: AkhlakStudent }>(`/students/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteStudent(id: string) {
    return request<{ ok: boolean }>(`/students/${id}`, { method: 'DELETE' });
  },

  importStudents(classId: string, rows: { nis: string; fullName: string }[]) {
    return request<{ ok: boolean; created: number; updated: number; skipped: number }>(
      '/students/import',
      {
        method: 'POST',
        body: JSON.stringify({ classId, rows }),
      },
    );
  },

  createNobleValue(payload: { title: string; sortOrder?: number; isActive?: boolean }) {
    return request<{ nobleValue: NobleValue }>('/noble-values', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateNobleValue(id: string, payload: Partial<{ title: string; sortOrder: number; isActive: boolean }>) {
    return request<{ nobleValue: NobleValue }>(`/noble-values/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteNobleValue(id: string) {
    return request<{ ok: boolean }>(`/noble-values/${id}`, { method: 'DELETE' });
  },

  createAspect(payload: {
    nobleValueId: string;
    text: string;
    applies12: boolean;
    applies34: boolean;
    applies56: boolean;
    sortOrder?: number;
    isActive?: boolean;
  }) {
    return request<{ aspect: ValueAspect }>('/aspects', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateAspect(
    id: string,
    payload: Partial<{
      text: string;
      applies12: boolean;
      applies34: boolean;
      applies56: boolean;
      sortOrder: number;
      isActive: boolean;
    }>,
  ) {
    return request<{ aspect: ValueAspect }>(`/aspects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteAspect(id: string) {
    return request<{ ok: boolean }>(`/aspects/${id}`, { method: 'DELETE' });
  },

  saveScoresBatch(
    entries: {
      studentId: string;
      academicYearId: string;
      aspectId: string;
      monthIndex: number;
      score: ScoreValue | null;
    }[],
  ) {
    return request<{ ok: boolean; saved: number; deleted: number }>('/scores/batch', {
      method: 'PUT',
      body: JSON.stringify({ entries }),
    });
  },

  fetchBackup() {
    return request<{
      exportedAt: string;
      schemaVersion: number;
      application: string;
      data: AkhlakBootstrap;
    }>('/backup');
  },
};
