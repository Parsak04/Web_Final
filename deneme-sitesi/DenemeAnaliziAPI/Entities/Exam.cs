namespace DenemeAnaliziAPI.Entities;

// SQL Server'daki "Exams" tablosunun C# karşılığı
public class Exam
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Publisher { get; set; } = string.Empty;
    public string ExamType { get; set; } = "TYT"; // "TYT" veya "AYT"
    public DateTime ExamDate { get; set; }
    
    // Foreign Key: Bu sınavı hangi öğretmenin yüklediğini tutar
    public int CreatedByTeacherId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.Now;

    // Navigation Property: Sınavı oluşturan öğretmenin tüm bilgilerine erişmemizi sağlar
    public User CreatedByTeacher { get; set; } = null!;
    public ICollection<ExamResult> Results { get; set; } = new List<ExamResult>();
}