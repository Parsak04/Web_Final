using System.Security.Claims;
using DenemeAnaliziAPI.Data;
using DenemeAnaliziAPI.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DenemeAnaliziAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class StudyTasksController : ControllerBase
{
    private readonly AppDbContext _context;

    public StudyTasksController(AppDbContext context)
    {
        _context = context;
    }

    public record CreateStudyTaskDto(string Subject, string Topic, string Duration);

    private static object MapToDto(StudyTask t) => new
    {
        id = t.Id.ToString(),
        subject = t.Subject,
        topic = t.Topic,
        duration = t.Duration,
        completed = t.Completed
    };

    [HttpGet]
    public async Task<IActionResult> GetMyTasks()
    {
        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var tasks = await _context.StudyTasks
            .AsNoTracking()
            .Where(t => t.StudentId == userId)
            .OrderBy(t => t.Completed)
            .ThenByDescending(t => t.CreatedAt)
            .ToListAsync();

        return Ok(tasks.Select(MapToDto));
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateStudyTaskDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Subject) || string.IsNullOrWhiteSpace(dto.Topic))
            return BadRequest(new { message = "Ders ve konu adı zorunludur." });

        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var exists = await _context.StudyTasks
            .AnyAsync(t => t.StudentId == userId && t.Topic == dto.Topic.Trim());

        if (exists)
            return Conflict(new { message = "Bu konu zaten çalışma planınızda mevcut." });

        var task = new StudyTask
        {
            StudentId = userId,
            Subject = dto.Subject.Trim(),
            Topic = dto.Topic.Trim(),
            Duration = string.IsNullOrWhiteSpace(dto.Duration) ? "60 dk" : dto.Duration.Trim(),
            Completed = false,
            CreatedAt = DateTime.UtcNow
        };

        _context.StudyTasks.Add(task);
        await _context.SaveChangesAsync();

        return Ok(MapToDto(task));
    }

    [HttpPatch("{id:int}/toggle")]
    public async Task<IActionResult> ToggleComplete(int id)
    {
        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var task = await _context.StudyTasks
            .FirstOrDefaultAsync(t => t.Id == id && t.StudentId == userId);

        if (task == null)
            return NotFound(new { message = "Çalışma görevi bulunamadı." });

        task.Completed = !task.Completed;
        await _context.SaveChangesAsync();

        return Ok(MapToDto(task));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var task = await _context.StudyTasks
            .FirstOrDefaultAsync(t => t.Id == id && t.StudentId == userId);

        if (task == null)
            return NotFound(new { message = "Çalışma görevi bulunamadı." });

        _context.StudyTasks.Remove(task);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}