using System.ComponentModel.DataAnnotations;

namespace DenemeAnaliziAPI.Entities;

public class StudyTask
{
    public int Id { get; set; }
    public int StudentId { get; set; }

    [MaxLength(60)]
    public string Subject { get; set; } = string.Empty;

    [MaxLength(150)]
    public string Topic { get; set; } = string.Empty;

    [MaxLength(30)]
    public string Duration { get; set; } = "60 dk";

    public bool Completed { get; set; } = false;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public User? Student { get; set; }
}