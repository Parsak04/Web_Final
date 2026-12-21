namespace DenemeAnaliziAPI.Entities;

// SQL Server'daki "Users" tablosunun C# karşılığı
public class User
{
    public int Id { get; set; } // Primary Key (Otomatik artan kimlik)
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty; // Şifrelenmiş parola
    public string Role { get; set; } = "Student"; // "Student" veya "Teacher"

    // Soru işareti (?) bu alanların veritabanında boş (NULL) olabileceğini gösterir
    public string? StudentNumber { get; set; }
    public string? Classroom { get; set; }
    public string? Grade { get; set; }
    public string? Track { get; set; }
    public decimal? TargetNet { get; set; } = 95.00m;
    public decimal? TargetNetAyt { get; set; }

    public string? Branch { get; set; }
    public string? OfficeRoom { get; set; }
    public string? Phone { get; set; }
    public string? TargetUniversity { get; set; }
    public bool HideNameInRanking { get; set; } = false;
    public bool ExamNotifications { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.Now;

    // İlişkiler (Navigation Properties): Bir kullanıcının bağlı olduğu diğer kayıtlar
    public ICollection<Exam> CreatedExams { get; set; } = new List<Exam>();
    public ICollection<ExamResult> ExamResults { get; set; } = new List<ExamResult>();
    public ICollection<Announcement> CreatedAnnouncements { get; set; } = new List<Announcement>();
    public ICollection<GuidanceAppointment> TeacherAppointments { get; set; } = new List<GuidanceAppointment>();
    public ICollection<GuidanceAppointment> StudentAppointments { get; set; } = new List<GuidanceAppointment>();
}