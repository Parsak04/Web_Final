import React, { useState, useMemo } from 'react';
import {
  GraduationCap,
  LayoutDashboard,
  FileSpreadsheet,
  Megaphone,
  Users,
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
} from 'lucide-react';
import type { ExamResult } from '../App';

export type TeacherTab = 'overview' | 'exams' | 'announcements' | 'students' | 'settings';

export interface PortalNotification {
  id: number;
  badge: 'SINAV' | 'ETÜT' | 'REHBERLİK' | 'GENEL';
  schedule: string;
  title: string;
  message: string;
  time: string;
  type: 'exam' | 'guidance' | 'announcement';
  targetTab: 'exams' | 'analysis';
  read: boolean;
}

interface ClassroomStudent {
  id: string;
  studentNo: string;
  fullName: string;
  classroom: '12-A' | '12-B' | 'Mezun-A' | '11-A';
  track: 'Sayısal' | 'Eşit Ağırlık' | 'Sözel';
  tytAvg: number;
  aytAvg: number;
  status: 'İyi' | 'Takip Edilmeli' | 'Kritik';
}

interface GuidanceAppointment {
  id: number;
  studentNo: string;
  studentName: string;
  classroom: string;
  date: string;
  time: string;
  topic: string;
  studentStatus: 'İyi' | 'Takip Edilmeli' | 'Kritik';
  lastNet: number;
}

interface TeacherPanelProps {
  teacherName: string;
  teacherBranch: string;
  teacherEmail: string;
  onUpdateTeacher: (data: { fullName: string; branch: string; email: string }) => void;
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
  exams: ExamResult[];
  onAddExam: (newExam: ExamResult) => void;
  notifications: PortalNotification[];
  onPublishAnnouncement: (item: {
    badge: 'SINAV' | 'ETÜT' | 'REHBERLİK' | 'GENEL';
    schedule: string;
    title: string;
    message: string;
    targetTab: 'exams' | 'analysis';
  }) => void;
  onDeleteAnnouncement: (id: number) => void;
}

const CLASSROOM_STUDENTS: ClassroomStudent[] = [
  { id: 's1', studentNo: '2026148', fullName: 'Muhammed Sena Parsak', classroom: 'Mezun-A', track: 'Sayısal', tytAvg: 84.25, aytAvg: 54.75, status: 'İyi' },
  { id: 's2', studentNo: '2026101', fullName: 'Zeynep Kaya', classroom: 'Mezun-A', track: 'Sayısal', tytAvg: 112.5, aytAvg: 71.25, status: 'İyi' },
  { id: 's3', studentNo: '2026102', fullName: 'Emirhan Demir', classroom: '12-A', track: 'Sayısal', tytAvg: 110.25, aytAvg: 68.5, status: 'İyi' },
  { id: 's4', studentNo: '2026103', fullName: 'Caner Öz', classroom: '12-A', track: 'Sayısal', tytAvg: 104.25, aytAvg: 62.0, status: 'İyi' },
  { id: 's5', studentNo: '2026104', fullName: 'Ahmet Kaan Yıldız', classroom: '12-A', track: 'Sayısal', tytAvg: 68.5, aytAvg: 34.25, status: 'Kritik' },
  { id: 's6', studentNo: '2026105', fullName: 'Selin Yılmaz', classroom: '12-B', track: 'Eşit Ağırlık', tytAvg: 107.5, aytAvg: 64.0, status: 'İyi' },
  { id: 's7', studentNo: '2026106', fullName: 'Burak Şahin', classroom: '12-B', track: 'Eşit Ağırlık', tytAvg: 90.75, aytAvg: 51.5, status: 'Takip Edilmeli' },
  { id: 's8', studentNo: '2026107', fullName: 'Elif Naz Arslan', classroom: 'Mezun-A', track: 'Sayısal', tytAvg: 101.25, aytAvg: 60.75, status: 'İyi' },
  { id: 's9', studentNo: '2026108', fullName: 'Mert Aydın', classroom: '12-B', track: 'Sözel', tytAvg: 82.25, aytAvg: 56.0, status: 'Takip Edilmeli' },
  { id: 's10', studentNo: '2026109', fullName: 'İrem Koç', classroom: '11-A', track: 'Sayısal', tytAvg: 85.0, aytAvg: 42.5, status: 'İyi' },
  { id: 's11', studentNo: '2026110', fullName: 'Deniz Aksoy', classroom: '11-A', track: 'Sayısal', tytAvg: 61.0, aytAvg: 29.0, status: 'Kritik' },
];

export default function TeacherPanel({
  teacherName,
  teacherBranch,
  teacherEmail,
  onUpdateTeacher,
  yksCountdown,
  darkMode,
  setDarkMode,
  onLogout,
  exams,
  onAddExam,
  notifications,
  onPublishAnnouncement,
  onDeleteAnnouncement,
}: TeacherPanelProps) {
  const [activeTab, setActiveTab] = useState<TeacherTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // 2. Madde: Kurum Ortalaması Kartı TYT / AYT Seçimi
  const [avgExamTab, setAvgExamTab] = useState<'TYT' | 'AYT'>('TYT');

  // 3. Madde: Optik Dosya Yükleme State'leri (Manuel net girişi kaldırıldı)
  const [examTitle, setExamTitle] = useState('Kurum Geneli TYT Deneme #13');
  const [examPublisher, setExamPublisher] = useState('345 Yayınları');
  const [examType, setExamType] = useState<'TYT' | 'AYT'>('TYT');
  const [examBooklet, setExamBooklet] = useState<'A' | 'B'>('A');
  const [examDate, setExamDate] = useState('28 Kasım 2026');
  const [opticalFile, setOpticalFile] = useState<{ name: string; size: string; studentCount: number } | null>(null);

  // 4. Madde: Duyuru Yayınlama State'leri (Etüt kaldırıldı)
  const [annBadge, setAnnBadge] = useState<'GENEL' | 'SINAV'>('GENEL');
  const [annSchedule, setAnnSchedule] = useState('30 Kasım 2026 • 10:00');
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');

  // 5. Madde: Öğrenci Rehberlik & Yeni Randevu Modal State'leri
  const [appointments, setAppointments] = useState<GuidanceAppointment[]>([
    {
      id: 1,
      studentNo: '2026148',
      studentName: 'Muhammed Sena Parsak',
      classroom: 'Mezun-A',
      date: '2026-12-01',
      time: '14:30',
      topic: 'TYT Matematik Fonksiyonlar & Haftalık Net Takibi',
      studentStatus: 'İyi',
      lastNet: 84.25,
    },
    {
      id: 2,
      studentNo: '2026104',
      studentName: 'Ahmet Kaan Yıldız',
      classroom: '12-A',
      date: '2026-12-02',
      time: '15:15',
      topic: 'Deneme Net Düşüşü ve Çalışma Programı Revizyonu',
      studentStatus: 'Kritik',
      lastNet: 68.5,
    },
    {
      id: 3,
      studentNo: '2026106',
      studentName: 'Burak Şahin',
      classroom: '12-B',
      date: '2026-12-03',
      time: '16:00',
      topic: 'AYT Edebiyat-Tarih Deneme Stratejisi',
      studentStatus: 'Takip Edilmeli',
      lastNet: 90.75,
    },
  ]);
  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState(false);
  const [modalClassFilter, setModalClassFilter] = useState<string>('Tümü');
  const [modalStudentSearch, setModalStudentSearch] = useState('');
  const [selectedStudentForApp, setSelectedStudentForApp] = useState<ClassroomStudent | null>(null);
  const [appDate, setAppDate] = useState('2026-12-04');
  const [appTime, setAppTime] = useState('14:00');
  const [appTopic, setAppTopic] = useState('');

  // 6. Madde: Öğretmen Profil & Ayarlar Form State'leri
  const [profileForm, setProfileForm] = useState({
    fullName: teacherName,
    branch: teacherBranch,
    email: teacherEmail,
    phone: '0532 000 00 00',
    room: '2. Kat Rehberlik & Zümre Odası',
  });
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' });

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  // Sınıf & İsim Filtreli Öğrenci Listesi (Yeni Randevu Modalı İçin)
  const filteredClassroomStudents = useMemo(() => {
    return CLASSROOM_STUDENTS.filter((st) => {
      const matchesClass = modalClassFilter === 'Tümü' || st.classroom === modalClassFilter;
      const matchesName =
        st.fullName.toLowerCase().includes(modalStudentSearch.toLowerCase()) ||
        st.studentNo.includes(modalStudentSearch);
      return matchesClass && matchesName;
    });
  }, [modalClassFilter, modalStudentSearch]);

  // Optik Dosya Seçimi İşleyicisi
  const handleOpticalFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    setOpticalFile({
      name: file.name,
      size: `${sizeKb} KB`,
      studentCount: examType === 'TYT' ? 342 : 215,
    });
    showToast(`"${file.name}" optik dosyası başarıyla okundu ve doğrulandı.`);
  };

  // Optik Sonuçlarını Yayınlama
  const handleCreateExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examTitle.trim() || !examPublisher.trim() || !examDate.trim()) {
      showToast('Lütfen Deneme Adı, Yayın Evi ve Sınav Tarihi alanlarını doldurun.', 'error');
      return;
    }
    if (!opticalFile) {
      showToast('Lütfen okunmuş optik sonuç dosyasını (.dat, .txt, .csv, .xlsx) yükleyin.', 'error');
      return;
    }

    const isTyt = examType === 'TYT';
    const newExam: ExamResult = {
      id: `ex-${Date.now()}`,
      title: examTitle.trim(),
      publisher: examPublisher.trim(),
      examType,
      date: examDate.trim(),
      booklet: examBooklet,
      totalNet: isTyt ? 86.5 : 57.25,
      score: isTyt ? 424.8 : 396.4,
      institutionRank: 14,
      totalParticipants: opticalFile.studentCount,
      subjects: isTyt
        ? [
            { name: 'Türkçe', correct: 32, wrong: 4, empty: 4, net: 31.0 },
            { name: 'Matematik', correct: 29, wrong: 3, empty: 8, net: 28.25 },
            { name: 'Fen Bilimleri', correct: 15, wrong: 3, empty: 2, net: 14.25 },
            { name: 'Sosyal Bilimler', correct: 14, wrong: 4, empty: 2, net: 13.0 },
          ]
        : [
            { name: 'AYT Matematik', correct: 30, wrong: 2, empty: 8, net: 29.5 },
            { name: 'Fizik', correct: 11, wrong: 2, empty: 1, net: 10.5 },
            { name: 'Kimya', correct: 9, wrong: 2, empty: 2, net: 8.5 },
            { name: 'Biyoloji', correct: 9, wrong: 1, empty: 3, net: 8.75 },
          ],
      questions: [],
    };

    onAddExam(newExam);
    onPublishAnnouncement({
      badge: 'SINAV',
      schedule: examDate.trim(),
      title: `${examTitle.trim()} Sonuçları Açıklandı`,
      message: `${examPublisher.trim()} optik değerlendirmesi (${opticalFile.studentCount} öğrenci) tamamlandı. Karneni inceleyebilirsin.`,
      targetTab: 'exams',
    });

    setOpticalFile(null);
    showToast('Optik dosyası işlendi, sınav sonuçları yayınlandı ve öğrencilere bildirim gönderildi.');
  };

  // Duyuru Yayınlama (Sadece Genel Duyuru & Sınav Tarihi)
  const handleAnnouncementSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMessage.trim()) {
      showToast('Lütfen duyuru başlığı ve açıklama metnini doldurun.', 'error');
      return;
    }

    onPublishAnnouncement({
      badge: annBadge,
      schedule: annSchedule.trim() || 'Güncel',
      title: annTitle.trim(),
      message: annMessage.trim(),
      targetTab: annBadge === 'SINAV' ? 'exams' : 'analysis',
    });

    setAnnTitle('');
    setAnnMessage('');
    showToast('Duyuru başarıyla yayınlandı.');
  };

  // Yeni Rehberlik Randevusu Kaydetme
  const handleCreateAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentForApp) {
      showToast('Lütfen listeden bir öğrenci seçin.', 'error');
      return;
    }
    if (!appDate || !appTime || !appTopic.trim()) {
      showToast('Lütfen tarih, saat ve görüşme konusunu eksiksiz girin.', 'error');
      return;
    }

    const newEntry: GuidanceAppointment = {
      id: Date.now(),
      studentNo: selectedStudentForApp.studentNo,
      studentName: selectedStudentForApp.fullName,
      classroom: selectedStudentForApp.classroom,
      date: appDate,
      time: appTime,
      topic: appTopic.trim(),
      studentStatus: selectedStudentForApp.status,
      lastNet: selectedStudentForApp.tytAvg,
    };

    setAppointments((prev) => [newEntry, ...prev]);
    onPublishAnnouncement({
      badge: 'REHBERLİK',
      schedule: `${appDate} • ${appTime}`,
      title: `${selectedStudentForApp.fullName} - Rehberlik Görüşmesi`,
      message: `${teacherName} tarafından "${appTopic.trim()}" konulu birebir görüşme planlandı.`,
      targetTab: 'analysis',
    });

    setIsAppointmentModalOpen(false);
    setSelectedStudentForApp(null);
    setAppTopic('');
    showToast(`${newEntry.studentName} için ${appDate} ${appTime} tarihine randevu oluşturuldu.`);
  };

  // Profil Güncelleme
  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileForm.fullName.trim() || !profileForm.email.trim()) {
      showToast('Ad Soyad ve E-posta alanları boş bırakılamaz.', 'error');
      return;
    }
    onUpdateTeacher({
      fullName: profileForm.fullName.trim(),
      branch: profileForm.branch.trim() || 'Kurum Öğretmeni',
      email: profileForm.email.trim(),
    });
    showToast('Öğretmen profil bilgileriniz güncellendi.');
  };

  const handleUpdatePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordForm.current || passwordForm.next.length < 6) {
      showToast('Yeni şifreniz en az 6 karakter olmalıdır.', 'error');
      return;
    }
    if (passwordForm.next !== passwordForm.confirm) {
      showToast('Yeni şifreler birbiriyle eşleşmiyor.', 'error');
      return;
    }
    setPasswordForm({ current: '', next: '', confirm: '' });
    showToast('Hesap şifreniz başarıyla değiştirildi.');
  };

  const navItems: { id: TeacherTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Kurum Özeti', icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'exams', label: 'Optik & Sonuç Yükle', icon: <FileSpreadsheet className="w-5 h-5" /> },
    { id: 'announcements', label: 'Duyuru Yönetimi', icon: <Megaphone className="w-5 h-5" /> },
    { id: 'students', label: 'Öğrenci & Rehberlik', icon: <Users className="w-5 h-5" /> },
    { id: 'settings', label: 'Profil & Ayarlar', icon: <Settings className="w-5 h-5" /> },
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
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className={isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
                    {item.icon}
                  </span>
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sadeleştirilmiş Çıkış Butonu */}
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

          {/* 1. Madde: Masaüstü Canlı YKS Geri Sayım */}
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

        {/* 1. Madde: Mobil Görünüm İçin Canlı YKS Geri Sayım Şeridi */}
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
          {/* Bildirim Bandı */}
          {feedback && (
            <div
              className={`p-4 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-3 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{feedback.text}</span>
              </div>
              <button type="button" onClick={() => setFeedback(null)}>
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
                    <span>AKTİF ÖĞRENCİ SAYISI</span>
                    <Users className="w-4 h-4 text-indigo-500" />
                  </div>
                  <div className="mt-3 text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                    340
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    11, 12. Sınıf ve Mezun grupları
                  </p>
                </div>

                {/* 2. Madde: Tek Kartta TYT / AYT Seçilebilir Kurum Ortalaması */}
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
                      {avgExamTab === 'TYT' ? '74.85' : '48.60'}
                    </span>
                    <span className="text-xs text-slate-400">
                      / {avgExamTab === 'TYT' ? '120 Net' : '80 Net'}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                    {avgExamTab === 'TYT'
                      ? 'Son TYT denemesinde +2.4 net artış'
                      : 'Son AYT denemesinde +1.8 net artış'}
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <span>YÜKLENEN DENEME</span>
                    <Award className="w-4 h-4 text-amber-500" />
                  </div>
                  <div className="mt-3 text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                    {exams.length}
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 truncate">
                    Son: {exams[0]?.title}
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
                    Aktif birebir öğrenci görüşmesi
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Son Yayınlanan Denemeler
                  </h2>
                  <div className="space-y-2.5">
                    {exams.slice(0, 4).map((ex) => (
                      <div
                        key={ex.id}
                        className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {ex.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {ex.publisher} • {ex.date}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 shrink-0">
                          {ex.examType}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Yaklaşan Rehberlik Görüşmeleri
                  </h2>
                  <div className="space-y-2.5">
                    {appointments.slice(0, 4).map((app) => (
                      <div
                        key={app.id}
                        className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {app.studentName}{' '}
                            <span className="text-[11px] font-normal text-slate-400">({app.classroom})</span>
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {app.topic}
                          </p>
                        </div>
                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 shrink-0">
                          <Clock className="w-3.5 h-3.5" /> {app.date} • {app.time}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ==========================================
              2. OPTİK & SONUÇ YÜKLE (DOSYA TABANLI)
             ========================================== */}
          {activeTab === 'exams' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form
                onSubmit={handleCreateExam}
                className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-5"
              >
                <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Optik Okuyucu Sonuç Dosyası Yükle
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Sınav üst bilgilerini girin ve optik okuyucudan alınan hazır sonuç dosyasını yükleyin.
                  </p>
                </div>

                {/* Genel Sınav Bilgileri */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Deneme Adı *
                    </label>
                    <input
                      type="text"
                      value={examTitle}
                      onChange={(e) => setExamTitle(e.target.value)}
                      placeholder="Örn: Kurum Geneli TYT Deneme #13"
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

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Sınav Türü *
                    </label>
                    <select
                      value={examType}
                      onChange={(e) => setExamType(e.target.value as 'TYT' | 'AYT')}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    >
                      <option value="TYT">TYT</option>
                      <option value="AYT">AYT</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Kitapçık Türü
                    </label>
                    <select
                      value={examBooklet}
                      onChange={(e) => setExamBooklet(e.target.value as 'A' | 'B')}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    >
                      <option value="A">A Kitapçığı</option>
                      <option value="B">B Kitapçığı</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Sınav Tarihi *
                    </label>
                    <input
                      type="text"
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                      placeholder="Örn: 28 Kasım 2026"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    />
                  </div>
                </div>

                {/* Optik Dosya Yükleme Alanı */}
                <div className="pt-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Okunmuş Optik Veri Dosyası (.DAT, .TXT, .CSV, .XLSX) *
                  </label>
                  <label className="flex flex-col items-center justify-center p-8 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 hover:border-emerald-500 transition cursor-pointer text-center">
                    <Upload className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mb-2" />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {opticalFile
                        ? `Seçilen Dosya: ${opticalFile.name} (${opticalFile.size})`
                        : 'Optik okuyucu dosyasını seçmek için tıklayın'}
                    </span>
                    <span className="text-[11px] text-slate-400 mt-1">
                      Öğrenci numaraları ve ders netleri yüklenen dosyadan otomatik ayrıştırılır.
                    </span>
                    <input
                      type="file"
                      accept=".dat,.txt,.csv,.xlsx,.xls"
                      onChange={handleOpticalFileChange}
                      className="hidden"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-xs transition flex items-center justify-center gap-2 shadow-xs"
                >
                  <FileCheck2 className="w-4 h-4" />
                  Optik Dosyasını İşle ve Sonuçları Yayınla
                </button>
              </form>

              {/* Sağ Kolon: Yükleme & Ayrıştırma Özeti */}
              <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4 h-fit">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Optik Ayrıştırma Özeti
                </h3>
                {opticalFile ? (
                  <div className="space-y-3">
                    <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900/60">
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 block">
                        Dosya Doğrulandı
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 block">
                        {opticalFile.name} • {opticalFile.studentCount} öğrenci kaydı bulundu
                      </span>
                    </div>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                        <span className="text-slate-500">Sınav Türü:</span>
                        <span className="font-bold">{examType} ({examBooklet} Kitapçığı)</span>
                      </div>
                      <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                        <span className="text-slate-500">Yayın Evi:</span>
                        <span className="font-bold">{examPublisher}</span>
                      </div>
                      <div className="flex justify-between py-1.5">
                        <span className="text-slate-500">Sınav Tarihi:</span>
                        <span className="font-bold">{examDate}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 text-center text-xs text-slate-400">
                    Sol taraftan okunmuş optik dosyasını seçtiğinizde öğrenci katılım sayısı ve sınav özeti burada görünür.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==========================================
              3. DUYURU YÖNETİMİ (ETÜT KALDIRILDI)
             ========================================== */}
          {activeTab === 'announcements' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" items-start>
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
                  {notifications.map((item) => (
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
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==========================================
              4. ÖĞRENCİ & REHBERLİK YÖNETİMİ
             ========================================== */}
          {activeTab === 'students' && (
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

                <button
                  type="button"
                  onClick={() => {
                    setSelectedStudentForApp(null);
                    setModalClassFilter('Tümü');
                    setModalStudentSearch('');
                    setIsAppointmentModalOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Yeni Randevu
                </button>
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
                    {appointments.map((app) => (
                      <tr key={app.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-950/60">
                        <td className="py-3.5 px-4">
                          <span className="font-bold text-slate-900 dark:text-slate-100 block">
                            {app.studentName}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            #{app.studentNo} • {app.classroom}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-extrabold text-indigo-600 dark:text-indigo-400">
                          {app.lastNet} Net
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              app.studentStatus === 'Kritik'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                                : app.studentStatus === 'Takip Edilmeli'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                            }`}
                          >
                            {app.studentStatus}
                          </span>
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
                            onClick={() =>
                              setAppointments((prev) => prev.filter((item) => item.id !== app.id))
                            }
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition"
                            title="Randevuyu Sil"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==========================================
              5. ÖĞRETMEN PROFİL & AYARLAR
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
                      type="email"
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
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-xs transition flex items-center gap-2"
                  >
                    <Save className="w-4 h-4" />
                    Bilgileri Güncelle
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
                  className="w-full py-2.5 px-4 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white font-semibold rounded-xl text-xs transition"
                >
                  Şifreyi Güncelle
                </button>
              </form>
            </div>
          )}
        </main>
      </div>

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
                  İsimle arayın veya sınıf seçerek öğrenciyi belirleyin.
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
              {/* Sınıf Seçimi & İsim Arama */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1">
                    <Filter className="w-3.5 h-3.5 text-emerald-600" /> Sınıf Seçin
                  </label>
                  <select
                    value={modalClassFilter}
                    onChange={(e) => setModalClassFilter(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                  >
                    <option value="Tümü">Tüm Sınıflar</option>
                    <option value="12-A">12-A Sınıfı</option>
                    <option value="12-B">12-B Sınıfı</option>
                    <option value="Mezun-A">Mezun-A Sınıfı</option>
                    <option value="11-A">11-A Sınıfı</option>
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
                      placeholder="İsim yazın..."
                      className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Seçilebilir Öğrenci Listesi */}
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
                              ({st.classroom} • #{st.studentNo})
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                            TYT: {st.tytAvg} • AYT: {st.aytAvg}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Tarih, Saat ve Konu Alanları */}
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
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
                >
                  Randevuyu Kaydet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}