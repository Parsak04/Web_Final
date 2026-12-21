using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using DenemeAnaliziAPI.Data;
using DenemeAnaliziAPI.DTOs;
using DenemeAnaliziAPI.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace DenemeAnaliziAPI.Controllers;

[ApiController]
[Route("api/[controller]")] // Sınıf adındaki "Controller" ekini atar -> URL: api/auth
public class AuthController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly IConfiguration _configuration;

    // Constructor (Dependency Injection):
    // Veritabanı bağlantısını ve appsettings.json ayarlarını buraya otomatik enjekte eder.
    public AuthController(AppDbContext context, IConfiguration configuration)
    {
        _context = context;
        _configuration = configuration;
    }

    // POST: api/auth/register (Yeni Kullanıcı Kaydı)
    [HttpPost("register")]
    public async Task<ActionResult<AuthResponseDto>> Register([FromBody] RegisterDto dto)
    {
        var normalizedEmail = dto.Email.Trim().ToLower();

        // 1. E-posta daha önce alınmış mı kontrol et
        if (await _context.Users.AnyAsync(u => u.Email.ToLower() == normalizedEmail))
            return BadRequest(new { message = "Bu e-posta adresi sistemde zaten kayıtlı." });

        // 2. Rol kontrolü
        if (dto.Role != "Student" && dto.Role != "Teacher")
            return BadRequest(new { message = "Geçersiz rol seçimi. 'Student' veya 'Teacher' olmalıdır." });

        // 3. Öğrenci ise öğrenci numarası zorunlu ve benzersiz olmalı
        if (dto.Role == "Student")
        {
            if (string.IsNullOrWhiteSpace(dto.StudentNumber))
                return BadRequest(new { message = "Öğrenci kaydı için öğrenci numarası zorunludur." });

            var trimmedNumber = dto.StudentNumber.Trim();
            if (await _context.Users.AnyAsync(u => u.StudentNumber == trimmedNumber))
                return BadRequest(new { message = "Bu öğrenci numarası başka bir öğrenciye tanımlı." });
        }

        // 4. Kullanıcıyı oluştur ve şifreyi BCrypt ile hash'le
        var newUser = new User
        {
            FullName = dto.FullName.Trim(),
            Email = normalizedEmail,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password),
            Role = dto.Role,
            StudentNumber = dto.Role == "Student" ? dto.StudentNumber?.Trim() : null,
            Classroom = dto.Role == "Student" ? (dto.Classroom ?? "12-A") : null,
            Grade = dto.Role == "Student" ? (dto.Grade ?? "12. Sınıf") : null,
            Track = dto.Role == "Student" ? (dto.Track ?? "Sayısal") : null,
            TargetNet = dto.Role == "Student" ? (dto.TargetNet ?? 95.00m) : null,
            Branch = dto.Role == "Teacher" ? (dto.Branch ?? "Branş Öğretmeni") : null,
            OfficeRoom = dto.Role == "Teacher" ? (dto.OfficeRoom ?? "Öğretmenler Odası") : null
        };

        _context.Users.Add(newUser);
        await _context.SaveChangesAsync();

        // 5. Kayıt sonrası hemen oturum açabilmesi için Token üret
        var token = GenerateJwtToken(newUser);
        return Ok(MapToAuthResponse(newUser, token));
    }

    // POST: api/auth/login (Kullanıcı Girişi)
    [HttpPost("login")]
    public async Task<ActionResult<AuthResponseDto>> Login([FromBody] LoginDto dto)
    {
        var normalizedEmail = dto.Email.Trim().ToLower();

        // 1. E-postaya göre kullanıcıyı bul
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail);
        if (user == null)
            return Unauthorized(new { message = "E-posta adresi veya şifre hatalı." });

        // 2. Girilen düz şifreyi veritabanındaki BCrypt hash'i ile karşılaştır
        bool isPasswordValid = BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash);
        if (!isPasswordValid)
            return Unauthorized(new { message = "E-posta adresi veya şifre hatalı." });

        // 3. Seçilen rol ile hesabın gerçek rolü uyuşuyor mu kontrol et
        if (!string.IsNullOrWhiteSpace(dto.Role) && user.Role != dto.Role)
            return Unauthorized(new { message = $"Bu hesap {(user.Role == "Teacher" ? "Öğretmen" : "Öğrenci")} rolüne aittir." });

        // 4. Token üret ve kullanıcı bilgilerini döndür
        var token = GenerateJwtToken(user);
        return Ok(MapToAuthResponse(user, token));
    }

    // GET: api/auth/me (Geçerli Token'ın sahibini getirir)
    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<AuthResponseDto>> GetCurrentUser()
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdClaim, out int userId))
            return Unauthorized();

        var user = await _context.Users.FindAsync(userId);
        if (user == null)
            return NotFound(new { message = "Kullanıcı bulunamadı." });

        var currentToken = Request.Headers.Authorization.ToString().Replace("Bearer ", "");
        return Ok(MapToAuthResponse(user, currentToken));
    }

    // JWT Token Üretici Metot
    private string GenerateJwtToken(User user)
    {
        var jwtSettings = _configuration.GetSection("JwtSettings");
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSettings["SecretKey"]!));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        // Token içerisine gömülecek dijital kimlik bilgileri (Claims)
        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Name, user.FullName),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim(ClaimTypes.Role, user.Role),
            new Claim("StudentNumber", user.StudentNumber ?? string.Empty)
        };

        var expiryMinutes = double.Parse(jwtSettings["ExpiryMinutes"] ?? "1440");

        var token = new JwtSecurityToken(
            issuer: jwtSettings["Issuer"],
            audience: jwtSettings["Audience"],
            claims: claims,
            expires: DateTime.Now.AddMinutes(expiryMinutes),
            signingCredentials: credentials
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    // Entity -> DTO Dönüştürücü Metot
    private static AuthResponseDto MapToAuthResponse(User user, string token)
    {
        return new AuthResponseDto
        {
            Token = token,
            Id = user.Id,
            FullName = user.FullName,
            Email = user.Email,
            Role = user.Role,
            StudentNumber = user.StudentNumber,
            Classroom = user.Classroom,
            Grade = user.Grade,
            Track = user.Track,
            TargetNet = user.TargetNet,
            Branch = user.Branch,
            OfficeRoom = user.OfficeRoom,
            Phone = user.Phone,
            TargetUniversity = user.TargetUniversity,
            HideNameInRanking = user.HideNameInRanking,
            ExamNotifications = user.ExamNotifications
        };
    }
}