import type {
  AcademicTerm,
  ClassRoom,
  InstitutionSettings,
  RapotBootstrapPayload,
  RapotUser,
  ReportCardData,
  StudentRecord,
  SubjectMaster,
} from '../types/rapot';

const API_BASE = (import.meta.env.PUBLIC_RAPOT_API_URL || '/api/rapot')
  .trim()
  .replace(/\/+$/, '');

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new Error(
      `Tidak dapat terhubung ke server API rapot (${API_BASE}). Pastikan layanan backend sedang berjalan.`,
    );
  }

  if (!res.ok) {
    if (res.status === 401 && path.startsWith('/daily-plan')) {
      window.location.replace('/login');
      throw new Error('Sesi berakhir. Silakan masuk kembali.');
    }
    let message = `Permintaan gagal (HTTP ${res.status}).`;
    try {
      const body = (await res.json()) as { message?: string; error?: string };
      message = body.message || body.error || message;
    } catch {
      // Gunakan pesan default jika respons bukan JSON.
    }
    throw new Error(message);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export async function loginRapot(username: string, password: string): Promise<RapotUser> {
  const res = await apiFetch<{ user: RapotUser }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username: username.trim(), password }),
  });
  return res.user;
}

export async function logoutRapot(): Promise<void> {
  await apiFetch('/auth/logout', { method: 'POST' });
}

export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: boolean; message: string }> {
  return apiFetch<{ ok: boolean; message: string }>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function updateOwnProfile(fullName: string): Promise<RapotUser> {
  const res = await apiFetch<{ user: RapotUser }>('/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify({ fullName: fullName.trim() }),
  });
  return res.user;
}

export async function getCurrentUser(): Promise<RapotUser | null> {
  try {
    const res = await apiFetch<{ user: RapotUser }>('/auth/me');
    return res.user;
  } catch {
    return null;
  }
}

export async function fetchBootstrap(): Promise<RapotBootstrapPayload> {
  return apiFetch<RapotBootstrapPayload>('/bootstrap');
}

export async function saveReportCard(report: ReportCardData): Promise<ReportCardData> {
  const stamped: ReportCardData = { ...report, updatedAt: new Date().toISOString() };
  return apiFetch<ReportCardData>(`/reports/${encodeURIComponent(report.studentId)}`, {
    method: 'PUT',
    body: JSON.stringify(stamped),
  });
}

export async function upsertStudent(
  payload: Omit<StudentRecord, 'id'> & { id?: string },
): Promise<StudentRecord> {
  if (payload.id) {
    return apiFetch<StudentRecord>(`/students/${encodeURIComponent(payload.id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }
  return apiFetch<StudentRecord>('/students', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteStudent(studentId: string): Promise<void> {
  await apiFetch(`/students/${encodeURIComponent(studentId)}`, { method: 'DELETE' });
}

export async function bulkImportStudents(
  items: { nis: string; fullName: string; classId: string; defaultJilid: string }[],
): Promise<StudentRecord[]> {
  return apiFetch<StudentRecord[]>('/students/import', {
    method: 'POST',
    body: JSON.stringify({ items }),
  });
}

export async function upsertClassRoom(
  payload: Omit<ClassRoom, 'id'> & { id?: string },
): Promise<ClassRoom> {
  if (payload.id) {
    return apiFetch<ClassRoom>(`/classes/${encodeURIComponent(payload.id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }
  return apiFetch<ClassRoom>('/classes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteClassRoom(classId: string): Promise<void> {
  await apiFetch(`/classes/${encodeURIComponent(classId)}`, { method: 'DELETE' });
}

export async function saveSettings(settings: InstitutionSettings): Promise<InstitutionSettings> {
  return apiFetch<InstitutionSettings>('/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
}

export async function saveTemplates(params: {
  settings: InstitutionSettings;
  subjects: SubjectMaster[];
}): Promise<{ settings: InstitutionSettings; subjects: SubjectMaster[] }> {
  return apiFetch<{ settings: InstitutionSettings; subjects: SubjectMaster[] }>('/templates', {
    method: 'PUT',
    body: JSON.stringify({
      spiritualTemplate: params.settings.spiritualTemplate,
      socialTemplate: params.settings.socialTemplate,
      defaultNoteTemplate: params.settings.defaultNoteTemplate,
      subjectPatternTemplate: params.settings.subjectPatternTemplate,
      subjects: params.subjects.map((s) => ({
        id: s.id,
        competencyTemplate: s.competencyTemplate,
      })),
    }),
  });
}

export async function saveAcademicTerm(
  payload: Omit<AcademicTerm, 'id'> & { id?: string },
): Promise<AcademicTerm[]> {
  if (payload.id) {
    await apiFetch(`/terms/${encodeURIComponent(payload.id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  } else {
    await apiFetch('/terms', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }
  return (await fetchBootstrap()).terms;
}

export async function saveSubjectMaster(
  payload: Omit<SubjectMaster, 'id'> & { id?: string },
): Promise<SubjectMaster[]> {
  if (payload.id) {
    await apiFetch(`/subjects/${encodeURIComponent(payload.id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  } else {
    await apiFetch('/subjects', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }
  return (await fetchBootstrap()).subjects;
}

export async function deleteSubjectMaster(subjectId: string): Promise<SubjectMaster[]> {
  await apiFetch(`/subjects/${encodeURIComponent(subjectId)}`, { method: 'DELETE' });
  return (await fetchBootstrap()).subjects;
}

export async function saveUserAccount(payload: {
  id?: string;
  username: string;
  fullName: string;
  role: RapotUser['role'];
  password?: string;
  isActive: boolean;
}): Promise<RapotUser[]> {
  if (payload.id) {
    await apiFetch(`/users/${encodeURIComponent(payload.id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  } else {
    await apiFetch('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }
  return (await fetchBootstrap()).users;
}
