using System.ComponentModel.DataAnnotations;

namespace DenemeAnaliziAPI.Entities;

public class GuidanceRequest
{
    public int Id { get; set; }
    public int StudentId { get; set; }

    [MaxLength(120)]
    public string StudentName { get; set; } = string.Empty;

    [MaxLength(30)]
    public string StudentNumber { get; set; } = string.Empty;

    [MaxLength(30)]
    public string Classroom { get; set; } = string.Empty;

    [MaxLength(40)]
    public string Track { get; set; } = string.Empty;

    [MaxLength(150)]
    public string Topic { get; set; } = string.Empty;

    [MaxLength(100)]
    public string PreferredSchedule { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Note { get; set; }

    [MaxLength(30)]
    public string Status { get; set; } = "Onay Bekliyor";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public User? Student { get; set; }
}