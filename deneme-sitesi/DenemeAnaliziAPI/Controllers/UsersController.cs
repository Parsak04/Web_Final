using DenemeAnaliziAPI.Data;
using DenemeAnaliziAPI.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DenemeAnaliziAPI.Controllers;

[ApiController]
[Route("api/[controller]")] // Adres: api/users
[Authorize(Roles = "Teacher")] // Sadece Teacher rolündeki JWT token'lar erişebilir
public class UsersController : ControllerBase
{
    private readonly AppDbContext _context;

    public UsersController(AppDbContext context)
    {
        _context = context;
    }

    // GET: api/users/students (Tüm öğrencileri listeler)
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
                TargetNet = u.TargetNet ?? 95.00m
            })
            .ToListAsync();

        return Ok(students);
    }

    // PUT: api/users/students/{id} (Öğrencinin numara, sınıf, şube ve bölümünü günceller)
    [HttpPut("students/{id:int}")]
    public async Task<ActionResult<StudentListItemDto>> UpdateStudentAcademic(int id, [FromBody] UpdateStudentAcademicDto dto)
    {
        var student = await _context.Users.FirstOrDefaultAsync(u => u.Id == id && u.Role == "Student");
        if (student == null)
            return NotFound(new { message = "Öğrenci kaydı bulunamadı." });

        var trimmedNumber = dto.StudentNumber.Trim();

        // Girilen öğrenci numarası başka bir öğrenciye ait mi kontrol et
        bool numberExists = await _context.Users
            .AnyAsync(u => u.Id != id && u.StudentNumber == trimmedNumber);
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
            TargetNet = student.TargetNet ?? 95.00m
        });
    }
}