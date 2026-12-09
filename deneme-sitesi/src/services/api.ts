// C# Web API sunucumuzun ana adresi
const API_BASE_URL = "http://localhost:5171/api";

// C# tarafındaki AuthResponseDto ile birebir eşleşen TypeScript veri tipi
export interface AuthUser {
  token: string;
  id: number;
  fullName: string;
  email: string;
  role: "Student" | "Teacher";
  studentNumber?: string | null;
  classroom?: string | null;
  grade?: string | null;
  track?: string | null;
  targetNet?: number | null;
  branch?: string | null;
  officeRoom?: string | null;
}

export interface LoginRequest {
  email: string;
  password: string;
  role?: "Student" | "Teacher";
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
  role: "Student" | "Teacher";
  studentNumber?: string;
  classroom?: string;
  grade?: string;
  track?: string;
  targetNet?: number;
  branch?: string;
  officeRoom?: string;
}

// Tüm API isteklerini tek noktadan yöneten yardımcı fonksiyon
export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  // Tarayıcı hafızasında kayıtlı JWT Token varsa al
  const token = sessionStorage.getItem("auth_token");

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  // Token varsa her isteğin kimlik kartı başlığına (Authorization) ekle
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  // Sunucudan gelen JSON cevabını oku
  const data = await response.json().catch(() => null);

  // HTTP durumu 200-299 aralığında değilse (örn. 401 Hatalı Şifre, 400 Eksik Bilgi) hata fırlat
  if (!response.ok) {
    throw new Error(data?.message || "Sunucu ile iletişim kurulurken bir hata oluştu.");
  }

  return data as T;
}

// Kimlik Doğrulama (AuthController) Servis Metotları
export const authService = {
  // Giriş yapma
  login: async (payload: LoginRequest): Promise<AuthUser> => {
    const user = await apiRequest<AuthUser>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    // Gelen token'ı tarayıcı hafızasına kaydet
    sessionStorage.setItem("auth_token", user.token);
    return user;
  },

  // Yeni kayıt olma
  register: async (payload: RegisterRequest): Promise<AuthUser> => {
    const user = await apiRequest<AuthUser>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    sessionStorage.setItem("auth_token", user.token);
    return user;
  },

  // Sayfa yenilendiğinde mevcut token ile oturumu doğrulama
  getMe: async (): Promise<AuthUser> => {
    return await apiRequest<AuthUser>("/auth/me", {
      method: "GET",
    });
  },

  // Çıkış yapma
  logout: () => {
    sessionStorage.removeItem("auth_token");
  },
};

// Öğretmen Paneli - Öğrenci Bilgileri Yönetimi Tipleri ve Servisi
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

export interface UpdateStudentAcademicRequest {
  studentNumber: string;
  classroom: string;
  grade: string;
  track: string;
}

export const studentService = {
  getAll: async (): Promise<StudentSummary[]> => {
    return await apiRequest<StudentSummary[]>("/users/students", {
      method: "GET",
    });
  },

  updateAcademic: async (
    id: number,
    payload: UpdateStudentAcademicRequest
  ): Promise<StudentSummary> => {
    return await apiRequest<StudentSummary>(`/users/students/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
};