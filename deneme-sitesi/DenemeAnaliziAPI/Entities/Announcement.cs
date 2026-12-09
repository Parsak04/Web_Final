namespace DenemeAnaliziAPI.Entities;

public class Announcement
{
    public int Id { get; set; }
    public string Badge { get; set; } = "GENEL"; // "GENEL", "SINAV", "REHBERLİK"
    public string ScheduleText { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string TargetTab { get; set; } = "analysis";
    public int CreatedByTeacherId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.Now;

    public User CreatedByTeacher { get; set; } = null!;
}