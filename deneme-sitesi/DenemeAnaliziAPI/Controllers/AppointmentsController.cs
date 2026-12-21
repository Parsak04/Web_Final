using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using DenemeAnaliziAPI.Data;
using DenemeAnaliziAPI.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DenemeAnaliziAPI.Controllers;

public class CreateAppointmentDto
{
    [Required] public int StudentId { get; set; }
    [Required] public string Date { get; set; } = string.Empty;
    [Required] public string Time { get; set; } = string.Empty;
    [Required] public string Topic { get; set; } = string.Empty;
}

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class AppointmentsController : ControllerBase
{
    private readonly AppDbContext _context;

    public AppointmentsController(AppDbContext context)
    {
        _context = context;
    }

    // GET: api/appointments
    [HttpGet]
    public async Task<IActionResult> GetAppointments()
    {
        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var role = User.FindFirstValue(ClaimTypes.Role);

        var query = _context.GuidanceAppointments
            .Include(g => g.Student)
            .Include(g => g.Teacher)
            .AsQueryable();

        if (role == "Student")
            query = query.Where(g => g.StudentId == userId);

        var list = await query
            .OrderByDescending(g => g.AppointmentDate)
            .ThenByDescending(g => g.Id)
            .Select(g => new
            {
                id = g.Id,
                studentId = g.StudentId,
                studentNo = g.Student.StudentNumber ?? "",
                studentName = g.Student.FullName,
                classroom = g.Student.Classroom ?? "",
                teacherName = g.Teacher.FullName,
                date = g.AppointmentDate.ToString("yyyy-MM-dd"),
                time = g.AppointmentTime,
                topic = g.Topic,
                targetNet = g.Student.TargetNet ?? 95m
            })
            .ToListAsync();

        return Ok(list);
    }

    // POST: api/appointments
    [Authorize(Roles = "Teacher")]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateAppointmentDto dto)
    {
        var teacherId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var teacher = await _context.Users.FindAsync(teacherId);
        var student = await _context.Users.FirstOrDefaultAsync(u => u.Id == dto.StudentId && u.Role == "Student");

        if (student == null)
            return NotFound(new { message = "Öğrenci bulunamadı." });

        if (!DateTime.TryParse(dto.Date, out var parsedDate))
            return BadRequest(new { message = "Geçersiz tarih formatı." });

        var entity = new GuidanceAppointment
        {
            TeacherId = teacherId,
            StudentId = student.Id,
            AppointmentDate = parsedDate,
            AppointmentTime = dto.Time.Trim(),
            Topic = dto.Topic.Trim(),
            CreatedAt = DateTime.Now
        };

        _context.GuidanceAppointments.Add(entity);
        await _context.SaveChangesAsync();

        return Ok(new
        {
            id = entity.Id,
            studentId = student.Id,
            studentNo = student.StudentNumber ?? "",
            studentName = student.FullName,
            classroom = student.Classroom ?? "",
            teacherName = teacher?.FullName ?? "Kurum Öğretmeni",
            date = entity.AppointmentDate.ToString("yyyy-MM-dd"),
            time = entity.AppointmentTime,
            topic = entity.Topic,
            targetNet = student.TargetNet ?? 95m
        });
    }

    // DELETE: api/appointments/{id}
    [Authorize(Roles = "Teacher")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var item = await _context.GuidanceAppointments.FindAsync(id);
        if (item == null)
            return NotFound(new { message = "Randevu bulunamadı." });

        _context.GuidanceAppointments.Remove(item);
        await _context.SaveChangesAsync();
        return NoContent();
    }
}