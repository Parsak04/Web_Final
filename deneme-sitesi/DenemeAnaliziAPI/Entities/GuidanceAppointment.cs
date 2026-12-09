namespace DenemeAnaliziAPI.Entities;

public class GuidanceAppointment
{
    public int Id { get; set; }
    public int TeacherId { get; set; } // Randevuyu oluşturan öğretmen
    public int StudentId { get; set; } // Randevu verilen öğrenci
    public DateTime AppointmentDate { get; set; }
    public string AppointmentTime { get; set; } = string.Empty;
    public string Topic { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.Now;

    public User Teacher { get; set; } = null!;
    public User Student { get; set; } = null!;
}