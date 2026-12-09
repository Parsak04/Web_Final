namespace DenemeAnaliziAPI.Entities;

public class ExamQuestionDetail
{
    public int Id { get; set; }
    public int ExamResultId { get; set; }
    public int QuestionNo { get; set; }
    public string SubjectName { get; set; } = string.Empty;
    public string Topic { get; set; } = string.Empty;
    public string StudentAnswer { get; set; } = "-";
    public string CorrectAnswer { get; set; } = "A";
    public string Status { get; set; } = "empty"; // "correct", "wrong", "empty"

    public ExamResult ExamResult { get; set; } = null!;
}