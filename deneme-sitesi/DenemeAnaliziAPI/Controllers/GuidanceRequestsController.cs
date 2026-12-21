using System.Globalization;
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
public class GuidanceRequestsController : ControllerBase
{
    private readonly AppDbContext _context;

    public GuidanceRequestsController(AppDbContext context)
    {
        _context = context;
    }

    public record CreateGuidanceRequestDto(string Topic, string PreferredSchedule, string? Note);
    public record UpdateGuidanceStatusDto(string Status);

    private static object MapToDto(GuidanceRequest r) => new
    {
        id = r.Id.ToString(),
        studentId = r.StudentId.ToString(),
        studentName = r.StudentName,
        studentNumber = r.StudentNumber,
        classroom = r.Classroom,
        track = r.Track,
        topic = r.Topic,
        preferredSchedule = r.PreferredSchedule,
        note = r.Note ?? string.Empty,
        status = r.Status,
        createdAt = r.CreatedAt.ToLocalTime().ToString("dd MMM HH:mm", new CultureInfo("tr-TR"))
    };

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var role = User.FindFirstValue(ClaimTypes.Role);

        var query = _context.GuidanceRequests.AsNoTracking();
        if (role == "Student")
            query = query.Where(r => r.StudentId == userId);

        var list = await query
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();

        return Ok(list.Select(MapToDto));
    }

    [HttpPost]
    [Authorize(Roles = "Student")]
    public async Task<IActionResult> Create([FromBody] CreateGuidanceRequestDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Topic) || string.IsNullOrWhiteSpace(dto.PreferredSchedule))
            return BadRequest(new { message = "Görüşme konusu ve tercih edilen zaman zorunludur." });

        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var student = await _context.Users.FindAsync(userId);
        if (student == null)
            return NotFound(new { message = "Öğrenci kaydı bulunamadı." });

        var entity = new GuidanceRequest
        {
            StudentId = student.Id,
            StudentName = student.FullName,
            StudentNumber = student.StudentNumber ?? string.Empty,
            Classroom = student.Classroom ?? "12-A",
            Track = student.Track ?? "Sayısal",
            Topic = dto.Topic.Trim(),
            PreferredSchedule = dto.PreferredSchedule.Trim(),
            Note = dto.Note?.Trim(),
            Status = "Onay Bekliyor",
            CreatedAt = DateTime.UtcNow
        };

        _context.GuidanceRequests.Add(entity);
        await _context.SaveChangesAsync();

        return Ok(MapToDto(entity));
    }

    [HttpPatch("{id:int}/status")]
    [Authorize(Roles = "Teacher")]
    public async Task<IActionResult> UpdateStatus(int id, [FromBody] UpdateGuidanceStatusDto dto)
    {
        if (dto.Status is not ("Onaylandı" or "Reddedildi" or "Onay Bekliyor"))
            return BadRequest(new { message = "Geçersiz randevu durumu." });

        var entity = await _context.GuidanceRequests.FindAsync(id);
        if (entity == null)
            return NotFound(new { message = "Randevu talebi bulunamadı." });

        entity.Status = dto.Status;
        await _context.SaveChangesAsync();

        return Ok(MapToDto(entity));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var role = User.FindFirstValue(ClaimTypes.Role);

        var entity = await _context.GuidanceRequests.FindAsync(id);
        if (entity == null)
            return NotFound(new { message = "Randevu talebi bulunamadı." });

        if (role != "Teacher" && entity.StudentId != userId)
            return Forbid();

        _context.GuidanceRequests.Remove(entity);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}