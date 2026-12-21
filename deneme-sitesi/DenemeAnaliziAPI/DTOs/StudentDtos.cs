using System.ComponentModel.DataAnnotations;

namespace DenemeAnaliziAPI.DTOs;

// Öğretmen panelindeki "Öğrenci Bilgileri" listesine gidecek veri kalıbı
public class StudentListItemDto
{
    public int Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string StudentNumber { get; set; } = string.Empty;
    public string Classroom { get; set; } = string.Empty;
    public string Grade { get; set; } = string.Empty;
    public string Track { get; set; } = string.Empty;
    public decimal TargetNet { get; set; }
    public decimal? TargetNetAyt { get; set; }
}

// Öğretmenin öğrencinin sınıf, şube, numara ve bölümünü güncellerken göndereceği kalıp
public class UpdateStudentAcademicDto
{
    [Required(ErrorMessage = "Öğrenci numarası zorunludur.")]
    public string StudentNumber { get; set; } = string.Empty;

    [Required(ErrorMessage = "Şube bilgisi zorunludur.")]
    public string Classroom { get; set; } = string.Empty;

    [Required(ErrorMessage = "Sınıf düzeyi zorunludur.")]
    public string Grade { get; set; } = string.Empty;

    [Required(ErrorMessage = "Bölüm / Alan zorunludur.")]
    public string Track { get; set; } = string.Empty;
}

public class UpdateUserProfileDto
{
    [Required(ErrorMessage = "Ad Soyad zorunludur.")]
    public string FullName { get; set; } = string.Empty;

    [Required(ErrorMessage = "E-posta adresi zorunludur.")]
    public string Email { get; set; } = string.Empty;

    public string? Phone { get; set; }

    // Öğrenci alanları
    public decimal? TargetNet { get; set; }
    public string? TargetUniversity { get; set; }
    public bool HideNameInRanking { get; set; }
    public bool ExamNotifications { get; set; } = true;

    // Öğretmen alanları
    public string? Branch { get; set; }
    public string? OfficeRoom { get; set; }
    public decimal? TargetNetAyt { get; set; }
}

public class ChangePasswordDto
{
    [Required(ErrorMessage = "Mevcut şifre zorunludur.")]
    public string CurrentPassword { get; set; } = string.Empty;

    [Required(ErrorMessage = "Yeni şifre zorunludur.")]
    [MinLength(6, ErrorMessage = "Yeni şifre en az 6 karakter olmalıdır.")]
    public string NewPassword { get; set; } = string.Empty;
}