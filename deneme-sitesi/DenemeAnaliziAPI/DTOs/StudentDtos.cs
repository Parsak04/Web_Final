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