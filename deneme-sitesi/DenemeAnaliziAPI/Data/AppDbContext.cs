using DenemeAnaliziAPI.Entities;
using Microsoft.EntityFrameworkCore;

namespace DenemeAnaliziAPI.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    // SQL Server tablolarımızın C# karşılıkları
    public DbSet<User> Users => Set<User>();
    public DbSet<Exam> Exams => Set<Exam>();
    public DbSet<ExamResult> ExamResults => Set<ExamResult>();
    public DbSet<ExamSubjectResult> ExamSubjectResults => Set<ExamSubjectResult>();
    public DbSet<ExamQuestionDetail> ExamQuestionDetails => Set<ExamQuestionDetail>();
    public DbSet<Announcement> Announcements => Set<Announcement>();
    public DbSet<GuidanceAppointment> GuidanceAppointments => Set<GuidanceAppointment>();
    public DbSet<StudyTask> StudyTasks => Set<StudyTask>();
    public DbSet<GuidanceRequest> GuidanceRequests => Set<GuidanceRequest>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Ondalık sayıların (DECIMAL(5,2) vb.) SQL ile birebir eşleşmesi
        modelBuilder.Entity<User>().Property(u => u.TargetNet).HasPrecision(5, 2);
        modelBuilder.Entity<ExamResult>().Property(r => r.TotalNet).HasPrecision(5, 2);
        modelBuilder.Entity<ExamResult>().Property(r => r.Score).HasPrecision(6, 2);
        modelBuilder.Entity<ExamSubjectResult>().Property(s => s.Net).HasPrecision(5, 2);

        // SQL Server'da birden fazla Foreign Key aynı Users tablosuna bağlandığı için
        // otomatik toplu silme (Cascade) çakışmasını önlemek amacıyla Restrict tanımlıyoruz
        modelBuilder.Entity<Exam>()
            .HasOne(e => e.CreatedByTeacher)
            .WithMany(u => u.CreatedExams)
            .HasForeignKey(e => e.CreatedByTeacherId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<ExamResult>()
            .HasOne(r => r.Student)
            .WithMany(u => u.ExamResults)
            .HasForeignKey(r => r.StudentId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<Announcement>()
            .HasOne(a => a.CreatedByTeacher)
            .WithMany(u => u.CreatedAnnouncements)
            .HasForeignKey(a => a.CreatedByTeacherId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<GuidanceAppointment>()
            .HasOne(g => g.Teacher)
            .WithMany(u => u.TeacherAppointments)
            .HasForeignKey(g => g.TeacherId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<GuidanceAppointment>()
            .HasOne(g => g.Student)
            .WithMany(u => u.StudentAppointments)
            .HasForeignKey(g => g.StudentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}