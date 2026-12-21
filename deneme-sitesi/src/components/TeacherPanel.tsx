import React, { useState, useMemo, useEffect } from 'react';
import {
  GraduationCap,
  LayoutDashboard,
  FileSpreadsheet,
  Megaphone,
  Users,
  UserCog,
  LogOut,
  Menu,
  X,
  Moon,
  Sun,
  Plus,
  Trash2,
  Upload,
  Send,
  Search,
  Calendar,
  CheckCircle2,
  TrendingUp,
  Award,
  Clock,
  FileCheck2,
  Settings,
  User,
  Lock,
  Save,
  Filter,
  Edit3,
  RefreshCw,
  Trophy,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import type { ExamResult, GuidanceRequest } from '../App';
import {
  studentService,
  profileService,
  appointmentService,
  examService,
  type StudentSummary,
  type ApiAppointment,
  type ExamSummaryItem,
  type LeaderboardItem,
} from '../services/api';

export type TeacherTab =
  | 'overview'
  | 'exams'
  | 'leaderboard'
  | 'announcements'
  | 'students'
  | 'student-info'
  | 'settings';

export type StudentAcademicStatus = 'İyi' | 'Takip Edilmeli' | 'Kritik' | 'Sınav Bekleniyor';

// Son TYT neti ile SQL Server'daki hedef neti kıyaslayarak genel durumu dinamik hesaplar
function getDynamicStudentStatus(
  lastNet: number,
  targetNet: number
): { status: StudentAcademicStatus; percentage: number } {
  if (!lastNet || lastNet <= 0) {
    return { status: 'Sınav Bekleniyor', percentage: 0 };
  }
  const safeTarget = targetNet > 0 ? targetNet : 95;
  const percentage = Math.round((lastNet / safeTarget) * 100);

  if (percentage >= 85) return { status: 'İyi', percentage };
  if (percentage >= 70) return { status: 'Takip Edilmeli', percentage };
  return { status: 'Kritik', percentage };
}

export interface PortalNotification {
  id: number;
  badge: 'SINAV' | 'ETÜT' | 'REHBERLİK' | 'GENEL';
  schedule: string;
  title: string;
  message: string;
  time: string;
  type: 'exam' | 'guidance' | 'announcement';
  targetTab: 'exams' | 'analysis' | 'guidance';
  read: boolean;
}

interface TeacherPanelProps {
  teacherName: string;
  teacherBranch: string;
  teacherEmail: string;
  teacherPhone?: string;
  teacherRoom?: string;
  onUpdateTeacher: (data: {
    fullName: string;
    branch: string;
    email: string;
    phone?: string;
    officeRoom?: string;
  }) => void;
  yksCountdown: {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    examLabel: string;
  };
  darkMode: boolean;
  setDarkMode: React.Dispatch<React.SetStateAction<boolean>>;
  onLogout: () => void;
  exams?: ExamResult[];
  onAddExam?: (newExam: ExamResult) => void;
  onExamUploaded?: () => void | Promise<void>;
  notifications: PortalNotification[];
  onPublishAnnouncement: (item: {
    badge: 'SINAV' | 'ETÜT' | 'REHBERLİK' | 'GENEL';
    schedule: string;
    title: string;
    message: string;
    targetTab: 'exams' | 'analysis' | 'guidance';
  }) => void | Promise<void>;
  onDeleteAnnouncement: (id: number) => void | Promise<void>;
  guidanceRequests?: GuidanceRequest[];
  onApproveGuidanceRequest?: (id: string) => void;
  onRejectGuidanceRequest?: (id: string) => void;
}

export default function TeacherPanel({
  teacherName,
  teacherBranch,
  teacherEmail,
  teacherPhone,
  teacherRoom,
  onUpdateTeacher,
  yksCountdown,
  darkMode,
  setDarkMode,
  onLogout,
  onExamUploaded,
  notifications,
  onPublishAnnouncement,
  onDeleteAnnouncement,
  guidanceRequests = [],
  onApproveGuidanceRequest,
  onRejectGuidanceRequest,
}: TeacherPanelProps) {
  const [activeTab, setActiveTab] = useState<TeacherTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Kurum Ortalaması Kartı TYT / AYT Seçimi & Veritabanı Sınav Verileri
  const [avgExamTab, setAvgExamTab] = useState<'TYT' | 'AYT'>('TYT');
  const [dbExams, setDbExams] = useState<ExamSummaryItem[]>([]);
  const [tytAverageNet, setTytAverageNet] = useState<number>(0);
  const [aytAverageNet, setAytAverageNet] = useState<number>(0);
  const [studentLatestNets, setStudentLatestNets] = useState<Record<number, number>>({});
  const [isUploadingOptical, setIsUploadingOptical] = useState(false);

  // Haftalık Kurum Sıralaması State'leri
  const [leaderboard, setLeaderboard] = useState<LeaderboardItem[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardTrackFilter, setLeaderboardTrackFilter] = useState<string>('Tümü');
  const [leaderboardSearch, setLeaderboardSearch] = useState('');

  // Sınav & Optik Dosya State'leri
  const [examTitle, setExamTitle] = useState('Kurum Geneli TYT Deneme #1');
  const [examPublisher, setExamPublisher] = useState('345 Yayınları');
  const [examType, setExamType] = useState<'TYT' | 'AYT'>('TYT');
  const [examDate, setExamDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [opticalFile, setOpticalFile] = useState<File | null>(null);
  const [answerKeyFile, setAnswerKeyFile] = useState<File | null>(null);

  // Duyuru Yayınlama State'leri
  const [annBadge, setAnnBadge] = useState<'GENEL' | 'SINAV'>('GENEL');
  const [annSchedule, setAnnSchedule] = useState('Cumartesi • 09:30');
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');

  // Rehberlik & Yeni Randevu Modal State'leri (SQL Server Bağlı)
  const [appointments, setAppointments] = useState<ApiAppointment[]>([]);
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [savingAppointment, setSavingAppointment] = useState(false);
  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState(false);
  const [modalClassFilter, setModalClassFilter] = useState<string>('Tümü');
  const [modalStudentSearch, setModalStudentSearch] = useState('');
  const [selectedStudentForApp, setSelectedStudentForApp] = useState<StudentSummary | null>(null);
  const [appDate, setAppDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [appTime, setAppTime] = useState('14:00');
  const [appTopic, setAppTopic] = useState('');

  // SQL Server Öğrenci Bilgileri Yönetimi State'leri
  const [dbStudents, setDbStudents] = useState<StudentSummary[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentClassFilter, setStudentClassFilter] = useState('Tümü');
  const [editingStudent, setEditingStudent] = useState<StudentSummary | null>(null);
  const [editForm, setEditForm] = useState({
    studentNumber: '',
    grade: '12. Sınıf',
    branchLetter: 'A',
    track: 'Sayısal',
  });
  const [savingStudent, setSavingStudent] = useState(false);

  // Öğretmen Profil & Ayarlar Form State'leri
  const [profileForm, setProfileForm] = useState({
    fullName: teacherName,
    branch: teacherBranch,
    email: teacherEmail,
    phone: teacherPhone || '',
    room: teacherRoom || '2. Kat Rehberlik & Zümre Odası',
  });
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);

  const pendingGuidanceCount = useMemo(
    () => guidanceRequests.filter((r) => r.status === 'Onay Bekliyor').length,
    [guidanceRequests]
  );

  useEffect(() => {
    setProfileForm((prev) => ({
      ...prev,
      fullName: teacherName,
      branch: teacherBranch,
      email: teacherEmail,
      phone: teacherPhone ?? prev.phone,
      room: teacherRoom || prev.room,
    }));
  }, [teacherName, teacherBranch, teacherEmail, teacherPhone, teacherRoom]);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4500);
  };

  // SQL Server'dan sınav özetlerini ve kurum ortalamalarını çek
  const fetchExamOverview = async () => {
    try {
      const [overview, latestNets] = await Promise.all([
        examService.getAll(),
        examService.getStudentLatestNets(),
      ]);
      setDbExams(overview.exams);
      setTytAverageNet(overview.tytAverageNet);
      setAytAverageNet(overview.aytAverageNet);
      setStudentLatestNets(latestNets);
    } catch {
      // İlk açılışta sessizce geç
    }
  };

  // SQL Server'dan haftalık kurum sıralamasını çek
  const fetchLeaderboard = async () => {
    setLeaderboardLoading(true);
    try {
      const list = await examService.getLeaderboard();
      setLeaderboard(list);
    } catch (err: any) {
      showToast(err.message || 'Kurum sıralaması sunucudan alınamadı.', 'error');
    } finally {
      setLeaderboardLoading(false);
    }
  };

  // SQL Server'dan kayıtlı öğrencileri çek
  const fetchStudents = async () => {
    setStudentsLoading(true);
    try {
      const list = await studentService.getAll();
      setDbStudents(list);
    } catch (err: any) {
      showToast(err.message || 'Öğrenci listesi sunucudan alınamadı.', 'error');
    } finally {
      setStudentsLoading(false);
    }
  };

  // SQL Server'dan rehberlik randevularını çek
  const fetchAppointments = async () => {
    setAppointmentsLoading(true);
    try {
      const list = await appointmentService.getAll();
      setAppointments(list);
    } catch (err: any) {
      showToast(err.message || 'Rehberlik randevuları sunucudan alınamadı.', 'error');
    } finally {
      setAppointmentsLoading(false);
    }
  };

  useEffect(() => {
    fetchExamOverview();
    fetchLeaderboard();
    fetchStudents();
    fetchAppointments();
  }, []);

  // Haftalık Kurum Sıralaması Filtreleme
  const filteredLeaderboard = useMemo(() => {
    return leaderboard.filter((item) => {
      const matchesTrack =
        leaderboardTrackFilter === 'Tümü' || item.track === leaderboardTrackFilter;
      const matchesSearch = item.fullName
        .toLowerCase()
        .includes(leaderboardSearch.toLowerCase().trim());
      return matchesTrack && matchesSearch;
    });
  }, [leaderboard, leaderboardTrackFilter, leaderboardSearch]);

  // Öğrenci Bilgileri tablosu için şube listesi ve filtreleme
  const availableClassrooms = useMemo(() => {
    const classes = Array.from(new Set(dbStudents.map((s) => s.classroom).filter(Boolean)));
    return ['Tümü', ...classes];
  }, [dbStudents]);

  const filteredDbStudents = useMemo(() => {
    return dbStudents.filter((st) => {
      const matchesClass = studentClassFilter === 'Tümü' || st.classroom === studentClassFilter;
      const query = studentSearch.toLowerCase().trim();
      const matchesQuery =
        !query ||
        st.fullName.toLowerCase().includes(query) ||
        st.studentNumber.toLowerCase().includes(query) ||
        st.email.toLowerCase().includes(query);
      return matchesClass && matchesQuery;
    });
  }, [dbStudents, studentClassFilter, studentSearch]);

  // Öğrenci düzenleme penceresini aç
  const openEditStudentModal = (student: StudentSummary) => {
    const parts = (student.classroom || '').split('-');
    const letter =
      parts.length > 1 && ['A', 'B', 'C', 'D', 'E'].includes(parts[1]) ? parts[1] : 'A';
    setEditingStudent(student);
    setEditForm({
      studentNumber: student.studentNumber,
      grade: student.grade || '12. Sınıf',
      branchLetter: letter,
      track: student.track || 'Sayısal',
    });
  };

  // Öğrenci numarası, sınıf, şube ve bölümünü SQL Server'da güncelle
  const handleUpdateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;

    if (!editForm.studentNumber.trim()) {
      showToast('Öğrenci numarası boş bırakılamaz.', 'error');
      return;
    }

    const gradePrefix = editForm.grade === 'Mezun' ? 'Mezun' : editForm.grade.split('.')[0];
    const formattedClassroom = `${gradePrefix}-${editForm.branchLetter}`;

    setSavingStudent(true);
    try {
      const updated = await studentService.updateAcademic(editingStudent.id, {
        studentNumber: editForm.studentNumber.trim(),
        classroom: formattedClassroom,
        grade: editForm.grade,
        track: editForm.track,
      });

      setDbStudents((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      setEditingStudent(null);
      showToast(
        `${updated.fullName} bilgileri güncellendi (${updated.classroom} • #${updated.studentNumber}).`
      );
    } catch (err: any) {
      showToast(err.message || 'Öğrenci bilgileri güncellenemedi.', 'error');
    } finally {
      setSavingStudent(false);
    }
  };

  // Sınıf & İsim Filtreli Öğrenci Listesi (Yeni Randevu Modalı İçin)
  const filteredClassroomStudents = useMemo(() => {
    return dbStudents.filter((st) => {
      const matchesClass = modalClassFilter === 'Tümü' || st.classroom === modalClassFilter;
      const query = modalStudentSearch.toLowerCase().trim();
      const matchesName =
        !query ||
        st.fullName.toLowerCase().includes(query) ||
        st.studentNumber.toLowerCase().includes(query);
      return matchesClass && matchesName;
    });
  }, [dbStudents, modalClassFilter, modalStudentSearch]);

  // Optik Sonuçlarını Gerçek Backend API'sine Yükleme ve Yayınlama
  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examTitle.trim() || !examPublisher.trim() || !examDate) {
      showToast('Lütfen Deneme Adı, Yayın Evi ve Sınav Tarihi alanlarını doldurun.', 'error');
      return;
    }
    if (!opticalFile) {
      showToast('Lütfen öğrencilerin optik okuyucu (.DAT / .TXT) dosyasını seçin.', 'error');
      return;
    }

    setIsUploadingOptical(true);
    try {
      const result = await examService.uploadOptical({
        title: examTitle.trim(),
        publisher: examPublisher.trim(),
        examType,
        examDate,
        opticalFile,
        answerKeyFile,
      });

      await Promise.all([fetchExamOverview(), fetchLeaderboard()]);
      if (onExamUploaded) {
        await onExamUploaded();
      }

      setOpticalFile(null);
      setAnswerKeyFile(null);

      const unmatchedText =
        result.unmatchedNumbers && result.unmatchedNumbers.length > 0
          ? ` (Eşleşmeyen no: ${result.unmatchedNumbers.join(', ')})`
          : '';

      showToast(
        `"${result.title}" değerlendirildi! ${result.processedStudents} öğrenci işlendi, Kurum Ort: ${result.averageNet} Net.${unmatchedText}`
      );
    } catch (err: any) {
      showToast(err.message || 'Optik dosya işlenirken bir hata oluştu.', 'error');
    } finally {
      setIsUploadingOptical(false);
    }
  };

  // Hatalı Yüklenen Sınavı Veritabanından Silme
  const handleDeleteExam = async (id: number, title: string) => {
    try {
      await examService.deleteExam(id);
      await Promise.all([fetchExamOverview(), fetchLeaderboard()]);
      if (onExamUploaded) {
        await onExamUploaded();
      }
      showToast(`"${title}" veritabanından silindi.`);
    } catch (err: any) {
      showToast(err.message || 'Sınav silinemedi.', 'error');
    }
  };

  // Duyuru Yayınlama (SQL Server Bağlı)
  const handleAnnouncementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMessage.trim()) {
      showToast('Lütfen duyuru başlığı ve açıklama metnini doldurun.', 'error');
      return;
    }

    try {
      await onPublishAnnouncement({
        badge: annBadge,
        schedule: annSchedule.trim() || 'Güncel',
        title: annTitle.trim(),
        message: annMessage.trim(),
        targetTab: annBadge === 'SINAV' ? 'exams' : 'analysis',
      });

      setAnnTitle('');
      setAnnMessage('');
      showToast('Duyuru SQL Server veritabanına kaydedildi ve yayınlandı.');
    } catch (err: any) {
      showToast(err.message || 'Duyuru yayınlanamadı.', 'error');
    }
  };

  // Yeni Rehberlik Randevusu Kaydetme (SQL Server Bağlı)
  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentForApp) {
      showToast('Lütfen listeden bir öğrenci seçin.', 'error');
      return;
    }
    if (!appDate || !appTime || !appTopic.trim()) {
      showToast('Lütfen tarih, saat ve görüşme konusunu eksiksiz girin.', 'error');
      return;
    }

    setSavingAppointment(true);
    try {
      const created = await appointmentService.create({
        studentId: selectedStudentForApp.id,
        date: appDate,
        time: appTime,
        topic: appTopic.trim(),
      });

      setAppointments((prev) => [created, ...prev]);

      await onPublishAnnouncement({
        badge: 'REHBERLİK',
        schedule: `${appDate} • ${appTime}`,
        title: `${selectedStudentForApp.fullName} - Rehberlik Görüşmesi`,
        message: `${teacherName} tarafından "${appTopic.trim()}" konulu birebir görüşme planlandı.`,
        targetTab: 'guidance',
      });

      setIsAppointmentModalOpen(false);
      setSelectedStudentForApp(null);
      setAppTopic('');
      showToast(`${created.studentName} için ${appDate} ${appTime} tarihine randevu kaydedildi.`);
    } catch (err: any) {
      showToast(err.message || 'Randevu kaydedilemedi.', 'error');
    } finally {
      setSavingAppointment(false);
    }
  };

  // Öğrenciden Gelen Randevu Talebini Onaylama
  const handleApproveStudentRequest = async (req: GuidanceRequest) => {
    onApproveGuidanceRequest?.(req.id);

    const matchedStudent =
      dbStudents.find((s) => s.studentNumber === req.studentNumber) ||
      dbStudents.find((s) => String(s.id) === String(req.studentId));

    if (matchedStudent) {
      try {
        const todayStr = new Date().toISOString().split('T')[0];
        const timeMatch = req.preferredSchedule.match(/\b([01]?\d|2[0-3]):[0-5]\d\b/);
        const parsedTime = timeMatch ? timeMatch[0].padStart(5, '0') : '15:00';

        const created = await appointmentService.create({
          studentId: matchedStudent.id,
          date: todayStr,
          time: parsedTime,
          topic: `${req.topic} (${req.preferredSchedule})`,
        });
        setAppointments((prev) => [created, ...prev]);
      } catch {
        // Backend çevrimdışıysa yerel onay durumu korunur
      }
    }
  };

  // Rehberlik Randevusu Silme (SQL Server Bağlı)
  const handleDeleteAppointment = async (id: number) => {
    try {
      await appointmentService.remove(id);
      setAppointments((prev) => prev.filter((item) => item.id !== id));
      showToast('Rehberlik randevusu silindi.');
    } catch (err: any) {
      showToast(err.message || 'Randevu silinemedi.', 'error');
    }
  };

  // Profil Güncelleme (SQL Server Bağlı)
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileForm.fullName.trim() || !profileForm.email.trim()) {
      showToast('Ad Soyad ve E-posta alanları boş bırakılamaz.', 'error');
      return;
    }

    setSavingProfile(true);
    try {
      const updated = await profileService.updateProfile({
        fullName: profileForm.fullName.trim(),
        email: profileForm.email.trim(),
        phone: profileForm.phone.trim(),
        branch: profileForm.branch.trim() || 'Kurum Öğretmeni',
        officeRoom: profileForm.room.trim(),
      });

      onUpdateTeacher({
        fullName: updated.fullName,
        branch: updated.branch || 'Kurum Öğretmeni',
        email: updated.email,
        phone: updated.phone,
        officeRoom: updated.officeRoom,
      });

      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2500);
      showToast('Öğretmen profil bilgileriniz veritabanına kaydedildi.');
    } catch (err: any) {
      showToast(err.message || 'Profil güncellenemedi.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  // Şifre Güncelleme (SQL Server Bağlı)
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordForm.current || passwordForm.next.length < 6) {
      showToast('Mevcut şifrenizi girin; yeni şifreniz en az 6 karakter olmalıdır.', 'error');
      return;
    }
    if (passwordForm.next !== passwordForm.confirm) {
      showToast('Yeni şifreler birbiriyle eşleşmiyor.', 'error');
      return;
    }

    setSavingPassword(true);
    try {
      await profileService.changePassword(passwordForm.current, passwordForm.next);
      setPasswordForm({ current: '', next: '', confirm: '' });
      setPasswordSaved(true);
      setTimeout(() => setPasswordSaved(false), 2500);
      showToast('Hesap şifreniz başarıyla değiştirildi.');
    } catch (err: any) {
      showToast(err.message || 'Şifre güncellenemedi.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const navItems: { id: TeacherTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: 'Kurum Özeti', icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'exams', label: 'Optik & Sonuç Yükle', icon: <FileSpreadsheet className="w-5 h-5" /> },
    { id: 'leaderboard', label: 'Haftalık Kurum Sıralaması', icon: <Trophy className="w-5 h-5" /> },
    { id: 'announcements', label: 'Duyuru Yönetimi', icon: <Megaphone className="w-5 h-5" /> },
    {
      id: 'students',
      label: 'Rehberlik',
      icon: <Users className="w-5 h-5" />,
      badge: pendingGuidanceCount,
    },
    { id: 'student-info', label: 'Öğrenci Bilgileri', icon: <UserCog className="w-5 h-5" /> },
    { id: 'settings', label: 'Profil & Ayarlar', icon: <Settings className="w-5 h-5" /> },
  ];

  const tytExamCount = dbExams.filter((e) => e.examType === 'TYT').length;
  const aytExamCount = dbExams.filter((e) => e.examType === 'AYT').length;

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
          {/* Kurum Başlığı */}
          <div className="h-16 px-6 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-sm">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <span className="font-bold text-slate-900 dark:text-slate-100 text-base block leading-none">
                  Hedef Akademi
                </span>
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  Öğretmen & Yönetim
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden text-slate-400 hover:text-slate-600"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Öğretmen Özet Kartı */}
          <div className="p-4 m-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/60 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold flex items-center justify-center text-sm shrink-0">
                {teacherName
                  .split(' ')
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  {teacherName}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {teacherBranch}
                </p>
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-[11px]">
              <span className="text-slate-500 dark:text-slate-400">Yetki Düzeyi:</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-semibold">
                Kurum Yöneticisi
              </span>
            </div>
          </div>

          {/* Menü Linkleri */}
          <nav className="px-3 space-y-1">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className={isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
                      {item.icon}
                    </span>
                    {item.label}
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-white">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Çıkış Butonu */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
          >
            <LogOut className="w-4 h-4" />
            Çıkış Yap
          </button>
        </div>
      </aside>

      {/* Sağ Ana İçerik */}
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

          {/* Masaüstü Canlı YKS Geri Sayım */}
          <div className="hidden md:flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shrink-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              {yksCountdown.examLabel}&apos;ye Kalan:
            </span>
            <div className="flex items-center gap-1.5 font-mono text-xs font-extrabold text-slate-800 dark:text-slate-100">
              <span>{yksCountdown.days}g</span>
              <span className="text-slate-400">:</span>
              <span>{String(yksCountdown.hours).padStart(2, '0')}sa</span>
              <span className="text-slate-400">:</span>
              <span>{String(yksCountdown.minutes).padStart(2, '0')}dk</span>
              <span className="text-slate-400">:</span>
              <span className="text-emerald-600 dark:text-emerald-400">
                {String(yksCountdown.seconds).padStart(2, '0')}sn
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-900/60">
              Kurum Yönetimi
            </span>

            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-400 transition"
              title={darkMode ? 'Aydınlık Tema' : 'Karanlık Tema'}
            >
              {darkMode ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>
        </header>

        {/* Mobil Görünüm İçin Canlı YKS Geri Sayım Şeridi */}
        <div className="md:hidden px-4 py-2 bg-emerald-50/80 dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            {yksCountdown.examLabel}&apos;ye Kalan
          </span>
          <div className="flex items-center gap-1.5 font-mono text-xs font-extrabold text-slate-800 dark:text-slate-100">
            <span>{yksCountdown.days}g</span>
            <span className="text-slate-400">:</span>
            <span>{String(yksCountdown.hours).padStart(2, '0')}sa</span>
            <span className="text-slate-400">:</span>
            <span>{String(yksCountdown.minutes).padStart(2, '0')}dk</span>
            <span className="text-slate-400">:</span>
            <span className="text-emerald-600 dark:text-emerald-400">
              {String(yksCountdown.seconds).padStart(2, '0')}sn
            </span>
          </div>
        </div>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* Sağ Alt Köşe Yüzen Bildirim (Floating Toast) */}
          {feedback && (
            <div
              className={`fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100%-2.5rem)] p-4 rounded-2xl border shadow-xl text-xs font-semibold flex items-center justify-between gap-3 transition-all ${
                feedback.type === 'success'
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : 'bg-rose-600 border-rose-500 text-white'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{feedback.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="p-1 rounded-lg hover:bg-white/20 transition shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* ==========================================
              1. KURUM ÖZETİ (OVERVIEW)
             ========================================== */}
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <span>KAYITLI ÖĞRENCİ SAYISI</span>
                    <Users className="w-4 h-4 text-indigo-500" />
                  </div>
                  <div className="mt-3 text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                    {dbStudents.length}
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    11, 12. Sınıf ve Mezun grupları
                  </p>
                </div>

                {/* Tek Kartta TYT / AYT Seçilebilir Kurum Ortalaması */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      KURUM {avgExamTab} ORTALAMASI
                    </span>
                    <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                      {(['TYT', 'AYT'] as const).map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setAvgExamTab(type)}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold transition ${
                            avgExamTab === type
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
                      {avgExamTab === 'TYT'
                        ? tytAverageNet.toFixed(2)
                        : aytAverageNet.toFixed(2)}
                    </span>
                    <span className="text-xs text-slate-400">
                      / {avgExamTab === 'TYT' ? '120 Net' : '80 Net'}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                    {avgExamTab === 'TYT'
                      ? `${tytExamCount} TYT sınavı veritabanı ortalaması`
                      : `${aytExamCount} AYT sınavı veritabanı ortalaması`}
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <span>YÜKLENEN DENEME</span>
                    <Award className="w-4 h-4 text-amber-500" />
                  </div>
                  <div className="mt-3 text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                    {dbExams.length}
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 truncate">
                    {dbExams[0] ? `Son: ${dbExams[0].title}` : 'Henüz deneme yüklenmedi'}
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <span>PLANLI REHBERLİK</span>
                    <Calendar className="w-4 h-4 text-rose-500" />
                  </div>
                  <div className="mt-3 text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                    {appointments.length}
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {pendingGuidanceCount > 0
                      ? `${pendingGuidanceCount} yeni öğrenci talebi bekliyor`
                      : 'Aktif birebir öğrenci görüşmesi'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Son Yayınlanan Denemeler
                  </h2>
                  <div className="space-y-2.5">
                    {dbExams.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4 text-center">
                        Henüz veritabanına yüklenmiş deneme sınavı bulunmuyor.
                      </p>
                    ) : (
                      dbExams.slice(0, 4).map((ex) => (
                        <div
                          key={ex.id}
                          className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                              {ex.title}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {ex.publisher} • {ex.date} • Ort: {ex.averageNet} Net ({ex.totalParticipants} Öğrenci)
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 shrink-0">
                            {ex.examType}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Yaklaşan Rehberlik Görüşmeleri
                  </h2>
                  <div className="space-y-2.5">
                    {appointments.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4 text-center">
                        Planlanmış rehberlik görüşmesi bulunmuyor.
                      </p>
                    ) : (
                      appointments.slice(0, 4).map((app) => (
                        <div
                          key={app.id}
                          className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                              {app.studentName}{' '}
                              <span className="text-[11px] font-normal text-slate-400">
                                ({app.classroom})
                              </span>
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {app.topic}
                            </p>
                          </div>
                          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 shrink-0">
                            <Clock className="w-3.5 h-3.5" /> {app.date} • {app.time}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ==========================================
              2. OPTİK & SONUÇ YÜKLE
             ========================================== */}
          {activeTab === 'exams' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              <form
                onSubmit={handleCreateExam}
                className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-5"
              >
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Optik Okuyucu Sonuç Dosyası Yükle
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Öğrenci optik dosyasını yükleyin; kitapçık türleri (A/B) ve ders netleri sunucu tarafında otomatik ayrıştırılır.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Deneme Adı *
                    </label>
                    <input
                      type="text"
                      value={examTitle}
                      onChange={(e) => setExamTitle(e.target.value)}
                      placeholder="Örn: Kurum Geneli TYT Deneme #1"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Yayın Evi *
                    </label>
                    <input
                      type="text"
                      value={examPublisher}
                      onChange={(e) => setExamPublisher(e.target.value)}
                      placeholder="Örn: 345 Yayınları"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Sınav Türü *
                    </label>
                    <select
                      value={examType}
                      onChange={(e) => setExamType(e.target.value as 'TYT' | 'AYT')}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    >
                      <option value="TYT">TYT (120 Soru)</option>
                      <option value="AYT">AYT Sayısal (80 Soru)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Sınav Tarihi *
                    </label>
                    <input
                      type="date"
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      1. Öğrenci Optik Dosyası (.DAT / .TXT) *
                    </label>
                    <label
                      className={`flex flex-col items-center justify-center p-5 rounded-2xl border-2 border-dashed transition cursor-pointer text-center min-h-36 ${
                        opticalFile
                          ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/30'
                          : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 hover:border-emerald-500'
                      }`}
                    >
                      <Upload className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mb-2" />
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 break-all">
                        {opticalFile ? opticalFile.name : 'Optik dosyasını seçin'}
                      </span>
                      <span className="text-[11px] text-slate-400 mt-1">
                        {opticalFile
                          ? `${Math.max(1, Math.round(opticalFile.size / 1024))} KB • Yüklendi`
                          : 'Öğrenci no, kitapçık ve şık dizilimleri'}
                      </span>
                      <input
                        type="file"
                        accept=".dat,.txt,.csv"
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          setOpticalFile(file);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        2. Cevap Anahtarı <span className="text-slate-400 font-normal">(Opsiyonel)</span>
                      </label>
                      {answerKeyFile && (
                        <button
                          type="button"
                          onClick={() => setAnswerKeyFile(null)}
                          className="text-[11px] font-semibold text-rose-600 hover:underline"
                        >
                          Temizle
                        </button>
                      )}
                    </div>
                    <label
                      className={`flex flex-col items-center justify-center p-5 rounded-2xl border-2 border-dashed transition cursor-pointer text-center min-h-36 ${
                        answerKeyFile
                          ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/30'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40 hover:border-indigo-400'
                      }`}
                    >
                      <FileCheck2 className="w-6 h-6 text-indigo-600 dark:text-indigo-400 mb-2" />
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 break-all">
                        {answerKeyFile ? answerKeyFile.name : 'Ayrı cevap anahtarı yükle'}
                      </span>
                      <span className="text-[11px] text-slate-400 mt-1">
                        {answerKeyFile
                          ? `${Math.max(1, Math.round(answerKeyFile.size / 1024))} KB • Harici anahtar`
                          : 'Optik dosya içinde anahtar varsa boş bırakın'}
                      </span>
                      <input
                        type="file"
                        accept=".txt,.dat,.csv"
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          setAnswerKeyFile(file);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isUploadingOptical}
                  className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold rounded-xl text-xs transition flex items-center justify-center gap-2 shadow-xs"
                >
                  <FileCheck2 className="w-4 h-4" />
                  {isUploadingOptical
                    ? 'Optik Dosya Değerlendiriliyor...'
                    : 'Optik Dosyasını İşle ve Sonuçları Yayınla'}
                </button>
              </form>

              <div className="space-y-6">
                {/* Sunucu Yükleme Özeti */}
                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Sunucu Yükleme Özeti
                  </h3>
                  {opticalFile ? (
                    <div className="space-y-3">
                      <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900/60">
                        <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 block break-all">
                          {opticalFile.name}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 block">
                          Optik veri dosyası gönderime hazır.
                        </span>
                      </div>

                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                          <span className="text-slate-500">Sınav Türü:</span>
                          <span className="font-bold">{examType}</span>
                        </div>
                        <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                          <span className="text-slate-500">Kitapçık Türü:</span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            Otomatik (A / B)
                          </span>
                        </div>
                        <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                          <span className="text-slate-500">Cevap Anahtarı:</span>
                          <span className="font-bold text-indigo-600 dark:text-indigo-400">
                            {answerKeyFile ? 'Harici Dosyadan' : 'Ana Optik İçinden'}
                          </span>
                        </div>
                        <div className="flex justify-between py-1.5">
                          <span className="text-slate-500">Sınav Tarihi:</span>
                          <span className="font-bold">{examDate}</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 text-center text-xs text-slate-400">
                      Sol taraftan öğrenci optik dosyasını seçtiğinizde sunucuya gönderilecek paket özeti burada görünür.
                    </div>
                  )}
                </div>

                {/* Veritabanındaki Denemeler Listesi */}
                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Yüklü Denemeler ({dbExams.length})
                    </h3>
                  </div>

                  {dbExams.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-4">
                      Henüz yüklenmiş deneme bulunmuyor.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
                      {dbExams.map((ex) => (
                        <div
                          key={ex.id}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                              {ex.title}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {ex.examType} • {ex.totalParticipants} Öğrenci • Ort: {ex.averageNet}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteExam(ex.id, ex.title)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition shrink-0"
                            title="Sınavı Veritabanından Sil"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==========================================
              3. HAFTALIK KURUM SIRALAMASI
             ========================================== */}
          {activeTab === 'leaderboard' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  {['Tümü', 'Sayısal', 'Eşit Ağırlık', 'Sözel', 'Dil'].map((track) => (
                    <button
                      key={track}
                      type="button"
                      onClick={() => setLeaderboardTrackFilter(track)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                        leaderboardTrackFilter === track
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {track}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto">
                  <div className="relative flex-1 md:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={leaderboardSearch}
                      onChange={(e) => setLeaderboardSearch(e.target.value)}
                      placeholder="Öğrenci adı ara..."
                      className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={fetchLeaderboard}
                    disabled={leaderboardLoading}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition shrink-0"
                    title="Sıralamayı Yenile"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${leaderboardLoading ? 'animate-spin' : ''}`} />
                    Yenile
                  </button>
                </div>
              </div>

              {leaderboard.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {leaderboard.slice(0, 3).map((topStudent, index) => {
                    const badgeColors = [
                      'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
                      'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700',
                      'bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800',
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
                          <p className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
                            {topStudent.totalNet} Net • {topStudent.score} Puan
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
                {leaderboardLoading ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    Haftalık kurum sıralaması yükleniyor...
                  </div>
                ) : filteredLeaderboard.length === 0 ? (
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
                          <th className="py-3.5 px-4 text-center">Türkçe</th>
                          <th className="py-3.5 px-4 text-center">Mat</th>
                          <th className="py-3.5 px-4 text-center">Fen</th>
                          <th className="py-3.5 px-4 text-center">Sosyal</th>
                          <th className="py-3.5 px-4 text-right">Toplam Net</th>
                          <th className="py-3.5 px-4 text-right">Puan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                        {filteredLeaderboard.map((row) => {
                          const diff = row.previousRank - row.rank;
                          return (
                            <tr
                              key={row.id}
                              className="hover:bg-slate-50 dark:hover:bg-slate-950/80 transition"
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
                                <span className="text-slate-900 dark:text-slate-100 font-bold">
                                  {row.fullName}
                                </span>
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
                              <td className="py-3.5 px-4 text-right font-extrabold text-emerald-600 dark:text-emerald-400">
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
              4. DUYURU YÖNETİMİ
             ========================================== */}
          {activeTab === 'announcements' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              <form
                onSubmit={handleAnnouncementSubmit}
                className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4 h-fit"
              >
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Yeni Duyuru Yayınla
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Genel kurum duyurularını ve sınav tarihlerini öğrencilerle paylaşın.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Duyuru Türü
                    </label>
                    <select
                      value={annBadge}
                      onChange={(e) => setAnnBadge(e.target.value as 'GENEL' | 'SINAV')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                    >
                      <option value="GENEL">Genel Duyuru</option>
                      <option value="SINAV">Sınav Tarihi</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Tarih / Saat Bilgisi
                    </label>
                    <input
                      type="text"
                      value={annSchedule}
                      onChange={(e) => setAnnSchedule(e.target.value)}
                      placeholder="Cumartesi • 09:30"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Duyuru Başlığı *
                  </label>
                  <input
                    type="text"
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Örn: Aralık Ayı Türkiye Geneli TYT-AYT Takvimi"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Duyuru İçeriği *
                  </label>
                  <textarea
                    rows={4}
                    value={annMessage}
                    onChange={(e) => setAnnMessage(e.target.value)}
                    placeholder="Öğrencilere iletilecek duyuru metnini yazın..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs resize-y max-h-60"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-xs transition flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  Duyuruyu Yayınla
                </button>
              </form>

              <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Yayındaki Duyurular ({notifications.length})
                </h2>
                <div className="space-y-3">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-6">
                      Yayında olan duyuru bulunmuyor.
                    </p>
                  ) : (
                    notifications.map((item) => (
                      <div
                        key={item.id}
                        className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                              {item.badge}
                            </span>
                            <span className="text-[11px] text-slate-400">{item.schedule}</span>
                          </div>
                          <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {item.title}
                          </h3>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                            {item.message}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteAnnouncement(item.id)}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition shrink-0"
                          title="Duyuruyu Kaldır"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==========================================
              5. REHBERLİK YÖNETİMİ & GELEN TALEPLER
             ========================================== */}
          {activeTab === 'students' && (
            <div className="space-y-6">
              {/* Planlanmış Rehberlik Randevuları & Öğrenci Durumları */}
              <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Planlanmış Rehberlik Randevuları & Öğrenci Durumları
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Randevu verilen öğrencilerin akademik durumlarını takip edin veya yeni görüşme oluşturun.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        fetchAppointments();
                        fetchExamOverview();
                      }}
                      disabled={appointmentsLoading}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${appointmentsLoading ? 'animate-spin' : ''}`} />
                      Yenile
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStudentForApp(null);
                        setModalClassFilter('Tümü');
                        setModalStudentSearch('');
                        setIsAppointmentModalOpen(true);
                      }}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs"
                    >
                      <Plus className="w-4 h-4" />
                      Yeni Randevu
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-bold text-slate-500 uppercase">
                        <th className="py-3 px-4">Öğrenci / Sınıf</th>
                        <th className="py-3 px-4">Son TYT Neti</th>
                        <th className="py-3 px-4">Genel Durum</th>
                        <th className="py-3 px-4">Randevu Tarih & Saat</th>
                        <th className="py-3 px-4">Görüşme Konusu</th>
                        <th className="py-3 px-4 text-right">İşlem</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {appointmentsLoading ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400">
                            Rehberlik randevuları yükleniyor...
                          </td>
                        </tr>
                      ) : appointments.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400">
                            Henüz randevu eklenmedi. Sağ üstteki &quot;Yeni Randevu&quot; butonundan SQL&apos;deki bir öğrenciyi seçebilirsiniz.
                          </td>
                        </tr>
                      ) : (
                        appointments.map((app) => {
                          const liveStudent = dbStudents.find((s) => s.studentNumber === app.studentNo);
                          const effectiveTarget = liveStudent
                            ? Number(liveStudent.targetNet) || app.targetNet
                            : app.targetNet;
                          const effectiveClass = liveStudent ? liveStudent.classroom : app.classroom;
                          const lastNetValue =
                            studentLatestNets[app.studentId] ??
                            (liveStudent ? studentLatestNets[liveStudent.id] ?? 0 : 0);
                          const { status, percentage } = getDynamicStudentStatus(
                            lastNetValue,
                            effectiveTarget
                          );

                          return (
                            <tr
                              key={app.id}
                              className="hover:bg-slate-50/70 dark:hover:bg-slate-950/60"
                            >
                              <td className="py-3.5 px-4">
                                <span className="font-bold text-slate-900 dark:text-slate-100 block">
                                  {app.studentName}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  #{app.studentNo} • {effectiveClass}
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                <span className="font-extrabold text-indigo-600 dark:text-indigo-400 block">
                                  {lastNetValue > 0 ? `${lastNetValue} Net` : 'Sınav Yok'}
                                </span>
                                <span className="text-[10px] text-slate-400">
                                  Hedef: {effectiveTarget} Net
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                    status === 'Kritik'
                                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                                      : status === 'Takip Edilmeli'
                                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                                      : status === 'İyi'
                                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                  }`}
                                >
                                  {status}
                                </span>
                                {lastNetValue > 0 && (
                                  <span className="block text-[10px] text-slate-400 mt-0.5">
                                    Hedefin %{percentage}&apos;i
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 font-semibold text-slate-700 dark:text-slate-300">
                                {app.date} • {app.time}
                              </td>
                              <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400 max-w-xs">
                                {app.topic}
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAppointment(app.id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition"
                                  title="Randevuyu Sil"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Gelen Öğrenci Rehberlik Randevu Talepleri */}
              <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Gelen Rehberlik Randevu Talepleri
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Öğrencilerin birebir görüşme ve koçluk taleplerini buradan onaylayabilir veya reddedebilirsiniz.
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 shrink-0">
                    {pendingGuidanceCount} Bekleyen
                  </span>
                </div>

                {guidanceRequests.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">
                    Henüz öğrenci tarafından oluşturulmuş bir randevu talebi bulunmuyor.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {guidanceRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                              {req.studentName}
                            </span>
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                              {req.classroom} • #{req.studentNumber}
                            </span>
                            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                              {req.preferredSchedule}
                            </span>
                          </div>

                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            Konu: {req.topic}
                          </p>

                          {req.note && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Öğrenci Notu: {req.note}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {req.status === 'Onay Bekliyor' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleApproveStudentRequest(req)}
                                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                              >
                                Onayla
                              </button>
                              <button
                                type="button"
                                onClick={() => onRejectGuidanceRequest?.(req.id)}
                                className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 text-xs font-semibold transition"
                              >
                                Reddet
                              </button>
                            </>
                          ) : (
                            <span
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                                req.status === 'Onaylandı'
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                                  : 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                              }`}
                            >
                              {req.status}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==========================================
              6. ÖĞRENCİ BİLGİLERİ YÖNETİMİ (SQL SERVER)
             ========================================== */}
          {activeTab === 'student-info' && (
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Kayıtlı Öğrenci Bilgileri & Şube Yönetimi
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Öğrencilerin sınıf düzeylerini, şubelerini, numaralarını ve alan bilgilerini güncelleyebilirsiniz.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={fetchStudents}
                  disabled={studentsLoading}
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${studentsLoading ? 'animate-spin' : ''}`} />
                  Listeyi Yenile
                </button>
              </div>

              {/* Şube Filtresi ve İsim/No Arama */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  {availableClassrooms.map((cls) => (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => setStudentClassFilter(cls)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                        studentClassFilter === cls
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {cls}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Ad, soyad veya numara ara..."
                    className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Öğrenci Listesi Tablosu */}
              <div className="overflow-x-auto border border-slate-200/80 dark:border-slate-800 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-bold text-slate-500 uppercase">
                      <th className="py-3 px-4">Öğrenci No</th>
                      <th className="py-3 px-4">Ad Soyad</th>
                      <th className="py-3 px-4">Sınıf Düzeyi</th>
                      <th className="py-3 px-4">Şube</th>
                      <th className="py-3 px-4">Bölüm / Alan</th>
                      <th className="py-3 px-4 text-right">İşlem</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {studentsLoading ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          Öğrenci kayıtları yükleniyor...
                        </td>
                      </tr>
                    ) : filteredDbStudents.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          Arama kriterine uygun öğrenci kaydı bulunamadı.
                        </td>
                      </tr>
                    ) : (
                      filteredDbStudents.map((st) => (
                        <tr
                          key={st.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-950/60 transition"
                        >
                          <td className="py-3.5 px-4 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                            #{st.studentNumber}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-slate-900 dark:text-slate-100 block">
                              {st.fullName}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-medium text-slate-700 dark:text-slate-300">
                            {st.grade}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900">
                              {st.classroom}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400 font-medium">
                            {st.track}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => openEditStudentModal(st)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-600 text-slate-700 dark:text-slate-200 hover:text-white font-semibold transition"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Düzenle
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==========================================
              7. ÖĞRETMEN PROFİL & AYARLAR (SQL SERVER)
             ========================================== */}
          {activeTab === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form
                onSubmit={handleSaveProfile}
                className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-5"
              >
                <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Öğretmen & Yönetici Bilgileri
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Rehberlik randevuları ve duyurularda görünecek kurum bilgilerinizi güncelleyin.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Ad Soyad *
                    </label>
                    <input
                      type="text"
                      value={profileForm.fullName}
                      onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Branş / Görev
                    </label>
                    <input
                      type="text"
                      value={profileForm.branch}
                      onChange={(e) => setProfileForm({ ...profileForm, branch: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Kurum E-posta Adresi *
                    </label>
                    <input
                      type="text"
                      inputMode="email"
                      value={profileForm.email}
                      onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Telefon Numarası
                    </label>
                    <input
                      type="tel"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                      placeholder="0532 000 00 00"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Görüşme Odası / Kat Bilgisi
                  </label>
                  <input
                    type="text"
                    value={profileForm.room}
                    onChange={(e) => setProfileForm({ ...profileForm, room: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className={`px-5 py-2.5 text-white font-semibold rounded-xl text-xs transition flex items-center gap-2 disabled:opacity-60 ${
                      profileSaved
                        ? 'bg-teal-600 shadow-sm'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    {profileSaved ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Kaydedildi
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        {savingProfile ? 'Kaydediliyor...' : 'Bilgileri Güncelle'}
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Şifre Değiştirme Kartı */}
              <form
                onSubmit={handleUpdatePassword}
                className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4 h-fit"
              >
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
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
                    onChange={(e) => setPasswordForm({ ...passwordForm, current: e.target.value })}
                    placeholder="••••••••"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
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
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Yeni Şifre (Tekrar)
                  </label>
                  <input
                    type="password"
                    value={passwordForm.confirm}
                    onChange={(e) => setPasswordForm({ ...passwordForm, confirm: e.target.value })}
                    placeholder="••••••••"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingPassword}
                  className={`w-full py-2.5 px-4 text-white font-semibold rounded-xl text-xs transition flex items-center justify-center gap-2 disabled:opacity-60 ${
                    passwordSaved
                      ? 'bg-emerald-600'
                      : 'bg-slate-900 dark:bg-slate-800 hover:bg-slate-800'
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
          )}
        </main>
      </div>

      {/* ==========================================
          ÖĞRENCİ BİLGİLERİ DÜZENLEME MODALI
         ========================================== */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Öğrenci Bilgilerini Düzenle
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {editingStudent.fullName} ({editingStudent.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateStudent} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Öğrenci Numarası (Optik Kodu) *
                </label>
                <input
                  type="text"
                  value={editForm.studentNumber}
                  onChange={(e) =>
                    setEditForm({ ...editForm, studentNumber: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Sınıf Düzeyi *
                  </label>
                  <select
                    value={editForm.grade}
                    onChange={(e) => setEditForm({ ...editForm, grade: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-emerald-500"
                  >
                    <option value="11. Sınıf">11. Sınıf</option>
                    <option value="12. Sınıf">12. Sınıf</option>
                    <option value="Mezun">Mezun</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Şube *
                  </label>
                  <select
                    value={editForm.branchLetter}
                    onChange={(e) =>
                      setEditForm({ ...editForm, branchLetter: e.target.value })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-emerald-500"
                  >
                    <option value="A">A Şubesi</option>
                    <option value="B">B Şubesi</option>
                    <option value="C">C Şubesi</option>
                    <option value="D">D Şubesi</option>
                    <option value="E">E Şubesi</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Bölüm / Alan *
                </label>
                <select
                  value={editForm.track}
                  onChange={(e) => setEditForm({ ...editForm, track: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-emerald-500"
                >
                  <option value="Sayısal">Sayısal</option>
                  <option value="Eşit Ağırlık">Eşit Ağırlık</option>
                  <option value="Sözel">Sözel</option>
                  <option value="Dil">Dil</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={savingStudent}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold transition flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingStudent ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          YENİ REHBERLİK RANDEVUSU MODALI
         ========================================== */}
      {isAppointmentModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Yeni Rehberlik Randevusu Oluştur
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  İsimle arayın veya sınıf seçerek SQL&apos;deki öğrenciyi belirleyin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAppointmentModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAppointment} className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1">
                    <Filter className="w-3.5 h-3.5 text-emerald-600" /> Şube Seçin
                  </label>
                  <select
                    value={modalClassFilter}
                    onChange={(e) => setModalClassFilter(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                  >
                    {availableClassrooms.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls === 'Tümü' ? 'Tüm Şubeler' : `${cls} Şubesi`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Öğrenci Adı veya No Ara
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={modalStudentSearch}
                      onChange={(e) => setModalStudentSearch(e.target.value)}
                      placeholder="İsim veya numara yazın..."
                      className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    />
                  </div>
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">
                  Öğrenci Seçin ({filteredClassroomStudents.length} öğrenci listeleniyor)
                </span>
                <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                  {filteredClassroomStudents.length === 0 ? (
                    <p className="p-4 text-center text-xs text-slate-400">
                      Arama kriterine uygun öğrenci bulunamadı.
                    </p>
                  ) : (
                    filteredClassroomStudents.map((st) => {
                      const isSelected = selectedStudentForApp?.id === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setSelectedStudentForApp(st)}
                          className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between transition ${
                            isSelected
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 font-bold text-emerald-800 dark:text-emerald-200'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <div>
                            <span>{st.fullName}</span>
                            <span className="text-[11px] text-slate-400 ml-2">
                              ({st.classroom} • #{st.studentNumber})
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                            Hedef: {Number(st.targetNet) || 95} Net
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Görüşme Tarihi *
                  </label>
                  <input
                    type="date"
                    value={appDate}
                    onChange={(e) => setAppDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Görüşme Saati *
                  </label>
                  <input
                    type="time"
                    value={appTime}
                    onChange={(e) => setAppTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Rehberlik Görüşme Konusu *
                </label>
                <textarea
                  rows={2}
                  value={appTopic}
                  onChange={(e) => setAppTopic(e.target.value)}
                  placeholder="Örn: Haftalık TYT-AYT net analizi ve eksik konuların planlanması"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAppointmentModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={savingAppointment}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold transition"
                >
                  {savingAppointment ? 'Kaydediliyor...' : 'Randevuyu Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}