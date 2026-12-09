using DenemeAnaliziAPI.Entities;
using Microsoft.EntityFrameworkCore;

namespace DenemeAnaliziAPI.Data;

public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext context)
    {
        // Veritabanında zaten kullanıcı varsa tekrar ekleme yapma
        if (await context.Users.AnyAsync())
            return;

        var teacher1 = new User
        {
            FullName = "Selim Karahan",
            Email = "ogretmen@hedefakademi.edu.tr",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456"),
            Role = "Teacher",
            Branch = "Matematik & Rehberlik Koordinatörü",
            OfficeRoom = "2. Kat Rehberlik Odası"
        };

        var teacher2 = new User
        {
            FullName = "Ayşe Yılmaz",
            Email = "ayse.yilmaz@hedefakademi.edu.tr",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456"),
            Role = "Teacher",
            Branch = "Eğitim Koçu & Rehberlik",
            OfficeRoom = "1. Kat Zümre Odası"
        };

        var student1 = new User
        {
            FullName = "Muhammed Sena Parsak",
            Email = "muhammed@ogrenci.com",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456"),
            Role = "Student",
            StudentNumber = "2026148",
            Classroom = "Mezun-A",
            Grade = "Mezun",
            Track = "Sayısal",
            TargetNet = 100.00m
        };

        var student2 = new User
        {
            FullName = "Zeynep Kaya",
            Email = "zeynep@ogrenci.com",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456"),
            Role = "Student",
            StudentNumber = "2026101",
            Classroom = "12-A",
            Grade = "12. Sınıf",
            Track = "Sayısal",
            TargetNet = 115.00m
        };

        context.Users.AddRange(teacher1, teacher2, student1, student2);
        await context.SaveChangesAsync();

        context.Announcements.Add(new Announcement
        {
            Badge = "SINAV",
            ScheduleText = "Cumartesi • 09:30",
            Title = "Türkiye Geneli TYT Deneme Sınavı",
            Message = "Tüm 12. sınıf ve mezun gruplarımızın en geç saat 09:15'te kimlikleriyle birlikte sınav salonlarında hazır bulunmaları gerekmektedir.",
            TargetTab = "exams",
            CreatedByTeacherId = teacher1.Id
        });

        context.GuidanceAppointments.Add(new GuidanceAppointment
        {
            TeacherId = teacher1.Id,
            StudentId = student1.Id,
            AppointmentDate = DateTime.Today.AddDays(2),
            AppointmentTime = "14:30",
            Topic = "TYT Matematik Fonksiyonlar & Haftalık Net Takibi"
        });

        await context.SaveChangesAsync();
    }
}