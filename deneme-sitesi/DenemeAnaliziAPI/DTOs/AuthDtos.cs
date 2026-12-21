using System.ComponentModel.DataAnnotations;

namespace DenemeAnaliziAPI.DTOs;

// 1. Giriş yaparken React'ten API'ye gönderilecek veri kalıbı
public class LoginDto
{
    [Required(ErrorMessage = "E-posta adresi zorunludur.")]
    [RegularExpression(@"^[^\s@]+@[^\s@]+\.[^\s@]+$", ErrorMessage = "Geçerli bir e-posta adresi giriniz.")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Şifre zorunludur.")]
    public string Password { get; set; } = string.Empty;

    // Arayüzde Öğrenci / Öğretmen sekmesi seçildiyse rol uyuşmazlığını yakalamak için
    public string? Role { get; set; }
}

// 2. Yeni kayıt olurken React'ten API'ye gönderilecek veri kalıbı
public class RegisterDto
{
    [Required(ErrorMessage = "Ad Soyad zorunludur.")]
    public string FullName { get; set; } = string.Empty;

    [Required(ErrorMessage = "E-posta adresi zorunludur.")]
    [RegularExpression(@"^[^\s@]+@[^\s@]+\.[^\s@]+$", ErrorMessage = "Geçerli bir e-posta adresi giriniz.")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Şifre zorunludur.")]
    [MinLength(6, ErrorMessage = "Şifre en az 6 karakter olmalıdır.")]
    public string Password { get; set; } = string.Empty;

    [Required(ErrorMessage = "Kullanıcı rolü zorunludur.")]
    public string Role { get; set; } = "Student"; // "Student" veya "Teacher"

    // Öğrenci kaydında dolacak alanlar
    public string? StudentNumber { get; set; }
    public string? Classroom { get; set; }
    public string? Grade { get; set; }
    public string? Track { get; set; }
    public decimal? TargetNet { get; set; }

    // Öğretmen kaydında dolacak alanlar
    public string? Branch { get; set; }
    public string? OfficeRoom { get; set; }
    public decimal? TargetNetAyt { get; set; }
}

// 3. Giriş veya kayıt başarılı olduğunda API'den React'e dönecek güvenli yanıt paketi
public class AuthResponseDto
{
    public string Token { get; set; } = string.Empty;
    public int Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;

    public string? StudentNumber { get; set; }
    public string? Classroom { get; set; }
    public string? Grade { get; set; }
    public string? Track { get; set; }
    public decimal? TargetNet { get; set; }

    public string? Branch { get; set; }
    public string? OfficeRoom { get; set; }

    public string? Phone { get; set; }
    public string? TargetUniversity { get; set; }
    public bool HideNameInRanking { get; set; }
    public bool ExamNotifications { get; set; }
    public decimal? TargetNetAyt { get; set; }
}