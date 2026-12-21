using System.Security.Claims;
using DenemeAnaliziAPI.Data;
using DenemeAnaliziAPI.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DenemeAnaliziAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class UsersController : ControllerBase
{
    private readonly AppDbContext _context;

    public UsersController(AppDbContext context)
    {
        _context = context;
    }

    // PUT: api/users/profile (Öğrenci & Öğretmen Profil ve KVKK Güncelleme)
    [HttpPut("profile")]
    public async Task<ActionResult<AuthResponseDto>> UpdateProfile([FromBody] UpdateUserProfileDto dto)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdClaim, out int userId))
            return Unauthorized();

        var user = await _context.Users.FindAsync(userId);
        if (user == null)
            return NotFound(new { message = "Kullanıcı bulunamadı." });

        var normalizedEmail = dto.Email.Trim().ToLower();
        bool emailExists = await _context.Users.AnyAsync(u => u.Id != userId && u.Email.ToLower() == normalizedEmail);
        if (emailExists)
            return BadRequest(new { message = "Bu e-posta adresi başka bir hesapta kullanılıyor." });

        user.FullName = dto.FullName.Trim();
        user.Email = normalizedEmail;
        user.Phone = string.IsNullOrWhiteSpace(dto.Phone) ? null : dto.Phone.Trim();

        if (user.Role == "Student")
        {
            if (dto.TargetNet.HasValue)
                user.TargetNet = Math.Clamp(dto.TargetNet.Value, 1m, 120m);
            if (dto.TargetNetAyt.HasValue)
                user.TargetNetAyt = Math.Clamp(dto.TargetNetAyt.Value, 1m, 80m);
            user.TargetUniversity = string.IsNullOrWhiteSpace(dto.TargetUniversity) ? null : dto.TargetUniversity.Trim();
            user.HideNameInRanking = dto.HideNameInRanking;
            user.ExamNotifications = dto.ExamNotifications;
        }
        else if (user.Role == "Teacher")
        {
            if (!string.IsNullOrWhiteSpace(dto.Branch))
                user.Branch = dto.Branch.Trim();
            if (!string.IsNullOrWhiteSpace(dto.OfficeRoom))
                user.OfficeRoom = dto.OfficeRoom.Trim();
        }

        await _context.SaveChangesAsync();

        var currentToken = Request.Headers.Authorization.ToString().Replace("Bearer ", "");
        return Ok(new AuthResponseDto
        {
            Token = currentToken,
            Id = user.Id,
            FullName = user.FullName,
            Email = user.Email,
            Role = user.Role,
            StudentNumber = user.StudentNumber,
            Classroom = user.Classroom,
            Grade = user.Grade,
            Track = user.Track,
            TargetNet = user.TargetNet,
            TargetNetAyt = user.TargetNetAyt,
            Branch = user.Branch,
            OfficeRoom = user.OfficeRoom,
            Phone = user.Phone,
            TargetUniversity = user.TargetUniversity,
            HideNameInRanking = user.HideNameInRanking,
            ExamNotifications = user.ExamNotifications
        });
    }

    // PUT: api/users/change-password (Şifre Değiştirme)
    [HttpPut("change-password")]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdClaim, out int userId))
            return Unauthorized();

        var user = await _context.Users.FindAsync(userId);
        if (user == null)
            return NotFound(new { message = "Kullanıcı bulunamadı." });

        if (!BCrypt.Net.BCrypt.Verify(dto.CurrentPassword, user.PasswordHash))
            return BadRequest(new { message = "Mevcut şifreniz hatalı." });

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);
        await _context.SaveChangesAsync();

        return Ok(new { message = "Şifreniz başarıyla güncellendi." });
    }

    // GET: api/users/students (Sadece Öğretmen)
    [Authorize(Roles = "Teacher")]
    [HttpGet("students")]
    public async Task<ActionResult<List<StudentListItemDto>>> GetAllStudents()
    {
        var students = await _context.Users
            .Where(u => u.Role == "Student")
            .OrderBy(u => u.Classroom)
            .ThenBy(u => u.FullName)
            .Select(u => new StudentListItemDto
            {
                Id = u.Id,
                FullName = u.FullName,
                Email = u.Email,
                StudentNumber = u.StudentNumber ?? "",
                Classroom = u.Classroom ?? "Belirtilmedi",
                Grade = u.Grade ?? "12. Sınıf",
                Track = u.Track ?? "Sayısal",
                TargetNet = u.TargetNet ?? 95.00m,
                TargetNetAyt = u.TargetNetAyt ?? 55.00m
            })
            .ToListAsync();

        return Ok(students);
    }

    // PUT: api/users/students/{id} (Sadece Öğretmen)
    [Authorize(Roles = "Teacher")]
    [HttpPut("students/{id:int}")]
    public async Task<ActionResult<StudentListItemDto>> UpdateStudentAcademic(int id, [FromBody] UpdateStudentAcademicDto dto)
    {
        var student = await _context.Users.FirstOrDefaultAsync(u => u.Id == id && u.Role == "Student");
        if (student == null)
            return NotFound(new { message = "Öğrenci kaydı bulunamadı." });

        var trimmedNumber = dto.StudentNumber.Trim();
        bool numberExists = await _context.Users.AnyAsync(u => u.Id != id && u.StudentNumber == trimmedNumber);
        if (numberExists)
            return BadRequest(new { message = "Bu öğrenci numarası başka bir öğrenciye tanımlı." });

        student.StudentNumber = trimmedNumber;
        student.Classroom = dto.Classroom.Trim();
        student.Grade = dto.Grade.Trim();
        student.Track = dto.Track.Trim();

        await _context.SaveChangesAsync();

        return Ok(new StudentListItemDto
        {
            Id = student.Id,
            FullName = student.FullName,
            Email = student.Email,
            StudentNumber = student.StudentNumber ?? "",
            Classroom = student.Classroom ?? "Belirtilmedi",
            Grade = student.Grade ?? "12. Sınıf",
            Track = student.Track ?? "Sayısal",
            TargetNet = student.TargetNet ?? 95.00m,
            TargetNetAyt = student.TargetNetAyt ?? 55.00m
        });
    }
}