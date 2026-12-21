using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using DenemeAnaliziAPI.Data;
using DenemeAnaliziAPI.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DenemeAnaliziAPI.Controllers;

public class CreateAnnouncementDto
{
    public string Badge { get; set; } = "GENEL";
    public string Schedule { get; set; } = string.Empty;
    [Required] public string Title { get; set; } = string.Empty;
    [Required] public string Message { get; set; } = string.Empty;
    public string TargetTab { get; set; } = "analysis";
}

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class AnnouncementsController : ControllerBase
{
    private readonly AppDbContext _context;

    public AnnouncementsController(AppDbContext context)
    {
        _context = context;
    }

    // GET: api/announcements
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var cutoffDate = DateTime.Now.AddDays(-30);

        var list = await _context.Announcements
            .Where(a => a.CreatedAt >= cutoffDate)
            .OrderByDescending(a => a.CreatedAt)
            .ThenByDescending(a => a.Id)
            .Select(a => new
            {
                id = a.Id,
                badge = a.Badge,
                schedule = a.ScheduleText,
                title = a.Title,
                message = a.Message,
                targetTab = a.TargetTab,
                createdAt = a.CreatedAt
            })
            .ToListAsync();

        return Ok(list);
    }

    // POST: api/announcements
    [Authorize(Roles = "Teacher")]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateAnnouncementDto dto)
    {
        var teacherId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        var entity = new Announcement
        {
            Badge = dto.Badge.Trim().ToUpper(),
            ScheduleText = dto.Schedule.Trim(),
            Title = dto.Title.Trim(),
            Message = dto.Message.Trim(),
            TargetTab = dto.TargetTab,
            CreatedByTeacherId = teacherId,
            CreatedAt = DateTime.Now
        };

        _context.Announcements.Add(entity);
        await _context.SaveChangesAsync();

        return Ok(new
        {
            id = entity.Id,
            badge = entity.Badge,
            schedule = entity.ScheduleText,
            title = entity.Title,
            message = entity.Message,
            targetTab = entity.TargetTab,
            createdAt = entity.CreatedAt
        });
    }

    // DELETE: api/announcements/{id}
    [Authorize(Roles = "Teacher")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var item = await _context.Announcements.FindAsync(id);
        if (item == null)
            return NotFound(new { message = "Duyuru bulunamadı." });

        _context.Announcements.Remove(item);
        await _context.SaveChangesAsync();
        return NoContent();
    }
}