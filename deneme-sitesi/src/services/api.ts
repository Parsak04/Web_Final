const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5171/api';

function getAuthHeaders(): HeadersInit {
  const token = sessionStorage.getItem('auth_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function extractErrorMessage(data: any, fallback: string): string {
  if (data?.message) return data.message;
  if (data?.errors && typeof data.errors === 'object') {
    const firstKey = Object.keys(data.errors)[0];
    if (firstKey && Array.isArray(data.errors[firstKey]) && data.errors[firstKey][0]) {
      return data.errors[firstKey][0];
    }
  }
  return fallback;
}

// ==========================================
// 1. KİMLİK DOĞRULAMA (AUTH)
// ==========================================

export interface AuthUser {
  token: string;
  id: number;
  fullName: string;
  email: string;
  role: 'Student' | 'Teacher' | string;
  studentNumber?: string;
  classroom?: string;
  grade?: string;
  track?: string;
  targetNet?: number;
  targetNetAyt?: number;
  branch?: string;
  officeRoom?: string;
  phone?: string;
  targetUniversity?: string;
  hideNameInRanking?: boolean;
  examNotifications?: boolean;
}

export const authService = {
  async login(payload: {
    email: string;
    password: string;
    role?: string;
  }): Promise<AuthUser> {
    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Giriş yapılamadı.'));
    if (data.token) {
      sessionStorage.setItem('auth_token', data.token);
    }
    return data;
  },

  async register(payload: {
    fullName: string;
    email: string;
    password: string;
    role: string;
    studentNumber?: string;
    classroom?: string;
    grade?: string;
    track?: string;
    targetNet?: number;
    targetNetAyt?: number;
    branch?: string;
    officeRoom?: string;
  }): Promise<AuthUser> {
    const res = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Kayıt işlemi başarısız.'));
    if (data.token) {
      sessionStorage.setItem('auth_token', data.token);
    }
    return data;
  },

  async getMe(): Promise<AuthUser> {
    const res = await fetch(`${API_BASE_URL}/auth/me`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Oturum doğrulanamadı.'));
    return data;
  },

  logout(): void {
    sessionStorage.removeItem('auth_token');
  },
};

// ==========================================
// 2. ÖĞRENCİ YÖNETİMİ (ÖĞRETMEN PANELİ)
// ==========================================

export interface StudentSummary {
  id: number;
  fullName: string;
  email: string;
  studentNumber: string;
  classroom: string;
  grade: string;
  track: string;
  targetNet: number;
}

export const studentService = {
  async getAll(): Promise<StudentSummary[]> {
    const res = await fetch(`${API_BASE_URL}/users/students`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Öğrenci listesi alınamadı.'));
    return data;
  },

  async updateAcademic(
    id: number,
    payload: {
      studentNumber: string;
      classroom: string;
      grade: string;
      track: string;
    }
  ): Promise<StudentSummary> {
    const res = await fetch(`${API_BASE_URL}/users/students/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Öğrenci bilgileri güncellenemedi.'));
    return data;
  },
};

// ==========================================
// 3. PROFİL, KVKK & ŞİFRE GÜNCELLEME
// ==========================================

export const profileService = {
  async updateProfile(payload: {
    fullName: string;
    email: string;
    phone?: string;
    targetNet?: number;
    targetNetAyt?: number;
    targetUniversity?: string;
    hideNameInRanking?: boolean;
    examNotifications?: boolean;
    branch?: string;
    officeRoom?: string;
  }): Promise<AuthUser> {
    const res = await fetch(`${API_BASE_URL}/users/profile`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Profil güncellenemedi.'));
    return data;
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const res = await fetch(`${API_BASE_URL}/users/change-password`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Şifre değiştirilemedi.'));
  },
};

// ==========================================
// 4. KURUM DUYURULARI
// ==========================================

export interface ApiAnnouncement {
  id: number;
  badge: 'SINAV' | 'ETÜT' | 'REHBERLİK' | 'GENEL';
  schedule: string;
  title: string;
  message: string;
  targetTab: 'exams' | 'analysis' | 'guidance';
}

export const announcementService = {
  async getAll(): Promise<ApiAnnouncement[]> {
    const res = await fetch(`${API_BASE_URL}/announcements`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Duyurular alınamadı.'));
    return data;
  },

  async create(payload: Omit<ApiAnnouncement, 'id'>): Promise<ApiAnnouncement> {
    const res = await fetch(`${API_BASE_URL}/announcements`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Duyuru yayınlanamadı.'));
    return data;
  },

  async remove(id: number): Promise<void> {
    const res = await fetch(`${API_BASE_URL}/announcements/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Duyuru silinemedi.');
  },
};

// ==========================================
// 5. REHBERLİK RANDEVULARI
// ==========================================

export interface ApiAppointment {
  id: number;
  studentId: number;
  studentNo: string;
  studentName: string;
  classroom: string;
  teacherName: string;
  date: string;
  time: string;
  topic: string;
  targetNet: number;
}

export const appointmentService = {
  async getAll(): Promise<ApiAppointment[]> {
    const res = await fetch(`${API_BASE_URL}/appointments`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Randevular alınamadı.'));
    return data;
  },

  async create(payload: {
    studentId: number;
    date: string;
    time: string;
    topic: string;
  }): Promise<ApiAppointment> {
    const res = await fetch(`${API_BASE_URL}/appointments`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Randevu oluşturulamadı.'));
    return data;
  },

  async remove(id: number): Promise<void> {
    const res = await fetch(`${API_BASE_URL}/appointments/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Randevu silinemedi.');
  },
};

// ==========================================
// 6. SINAVLAR, OPTİK YÜKLEME VE ANALİZLER
// ==========================================

export interface ExamSummaryItem {
  id: number;
  title: string;
  publisher: string;
  examType: 'TYT' | 'AYT' | string;
  date: string;
  rawDate: string;
  totalParticipants: number;
  averageNet: number;
}

export interface ExamOverviewResponse {
  exams: ExamSummaryItem[];
  tytAverageNet: number;
  aytAverageNet: number;
}

export interface StudentSubjectResult {
  name: string;
  correct: number;
  wrong: number;
  empty: number;
  net: number;
}

export interface StudentQuestionDetail {
  questionNo: number;
  subject: string;
  topic: string;
  studentAnswer: string;
  correctAnswer: string;
  status: 'correct' | 'wrong' | 'empty';
}

export interface StudentExamResult {
  id: string;
  examId: number;
  title: string;
  publisher: string;
  examType: 'TYT' | 'AYT' | string;
  date: string;
  booklet: string;
  totalNet: number;
  score: number;
  institutionRank: number;
  totalParticipants: number;
  subjects: StudentSubjectResult[];
  questions: StudentQuestionDetail[];
}

export interface WeeklyProgressionItem {
  week: string;
  examTitle: string;
  studentNet: number;
  avgNet: number;
}

export interface LeaderboardItem {
  id: string;
  rank: number;
  previousRank: number;
  fullName: string;
  grade: string;
  track: string;
  turkceNet: number;
  matNet: number;
  fenNet: number;
  sosyalNet: number;
  totalNet: number;
  score: number;
  isCurrentUser: boolean;
}

export interface TopicAnalysisItem {
  id: string;
  subject: string;
  topic: string;
  totalQuestions: number;
  correct: number;
  wrong: number;
  empty: number;
  riskLevel: 'Kritik' | 'Orta' | 'İyi';
}

export interface UploadOpticalResponse {
  examId: number;
  title: string;
  publisher: string;
  examType: string;
  date: string;
  processedStudents: number;
  averageNet: number;
  unmatchedNumbers: string[];
}

export const examService = {
  async getAll(): Promise<ExamOverviewResponse> {
    const res = await fetch(`${API_BASE_URL}/exams`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Sınav listesi alınamadı.'));
    return data;
  },

  async getMyResults(): Promise<StudentExamResult[]> {
    const res = await fetch(`${API_BASE_URL}/exams/my-results`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Sınav sonuçları alınamadı.'));
    return data;
  },

  async getWeeklyProgression(): Promise<WeeklyProgressionItem[]> {
    const res = await fetch(`${API_BASE_URL}/exams/weekly-progression`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Gelişim verileri alınamadı.'));
    return data;
  },

  async getLeaderboard(examType: 'TYT' | 'AYT' = 'TYT'): Promise<LeaderboardItem[]> {
    const res = await fetch(`${API_BASE_URL}/exams/leaderboard?examType=${examType}`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Sıralama tablosu alınamadı.'));
    return data;
  },

  async getTopicAnalysis(): Promise<TopicAnalysisItem[]> {
    const res = await fetch(`${API_BASE_URL}/exams/topic-analysis`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Konu analizi alınamadı.'));
    return data;
  },

  async getStudentLatestNets(): Promise<Record<number, number>> {
    const res = await fetch(`${API_BASE_URL}/exams/student-latest-nets`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Öğrenci netleri alınamadı.'));
    return data;
  },

  async uploadOptical(payload: {
    title: string;
    publisher: string;
    examType: string;
    examDate: string;
    opticalFile: File;
    answerKeyFile?: File | null;
  }): Promise<UploadOpticalResponse> {
    const token = sessionStorage.getItem('auth_token');
    const formData = new FormData();
    formData.append('Title', payload.title);
    formData.append('Publisher', payload.publisher);
    formData.append('ExamType', payload.examType);
    formData.append('ExamDate', payload.examDate);
    formData.append('OpticalFile', payload.opticalFile);
    if (payload.answerKeyFile) {
      formData.append('AnswerKeyFile', payload.answerKeyFile);
    }

    const res = await fetch(`${API_BASE_URL}/exams/upload-optical`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Optik dosya yüklenemedi.'));
    return data;
  },

  async deleteExam(id: number): Promise<void> {
    const res = await fetch(`${API_BASE_URL}/exams/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Sınav silinemedi.');
  },
};

// ==========================================
// 7. HAFTALIK ÇALIŞMA PLANI (STUDY TASKS)
// ==========================================

export interface ApiStudyTask {
  id: string;
  subject: string;
  topic: string;
  duration: string;
  completed: boolean;
}

function normalizeStudyTask(raw: any): ApiStudyTask {
  return {
    id: String(raw.id),
    subject: raw.subject ?? '',
    topic: raw.topic ?? '',
    duration: raw.duration ?? '60 dk',
    completed: Boolean(raw.completed),
  };
}

export const studyTaskService = {
  async getAll(): Promise<ApiStudyTask[]> {
    const res = await fetch(`${API_BASE_URL}/studytasks`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Çalışma planı alınamadı.'));
    return Array.isArray(data) ? data.map(normalizeStudyTask) : [];
  },

  async create(payload: {
    subject: string;
    topic: string;
    duration: string;
  }): Promise<ApiStudyTask> {
    const res = await fetch(`${API_BASE_URL}/studytasks`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Çalışma görevi eklenemedi.'));
    return normalizeStudyTask(data);
  },

  async toggle(id: string): Promise<ApiStudyTask> {
    const res = await fetch(`${API_BASE_URL}/studytasks/${id}/toggle`, {
      method: 'PUT',
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Görev durumu güncellenemedi.'));
    return normalizeStudyTask(data);
  },

  async remove(id: string): Promise<void> {
    const res = await fetch(`${API_BASE_URL}/studytasks/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Görev silinemedi.');
  },
};

// ==========================================
// 8. REHBERLİK RANDEVU TALEPLERİ
// ==========================================

export interface ApiGuidanceRequest {
  id: string;
  studentId: string;
  studentName: string;
  studentNumber: string;
  classroom: string;
  track: 'Sayısal' | 'Eşit Ağırlık' | 'Sözel' | 'Dil';
  topic: string;
  preferredSchedule: string;
  note: string;
  status: 'Onay Bekliyor' | 'Onaylandı' | 'Reddedildi';
  createdAt: string;
}

function normalizeGuidanceRequest(raw: any): ApiGuidanceRequest {
  return {
    id: String(raw.id),
    studentId: String(raw.studentId ?? ''),
    studentName: raw.studentName ?? '',
    studentNumber: raw.studentNumber ?? '',
    classroom: raw.classroom ?? '',
    track: raw.track || 'Sayısal',
    topic: raw.topic ?? '',
    preferredSchedule: raw.preferredSchedule ?? '',
    note: raw.note ?? '',
    status: raw.status || 'Onay Bekliyor',
    createdAt: raw.createdAt ?? '',
  };
}

export const guidanceRequestService = {
  async getAll(): Promise<ApiGuidanceRequest[]> {
    const res = await fetch(`${API_BASE_URL}/guidancerequests`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Randevu talepleri alınamadı.'));
    return Array.isArray(data) ? data.map(normalizeGuidanceRequest) : [];
  },

  async create(payload: {
    topic: string;
    preferredSchedule: string;
    note?: string;
  }): Promise<ApiGuidanceRequest> {
    const res = await fetch(`${API_BASE_URL}/guidancerequests`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Randevu talebi oluşturulamadı.'));
    return normalizeGuidanceRequest(data);
  },

  async updateStatus(
    id: string,
    status: 'Onaylandı' | 'Reddedildi'
  ): Promise<ApiGuidanceRequest> {
    const res = await fetch(`${API_BASE_URL}/guidancerequests/${id}/status`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(extractErrorMessage(data, 'Talep durumu güncellenemedi.'));
    return normalizeGuidanceRequest(data);
  },

  async remove(id: string): Promise<void> {
    const res = await fetch(`${API_BASE_URL}/guidancerequests/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Randevu talebi silinemedi.');
  },
};