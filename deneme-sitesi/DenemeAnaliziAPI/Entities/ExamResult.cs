namespace DenemeAnaliziAPI.Entities;

public class ExamResult
{
    public int Id { get; set; }
    public int ExamId { get; set; }      // Hangi deneme sınavı? (Foreign Key)
    public int StudentId { get; set; }   // Hangi öğrenci? (Foreign Key)
    public string Booklet { get; set; } = "A"; // "A" veya "B" kitapçığı
    public decimal TotalNet { get; set; }
    public decimal Score { get; set; }
    public int InstitutionRank { get; set; }

    // İlişkili nesnelere C# üzerinden doğrudan erişim (Navigation Properties)
    public Exam Exam { get; set; } = null!;
    public User Student { get; set; } = null!;
    public ICollection<ExamSubjectResult> SubjectResults { get; set; } = new List<ExamSubjectResult>();
    public ICollection<ExamQuestionDetail> QuestionDetails { get; set; } = new List<ExamQuestionDetail>();
}