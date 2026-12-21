import React, { useState, useMemo, useEffect } from 'react';
import {
  BookOpen,
  Trophy,
  BarChart3,
  LayoutDashboard,
  LogOut,
  Bell,
  CheckCircle2,
  XCircle,
  MinusCircle,
  ArrowUpRight,
  ArrowDownRight,
  Search,
  Plus,
  Trash2,
  Check,
  GraduationCap,
  Calendar,
  FileText,
  Sparkles,
  UserPlus,
  LogIn,
  Menu,
  X,
  Target,
  AlertTriangle,
  ChevronRight,
  Award,
  Moon,
  Sun,
  Settings,
  User,
  Shield,
  Lock,
  Save,
  CheckCheck,
} from 'lucide-react';

import TeacherPanel, { type PortalNotification } from './components/TeacherPanel';
import {
  authService,
  profileService,
  announcementService,
  appointmentService,
  examService,
  studyTaskService,
  guidanceRequestService,
  type AuthUser,
  type ApiAnnouncement,
  type ApiAppointment,
  type WeeklyProgressionItem,
} from './services/api';

// ==========================================
// 1. TYPESCRIPT VERİ MODELLERİ (INTERFACES)
// ==========================================

export type StudentGrade = '11. Sınıf' | '12. Sınıf' | 'Mezun';
export type StudentTrack = 'Sayısal' | 'Eşit Ağırlık' | 'Sözel' | 'Dil';
export type ActiveTab = 'dashboard' | 'exams' | 'leaderboard' | 'analysis' | 'guidance' | 'Settings';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  grade: StudentGrade;
  track: StudentTrack;
  classroom: string;
  studentNumber: string;
  targetNet: number;
  targetNetAyt: number;
  phone?: string;
  targetUniversity?: string;
  hideNameInRanking?: boolean;
  examNotifications?: boolean;
}

export interface QuestionDetail {
  questionNo: number;
  subject: string;
  topic: string;
  studentAnswer: string;
  correctAnswer: string;
  status: 'correct' | 'wrong' | 'empty';
}

export interface ExamResult {
  id: string;
  examId?: number;
  title: string;
  publisher: string;
  examType: 'TYT' | 'AYT' | string;
  date: string;
  booklet: 'A' | 'B' | string;
  totalNet: number;
  score: number;
  institutionRank: number;
  totalParticipants: number;
  subjects: {
    name: string;
    correct: number;
    wrong: number;
    empty: number;
    net: number;
  }[];
  questions: QuestionDetail[];
}

export interface LeaderboardEntry {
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
  isCurrentUser?: boolean;
}

export interface TopicAnalysis {
  id: string;
  subject: string;
  topic: string;
  totalQuestions: number;
  correct: number;
  wrong: number;
  empty: number;
  riskLevel: 'Kritik' | 'Orta' | 'İyi';
}

export interface StudyTask {
  id: string;
  subject: string;
  topic: string;
  duration: string;
  completed: boolean;
}

export interface GuidanceRequest {
  id: string;
  studentId: string;
  studentName: string;
  studentNumber: string;
  classroom: string;
  track: StudentTrack;
  topic: string;
  preferredSchedule: string;
  note: string;
  status: 'Onay Bekliyor' | 'Onaylandı' | 'Reddedildi';
  createdAt: string;
}

const STORAGE_KEYS = {
  READ_NOTIFICATIONS: 'hedef_akademi_read_notifs_v1',
  CONFIRMED_GUIDANCE: 'hedef_akademi_confirmed_guidance_v2',
  TARGET_AYT_PREFIX: 'hedef_akademi_target_ayt_v1_',
};

function getSavedTargetNetAyt(userId: string): number {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEYS.TARGET_AYT_PREFIX}${userId}`);
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) && parsed >= 1 && parsed <= 80 ? parsed : 55;
  } catch {
    return 55;
  }
}

function saveTargetNetAyt(userId: string, value: number): void {
  try {
    localStorage.setItem(`${STORAGE_KEYS.TARGET_AYT_PREFIX}${userId}`, String(value));
  } catch {
    // Yoksay
  }
}

function mapApiAnnouncementToNotification(
  item: ApiAnnouncement,
  readIds: number[]
): PortalNotification {
  return {
    id: item.id,
    badge: item.badge || 'GENEL',
    schedule: item.schedule || 'Güncel',
    title: item.title,
    message: item.message,
    time: item.schedule || 'Yeni',
    type:
      item.badge === 'SINAV'
        ? 'exam'
        : item.badge === 'REHBERLİK'
        ? 'guidance'
        : 'announcement',
    targetTab: item.badge === 'REHBERLİK' ? 'guidance' : item.targetTab || 'exams',
    read: readIds.includes(item.id),
  };
}

// ==========================================
// 2. ANA UYGULAMA BİLEŞENİ (APP)
// ==========================================

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('theme') === 'dark';
  });

  const [settingsSaved, setSettingsSaved] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const triggerToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;

    const getFallbackYksDate = (year: number) => {
      const juneFirst = new Date(year, 5, 1);
      const dayOfWeek = juneFirst.getDay();
      const firstSunday = dayOfWeek === 0 ? 1 : 8 - dayOfWeek;
      const thirdSunday = firstSunday + 14;
      return new Date(year, 5, thirdSunday, 10, 15, 0).getTime();
    };

    const startCountdown = (targetTimestamp: number, examLabel: string) => {
      const updateCountdown = () => {
        const diff = Math.max(0, targetTimestamp - Date.now());
        setYksCountdown({
          days: Math.floor(diff / (1000 * 60 * 60 * 24)),
          hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
          minutes: Math.floor((diff / (1000 * 60)) % 60),
          seconds: Math.floor((diff / 1000) % 60),
          examLabel,
        });
      };

      updateCountdown();
      timer = setInterval(updateCountdown, 1000);
    };

    const fetchExamDate = async () => {
      const now = new Date();
      const defaultYear = now.getMonth() > 5 ? now.getFullYear() + 1 : now.getFullYear();
      const fallbackDate = getFallbackYksDate(defaultYear);

      try {
        const response = await fetch(
          'https://raw.githubusercontent.com/KULLANICI_ADI/REPO_ADI/main/yks-config.json',
          { cache: 'no-store' }
        );

        if (!response.ok) throw new Error('Tarih verisi alınamadı');

        const data = await response.json();
        const remoteDate = new Date(data.tytDate).getTime();

        if (!Number.isNaN(remoteDate) && remoteDate > Date.now()) {
          startCountdown(remoteDate, data.label || `${defaultYear} YKS`);
          return;
        }
      } catch {
        // Yedek tarihe geçer
      }

      startCountdown(fallbackDate, `${defaultYear} YKS`);
    };

    fetchExamDate();

    return () => {
      if (timer) clearInterval(timer);
    };
  }, []);

  // Kimlik Doğrulama (Auth) State'leri
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [teacherUser, setTeacherUser] = useState<{
    fullName: string;
    branch: string;
    email: string;
    phone?: string;
    officeRoom?: string;
  } | null>(null);
  const [loginRole, setLoginRole] = useState<'student' | 'teacher'>('student');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authLoading, setAuthLoading] = useState(false);

  // Giriş & Kayıt Form State'leri
  const [loginEmail, setLoginEmail] = useState('muhammed@ogrenci.com');
  const [loginPassword, setLoginPassword] = useState('123456');
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regStudentNumber, setRegStudentNumber] = useState('');
  const [regGrade, setRegGrade] = useState<StudentGrade>('12. Sınıf');
  const [regClassroomLetter, setRegClassroomLetter] = useState<'A' | 'B' | 'C' | 'D' | 'E' | 'G' | 'H'>('A');
  const [regTrack, setRegTrack] = useState<StudentTrack>('Sayısal');
  const [regBranch, setRegBranch] = useState('Matematik');
  const [authError, setAuthError] = useState('');

  // SQL Server'dan Çekilen Canlı Veriler
  const [exams, setExams] = useState<ExamResult[]>([]);
  const [weeklyProgression, setWeeklyProgression] = useState<WeeklyProgressionItem[]>([]);
  const [chartExamType, setChartExamType] = useState<'TYT' | 'AYT'>('TYT');
  const [targetNetTab, setTargetNetTab] = useState<'TYT' | 'AYT'>('TYT');
  const [examAvgMap, setExamAvgMap] = useState<Record<number, number>>({});
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardExamType, setLeaderboardExamType] = useState<'TYT' | 'AYT'>('TYT');

  const handleLeaderboardExamTypeChange = async (type: 'TYT' | 'AYT') => {
    setLeaderboardExamType(type);
    try {
      const board = await examService.getLeaderboard(type);
      setLeaderboard(board);
    } catch (err) {
      console.error('Sıralama verisi alınamadı:', err);
    }
  };
  const [topicAnalyses, setTopicAnalyses] = useState<TopicAnalysis[]>([]);
  const [teacherAppointments, setTeacherAppointments] = useState<ApiAppointment[]>([]);

  const handleAddExam = (newExam: ExamResult) => {
    setExams((prev) => [newExam, ...prev]);
    triggerToast(`"${newExam.title}" sınav sonucu yayınlandı.`);
  };

  // Okunmuş bildirim ID'leri
  const [readNotificationIds, setReadNotificationIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.READ_NOTIFICATIONS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.READ_NOTIFICATIONS, JSON.stringify(readNotificationIds));
    } catch {
      // Yoksay
    }
  }, [readNotificationIds]);

  // Bildirim & Duyuru Merkezi State'leri (SQL Server Bağlı)
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<PortalNotification[]>([]);

  const handlePublishAnnouncement = async (item: {
    badge: 'SINAV' | 'ETÜT' | 'REHBERLİK' | 'GENEL';
    schedule: string;
    title: string;
    message: string;
    targetTab: 'exams' | 'analysis' | 'guidance';
  }) => {
    const created = await announcementService.create({
      badge: item.badge,
      schedule: item.schedule,
      title: item.title,
      message: item.message,
      targetTab: item.badge === 'REHBERLİK' ? 'guidance' : item.targetTab || 'exams',
    });

    const mapped = mapApiAnnouncementToNotification(created, readNotificationIds);
    setNotifications((prev) => [mapped, ...prev]);
  };

  const handleDeleteAnnouncement = async (id: number) => {
    await announcementService.remove(id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    triggerToast('Duyuru veritabanından kaldırıldı.');
  };

  // Rehberlik Katılım Onayları ve SQL Server Bağlı Randevu Talepleri
  const [confirmedGuidanceKeys, setConfirmedGuidanceKeys] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CONFIRMED_GUIDANCE);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CONFIRMED_GUIDANCE, JSON.stringify(confirmedGuidanceKeys));
    } catch {
      // Yoksay
    }
  }, [confirmedGuidanceKeys]);

  const [guidanceRequests, setGuidanceRequests] = useState<GuidanceRequest[]>([]);

  const [guidanceForm, setGuidanceForm] = useState({
    topic: 'Deneme Net Analizi & Ders Programı',
    preferredSchedule: '',
    note: '',
  });

  const handleToggleGuidanceConfirm = (key: string) => {
    setConfirmedGuidanceKeys((prev) => {
      const exists = prev.includes(key);
      const next = exists ? prev.filter((item) => item !== key) : [...prev, key];
      triggerToast(
        exists
          ? 'Rehberlik görüşmesi katılım onayı geri alındı.'
          : 'Rehberlik görüşmesine katılımınız onaylandı.'
      );
      return next;
    });
  };

  const handleCreateGuidanceRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!guidanceForm.preferredSchedule.trim()) {
      triggerToast('Lütfen tercih ettiğiniz gün ve saat bilgisini girin.', 'error');
      return;
    }

    try {
      const created = await guidanceRequestService.create({
        topic: guidanceForm.topic,
        preferredSchedule: guidanceForm.preferredSchedule.trim(),
        note: guidanceForm.note.trim(),
      });

      setGuidanceRequests((prev) => [created, ...prev]);
      setGuidanceForm({
        topic: 'Deneme Net Analizi & Ders Programı',
        preferredSchedule: '',
        note: '',
      });
      triggerToast('Birebir rehberlik randevu talebiniz veritabanına kaydedildi.');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Randevu talebi gönderilemedi.';
      triggerToast(message, 'error');
    }
  };

  const handleApproveGuidanceRequest = async (id: string) => {
    const target = guidanceRequests.find((r) => r.id === id);
    if (!target) return;

    try {
      const updated = await guidanceRequestService.updateStatus(id, 'Onaylandı');
      setGuidanceRequests((prev) => prev.map((r) => (r.id === id ? updated : r)));

      try {
        await handlePublishAnnouncement({
          badge: 'REHBERLİK',
          schedule: target.preferredSchedule,
          title: `Birebir Görüşme: ${target.topic}`,
          message: `${target.studentName} (${target.classroom}) için talep edilen birebir rehberlik görüşmesi onaylandı.`,
          targetTab: 'guidance',
        });
      } catch {
        // Duyuru opsiyoneldir
      }

      triggerToast(`${target.studentName} adlı öğrencinin randevusu onaylandı.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Randevu onaylanamadı.';
      triggerToast(message, 'error');
    }
  };

  const handleRejectGuidanceRequest = async (id: string) => {
    try {
      const updated = await guidanceRequestService.updateStatus(id, 'Reddedildi');
      setGuidanceRequests((prev) => prev.map((r) => (r.id === id ? updated : r)));
      triggerToast('Randevu talebi reddedildi.');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Randevu reddedilemedi.';
      triggerToast(message, 'error');
    }
  };

  const handleDeleteGuidanceRequest = async (id: string) => {
    try {
      await guidanceRequestService.remove(id);
      setGuidanceRequests((prev) => prev.filter((r) => r.id !== id));
      triggerToast('Randevu talebiniz iptal edildi.');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Randevu talebi iptal edilemedi.';
      triggerToast(message, 'error');
    }
  };

  // API'den gelen AuthUser verisini state'e aktarır
  const applyAuthenticatedUser = (user: AuthUser) => {
    if (user.role === 'Teacher') {
      setCurrentUser(null);
      setTeacherUser({
        fullName: user.fullName,
        branch: user.branch || 'Kurum Öğretmeni',
        email: user.email,
        phone: user.phone,
        officeRoom: user.officeRoom,
      });
      return;
    }

    setTeacherUser(null);
    setCurrentUser({
      id: String(user.id),
      fullName: user.fullName,
      email: user.email,
      grade: (user.grade as StudentGrade) || '12. Sınıf',
      track: (user.track as StudentTrack) || 'Sayısal',
      classroom: user.classroom || '12-A',
      studentNumber: user.studentNumber || '',
      targetNet: Number(user.targetNet) || 95,
      targetNetAyt:
        Number(user.targetNetAyt) > 0
          ? Number(user.targetNetAyt)
          : getSavedTargetNetAyt(String(user.id)),
      phone: user.phone ?? '',
      targetUniversity: user.targetUniversity ?? '',
      hideNameInRanking: Boolean(user.hideNameInRanking),
      examNotifications: user.examNotifications ?? true,
    });
    setActiveTab('dashboard');
  };

  // Sayfa yenilendiğinde tarayıcıdaki JWT Token geçerliyse oturumu açık tut
  useEffect(() => {
    const token = sessionStorage.getItem('auth_token');
    if (!token) return;

    authService
      .getMe()
      .then((user) => applyAuthenticatedUser(user))
      .catch(() => {
        authService.logout();
      });
  }, []);

  // Öğrenci oturum açtığında SQL Server'dan tüm verileri çek
  useEffect(() => {
    if (!currentUser) return;

    let isMounted = true;
    const loadStudentPortalData = async () => {
      setDashboardLoading(true);
      try {
        const [
          myExams,
          progression,
          examOverview,
          board,
          topics,
          announcements,
          appointments,
          tasks,
          requests,
        ] = await Promise.all([
          examService.getMyResults(),
          examService.getWeeklyProgression(),
          examService.getAll(),
          examService.getLeaderboard(),
          examService.getTopicAnalysis(),
          announcementService.getAll(),
          appointmentService.getAll(),
          studyTaskService.getAll(),
          guidanceRequestService.getAll(),
        ]);

        if (!isMounted) return;
        const avgLookup: Record<number, number> = {};
        examOverview.exams.forEach((ex) => {
          avgLookup[ex.id] = ex.averageNet;
        });
        setExamAvgMap(avgLookup);
        setExams(myExams);
        setWeeklyProgression(progression);
        setLeaderboard(board);
        setTopicAnalyses(topics);
        setNotifications(
          announcements.map((a) => mapApiAnnouncementToNotification(a, readNotificationIds))
        );
        setTeacherAppointments(appointments);
        setStudyTasks(tasks);
        setGuidanceRequests(requests);
      } catch (err) {
        console.error('Öğrenci verileri yüklenirken hata oluştu:', err);
      } finally {
        if (isMounted) setDashboardLoading(false);
      }
    };

    loadStudentPortalData();
    return () => {
      isMounted = false;
    };
  }, [currentUser?.id]);

  // Öğretmen oturum açtığında SQL Server'dan duyurular, sınav özetleri ve öğrenci randevu taleplerini çek
  useEffect(() => {
    if (!teacherUser) return;

    let isMounted = true;
    const loadTeacherPortalData = async () => {
      try {
        const [announcements, examOverview, requests] = await Promise.all([
          announcementService.getAll(),
          examService.getAll(),
          guidanceRequestService.getAll(),
        ]);

        if (!isMounted) return;
        setNotifications(
          announcements.map((a) => mapApiAnnouncementToNotification(a, readNotificationIds))
        );
        setGuidanceRequests(requests);
        setExams(
          examOverview.exams.map((ex) => ({
            id: `ex-${ex.id}`,
            title: ex.title,
            publisher: ex.publisher,
            examType: ex.examType,
            date: ex.date,
            booklet: 'A',
            totalNet: ex.averageNet,
            score: 0,
            institutionRank: 1,
            totalParticipants: ex.totalParticipants,
            subjects: [],
            questions: [],
          }))
        );
      } catch (err) {
        console.error('Öğretmen portal verileri alınamadı:', err);
      }
    };

    loadTeacherPortalData();
    return () => {
      isMounted = false;
    };
  }, [teacherUser?.email]);

  // Portal Navigasyon ve Etkileşim State'leri
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedExamModal, setSelectedExamModal] = useState<ExamResult | null>(null);
  const [modalSubjectFilter, setModalSubjectFilter] = useState<string>('Tümü');

  // Sıralama Filtreleri
  const [leaderboardTrackFilter, setLeaderboardTrackFilter] = useState<string>('Tümü');
  const [leaderboardSearch, setLeaderboardSearch] = useState('');
  const [examTypeFilter, setExamTypeFilter] = useState<'Tümü' | 'TYT' | 'AYT'>('Tümü');

  // Konu Analizi & Haftalık Çalışma Planı (SQL Server Bağlı)
  const [topicSubjectFilter, setTopicSubjectFilter] = useState<string>('Tümü');
  const [studyTasks, setStudyTasks] = useState<StudyTask[]>([]);

  const getTopicStatusAndDuration = (correct: number, wrong: number, blank: number) => {
    const total = correct + wrong + blank;
    const accuracy = total > 0 ? (correct / total) * 100 : 0;

    if (accuracy < 50) {
      return { status: 'Kritik' as const, duration: 90 };
    }
    if (accuracy < 75) {
      return { status: 'Orta' as const, duration: 60 };
    }
    return { status: 'İyi' as const, duration: 40 };
  };

  // Ayarlar Sekmesi Form State'leri
  const [settingsForm, setSettingsForm] = useState({
    fullName: '',
    email: '',
    studentNumber: '',
    grade: '12. Sınıf' as StudentGrade,
    track: 'Sayısal' as StudentTrack,
    targetNet: 95,
    targetNetAyt: 55,
    phone: '',
    targetUniversity: '',
    hideNameInRanking: false,
    examNotifications: true,
  });
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' });
  const [settingsFeedback, setSettingsFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const unreadNotifCount = notifications.filter((n) => !n.read).length;

  const handleMarkAllRead = () => {
    const allIds = notifications.map((n) => n.id);
    setReadNotificationIds((prev) => Array.from(new Set([...prev, ...allIds])));
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
  };

  const handleNotificationClick = (notif: PortalNotification) => {
    setReadNotificationIds((prev) => (prev.includes(notif.id) ? prev : [...prev, notif.id]));
    setNotifications((prev) =>
      prev.map((item) => (item.id === notif.id ? { ...item, read: true } : item))
    );
    setActiveTab(notif.badge === 'REHBERLİK' ? 'guidance' : notif.targetTab || 'dashboard');
    setIsNotifOpen(false);
  };

  // Canlı YKS Geri Sayım State'i
  const [yksCountdown, setYksCountdown] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    examLabel: 'YKS',
  });

  useEffect(() => {
    if (currentUser) {
      setSettingsForm({
        fullName: currentUser.fullName,
        email: currentUser.email,
        studentNumber: currentUser.studentNumber,
        grade: currentUser.grade,
        track: currentUser.track,
        targetNet: currentUser.targetNet,
        targetNetAyt: currentUser.targetNetAyt,
        phone: currentUser.phone || '',
        targetUniversity: currentUser.targetUniversity || '',
        hideNameInRanking: currentUser.hideNameInRanking || false,
        examNotifications: currentUser.examNotifications ?? true,
      });
    }
  }, [currentUser, activeTab]);

  // Kişisel, Akademik ve KVKK Ayarlarını SQL Server'a Kaydetme
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    setSettingsFeedback(null);

    if (!settingsForm.fullName.trim() || !settingsForm.email.trim()) {
      setSettingsFeedback({
        type: 'error',
        text: 'Ad Soyad ve E-posta alanları boş bırakılamaz.',
      });
      return;
    }

    const safeTargetNet = Math.min(120, Math.max(1, Number(settingsForm.targetNet) || 95));
    const safeTargetNetAyt = Math.min(80, Math.max(1, Number(settingsForm.targetNetAyt) || 55));

    setSavingSettings(true);
    try {
      const updated = await profileService.updateProfile({
        fullName: settingsForm.fullName.trim(),
        email: settingsForm.email.trim(),
        phone: settingsForm.phone.trim(),
        targetNet: safeTargetNet,
        targetNetAyt: safeTargetNetAyt,
        targetUniversity: settingsForm.targetUniversity.trim(),
        hideNameInRanking: settingsForm.hideNameInRanking,
        examNotifications: settingsForm.examNotifications,
      });

      const resolvedTargetNetAyt =
        Number(updated.targetNetAyt) > 0 ? Number(updated.targetNetAyt) : safeTargetNetAyt;
      saveTargetNetAyt(currentUser.id, resolvedTargetNetAyt);

      setCurrentUser({
        ...currentUser,
        fullName: updated.fullName,
        email: updated.email,
        phone: updated.phone ?? '',
        targetNet: Number(updated.targetNet) || safeTargetNet,
        targetNetAyt: resolvedTargetNetAyt,
        targetUniversity: updated.targetUniversity ?? '',
        hideNameInRanking: Boolean(updated.hideNameInRanking),
        examNotifications: updated.examNotifications ?? true,
      });

      const refreshedBoard = await examService.getLeaderboard();
      setLeaderboard(refreshedBoard);

      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 2500);
      triggerToast('Profil, KVKK ve hedef ayarlarınız veritabanına kaydedildi.');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Ayarlar kaydedilirken bir hata oluştu.';
      setSettingsFeedback({ type: 'error', text: message });
    } finally {
      setSavingSettings(false);
    }
  };

  // Şifre Güncelleme (SQL Server Bağlı)
  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsFeedback(null);

    if (!passwordForm.current.trim()) {
      setSettingsFeedback({ type: 'error', text: 'Lütfen mevcut şifrenizi girin.' });
      return;
    }
    if (passwordForm.next.length < 6) {
      setSettingsFeedback({ type: 'error', text: 'Yeni şifreniz en az 6 karakter olmalıdır.' });
      return;
    }
    if (passwordForm.next !== passwordForm.confirm) {
      setSettingsFeedback({ type: 'error', text: 'Yeni şifreler birbiriyle eşleşmiyor.' });
      return;
    }
    if (passwordForm.current === passwordForm.next) {
      setSettingsFeedback({ type: 'error', text: 'Yeni şifreniz mevcut şifrenizle aynı olamaz.' });
      return;
    }

    setSavingPassword(true);
    try {
      await profileService.changePassword(passwordForm.current, passwordForm.next);
      setPasswordForm({ current: '', next: '', confirm: '' });
      setPasswordSaved(true);
      setTimeout(() => setPasswordSaved(false), 2500);
      triggerToast('Hesap şifreniz başarıyla güncellendi.');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Şifre güncellenemedi.';
      setSettingsFeedback({ type: 'error', text: message });
    } finally {
      setSavingPassword(false);
    }
  };

  // Demo Öğrenci Girişi
  const handleDemoLogin = async () => {
    setAuthError('');
    setAuthLoading(true);
    try {
      const user = await authService.login({
        email: 'muhammed@ogrenci.com',
        password: '123456',
        role: 'Student',
      });
      applyAuthenticatedUser(user);
    } catch (err: any) {
      setAuthError(err.message || 'Demo öğrenci girişi başarısız.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Demo Öğretmen Girişi
  const handleDemoTeacherLogin = async () => {
    setAuthError('');
    setAuthLoading(true);
    try {
      const user = await authService.login({
        email: 'ogretmen@hedefakademi.edu.tr',
        password: '123456',
        role: 'Teacher',
      });
      applyAuthenticatedUser(user);
    } catch (err: any) {
      setAuthError(err.message || 'Demo öğretmen girişi başarısız.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Normal Giriş Formu -> POST /api/auth/login
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword.trim()) {
      setAuthError('Lütfen e-posta ve şifre alanlarını doldurun.');
      return;
    }

    setAuthError('');
    setAuthLoading(true);
    try {
      const user = await authService.login({
        email: loginEmail.trim(),
        password: loginPassword,
        role: loginRole === 'teacher' ? 'Teacher' : 'Student',
      });
      applyAuthenticatedUser(user);
    } catch (err: any) {
      setAuthError(err.message || 'Giriş yapılamadı.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Kayıt Ol Formu -> POST /api/auth/register
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regFullName.trim() || !regEmail.trim() || !regPassword.trim()) {
      setAuthError('Lütfen tüm zorunlu alanları eksiksiz doldurun.');
      return;
    }
    if (regPassword.trim().length < 6) {
      setAuthError('Şifreniz en az 6 karakter olmalıdır.');
      return;
    }
    if (loginRole === 'student' && !regStudentNumber.trim()) {
      setAuthError('Öğrenci kaydı için öğrenci numarası zorunludur.');
      return;
    }

    setAuthError('');
    setAuthLoading(true);
    try {
      const gradePrefix = regGrade === 'Mezun' ? 'Mezun' : regGrade.split('.')[0];
      const formattedClassroom = `${gradePrefix}-${regClassroomLetter}`;

      const user = await authService.register({
        fullName: regFullName.trim(),
        email: regEmail.trim(),
        password: regPassword,
        role: loginRole === 'teacher' ? 'Teacher' : 'Student',
        studentNumber: loginRole === 'student' ? regStudentNumber.trim() : undefined,
        classroom: loginRole === 'student' ? formattedClassroom : undefined,
        grade: loginRole === 'student' ? regGrade : undefined,
        track: loginRole === 'student' ? regTrack : undefined,
        branch: loginRole === 'teacher' ? regBranch : undefined,
      });

      applyAuthenticatedUser(user);
    } catch (err: any) {
      setAuthError(err.message || 'Kayıt işlemi başarısız oldu.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Kurum Sıralaması Filtreleme
  const fullLeaderboard = useMemo(() => {
    return leaderboard.filter((item) => {
      const matchesTrack =
        leaderboardTrackFilter === 'Tümü' || item.track === leaderboardTrackFilter;
      const matchesSearch = item.fullName
        .toLowerCase()
        .includes(leaderboardSearch.toLowerCase().trim());
      return matchesTrack && matchesSearch;
    });
  }, [leaderboard, leaderboardTrackFilter, leaderboardSearch]);

  // Haftalık Net Gelişim Grafiği (TYT / AYT Dinamik Veri Seti)
  const chartProgressionData = useMemo(() => {
    const filtered = [...exams]
      .filter((e) => e.examType === chartExamType)
      .reverse()
      .slice(-8);

    if (filtered.length > 0) {
      return filtered.map((exam, idx) => {
        const matchedWeekly =
          chartExamType === 'TYT'
            ? weeklyProgression.find((w) => w.examTitle === exam.title)
            : undefined;
        const avgNet =
          (exam.examId !== undefined && examAvgMap[exam.examId] !== undefined
            ? examAvgMap[exam.examId]
            : matchedWeekly?.avgNet) ?? exam.totalNet;

        return {
          week: `Deneme #${idx + 1}`,
          examTitle: exam.title,
          studentNet: exam.totalNet,
          avgNet,
        };
      });
    }

    if (chartExamType === 'TYT') {
      return weeklyProgression;
    }

    return [];
  }, [exams, chartExamType, examAvgMap, weeklyProgression]);

  // Konu Analizi Ders Seçenekleri ve Filtreleme
  const topicSubjectOptions = useMemo(() => {
    const subjects = Array.from(new Set(topicAnalyses.map((t) => t.subject).filter(Boolean)));
    return subjects.length > 0
      ? ['Tümü', ...subjects]
      : ['Tümü', 'Matematik', 'Türkçe', 'Fizik', 'Kimya', 'Biyoloji'];
  }, [topicAnalyses]);

  const filteredTopics = useMemo(() => {
    if (topicSubjectFilter === 'Tümü') return topicAnalyses;
    return topicAnalyses.filter((t) => t.subject === topicSubjectFilter);
  }, [topicAnalyses, topicSubjectFilter]);

  // Haftalık Çalışma Planına Görev Ekleme (SQL Server Bağlı)
  const handleAddStudyTask = async (item: {
    subject: string;
    topic: string;
    correct: number;
    wrong: number;
    empty: number;
  }) => {
    if (studyTasks.some((t) => t.topic === item.topic)) return;
    const { duration } = getTopicStatusAndDuration(item.correct, item.wrong, item.empty);

    try {
      const created = await studyTaskService.create({
        subject: item.subject,
        topic: item.topic,
        duration: `${duration} dk`,
      });
      setStudyTasks((prev) => [created, ...prev]);
      triggerToast(`"${item.topic}" çalışma planına eklendi.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Görev eklenemedi.';
      triggerToast(message, 'error');
    }
  };

  const toggleTaskComplete = async (id: string) => {
    try {
      const updated = await studyTaskService.toggle(id);
      setStudyTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Görev durumu güncellenemedi.';
      triggerToast(message, 'error');
    }
  };

  const deleteTask = async (id: string) => {
    try {
      await studyTaskService.remove(id);
      setStudyTasks((prev) => prev.filter((t) => t.id !== id));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Görev silinemedi.';
      triggerToast(message, 'error');
    }
  };

  // Öğretmen oturumu açıksa doğrudan Öğretmen Panelini göster
  if (teacherUser) {
    return (
      <TeacherPanel
        teacherName={teacherUser.fullName}
        teacherBranch={teacherUser.branch}
        teacherEmail={teacherUser.email}
        teacherPhone={teacherUser.phone}
        teacherRoom={teacherUser.officeRoom}
        onUpdateTeacher={(updated) => setTeacherUser(updated)}
        yksCountdown={yksCountdown}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        onLogout={() => {
          authService.logout();
          setTeacherUser(null);
          setExams([]);
          setNotifications([]);
          setGuidanceRequests([]);
        }}
        exams={exams}
        onAddExam={handleAddExam}
        onExamUploaded={async () => {
          try {
            const overview = await examService.getAll();
            setExams(
              overview.exams.map((ex) => ({
                id: `ex-${ex.id}`,
                examId: ex.id,
                title: ex.title,
                publisher: ex.publisher,
                examType: ex.examType,
                date: ex.date,
                booklet: 'A',
                totalNet: ex.averageNet,
                score: 0,
                institutionRank: 1,
                totalParticipants: ex.totalParticipants,
                subjects: [],
                questions: [],
              }))
            );
          } catch {
            // Sessizce geç
          }
        }}
        notifications={notifications}
        onPublishAnnouncement={handlePublishAnnouncement}
        onDeleteAnnouncement={handleDeleteAnnouncement}
        guidanceRequests={guidanceRequests}
        onApproveGuidanceRequest={handleApproveGuidanceRequest}
        onRejectGuidanceRequest={handleRejectGuidanceRequest}
      />
    );
  }

  // ==========================================
  // 3. GİRİŞ & KAYIT EKRANI (AUTH VIEW)
  // ==========================================
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col lg:flex-row font-sans text-slate-800 dark:text-slate-100 transition-colors">
        {/* Sol Tanıtım / Marka Alanı */}
        <div className="lg:w-5/12 p-8 lg:p-14 flex flex-col justify-between relative overflow-hidden text-slate-900 dark:text-white">
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-10">
              <div className="w-11 h-11 rounded-xl bg-indigo-500/15 dark:bg-indigo-500/30 border border-indigo-500/25 dark:border-indigo-400/40 flex items-center justify-center">
                <GraduationCap className="w-6 h-6 text-indigo-700 dark:text-indigo-200" />
              </div>
              <div>
                <span className="text-xl font-bold tracking-tight block text-slate-900 dark:text-white">
                  HEDEF AKADEMİ
                </span>
                <span className="text-xs text-slate-600 dark:text-indigo-300 tracking-wider uppercase">
                  Sınav & Öğrenci Analiz Sistemi
                </span>
              </div>
            </div>

            <h1 className="text-3xl lg:text-4xl font-bold leading-tight mb-5 text-slate-950 dark:text-white">
              Deneme netlerini takip et, eksik konularını nokta atışı kapat.
            </h1>
            <p className="text-slate-700 dark:text-indigo-200 text-sm lg:text-base leading-relaxed mb-8">
              Haftalık kurum geneli sıralamanı anlık gör, dijital optik karnenden yanlış yaptığın kazanımları analiz et ve kişiselleştirilmiş etüt programını oluştur.
            </p>

            <div className="space-y-4">
              <div className="flex items-center gap-3 bg-white/70 dark:bg-white/10 backdrop-blur-sm p-3.5 rounded-xl border border-slate-200/80 dark:border-white/10">
                <BarChart3 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="text-sm font-medium text-slate-800 dark:text-indigo-100">
                  Haftalık TYT / AYT Net Gelişim Grafikleri
                </span>
              </div>
              <div className="flex items-center gap-3 bg-white/70 dark:bg-white/10 backdrop-blur-sm p-3.5 rounded-xl border border-slate-200/80 dark:border-white/10">
                <Trophy className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="text-sm font-medium text-slate-800 dark:text-indigo-100">
                  Şube ve Kurum Geneli Canlı Sıralama Tablosu
                </span>
              </div>
              <div className="flex items-center gap-3 bg-white/70 dark:bg-white/10 backdrop-blur-sm p-3.5 rounded-xl border border-slate-200/80 dark:border-white/10">
                <Target className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                <span className="text-sm font-medium text-slate-800 dark:text-indigo-100">
                  Konu Bazlı Hata Matrisi ve Akıllı Çalışma Planı
                </span>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-10 pt-6 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between text-xs text-slate-600 dark:text-indigo-300">
            <span>© 2026 Hedef Akademi Eğitim Kurumları</span>
            <span>Öğrenci Portalı v2.5</span>
          </div>
        </div>

        {/* Giriş Sayfası Sağ alan*/}
        <div className="lg:w-7/12 flex flex-col items-center justify-center p-6 sm:p-12 relative">
          <button
            type="button"
            onClick={() => setDarkMode(!darkMode)}
            className="fixed top-4 right-4 sm:top-6 sm:right-6 z-50 inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            title={darkMode ? 'Aydınlık Tema' : 'Karanlık Tema'}
          >
            {darkMode ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" />
                <span className="hidden sm:inline">Aydınlık Mod</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-slate-600" />
                <span className="hidden sm:inline">Karanlık Mod</span>
              </>
            )}
          </button>

          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-xl shadow-slate-200/70 dark:shadow-slate-900/70 border border-slate-100 dark:border-slate-800 p-7 sm:p-9">
            <div className="grid grid-cols-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl mb-7">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError('');
                }}
                className={`flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg transition-all ${
                  authMode === 'login'
                    ? 'bg-white dark:bg-slate-900 text-indigo-700 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                }`}
              >
                <LogIn className="w-4 h-4" />
                Giriş Yap
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError('');
                }}
                className={`flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg transition-all ${
                  authMode === 'register'
                    ? 'bg-white dark:bg-slate-900 text-indigo-700 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                Kayıt Ol
              </button>
            </div>

            {authError && (
              <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium">
                {authError}
              </div>
            )}

            {authMode === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginRole('student');
                      setLoginEmail('muhammed@ogrenci.com');
                    }}
                    className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                      loginRole === 'student'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    Öğrenci
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginRole('teacher');
                      setLoginEmail('ogretmen@hedefakademi.edu.tr');
                    }}
                    className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                      loginRole === 'teacher'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    Öğretmen / Yönetici
                  </button>
                </div>

                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {loginRole === 'teacher' ? 'Öğretmen & Yönetici Girişi' : 'Öğrenci Girişi'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {loginRole === 'teacher'
                      ? 'Optik sonuç yüklemek ve kurum duyurularını yönetmek için giriş yapın.'
                      : 'Kurum e-posta adresiniz veya öğrenci numaranızla giriş yapın.'}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    E-posta Adresi
                  </label>
                  <input
                    type="text"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder={loginRole === 'teacher' ? 'ogretmen@hedefakademi.edu.tr' : 'ornek@ogrenci.com'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Şifre
                  </label>
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className={`w-full py-2.5 px-4 text-white font-semibold rounded-xl text-sm transition shadow-sm disabled:opacity-60 ${
                    loginRole === 'teacher'
                      ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200 dark:shadow-none'
                      : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-200 dark:shadow-none'
                  }`}
                >
                  {authLoading
                    ? 'Giriş Yapılıyor...'
                    : loginRole === 'teacher'
                    ? 'Yönetim Paneline Giriş Yap'
                    : 'Portala Giriş Yap'}
                </button>

                <div className="relative my-5">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-white dark:bg-slate-900 px-3 text-slate-400">veya hızlı inceleme için</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={handleDemoLogin}
                    className="w-full py-2.5 px-3 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-semibold rounded-xl text-xs transition flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    Demo Öğrenci
                  </button>

                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={handleDemoTeacherLogin}
                    className="w-full py-2.5 px-3 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold rounded-xl text-xs transition flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    <Shield className="w-3.5 h-3.5 shrink-0" />
                    Demo Öğretmen
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginRole('student');
                      setAuthError('');
                    }}
                    className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                      loginRole === 'student'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    Öğrenci
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginRole('teacher');
                      setAuthError('');
                    }}
                    className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                      loginRole === 'teacher'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    Öğretmen / Yönetici
                  </button>
                </div>

                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {loginRole === 'teacher' ? 'Yeni Öğretmen & Yönetici Kaydı' : 'Yeni Öğrenci Kaydı'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {loginRole === 'teacher'
                      ? 'Optik yönetimi ve rehberlik takibi için eğitmen hesabınızı oluşturun.'
                      : 'Sınav analizlerin ve kurum sıralaman için bilgilerini gir.'}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Ad Soyad *
                  </label>
                  <input
                    type="text"
                    value={regFullName}
                    onChange={(e) => setRegFullName(e.target.value)}
                    placeholder={loginRole === 'teacher' ? 'Örn: Ayşe Yılmaz' : 'Örn: Ahmet Yılmaz'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    E-posta Adresi *
                  </label>
                  <input
                    type="text"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder={
                      loginRole === 'teacher'
                        ? 'ayse.yilmaz@hedefakademi.edu.tr'
                        : 'ahmet.yilmaz@ogrenci.com'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>

                {loginRole === 'student' ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Öğrenci Numarası *
                        </label>
                        <input
                          type="text"
                          value={regStudentNumber}
                          onChange={(e) => setRegStudentNumber(e.target.value)}
                          placeholder="Örn: 2026412"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Sınıf Düzeyi *
                        </label>
                        <select
                          value={regGrade}
                          onChange={(e) => setRegGrade(e.target.value as StudentGrade)}
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                        >
                          <option value="11. Sınıf">11. Sınıf</option>
                          <option value="12. Sınıf">12. Sınıf</option>
                          <option value="Mezun">Mezun</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Şube *
                        </label>
                        <select
                          value={regClassroomLetter}
                          onChange={(e) =>
                            setRegClassroomLetter(e.target.value as 'A' | 'B' | 'C' | 'D' | 'E')
                          }
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                        >
                          <option value="A">A Şubesi</option>
                          <option value="B">B Şubesi</option>
                          <option value="C">C Şubesi</option>
                          <option value="D">D Şubesi</option>
                          <option value="E">E Şubesi</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Bölüm / Alan *
                        </label>
                        <select
                          value={regTrack}
                          onChange={(e) => setRegTrack(e.target.value as StudentTrack)}
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                        >
                          <option value="Sayısal">Sayısal</option>
                          <option value="Eşit Ağırlık">Eşit Ağırlık</option>
                          <option value="Sözel">Sözel</option>
                          <option value="Dil">Dil</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Branş / Görev Alanı *
                    </label>
                    <select
                      value={regBranch}
                      onChange={(e) => setRegBranch(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    >
                      <option value="Matematik">Matematik</option>
                      <option value="Türkçe / Türk Dili ve Edebiyatı">Türkçe / Türk Dili ve Edebiyatı</option>
                      <option value="Fizik">Fizik</option>
                      <option value="Kimya">Kimya</option>
                      <option value="Biyoloji">Biyoloji</option>
                      <option value="Tarih / Coğrafya">Tarih / Coğrafya</option>
                      <option value="Rehberlik & Eğitim Koçu">Rehberlik & Eğitim Koçu</option>
                      <option value="Muhasebe Personeli">Muhasebe Personeli</option>
                      <option value="Kurum Yöneticisi">Kurum Yöneticisi</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Şifre Oluştur *
                  </label>
                  <input
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="En az 6 karakter"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className={`w-full py-2.5 px-4 text-white font-semibold rounded-xl text-sm transition shadow-sm disabled:opacity-60 ${
                    loginRole === 'teacher'
                      ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200 dark:shadow-none'
                      : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-200 dark:shadow-none'
                  }`}
                >
                  {authLoading
                    ? 'Kaydediliyor...'
                    : loginRole === 'teacher'
                    ? 'Öğretmen Kaydını Tamamla ve Panele Geç'
                    : 'Öğrenci Kaydını Tamamla ve Panele Geç'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // 4. ÖĞRENCİ PORTALI ANA DÜZENİ (LAYOUT)
  // ==========================================
  const latestExam = exams[0] || null;
  const previousSameTypeExam = latestExam
    ? exams.slice(1).find((e) => e.examType === latestExam.examType) || null
    : null;
  const hasPreviousSameType = previousSameTypeExam !== null;
  const netDiff =
    latestExam && previousSameTypeExam
      ? +(latestExam.totalNet - previousSameTypeExam.totalNet).toFixed(2)
      : 0;
  const scoreDiff =
    latestExam && previousSameTypeExam
      ? +(latestExam.score - previousSameTypeExam.score).toFixed(2)
      : 0;
  const activeTargetNet =
    targetNetTab === 'AYT'
      ? currentUser.targetNetAyt || 55
      : currentUser.targetNet || 95;
  const latestExamForTarget =
    exams.find((e) => e.examType === targetNetTab) || null;
  const targetPercentage = latestExamForTarget
    ? Math.min(100, Math.max(0, Math.round((latestExamForTarget.totalNet / activeTargetNet) * 100)))
    : 0;
  const myLeaderboardEntry = leaderboard.find((row) => row.isCurrentUser);
  const rankDiff = myLeaderboardEntry
    ? myLeaderboardEntry.previousRank - myLeaderboardEntry.rank
    : 0;

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Genel Bakış', icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'exams', label: 'Deneme Sonuçlarım', icon: <FileText className="w-5 h-5" /> },
    { id: 'leaderboard', label: 'Haftalık Kurum Sıralaması', icon: <Trophy className="w-5 h-5" /> },
    { id: 'analysis', label: 'Konu Analizi & Plan', icon: <BarChart3 className="w-5 h-5" /> },
    { id: 'guidance', label: 'Rehberlik & Randevularım', icon: <Calendar className="w-5 h-5" /> },
    { id: 'Settings', label: 'Profil & Ayarlar', icon: <Settings className="w-5 h-5" /> },
  ];

  // Öğretmen tarafından doğrudan oluşturulan randevular + REHBERLİK duyuruları tek listede birleşir
  const plannedMeetings = [
    ...teacherAppointments.map((a) => ({
      key: `appt-${a.id}`,
      badge: 'BİREBİR RANDEVU',
      schedule: `${a.date} • ${a.time}`,
      title: a.topic,
      message: `${a.teacherName} ile planlanan birebir rehberlik görüşmesi.`,
    })),
    ...notifications
      .filter((n) => n.badge === 'REHBERLİK')
      .map((n) => ({
        key: `ann-${n.id}`,
        badge: 'REHBERLİK',
        schedule: n.schedule,
        title: n.title,
        message: n.message,
      })),
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex font-sans text-slate-800 dark:text-slate-200">
      {/* Mobil Menü Arka Plan Karartma */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sol Yan Menü (Sidebar) */}
      <aside
        className={`fixed lg:sticky lg:top-0 lg:h-screen inset-y-0 left-0 z-40 w-68 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 flex flex-col justify-between transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          <div className="h-16 px-6 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <span className="font-bold text-slate-900 dark:text-slate-100 text-base block leading-none">
                  Hedef Akademi
                </span>
                <span className="text-[11px] text-slate-400 font-medium">Öğrenci Takip Sistemi</span>
              </div>
            </div>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden text-slate-400 hover:text-slate-600"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 m-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/60 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-sm shrink-0">
                {currentUser.fullName
                  .trim()
                  .split(/\s+/)
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  {currentUser.fullName}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {currentUser.grade} • {currentUser.track}
                </p>
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>Öğrenci No:</span>
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                #{currentUser.studentNumber}
              </span>
            </div>
          </div>

          <nav className="px-3 space-y-1">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span className={isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}>
                    {item.icon}
                  </span>
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800">
          <button
            onClick={() => {
              authService.logout();
              setCurrentUser(null);
              setExams([]);
              setWeeklyProgression([]);
              setLeaderboard([]);
              setTopicAnalyses([]);
              setNotifications([]);
              setTeacherAppointments([]);
              setStudyTasks([]);
              setGuidanceRequests([]);
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
          >
            <LogOut className="w-4 h-4" />
            Çıkış Yap
          </button>
        </div>
      </aside>

      {/* Sağ Ana İçerik Alanı */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-8 flex items-center justify-between gap-2 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
              {navItems.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>

          <div className="hidden md:flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shrink-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              {yksCountdown.examLabel}&apos;ye Kalan:
            </span>
            <div className="flex items-center gap-1.5 font-mono text-xs font-extrabold text-slate-800 dark:text-slate-100">
              <span>{yksCountdown.days}g</span>
              <span className="text-slate-400">:</span>
              <span>{String(yksCountdown.hours).padStart(2, '0')}sa</span>
              <span className="text-slate-400">:</span>
              <span>{String(yksCountdown.minutes).padStart(2, '0')}dk</span>
              <span className="text-slate-400">:</span>
              <span className="text-indigo-600 dark:text-indigo-400">
                {String(yksCountdown.seconds).padStart(2, '0')}sn
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/60">
              {currentUser.grade} • {currentUser.track}
            </span>

            {/* Bildirim Merkezi */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsNotifOpen((prev) => !prev)}
                className="relative p-2 rounded-xl border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                title="Bildirimler"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-4.5 h-4.5 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadNotifCount}
                  </span>
                )}
              </button>

              {isNotifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setIsNotifOpen(false)}
                  />

                  <div className="fixed left-3 right-3 top-17 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 z-40 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          Bildirimler
                        </span>
                        {unreadNotifCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
                            {unreadNotifCount} yeni
                          </span>
                        )}
                      </div>
                      {unreadNotifCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          Tümünü okundu yap
                        </button>
                      )}
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {notifications.length === 0 ? (
                        <p className="p-6 text-center text-xs text-slate-400">
                          Henüz bildirimin bulunmuyor.
                        </p>
                      ) : (
                        notifications.map((notif) => (
                          <button
                            key={notif.id}
                            type="button"
                            onClick={() => handleNotificationClick(notif)}
                            className={`w-full text-left p-3.5 transition flex items-start gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 ${
                              !notif.read ? 'bg-indigo-50/60 dark:bg-indigo-950/30' : ''
                            }`}
                          >
                            <span
                              className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                                !notif.read ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                              }`}
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                                {notif.title}
                              </p>
                              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                                {notif.message}
                              </p>
                              <span className="text-[10px] text-slate-400 mt-1 block">
                                {notif.schedule}
                              </span>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 transition"
              title={darkMode ? 'Aydınlık Tema' : 'Karanlık Tema'}
            >
              {darkMode ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>
        </header>

        {/* Mobil Görünüm İçin YKS Geri Sayım Şeridi */}
        <div className="md:hidden px-4 py-2 bg-indigo-50/80 dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            {yksCountdown.examLabel}&apos;ye Kalan
          </span>
          <div className="flex items-center gap-1.5 font-mono text-xs font-extrabold text-slate-800 dark:text-slate-100">
            <span>{yksCountdown.days}g</span>
            <span className="text-slate-400">:</span>
            <span>{String(yksCountdown.hours).padStart(2, '0')}sa</span>
            <span className="text-slate-400">:</span>
            <span>{String(yksCountdown.minutes).padStart(2, '0')}dk</span>
            <span className="text-slate-400">:</span>
            <span className="text-indigo-600 dark:text-indigo-400">
              {String(yksCountdown.seconds).padStart(2, '0')}sn
            </span>
          </div>
        </div>

        {/* Dinamik Sayfa İçerikleri */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* ==========================================
              SAYFA 1: GENEL BAKIŞ (DASHBOARD)
             ========================================== */}
          {activeTab === 'dashboard' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <span>SON DENEME NETİ {latestExam ? `(${latestExam.examType})` : ''}</span>
                    {latestExam && hasPreviousSameType && (
                      <span
                        className={`px-2 py-0.5 rounded-full flex items-center gap-0.5 ${
                          netDiff >= 0
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {netDiff >= 0 ? (
                          <>
                            <ArrowUpRight className="w-3.5 h-3.5" /> +{netDiff}
                          </>
                        ) : (
                          <>
                            <ArrowDownRight className="w-3.5 h-3.5" /> {netDiff}
                          </>
                        )}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                      {latestExam ? latestExam.totalNet : '0'}
                    </span>
                    <span className="text-xs text-slate-400">
                      / {latestExam?.examType === 'AYT' ? '80 Net' : '120 Net'}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 truncate">
                    {latestExam ? latestExam.title : 'Henüz deneme sonucu yüklenmedi'}
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <span>KURUM GENELİ SIRALAMA</span>
                    {latestExam && rankDiff !== 0 && (
                      <span
                        className={`px-2 py-0.5 rounded-full flex items-center gap-0.5 ${
                          rankDiff > 0
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {rankDiff > 0 ? (
                          <>
                            <ArrowUpRight className="w-3.5 h-3.5" /> {rankDiff} Sıra
                          </>
                        ) : (
                          <>
                            <ArrowDownRight className="w-3.5 h-3.5" /> {Math.abs(rankDiff)} Sıra
                          </>
                        )}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-indigo-600 dark:text-indigo-400">
                      {latestExam ? `${latestExam.institutionRank}.` : '-'}
                    </span>
                    <span className="text-xs text-slate-400">
                      / {latestExam ? `${latestExam.totalParticipants} Öğrenci` : '0 Öğrenci'}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {latestExam && latestExam.totalParticipants > 0
                      ? `İlk %${Math.max(
                          1,
                          Math.round((latestExam.institutionRank / latestExam.totalParticipants) * 100)
                        )} dilim içerisindesin`
                      : 'Sıralama için sınav bekleniyor'}
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <span>HEDEF NET İLERLEMESİ</span>
                    <div className="flex items-center gap-1.5">
                      <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                        {(['TYT', 'AYT'] as const).map((type) => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setTargetNetTab(type)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold transition ${
                              targetNetTab === type
                                ? 'bg-indigo-600 text-white shadow-xs'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                            }`}
                          >
                            {type}
                          </button>
                        ))}
                      </div>
                      <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                        %{targetPercentage}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                      {activeTargetNet}
                    </span>
                    <span className="text-xs text-slate-400">Hedef {targetNetTab} Neti</span>
                  </div>
                  <div className="mt-3 w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full transition-all"
                      style={{ width: `${targetPercentage}%` }}
                    />
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <span>TAHMİNİ {latestExam?.examType || 'TYT'} PUANI</span>
                    <Award className="w-4 h-4 text-amber-500" />
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                      {latestExam ? latestExam.score : '0'}
                    </span>
                    <span className="text-xs text-slate-400">Ham Puan</span>
                  </div>
                  <p
                    className={`mt-2 text-xs font-medium ${
                      !hasPreviousSameType
                        ? 'text-slate-500 dark:text-slate-400'
                        : scoreDiff >= 0
                        ? 'text-emerald-600'
                        : 'text-rose-600'
                    }`}
                  >
                    {latestExam && hasPreviousSameType
                      ? `Önceki ${latestExam.examType} denemesine göre ${
                          scoreDiff >= 0 ? `+${scoreDiff}` : scoreDiff
                        } puan`
                      : latestExam
                      ? `İlk ${latestExam.examType} deneme puanın hesaplandı`
                      : 'Puan hesaplaması bekleniyor'}
                  </p>
                </div>
              </div>

              {/* Orta Bölüm: Haftalık Net Grafiği + Duyurular */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                          Haftalık Net Gelişim Grafiği
                        </h2>
                        <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                          {(['TYT', 'AYT'] as const).map((type) => (
                            <button
                              key={type}
                              type="button"
                              onClick={() => setChartExamType(type)}
                              className={`px-2.5 py-0.5 rounded-md text-[11px] font-extrabold transition ${
                                chartExamType === type
                                  ? 'bg-indigo-600 text-white shadow-xs'
                                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                              }`}
                            >
                              {type}
                            </button>
                          ))}
                        </div>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Katıldığın {chartExamType} deneme netlerin ve kurum ortalaması
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-xs font-medium">
                      <span className="flex items-center gap-1.5 text-indigo-700 dark:text-indigo-400">
                        <span className="w-3 h-3 rounded-full bg-indigo-600 inline-block" /> Senin Netin
                      </span>
                      <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                        <span className="w-3 h-3 rounded-full bg-slate-300 inline-block" /> Kurum Ort.
                      </span>
                    </div>
                  </div>

                  {chartProgressionData.length === 0 ? (
                    <div className="h-56 flex items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400 text-center px-4">
                      {dashboardLoading
                        ? 'Net gelişim verileri yükleniyor...'
                        : `Grafik oluşturulabilmesi için sistemde kayıtlı en az 1 ${chartExamType} deneme sonucunuz bulunmalıdır.`}
                    </div>
                  ) : (() => {
                    const chartMaxNet = chartExamType === 'AYT' ? 80 : 120;
                    const yTicks = chartExamType === 'AYT' ? [20, 40, 60, 80] : [30, 60, 90, 120];
                    return (
                      <div className="w-full overflow-x-auto">
                        <svg viewBox="0 0 600 220" className="w-full h-56 overflow-visible">
                          {yTicks.map((val) => {
                            const y = 190 - (val / chartMaxNet) * 160;
                            return (
                              <g key={val}>
                                <line
                                  x1="40"
                                  y1={y}
                                  x2="580"
                                  y2={y}
                                  stroke={darkMode ? '#1e293b' : '#f1f5f9'}
                                  strokeWidth="1.5"
                                />
                                <text x="10" y={y + 4} className="fill-slate-400 text-[11px]">
                                  {val}
                                </text>
                              </g>
                            );
                          })}

                          {chartProgressionData.length > 1 && (
                            <>
                              <polyline
                                fill="none"
                                stroke="#cbd5e1"
                                strokeWidth="2.5"
                                strokeDasharray="5,5"
                                points={chartProgressionData
                                  .map((d, i) => {
                                    const stepX = 500 / (chartProgressionData.length - 1);
                                    const x = 65 + i * stepX;
                                    const y =
                                      190 -
                                      (Math.max(0, Math.min(chartMaxNet, d.avgNet)) / chartMaxNet) *
                                        160;
                                    return `${x},${y}`;
                                  })
                                  .join(' ')}
                              />

                              <polyline
                                fill="none"
                                stroke="#4f46e5"
                                strokeWidth="3.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                points={chartProgressionData
                                  .map((d, i) => {
                                    const stepX = 500 / (chartProgressionData.length - 1);
                                    const x = 65 + i * stepX;
                                    const y =
                                      190 -
                                      (Math.max(0, Math.min(chartMaxNet, d.studentNet)) /
                                        chartMaxNet) *
                                        160;
                                    return `${x},${y}`;
                                  })
                                  .join(' ')}
                              />
                            </>
                          )}

                          {chartProgressionData.map((d, i) => {
                            const stepX =
                              chartProgressionData.length > 1
                                ? 500 / (chartProgressionData.length - 1)
                                : 0;
                            const x = chartProgressionData.length > 1 ? 65 + i * stepX : 310;
                            const y =
                              190 -
                              (Math.max(0, Math.min(chartMaxNet, d.studentNet)) / chartMaxNet) *
                                160;
                            const avgY =
                              190 -
                              (Math.max(0, Math.min(chartMaxNet, d.avgNet)) / chartMaxNet) * 160;
                            return (
                              <g key={`${d.week}-${i}`}>
                                <title>{`${d.examTitle} • Senin Netin: ${d.studentNet} | Kurum Ort: ${d.avgNet}`}</title>
                                <circle cx={x} cy={avgY} r="3.5" className="fill-slate-400" />
                                <circle
                                  cx={x}
                                  cy={y}
                                  r="5.5"
                                  className="fill-indigo-600 stroke-white stroke-2"
                                />
                                <text
                                  x={x}
                                  y={y - 11}
                                  textAnchor="middle"
                                  className="fill-indigo-900 dark:fill-indigo-200 text-[11px] font-bold"
                                >
                                  {d.studentNet}
                                </text>
                                <text
                                  x={x}
                                  y="212"
                                  textAnchor="middle"
                                  className="fill-slate-500 text-[11px]"
                                >
                                  {d.week}
                                </text>
                              </g>
                            );
                          })}
                        </svg>
                      </div>
                    );
                  })()}
                </div>

                {/* Kurum Duyuruları */}
                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        Kurum Duyuruları
                      </h3>
                      <div className="flex items-center gap-2">
                        {unreadNotifCount > 0 ? (
                          <>
                            <button
                              type="button"
                              onClick={handleMarkAllRead}
                              className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                            >
                              Okundu yap
                            </button>
                            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
                              {unreadNotifCount} Yeni
                            </span>
                          </>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                            Tümü Okundu
                          </span>
                        )}
                      </div>
                    </div>

                    {notifications.length === 0 ? (
                      <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
                        Aktif kurum duyurusu bulunmuyor.
                      </div>
                    ) : (
                      <div className="space-y-3 max-h-85 overflow-y-auto pr-0.5">
                        {notifications.map((item) => {
                          const badgeStyle =
                            item.badge === 'SINAV'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-400'
                              : item.badge === 'ETÜT'
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-400'
                              : item.badge === 'REHBERLİK'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400'
                              : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-400';

                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleNotificationClick(item)}
                              className={`w-full text-left p-4 rounded-xl border transition group ${
                                !item.read
                                  ? 'bg-slate-50/90 dark:bg-slate-950 border-indigo-200/80 dark:border-indigo-900/60 hover:border-indigo-400'
                                  : 'bg-slate-50/40 dark:bg-slate-950/50 border-slate-100 dark:border-slate-800 opacity-75 hover:opacity-100'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 mb-1.5">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${badgeStyle}`}
                                  >
                                    {item.badge}
                                  </span>
                                  {!item.read && (
                                    <span
                                      className="w-2 h-2 rounded-full bg-indigo-600"
                                      title="Okunmadı"
                                    />
                                  )}
                                </div>
                                <span className="text-[11px] font-medium text-slate-400">
                                  {item.schedule}
                                </span>
                              </div>

                              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                                {item.title}
                              </h4>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                                {item.message}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Alt Bölüm: Son Deneme Ders Bazlı Net Dağılımı */}
              <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Son Deneme Ders Bazlı Net Dağılımı
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {latestExam
                        ? `${latestExam.title} • ${latestExam.date}`
                        : 'Henüz katıldığınız deneme sınavı bulunmuyor'}
                    </p>
                  </div>
                  {latestExam && (
                    <button
                      onClick={() => {
                        setSelectedExamModal(latestExam);
                        setModalSubjectFilter('Tümü');
                      }}
                      className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 flex items-center gap-1"
                    >
                      Dijital Optik Karneyi Aç <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {!latestExam ? (
                  <div className="p-8 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
                    Öğretmeniniz optik sonuçlarınızı yüklediğinde ders bazlı net dağılımınız burada otomatik olarak görünecektir.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {latestExam.subjects.map((sub) => {
                      const maxQ = sub.correct + sub.wrong + sub.empty;
                      const pct = maxQ > 0 ? Math.max(0, Math.round((sub.net / maxQ) * 100)) : 0;
                      return (
                        <div
                          key={sub.name}
                          className="p-4 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50"
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                              {sub.name}
                            </span>
                            <span className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                              {sub.net} Net
                            </span>
                          </div>
                          <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden mb-3">
                            <div
                              className="h-full bg-indigo-600 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                            <span className="text-emerald-600 font-semibold">{sub.correct} D</span>
                            <span className="text-rose-600 font-semibold">{sub.wrong} Y</span>
                            <span>{sub.empty} B</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {/* ==========================================
              SAYFA 2: DENEME SONUÇLARIM (KARNEM)
             ========================================== */}
          {activeTab === 'exams' && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Katıldığım Deneme Sınavları
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Deneme sonuçlarını Tümü, TYT veya AYT olarak filtreleyebilirsin.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {(['Tümü', 'TYT', 'AYT'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setExamTypeFilter(type)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                        examTypeFilter === type
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              {exams.filter((exam) => examTypeFilter === 'Tümü' || exam.examType === examTypeFilter)
                .length === 0 ? (
                <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                  {exams.length === 0
                    ? 'Henüz sistemde kayıtlı deneme sınavı sonucunuz bulunmuyor.'
                    : `Seçilen filtreye (${examTypeFilter}) uygun deneme sınavı sonucu bulunamadı.`}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {exams
                    .filter((exam) => examTypeFilter === 'Tümü' || exam.examType === examTypeFilter)
                    .map((exam) => (
                      <div
                        key={exam.id}
                        className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs hover:border-indigo-300 transition flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <span
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                                exam.examType === 'TYT'
                                  ? 'bg-indigo-100 text-indigo-700'
                                  : 'bg-purple-100 text-purple-700'
                              }`}
                            >
                              {exam.examType} • Kitapçık {exam.booklet}
                            </span>
                            <span className="text-xs text-slate-400 flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5" /> {exam.date}
                            </span>
                          </div>

                          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                            {exam.title}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {exam.publisher}
                          </p>

                          <div className="grid grid-cols-3 gap-2 my-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 text-center">
                            <div>
                              <span className="text-[11px] text-slate-400 block">Toplam Net</span>
                              <span className="text-base font-extrabold text-indigo-600 dark:text-indigo-400">
                                {exam.totalNet}
                              </span>
                            </div>
                            <div className="border-x border-slate-200 dark:border-slate-800">
                              <span className="text-[11px] text-slate-400 block">Kurum Sırası</span>
                              <span className="text-base font-extrabold text-slate-800 dark:text-slate-200">
                                {exam.institutionRank}/{exam.totalParticipants}
                              </span>
                            </div>
                            <div>
                              <span className="text-[11px] text-slate-400 block">Puan</span>
                              <span className="text-base font-extrabold text-emerald-600">
                                {exam.score}
                              </span>
                            </div>
                          </div>

                          <div className="space-y-1.5 mb-5">
                            {exam.subjects.map((s) => (
                              <div key={s.name} className="flex items-center justify-between text-xs">
                                <span className="text-slate-600 dark:text-slate-400 font-medium">
                                  {s.name}
                                </span>
                                <span className="text-slate-800 dark:text-slate-200 font-semibold">
                                  {s.correct}D {s.wrong}Y •{' '}
                                  <strong className="text-indigo-600 dark:text-indigo-400">
                                    {s.net} Net
                                  </strong>
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            setSelectedExamModal(exam);
                            setModalSubjectFilter('Tümü');
                          }}
                          className="w-full py-2.5 px-4 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-600 text-indigo-700 dark:text-indigo-300 hover:text-white font-semibold rounded-xl text-xs transition flex items-center justify-center gap-2"
                        >
                          <BookOpen className="w-4 h-4" />
                          Dijital Optik Karne & Yanlış Soruları Gör
                        </button>
                      </div>
                    ))}
                </div>
                
              )}
            </div>
          )}

          {/* ==========================================
              SAYFA 3: HAFTALIK KURUM SIRALAMASI
             ========================================== */}
          {activeTab === 'leaderboard' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  {/* TYT / AYT Sıralama Seçici */}
                  <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 mr-1">
                    {(['TYT', 'AYT'] as const).map((type) => (
                      <button
                        key={type}
                        onClick={() => handleLeaderboardExamTypeChange(type)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                          leaderboardExamType === type
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>

                  {['Tümü', 'Sayısal', 'Eşit Ağırlık', 'Sözel'].map((track) => (
                    <button
                      key={track}
                      onClick={() => setLeaderboardTrackFilter(track)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                        leaderboardTrackFilter === track
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      {track}
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={leaderboardSearch}
                    onChange={(e) => setLeaderboardSearch(e.target.value)}
                    placeholder="Öğrenci adı ara..."
                    className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {leaderboard.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {leaderboard.slice(0, 3).map((topStudent, index) => {
                    const badgeColors = [
                      'bg-amber-100 text-amber-800 border-amber-300',
                      'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700',
                      'bg-orange-100 text-orange-800 border-orange-300',
                    ];
                    return (
                      <div
                        key={topStudent.id}
                        className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center gap-4"
                      >
                        <div
                          className={`w-12 h-12 rounded-2xl border flex items-center justify-center font-extrabold text-lg shrink-0 ${badgeColors[index]}`}
                        >
                          #{topStudent.rank}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                            {topStudent.fullName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {topStudent.grade} • {topStudent.track}
                          </p>
                          <p className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 mt-1">
                            {topStudent.totalNet} Net • {topStudent.score} Puan
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
                {fullLeaderboard.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    {leaderboard.length === 0
                      ? 'Henüz kurum geneli sıralama oluşturulacak bir deneme sınavı değerlendirilmedi.'
                      : 'Arama kriterine uygun öğrenci bulunamadı.'}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                          <th className="py-3.5 px-4">Sıra</th>
                          <th className="py-3.5 px-4">Değişim</th>
                          <th className="py-3.5 px-4">Öğrenci Adı</th>
                          <th className="py-3.5 px-4">Sınıf / Alan</th>
                          <th className="py-3.5 px-4 text-center">
                            {leaderboardExamType === 'AYT' ? 'AYT Mat' : 'Türkçe'}
                          </th>
                          <th className="py-3.5 px-4 text-center">
                            {leaderboardExamType === 'AYT' ? 'Fizik' : 'Mat'}
                          </th>
                          <th className="py-3.5 px-4 text-center">
                            {leaderboardExamType === 'AYT' ? 'Kimya' : 'Fen'}
                          </th>
                          <th className="py-3.5 px-4 text-center">
                            {leaderboardExamType === 'AYT' ? 'Biyoloji' : 'Sosyal'}
                          </th>
                          <th className="py-3.5 px-4 text-right">Toplam Net</th>
                          <th className="py-3.5 px-4 text-right">{leaderboardExamType} Puanı</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                        {fullLeaderboard.map((row) => {
                          const diff = row.previousRank - row.rank;
                          return (
                            <tr
                              key={row.id}
                              className={`transition ${
                                row.isCurrentUser
                                  ? 'bg-indigo-50/80 dark:bg-indigo-950/40 font-semibold border-y-2 border-indigo-300 dark:border-indigo-700'
                                  : 'hover:bg-slate-50 dark:hover:bg-slate-950/80'
                              }`}
                            >
                              <td className="py-3.5 px-4 font-extrabold text-slate-900 dark:text-slate-100">
                                #{row.rank}
                              </td>
                              <td className="py-3.5 px-4">
                                {diff > 0 ? (
                                  <span className="inline-flex items-center text-emerald-600 font-bold">
                                    <ArrowUpRight className="w-3.5 h-3.5" /> {diff}
                                  </span>
                                ) : diff < 0 ? (
                                  <span className="inline-flex items-center text-rose-600 font-bold">
                                    <ArrowDownRight className="w-3.5 h-3.5" /> {Math.abs(diff)}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-2">
                                  <span className="text-slate-900 dark:text-slate-100 font-bold">
                                    {row.fullName}
                                  </span>
                                  {row.isCurrentUser && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-600 text-white">
                                      SEN
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">
                                {row.grade} • {row.track}
                              </td>
                              <td className="py-3.5 px-4 text-center text-slate-700 dark:text-slate-300">
                                {row.turkceNet}
                              </td>
                              <td className="py-3.5 px-4 text-center text-slate-700 dark:text-slate-300">
                                {row.matNet}
                              </td>
                              <td className="py-3.5 px-4 text-center text-slate-700 dark:text-slate-300">
                                {row.fenNet}
                              </td>
                              <td className="py-3.5 px-4 text-center text-slate-700 dark:text-slate-300">
                                {row.sosyalNet}
                              </td>
                              <td className="py-3.5 px-4 text-right font-extrabold text-indigo-700 dark:text-indigo-400">
                                {row.totalNet}
                              </td>
                              <td className="py-3.5 px-4 text-right font-bold text-slate-800 dark:text-slate-200">
                                {row.score}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==========================================
              SAYFA 4: KONU ANALİZİ & ÇALIŞMA PLANI
             ========================================== */}
          {activeTab === 'analysis' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Yanlış Konu Analizi & Kazanım Matrisi
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Denemelerde çözdüğün sorulara göre kazanım başarı dağılımın
                    </p>
                  </div>

                  <select
                    value={topicSubjectFilter}
                    onChange={(e) => setTopicSubjectFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold bg-white dark:bg-slate-900 focus:outline-none"
                  >
                    {topicSubjectOptions.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub === 'Tümü' ? 'Tüm Dersler' : sub}
                      </option>
                    ))}
                  </select>
                </div>

                {filteredTopics.length === 0 ? (
                  <div className="p-8 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
                    Konu analizi oluşturulabilmesi için değerlendirilmiş en az 1 deneme sınavınız bulunmalıdır.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                          <th className="py-3 px-3">Ders / Konu</th>
                          <th className="py-3 px-3 text-center">Doğru</th>
                          <th className="py-3 px-3 text-center">Yanlış</th>
                          <th className="py-3 px-3 text-center">Boş</th>
                          <th className="py-3 px-3 text-center">Durum</th>
                          <th className="py-3 px-3 text-right">Aksiyon</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                        {filteredTopics.map((item) => {
                          const isAdded = studyTasks.some((t) => t.topic === item.topic);
                          const { status } = getTopicStatusAndDuration(
                            item.correct,
                            item.wrong,
                            item.empty
                          );
                          return (
                            <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-950/70">
                              <td className="py-3.5 px-3">
                                <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 block">
                                  {item.subject}
                                </span>
                                <span className="font-semibold text-slate-800 dark:text-slate-200">
                                  {item.topic}
                                </span>
                              </td>
                              <td className="py-3.5 px-3 text-center font-bold text-emerald-600">
                                {item.correct}
                              </td>
                              <td className="py-3.5 px-3 text-center font-bold text-rose-600">
                                {item.wrong}
                              </td>
                              <td className="py-3.5 px-3 text-center text-slate-500 dark:text-slate-400">
                                {item.empty}
                              </td>
                              <td className="py-3.5 px-3 text-center">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                    status === 'Kritik'
                                      ? 'bg-rose-100 text-rose-700'
                                      : status === 'Orta'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-emerald-100 text-emerald-700'
                                  }`}
                                >
                                  {status}
                                </span>
                              </td>
                              <td className="py-3.5 px-3 text-right">
                                <button
                                  onClick={() => handleAddStudyTask(item)}
                                  disabled={isAdded}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition ${
                                    isAdded
                                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-default'
                                      : 'bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-600 text-indigo-700 dark:text-indigo-300 hover:text-white'
                                  }`}
                                >
                                  {isAdded ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" /> Eklendi
                                    </>
                                  ) : (
                                    <>
                                      <Plus className="w-3.5 h-3.5" /> Plana Ekle
                                    </>
                                  )}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Sağ Kolon: Haftalık Akıllı Çalışma Planım (SQL Server Bağlı) */}
              <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Target className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Haftalık Çalışma Planım
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                    Yanlış yaptığın konuları tek tıkla haftalık etüt listene ekleyip takip et.
                  </p>

                  {studyTasks.length === 0 ? (
                    <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
                      Henüz çalışma planına konu eklemedin. Sol tablodan eksik konularını ekleyebilirsin.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {studyTasks.map((task) => (
                        <div
                          key={task.id}
                          className={`p-3.5 rounded-xl border transition flex items-start justify-between gap-3 ${
                            task.completed
                              ? 'bg-slate-50 dark:bg-slate-950 border-slate-200/60 dark:border-slate-800 opacity-70'
                              : 'bg-indigo-50/40 dark:bg-indigo-950/30 border-indigo-100 dark:border-indigo-900/50'
                          }`}
                        >
                          <button
                            onClick={() => toggleTaskComplete(task.id)}
                            className="flex items-start gap-2.5 text-left"
                          >
                            <span
                              className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                                task.completed
                                  ? 'bg-emerald-500 border-emerald-500 text-white'
                                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
                              }`}
                            >
                              {task.completed && <Check className="w-3 h-3" />}
                            </span>
                            <div>
                              <span className="text-[10px] font-bold uppercase text-indigo-600 dark:text-indigo-400 block">
                                {task.subject} • {task.duration}
                              </span>
                              <span
                                className={`text-xs font-semibold ${
                                  task.completed
                                    ? 'line-through text-slate-400'
                                    : 'text-slate-800 dark:text-slate-200'
                                }`}
                              >
                                {task.topic}
                              </span>
                            </div>
                          </button>

                          <button
                            onClick={() => deleteTask(task.id)}
                            className="text-slate-400 hover:text-rose-600 transition p-1"
                            title="Görevi Sil"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Tamamlanan Görev:</span>
                  <span className="font-bold text-emerald-600">
                    {studyTasks.filter((t) => t.completed).length} / {studyTasks.length}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ==========================================
              SAYFA 5: REHBERLİK & RANDEVULARIM SEKMESİ
             ========================================== */}
          {activeTab === 'guidance' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        Planlanmış Rehberlik Görüşmelerim
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Kurum rehberlik servisi ve öğretmenleriniz tarafından oluşturulan birebir görüşme takvimi.
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 shrink-0">
                      <Calendar className="w-4 h-4" />
                      {plannedMeetings.length} Aktif Randevu
                    </span>
                  </div>

                  <div className="mt-5 space-y-3">
                    {plannedMeetings.length === 0 ? (
                      <div className="p-8 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 text-center">
                        <Calendar className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
                        <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                          Henüz planlanmış bir rehberlik randevunuz bulunmuyor.
                        </p>
                        <p className="text-[11px] text-slate-400 mt-1">
                          Öğretmeniniz yeni bir görüşme oluşturduğunda tarih ve saat bilgisi burada görünecektir.
                        </p>
                      </div>
                    ) : (
                      plannedMeetings.map((item) => {
                        const isConfirmed = confirmedGuidanceKeys.includes(item.key);
                        return (
                          <div
                            key={item.key}
                            className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
                                  {item.badge}
                                </span>
                                <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                                  {item.schedule}
                                </span>
                              </div>
                              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                {item.title}
                              </h3>
                              <p className="text-xs text-slate-600 dark:text-slate-400">
                                {item.message}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleToggleGuidanceConfirm(item.key)}
                              className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition shrink-0 ${
                                isConfirmed
                                  ? 'bg-emerald-600 text-white shadow-xs'
                                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-500 hover:text-indigo-600'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {isConfirmed ? 'Katılım Onaylandı' : 'Katılımı Onayla'}
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        Birebir Randevu Taleplerim
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Rehberlik servisine ilettiğiniz görüşme taleplerinin durumu
                      </p>
                    </div>
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      {guidanceRequests.length} Talep
                    </span>
                  </div>

                  {guidanceRequests.length === 0 ? (
                    <p className="mt-4 text-xs text-slate-400 text-center py-4">
                      Henüz oluşturduğunuz bir randevu talebi yok. Sağdaki formdan yeni talep oluşturabilirsiniz.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {guidanceRequests.map((req) => (
                        <div
                          key={req.id}
                          className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  req.status === 'Onaylandı'
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                                    : req.status === 'Reddedildi'
                                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                                }`}
                              >
                                {req.status}
                              </span>
                              <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                                {req.preferredSchedule}
                              </span>
                            </div>
                            <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                              {req.topic}
                            </p>
                            {req.note && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {req.note}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeleteGuidanceRequest(req.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition self-start sm:self-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            İptal Et
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <form
                onSubmit={handleCreateGuidanceRequest}
                className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4 h-fit"
              >
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <Plus className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Randevu Talebi Oluştur
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Eğitim koçunuzla birebir görüşme planlayın
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Görüşme Konusu
                  </label>
                  <select
                    value={guidanceForm.topic}
                    onChange={(e) => setGuidanceForm({ ...guidanceForm, topic: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Deneme Net Analizi & Ders Programı">
                      Deneme Net Analizi & Ders Programı
                    </option>
                    <option value="Konu Eksiği & Etüt Planlaması">
                      Konu Eksiği & Etüt Planlaması
                    </option>
                    <option value="Sınav Kaygısı & Motivasyon">Sınav Kaygısı & Motivasyon</option>
                    <option value="Hedef Üniversite & Bölüm Danışmanlığı">
                      Hedef Üniversite & Bölüm Danışmanlığı
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Tercih Edilen Gün & Saat *
                  </label>
                  <input
                    type="text"
                    value={guidanceForm.preferredSchedule}
                    onChange={(e) =>
                      setGuidanceForm({ ...guidanceForm, preferredSchedule: e.target.value })
                    }
                    placeholder="Örn: Cuma • 15:30"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Kısa Not (İsteğe Bağlı)
                  </label>
                  <textarea
                    rows={3}
                    value={guidanceForm.note}
                    onChange={(e) => setGuidanceForm({ ...guidanceForm, note: e.target.value })}
                    placeholder="Görüşmek istediğiniz ders veya konu detayını yazabilirsiniz..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500 resize-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs transition flex items-center justify-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  Randevu Talebi Gönder
                </button>
              </form>
            </div>
          )}

          {/* ==========================================
              SAYFA 6: PROFİL & AYARLAR
             ========================================== */}
          {activeTab === 'Settings' && (
            <div className="space-y-6">
              {settingsFeedback && (
                <div
                  className={`p-4 rounded-2xl border text-xs font-semibold flex items-center justify-between ${
                    settingsFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-300'
                      : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/50 dark:border-rose-800 dark:text-rose-300'
                  }`}
                >
                  <span>{settingsFeedback.text}</span>
                  <button
                    onClick={() => setSettingsFeedback(null)}
                    className="opacity-70 hover:opacity-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <form
                  onSubmit={handleSaveSettings}
                  className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-6"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                        <User className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                          Kişisel & Akademik Bilgiler
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Optik eşleştirme ve sıralama filtreleri bu bilgilere göre çalışır.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Ad Soyad *
                      </label>
                      <input
                        type="text"
                        value={settingsForm.fullName}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, fullName: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Öğrenci Numarası (Optik Kod) *
                      </label>
                      <div>
                        <input
                          type="text"
                          value={currentUser.studentNumber}
                          disabled
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/70 text-sm font-mono font-bold text-slate-500 dark:text-slate-400 cursor-not-allowed"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        E-posta Adresi *
                      </label>
                      <input
                        type="text"
                        value={settingsForm.email}
                        onChange={(e) => setSettingsForm({ ...settingsForm, email: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Telefon Numarası
                      </label>
                      <input
                        type="tel"
                        placeholder="05XX XXX XX XX"
                        value={settingsForm.phone}
                        onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
                      Sınıf, Bölüm ve Hedef Ayarları
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Sınıf Düzeyi
                        </label>
                        <input
                          type="text"
                          value={currentUser.grade}
                          disabled
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/70 text-sm font-bold text-slate-500 dark:text-slate-400 cursor-not-allowed"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Bölüm / Alan
                        </label>
                        <input
                          type="text"
                          value={currentUser.track}
                          disabled
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/70 text-sm font-bold text-slate-500 dark:text-slate-400 cursor-not-allowed"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Kayıtlı Şube
                        </label>
                        <input
                          type="text"
                          value={currentUser.classroom}
                          disabled
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/70 text-sm font-bold text-slate-500 dark:text-slate-400 cursor-not-allowed"
                        />
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Hedef TYT Neti (Maks. 120)
                        </label>
                        <input
                          type="number"
                          step="0.25"
                          min={1}
                          max={120}
                          value={settingsForm.targetNet}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              targetNet: parseFloat(e.target.value),
                            })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-bold text-indigo-600 dark:text-indigo-400 focus:outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Hedef AYT Neti (Maks. 80)
                        </label>
                        <input
                          type="number"
                          step="0.25"
                          min={1}
                          max={80}
                          value={settingsForm.targetNetAyt}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              targetNetAyt: parseFloat(e.target.value),
                            })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-bold text-indigo-600 dark:text-indigo-400 focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>

                    <div className="mt-4">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Hedef Üniversite / Bölüm (İsteğe Bağlı)
                      </label>
                      <input
                        type="text"
                        placeholder="Örn: İTÜ - Bilgisayar Mühendisliği"
                        value={settingsForm.targetUniversity}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, targetUniversity: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5" /> Gizlilik ve Bildirim Tercihleri
                    </h3>

                    <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 cursor-pointer">
                      <div>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                          Kurum Sıralamasında Soyadımı Gizle (KVKK)
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Liderlik tablosunda adın &quot;İsim S.&quot; formatında görünür.
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={settingsForm.hideNameInRanking}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            hideNameInRanking: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-indigo-600 rounded"
                      />
                    </label>

                    <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 cursor-pointer">
                      <div>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                          Yeni Sınav Sonucu & Etüt Bildirimleri
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Optik sonuçları açıklandığında e-posta ve portal bildirimi al.
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={settingsForm.examNotifications}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            examNotifications: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-indigo-600 rounded"
                      />
                    </label>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={savingSettings}
                      className={`px-5 py-2.5 text-white font-semibold rounded-xl text-xs transition flex items-center gap-2 disabled:opacity-60 ${
                        settingsSaved
                          ? 'bg-emerald-600 shadow-sm'
                          : 'bg-indigo-600 hover:bg-indigo-700'
                      }`}
                    >
                      {settingsSaved ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          Kaydedildi
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          {savingSettings ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
                        </>
                      )}
                    </button>
                  </div>
                </form>

                {/* Sağ Kolon: Canlı Profil Kartı Önizlemesi & Şifre Değiştirme */}
                <div className="space-y-6">
                  <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
                      Öğrenci Kimlik Kartı
                    </h3>
                    <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900 px-2.5 py-0.5 rounded-full font-semibold">
                          {settingsForm.grade} • {settingsForm.track}
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                          #{settingsForm.studentNumber}
                        </span>
                      </div>
                      <div>
                        <p className="text-lg font-bold text-slate-900 dark:text-slate-100">
                          {settingsForm.fullName || 'Öğrenci Adı'}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {settingsForm.targetUniversity || 'Hedef Üniversite Belirtilmedi'}
                        </p>
                      </div>
                      <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500 dark:text-slate-400">Hedef TYT Neti:</span>
                          <span className="font-extrabold text-sm text-indigo-600 dark:text-indigo-400">
                            {settingsForm.targetNet} Net
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500 dark:text-slate-400">Hedef AYT Neti:</span>
                          <span className="font-extrabold text-sm text-indigo-600 dark:text-indigo-400">
                            {settingsForm.targetNetAyt} Net
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <form
                    onSubmit={handlePasswordUpdate}
                    className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4"
                  >
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        Şifre Değiştir
                      </h3>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Mevcut Şifre
                      </label>
                      <input
                        type="password"
                        value={passwordForm.current}
                        onChange={(e) =>
                          setPasswordForm({ ...passwordForm, current: e.target.value })
                        }
                        placeholder="••••••••"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Yeni Şifre
                      </label>
                      <input
                        type="password"
                        value={passwordForm.next}
                        onChange={(e) => setPasswordForm({ ...passwordForm, next: e.target.value })}
                        placeholder="En az 6 karakter"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Yeni Şifre (Tekrar)
                      </label>
                      <input
                        type="password"
                        value={passwordForm.confirm}
                        onChange={(e) =>
                          setPasswordForm({ ...passwordForm, confirm: e.target.value })
                        }
                        placeholder="••••••••"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={savingPassword}
                      className={`w-full py-2.5 px-4 text-white font-semibold rounded-xl text-xs transition flex items-center justify-center gap-2 disabled:opacity-60 ${
                        passwordSaved
                          ? 'bg-emerald-600 shadow-sm'
                          : 'bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700'
                      }`}
                    >
                      {passwordSaved ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          Şifre Kaydedildi
                        </>
                      ) : savingPassword ? (
                        'Güncelleniyor...'
                      ) : (
                        'Şifreyi Güncelle'
                      )}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}
        </main>

        {toast && (
          <div
            className={`fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100%-2.5rem)] p-4 rounded-2xl border shadow-xl text-xs font-semibold flex items-center justify-between gap-3 transition-all ${
              toast.type === 'success'
                ? 'bg-emerald-600 border-emerald-500 text-white'
                : 'bg-rose-600 border-rose-500 text-white'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="p-1 rounded-lg hover:bg-white/20 transition shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* ==========================================
          5. DİJİTAL OPTİK KARNE MODALI (POP-UP)
         ========================================== */}
      {selectedExamModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 text-xs font-bold">
                    {selectedExamModal.examType} • {selectedExamModal.booklet} Kitapçığı
                  </span>
                  <span className="text-xs text-slate-400">{selectedExamModal.date}</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {selectedExamModal.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedExamModal(null)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:bg-slate-800 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                {['Tümü', ...selectedExamModal.subjects.map((s) => s.name)].map((sub) => (
                  <button
                    key={sub}
                    onClick={() => setModalSubjectFilter(sub)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      modalSubjectFilter === sub
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {sub}
                  </button>
                ))}
              </div>

              {selectedExamModal.questions.length === 0 ? (
                <div className="p-8 text-center rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  Bu sınav için soru bazlı optik döküm henüz bulunmuyor.
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200/80 dark:border-slate-800 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase text-[11px]">
                        <th className="py-3 px-4">Soru</th>
                        <th className="py-3 px-4">Ders</th>
                        <th className="py-3 px-4">Kazanım / Konu</th>
                        <th className="py-3 px-4 text-center">Senin Cevabın</th>
                        <th className="py-3 px-4 text-center">Doğru Cevap</th>
                        <th className="py-3 px-4 text-right">Sonuç</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {selectedExamModal.questions
                        .filter(
                          (q) => modalSubjectFilter === 'Tümü' || q.subject === modalSubjectFilter
                        )
                        .map((q) => (
                          <tr
                            key={q.questionNo}
                            className={q.status === 'wrong' ? 'bg-rose-50/40 dark:bg-rose-950/20' : ''}
                          >
                            <td className="py-3 px-4 font-bold text-slate-700 dark:text-slate-300">
                              #{q.questionNo}
                            </td>
                            <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                              {q.subject}
                            </td>
                            <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">
                              {q.topic}
                            </td>
                            <td className="py-3 px-4 text-center font-mono font-bold text-slate-800 dark:text-slate-200">
                              {q.studentAnswer}
                            </td>
                            <td className="py-3 px-4 text-center font-mono font-bold text-emerald-700 dark:text-emerald-400">
                              {q.correctAnswer}
                            </td>
                            <td className="py-3 px-4 text-right">
                              {q.status === 'correct' && (
                                <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                                  <CheckCircle2 className="w-4 h-4" /> Doğru
                                </span>
                              )}
                              {q.status === 'wrong' && (
                                <span className="inline-flex items-center gap-1 text-rose-600 font-bold">
                                  <XCircle className="w-4 h-4" /> Yanlış
                                </span>
                              )}
                              {q.status === 'empty' && (
                                <span className="inline-flex items-center gap-1 text-slate-400 font-semibold">
                                  <MinusCircle className="w-4 h-4" /> Boş
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-slate-500 dark:text-amber-500" />
                Yanlış yaptığın konuları otomatik olarak Konu Analizi sekmesinde görebilirsin.
              </span>
              <button
                onClick={() => setSelectedExamModal(null)}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-xl hover:bg-slate-800"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}