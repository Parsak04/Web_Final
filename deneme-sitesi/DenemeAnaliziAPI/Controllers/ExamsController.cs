using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Security.Claims;
using System.Text;
using DenemeAnaliziAPI.Data;
using DenemeAnaliziAPI.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DenemeAnaliziAPI.Controllers;

public class UploadOpticalExamDto
{
    [Required] public string Title { get; set; } = string.Empty;
    [Required] public string Publisher { get; set; } = string.Empty;
    [Required] public string ExamType { get; set; } = "TYT"; // "TYT" veya "AYT"
    [Required] public string ExamDate { get; set; } = string.Empty;
    [Required] public IFormFile OpticalFile { get; set; } = null!;
    public IFormFile? AnswerKeyFile { get; set; }
}

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ExamsController : ControllerBase
{
    private readonly AppDbContext _context;
    private static readonly CultureInfo TrCulture = new("tr-TR");

    public ExamsController(AppDbContext context)
    {
        _context = context;
    }

    // =========================================================================
    // 1. TÜM DENEMELER VE KURUM ORTALAMALARI (ÖĞRETMEN & GENEL ÖZET)
    // GET: api/exams
    // =========================================================================
    [HttpGet]
    public async Task<IActionResult> GetAllExams()
    {
        var exams = await _context.Exams
            .Include(e => e.Results)
            .OrderByDescending(e => e.ExamDate)
            .ThenByDescending(e => e.Id)
            .ToListAsync();

        var tytResults = exams.Where(e => e.ExamType == "TYT").SelectMany(e => e.Results).ToList();
        var aytResults = exams.Where(e => e.ExamType == "AYT").SelectMany(e => e.Results).ToList();

        var examList = exams.Select(e => new
        {
            id = e.Id,
            title = e.Title,
            publisher = e.Publisher,
            examType = e.ExamType,
            date = e.ExamDate.ToString("dd MMMM yyyy", TrCulture),
            rawDate = e.ExamDate.ToString("yyyy-MM-dd"),
            totalParticipants = e.Results.Count,
            averageNet = e.Results.Any() ? Math.Round(e.Results.Average(r => r.TotalNet), 2) : 0m
        });

        return Ok(new
        {
            exams = examList,
            tytAverageNet = tytResults.Any() ? Math.Round(tytResults.Average(r => r.TotalNet), 2) : 0m,
            aytAverageNet = aytResults.Any() ? Math.Round(aytResults.Average(r => r.TotalNet), 2) : 0m
        });
    }

    // =========================================================================
    // 2. ÖĞRENCİNİN KENDİ DENEME SONUÇLARI VE DİJİTAL OPTİK KARNESİ
    // GET: api/exams/my-results
    // =========================================================================
    [Authorize(Roles = "Student")]
    [HttpGet("my-results")]
    public async Task<IActionResult> GetMyResults()
    {
        var studentId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        var myResults = await _context.ExamResults
            .Where(r => r.StudentId == studentId)
            .Include(r => r.Exam)
                .ThenInclude(e => e.Results)
            .Include(r => r.SubjectResults)
            .Include(r => r.QuestionDetails)
            .OrderByDescending(r => r.Exam.ExamDate)
            .ThenByDescending(r => r.Exam.Id)
            .ToListAsync();

        var response = myResults.Select(r => new
        {
            id = $"ex-{r.ExamId}",
            examId = r.ExamId,
            title = r.Exam.Title,
            publisher = r.Exam.Publisher,
            examType = r.Exam.ExamType,
            date = r.Exam.ExamDate.ToString("dd MMMM yyyy", TrCulture),
            booklet = r.Booklet,
            totalNet = r.TotalNet,
            score = r.Score,
            institutionRank = r.InstitutionRank,
            totalParticipants = r.Exam.Results.Count,
            subjects = r.SubjectResults
                .OrderBy(s => s.Id)
                .Select(s => new
                {
                    name = s.SubjectName,
                    correct = s.CorrectCount,
                    wrong = s.WrongCount,
                    empty = s.EmptyCount,
                    net = s.Net
                }),
            questions = r.QuestionDetails
                .OrderBy(q => q.QuestionNo)
                .Select(q => new
                {
                    questionNo = q.QuestionNo,
                    subject = q.SubjectName,
                    topic = q.Topic,
                    studentAnswer = q.StudentAnswer,
                    correctAnswer = q.CorrectAnswer,
                    status = q.Status
                })
        });

        return Ok(response);
    }

    // =========================================================================
    // 3. HAFTALIK NET GELİŞİM GRAFİĞİ (ÖĞRENCİ NETİ VS KURUM ORTALAMASI)
    // GET: api/exams/weekly-progression
    // =========================================================================
    [Authorize(Roles = "Student")]
    [HttpGet("weekly-progression")]
    public async Task<IActionResult> GetWeeklyProgression()
    {
        var studentId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        var tytExams = await _context.Exams
            .Where(e => e.ExamType == "TYT" && e.Results.Any(r => r.StudentId == studentId))
            .Include(e => e.Results)
            .OrderBy(e => e.ExamDate)
            .ThenBy(e => e.Id)
            .Take(8)
            .ToListAsync();

        var progression = tytExams.Select((exam, idx) =>
        {
            var studentRes = exam.Results.First(r => r.StudentId == studentId);
            var avg = exam.Results.Any() ? Math.Round(exam.Results.Average(r => r.TotalNet), 2) : 0m;
            return new
            {
                week = $"Deneme #{idx + 1}",
                examTitle = exam.Title,
                studentNet = studentRes.TotalNet,
                avgNet = avg
            };
        });

        return Ok(progression);
    }

    // =========================================================================
    // 4. HAFTALIK KURUM SIRALAMASI (TYT / AYT DESTEKLİ & KVKK MASKELEMELİ)
    // GET: api/exams/leaderboard?examType=TYT
    // =========================================================================
    [HttpGet("leaderboard")]
    public async Task<IActionResult> GetLeaderboard([FromQuery] string? examType = "TYT")
    {
        var currentUserId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var normalizedType = string.Equals(examType, "AYT", StringComparison.OrdinalIgnoreCase)
            ? "AYT"
            : "TYT";

        var latestExam = await _context.Exams
            .Where(e => e.ExamType == normalizedType && e.Results.Any())
            .OrderByDescending(e => e.ExamDate)
            .ThenByDescending(e => e.Id)
            .FirstOrDefaultAsync();

        if (latestExam == null)
            return Ok(Array.Empty<object>());

        var prevExam = await _context.Exams
            .Where(e => e.ExamType == normalizedType && e.Id != latestExam.Id && e.Results.Any())
            .OrderByDescending(e => e.ExamDate)
            .ThenByDescending(e => e.Id)
            .FirstOrDefaultAsync();

        var prevRanks = prevExam != null
            ? await _context.ExamResults
                .Where(r => r.ExamId == prevExam.Id)
                .ToDictionaryAsync(r => r.StudentId, r => r.InstitutionRank)
            : new Dictionary<int, int>();

        var currentResults = await _context.ExamResults
            .Where(r => r.ExamId == latestExam.Id)
            .Include(r => r.Student)
            .Include(r => r.SubjectResults)
            .OrderBy(r => r.InstitutionRank)
            .ToListAsync();

        var leaderboard = currentResults.Select(r =>
        {
            var isMe = r.StudentId == currentUserId;
            var rawName = r.Student.FullName.Trim();
            var displayName = (r.Student.HideNameInRanking && !isMe)
                ? MaskFullName(rawName)
                : rawName;

            decimal GetNet(string keyword) =>
                r.SubjectResults.FirstOrDefault(s => s.SubjectName.Contains(keyword, StringComparison.OrdinalIgnoreCase))?.Net ?? 0m;

            bool isAyt = normalizedType == "AYT";

            return new
            {
                id = r.StudentId.ToString(),
                rank = r.InstitutionRank,
                previousRank = prevRanks.TryGetValue(r.StudentId, out var oldRank) ? oldRank : r.InstitutionRank,
                fullName = displayName,
                grade = r.Student.Grade ?? "12. Sınıf",
                track = r.Student.Track ?? "Sayısal",
                turkceNet = isAyt ? GetNet("AYT Matematik") : GetNet("Türkçe"),
                matNet = isAyt ? GetNet("Fizik") : GetNet("Matematik"),
                fenNet = isAyt
                    ? GetNet("Kimya")
                    : (GetNet("Fen") > 0 ? GetNet("Fen") : (GetNet("Fizik") + GetNet("Kimya") + GetNet("Biyoloji"))),
                sosyalNet = isAyt ? GetNet("Biyoloji") : GetNet("Sosyal"),
                totalNet = r.TotalNet,
                score = r.Score,
                isCurrentUser = isMe
            };
        });

        return Ok(leaderboard);
    }

    // =========================================================================
    // 5. KONU ANALİZİ & KAZANIM HATA MATRİSİ (ÖĞRENCİ)
    // GET: api/exams/topic-analysis
    // =========================================================================
    [Authorize(Roles = "Student")]
    [HttpGet("topic-analysis")]
    public async Task<IActionResult> GetTopicAnalysis()
    {
        var studentId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        var details = await _context.ExamQuestionDetails
            .Where(q => q.ExamResult.StudentId == studentId)
            .ToListAsync();

        var grouped = details
            .GroupBy(q => new { q.SubjectName, q.Topic })
            .Select((g, index) =>
            {
                int total = g.Count();
                int correct = g.Count(x => x.Status == "correct");
                int wrong = g.Count(x => x.Status == "wrong");
                int empty = g.Count(x => x.Status == "empty");
                double accuracy = total > 0 ? (double)correct / total * 100.0 : 0;

                string risk = accuracy < 50 ? "Kritik" : accuracy < 75 ? "Orta" : "İyi";

                return new
                {
                    id = $"topic-{index + 1}",
                    subject = g.Key.SubjectName,
                    topic = g.Key.Topic,
                    totalQuestions = total,
                    correct,
                    wrong,
                    empty,
                    riskLevel = risk
                };
            })
            .OrderByDescending(x => x.wrong)
            .ThenBy(x => x.correct)
            .ToList();

        return Ok(grouped);
    }

    // =========================================================================
    // 6. ÖĞRETMEN REHBERLİK TABLOSU İÇİN ÖĞRENCİLERİN SON TYT NETLERİ
    // GET: api/exams/student-latest-nets
    // =========================================================================
    [Authorize(Roles = "Teacher")]
    [HttpGet("student-latest-nets")]
    public async Task<IActionResult> GetStudentLatestNets()
    {
        var results = await _context.ExamResults
            .Include(r => r.Exam)
            .Where(r => r.Exam.ExamType == "TYT")
            .OrderByDescending(r => r.Exam.ExamDate)
            .ThenByDescending(r => r.Id)
            .ToListAsync();

        var latestByStudent = results
            .GroupBy(r => r.StudentId)
            .ToDictionary(g => g.Key, g => g.First().TotalNet);

        return Ok(latestByStudent);
    }

    // =========================================================================
    // 7. OPTİK OKUYUCU DOSYASI YÜKLEME VE DEĞERLENDİRME (ÖĞRETMEN)
    // POST: api/exams/upload-optical
    // =========================================================================
    [Authorize(Roles = "Teacher")]
    [HttpPost("upload-optical")]
    public async Task<IActionResult> UploadOptical([FromForm] UploadOpticalExamDto dto)
    {
        if (dto.OpticalFile == null || dto.OpticalFile.Length == 0)
            return BadRequest(new { message = "Lütfen geçerli bir optik dosya (.DAT / .TXT) seçin." });

        var examType = dto.ExamType.Trim().ToUpper() == "AYT" ? "AYT" : "TYT";
        if (!DateTime.TryParse(dto.ExamDate, out var parsedDate))
            parsedDate = DateTime.Today;

        var teacherId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        var opticalLines = await ReadLinesAsync(dto.OpticalFile);
        if (opticalLines.Count == 0)
            return BadRequest(new { message = "Yüklenen optik dosya boş." });

        var answerKeys = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

        if (dto.AnswerKeyFile != null && dto.AnswerKeyFile.Length > 0)
        {
            var keyLines = await ReadLinesAsync(dto.AnswerKeyFile);
            ParseKeyLines(keyLines, answerKeys);
        }

        var studentLines = new List<string>();
        foreach (var line in opticalLines)
        {
            if (line.StartsWith("KEY", StringComparison.OrdinalIgnoreCase) ||
                line.StartsWith("ANAHTAR", StringComparison.OrdinalIgnoreCase))
            {
                ParseKeyLines(new[] { line }, answerKeys);
            }
            else
            {
                studentLines.Add(line);
            }
        }

        int expectedQuestionCount = examType == "TYT" ? 120 : 80;
        if (!answerKeys.ContainsKey("A"))
            answerKeys["A"] = BuildDefaultAnswerKey(expectedQuestionCount, shift: 0);
        if (!answerKeys.ContainsKey("B"))
            answerKeys["B"] = BuildDefaultAnswerKey(expectedQuestionCount, shift: 1);

        var studentsByNo = await _context.Users
            .Where(u => u.Role == "Student" && u.StudentNumber != null)
            .ToDictionaryAsync(u => u.StudentNumber!.Trim(), u => u);

        // AYT puanı hesaplanırken öğrencilerin son TYT netlerini (%40 TYT + %60 AYT) dahil etmek için çek
        var latestTytNets = examType == "AYT"
            ? (await _context.ExamResults
                .Include(r => r.Exam)
                .Where(r => r.Exam.ExamType == "TYT")
                .OrderByDescending(r => r.Exam.ExamDate)
                .ThenByDescending(r => r.Id)
                .ToListAsync())
                .GroupBy(r => r.StudentId)
                .ToDictionary(g => g.Key, g => g.First().TotalNet)
            : new Dictionary<int, decimal>();

        var exam = new Exam
        {
            Title = dto.Title.Trim(),
            Publisher = dto.Publisher.Trim(),
            ExamType = examType,
            ExamDate = parsedDate,
            CreatedByTeacherId = teacherId,
            CreatedAt = DateTime.Now
        };

        var gradedResults = new List<ExamResult>();
        var unmatchedNumbers = new List<string>();
        var topicCatalog = GetTopicCatalog(examType);

        foreach (var rawLine in studentLines)
        {
            if (!TryParseOpticalStudentLine(rawLine, out var studentNo, out var booklet, out var answers))
                continue;

            if (!studentsByNo.TryGetValue(studentNo, out var student))
            {
                unmatchedNumbers.Add(studentNo);
                continue;
            }

            if (gradedResults.Any(r => r.StudentId == student.Id))
                continue;

            var key = answerKeys.TryGetValue(booklet, out var bKey) ? bKey : answerKeys["A"];
            int evalLength = Math.Min(expectedQuestionCount, Math.Min(key.Length, answers.Length));

            var examResult = new ExamResult
            {
                Exam = exam,
                StudentId = student.Id,
                Booklet = booklet
            };

            var subjectBuckets = new Dictionary<string, (int correct, int wrong, int empty)>();

            for (int i = 0; i < evalLength; i++)
            {
                int qNo = i + 1;
                char correctChar = char.ToUpperInvariant(key[i]);
                char studentChar = char.ToUpperInvariant(answers[i]);

                bool isAnswered = studentChar is 'A' or 'B' or 'C' or 'D' or 'E';
                string status = !isAnswered
                    ? "empty"
                    : (studentChar == correctChar ? "correct" : "wrong");

                var (subjectName, topicName) = topicCatalog[i];

                if (!subjectBuckets.ContainsKey(subjectName))
                    subjectBuckets[subjectName] = (0, 0, 0);

                var cur = subjectBuckets[subjectName];
                if (status == "correct") cur.correct++;
                else if (status == "wrong") cur.wrong++;
                else cur.empty++;
                subjectBuckets[subjectName] = cur;

                examResult.QuestionDetails.Add(new ExamQuestionDetail
                {
                    QuestionNo = qNo,
                    SubjectName = subjectName,
                    Topic = topicName,
                    StudentAnswer = isAnswered ? studentChar.ToString() : "-",
                    CorrectAnswer = correctChar.ToString(),
                    Status = status
                });
            }

            decimal totalNet = 0m;
            foreach (var kv in subjectBuckets)
            {
                var (c, w, emp) = kv.Value;
                decimal net = Math.Round(c - (w / 4.0m), 2);
                totalNet += net;

                examResult.SubjectResults.Add(new ExamSubjectResult
                {
                    SubjectName = kv.Key,
                    CorrectCount = c,
                    WrongCount = w,
                    EmptyCount = emp,
                    Net = net
                });
            }

            examResult.TotalNet = Math.Round(totalNet, 2);

            if (examType == "TYT")
            {
                examResult.Score = Math.Round(100m + totalNet * 3.3m, 2);
            }
            else
            {
                bool hasTyt = latestTytNets.TryGetValue(student.Id, out var tytNet);
                examResult.Score = hasTyt
                    ? Math.Round(100m + (tytNet * 1.32m) + (totalNet * 3.0m), 2)
                    : Math.Round(100m + totalNet * 3.8m, 2);
            }

            gradedResults.Add(examResult);
        }

        if (gradedResults.Count == 0)
        {
            return BadRequest(new
            {
                message = "Optik dosyadaki öğrenci numaraları sistemde kayıtlı hiçbir öğrenciyle eşleşmedi.",
                unmatchedNumbers
            });
        }

        var ranked = gradedResults.OrderByDescending(r => r.TotalNet).ToList();
        for (int i = 0; i < ranked.Count; i++)
        {
            ranked[i].InstitutionRank = i + 1;
        }

        exam.Results = ranked;
        _context.Exams.Add(exam);

        _context.Announcements.Add(new Announcement
        {
            Badge = "SINAV",
            ScheduleText = parsedDate.ToString("dd MMMM yyyy", TrCulture),
            Title = $"{exam.Title} Sonuçları Açıklandı",
            Message = $"{exam.Publisher} optik değerlendirmesi tamamlandı ({ranked.Count} öğrenci). Dijital optik karneni inceleyebilirsin.",
            TargetTab = "exams",
            CreatedByTeacherId = teacherId,
            CreatedAt = DateTime.Now
        });

        await _context.SaveChangesAsync();

        return Ok(new
        {
            examId = exam.Id,
            title = exam.Title,
            publisher = exam.Publisher,
            examType = exam.ExamType,
            date = exam.ExamDate.ToString("dd MMMM yyyy", TrCulture),
            processedStudents = ranked.Count,
            averageNet = Math.Round(ranked.Average(r => r.TotalNet), 2),
            unmatchedNumbers
        });
    }

    // =========================================================================
    // 8. SINAV SİLME (HATALI YÜKLEME DURUMUNDA)
    // DELETE: api/exams/{id}
    // =========================================================================
    [Authorize(Roles = "Teacher")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteExam(int id)
    {
        var exam = await _context.Exams
            .Include(e => e.Results)
                .ThenInclude(r => r.SubjectResults)
            .Include(e => e.Results)
                .ThenInclude(r => r.QuestionDetails)
            .FirstOrDefaultAsync(e => e.Id == id);

        if (exam == null)
            return NotFound(new { message = "Sınav bulunamadı." });

        foreach (var res in exam.Results)
        {
            _context.ExamQuestionDetails.RemoveRange(res.QuestionDetails);
            _context.ExamSubjectResults.RemoveRange(res.SubjectResults);
        }
        _context.ExamResults.RemoveRange(exam.Results);
        _context.Exams.Remove(exam);

        await _context.SaveChangesAsync();
        return NoContent();
    }

    // =========================================================================
    // YARDIMCI METOTLAR (OPTİK PARSER & KONU KATALOĞU)
    // =========================================================================

    private static async Task<List<string>> ReadLinesAsync(IFormFile file)
    {
        var lines = new List<string>();
        using var stream = file.OpenReadStream();
        using var reader = new StreamReader(stream, Encoding.UTF8);
        while (!reader.EndOfStream)
        {
            var line = await reader.ReadLineAsync();
            if (!string.IsNullOrWhiteSpace(line) && !line.TrimStart().StartsWith("#"))
                lines.Add(line.TrimEnd());
        }
        return lines;
    }

    private static void ParseKeyLines(IEnumerable<string> lines, Dictionary<string, string> target)
    {
        foreach (var raw in lines)
        {
            var parts = raw.Split(new[] { ';', '|', ',' }, StringSplitOptions.TrimEntries);
            if (parts.Length >= 3 && (parts[0].Equals("KEY", StringComparison.OrdinalIgnoreCase) || parts[0].Equals("ANAHTAR", StringComparison.OrdinalIgnoreCase)))
            {
                var booklet = parts[1].ToUpperInvariant();
                if (booklet is "A" or "B")
                    target[booklet] = parts[2].ToUpperInvariant();
            }
            else if (parts.Length == 2 && (parts[0].Equals("A", StringComparison.OrdinalIgnoreCase) || parts[0].Equals("B", StringComparison.OrdinalIgnoreCase)))
            {
                target[parts[0].ToUpperInvariant()] = parts[1].ToUpperInvariant();
            }
            else if (parts.Length == 1 && parts[0].Length >= 40)
            {
                target["A"] = parts[0].ToUpperInvariant();
            }
        }
    }

    private static bool TryParseOpticalStudentLine(string rawLine, out string studentNo, out string booklet, out string answers)
    {
        studentNo = string.Empty;
        booklet = "A";
        answers = string.Empty;

        if (rawLine.Contains(';') || rawLine.Contains('|') || rawLine.Contains(','))
        {
            var parts = rawLine.Split(new[] { ';', '|', ',' }, StringSplitOptions.TrimEntries);
            if (parts.Length >= 3)
            {
                studentNo = parts[0];
                booklet = parts[1].ToUpperInvariant() == "B" ? "B" : "A";
                answers = parts[2];
                return !string.IsNullOrWhiteSpace(studentNo) && answers.Length > 0;
            }
            if (parts.Length == 2)
            {
                studentNo = parts[0];
                answers = parts[1];
                return !string.IsNullOrWhiteSpace(studentNo) && answers.Length > 0;
            }
        }

        var trimmed = rawLine.TrimStart();
        int idx = 0;
        while (idx < trimmed.Length && char.IsDigit(trimmed[idx]))
            idx++;

        if (idx == 0) return false;
        studentNo = trimmed[..idx];

        var rest = trimmed[idx..].TrimStart();
        if (rest.Length == 0) return false;

        if ((rest[0] == 'A' || rest[0] == 'B' || rest[0] == 'a' || rest[0] == 'b') && rest.Length > 10)
        {
            booklet = char.ToUpperInvariant(rest[0]).ToString();
            answers = rest[1..].TrimStart();
        }
        else
        {
            answers = rest;
        }

        return answers.Length > 0;
    }

    private static string BuildDefaultAnswerKey(int length, int shift)
    {
        char[] options = { 'A', 'B', 'C', 'D', 'E' };
        var sb = new StringBuilder(length);
        for (int i = 0; i < length; i++)
        {
            sb.Append(options[(i * 3 + 1 + shift) % 5]);
        }
        return sb.ToString();
    }

    private static string MaskFullName(string fullName)
    {
        var parts = fullName.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length <= 1) return fullName;
        return string.Join(" ", parts.Select((p, i) => i == 0 ? p : $"{p[0]}."));
    }

    private static List<(string Subject, string Topic)> GetTopicCatalog(string examType)
    {
        var list = new List<(string, string)>();

        if (examType == "TYT")
        {
            string[] trTopics = { "Sözcükte Anlam", "Cümlede Anlam", "Paragrafta Ana Düşünce", "Paragrafta Yapı", "Ses Bilgisi", "Yazım Kuralları", "Noktalama İşaretleri", "Sözcük Türleri" };
            string[] sosTopics = { "İlk Çağ Uygarlıkları", "İslam Tarihi", "Osmanlı Kültür ve Medeniyeti", "İklim Bilgisi", "Nüfus ve Yerleşme", "Bilgi Felsefesi", "İslam ve Bilim" };
            string[] matTopics = { "Temel Kavramlar", "Bölme Bölünebilme", "Üslü ve Köklü Sayılar", "Mutlak Değer", "Sayı ve Kesir Problemleri", "Fonksiyonlar ve Grafikler", "Permütasyon - Kombinasyon - Olasılık", "Üçgende Açı ve Benzerlik" };
            string[] fenTopics = { "Madde ve Özellikleri", "Hareket ve Kuvvet", "Optik ve Kırılma", "Atom ve Periyodik Sistem", "Mol Kavramı", "Kimyasal Türler", "Hücre Bölünmeleri", "Ekosistem Ekolojisi" };

            for (int i = 0; i < 40; i++) list.Add(("Türkçe", trTopics[i % trTopics.Length]));
            for (int i = 0; i < 20; i++) list.Add(("Sosyal Bilimler", sosTopics[i % sosTopics.Length]));
            for (int i = 0; i < 40; i++) list.Add(("Matematik", matTopics[i % matTopics.Length]));
            for (int i = 0; i < 20; i++) list.Add(("Fen Bilimleri", fenTopics[i % fenTopics.Length]));
        }
        else
        {
            string[] aytMatTopics = { "Polinomlar", "İkinci Dereceden Denklemler", "Parabol", "Trigonometri", "Logaritma", "Diziler", "Limit ve Süreklilik", "Türev", "İntegral", "Çember ve Daire" };
            string[] fizTopics = { "Vektörler ve Denge", "Atışlar", "İtme ve Momentum", "Çembersel Hareket", "Elektrik ve Manyetizma", "Dalga Mekaniği" };
            string[] kimTopics = { "Modern Atom Teorisi", "Gazlar", "Sıvı Çözeltiler", "Kimyasal Tepkimelerde Hız", "Kimyasal Denge", "Organik Kimya" };
            string[] biyoTopics = { "Sinir Sistemi", "Dolaşım Sistemi", "Solunum Sistemi", "Genden Proteine", "Fotosentez ve Kemosentez", "Bitki Biyolojisi" };

            for (int i = 0; i < 40; i++) list.Add(("AYT Matematik", aytMatTopics[i % aytMatTopics.Length]));
            for (int i = 0; i < 14; i++) list.Add(("Fizik", fizTopics[i % fizTopics.Length]));
            for (int i = 0; i < 13; i++) list.Add(("Kimya", kimTopics[i % kimTopics.Length]));
            for (int i = 0; i < 13; i++) list.Add(("Biyoloji", biyoTopics[i % biyoTopics.Length]));
        }

        return list;
    }
}