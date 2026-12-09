namespace DenemeAnaliziAPI.Entities;

public class ExamSubjectResult
{
    public int Id { get; set; }
    public int ExamResultId { get; set; } // Bağlı olduğu ExamResult kaydı
    public string SubjectName { get; set; } = string.Empty;
    public int CorrectCount { get; set; }
    public int WrongCount { get; set; }
    public int EmptyCount { get; set; }
    public decimal Net { get; set; }

    public ExamResult ExamResult { get; set; } = null!;
}