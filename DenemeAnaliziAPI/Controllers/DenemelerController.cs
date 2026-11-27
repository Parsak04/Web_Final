using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace DenemeAnalizAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class DenemelerController : ControllerBase
    {
        private readonly string _baglantiCumlesi;

        public DenemelerController(IConfiguration configuration)
        {
            _baglantiCumlesi = configuration.GetConnectionString("DefaultConnection")!;
        }

        // 1. HAFTALIK SIRALAMA (Sadece hocanın yayınladığı EN SON denemeyi getirir)
        [HttpGet("haftalik-siralama")]
        public IActionResult HaftalikSiralamaGetir()
        {
            var siralamaListesi = new List<object>();

            using (SqlConnection conn = new SqlConnection(_baglantiCumlesi))
            {
                conn.Open();

                // SiralamaYayinlandiMi = 1 olan en son deneme adını bul ve nete göre sırala
                string sql = @"
                    SELECT 
                        CONCAT(k.Ad, ' ', k.Soyad) AS OgrenciAdSoyad,
                        s.SinifAdi,
                        d.DenemeAdi,
                        d.DenemeTarihi,
                        SUM(ds.Net) AS ToplamNet
                    FROM Denemeler d
                    INNER JOIN Kullanicilar k ON d.KullaniciID = k.KullaniciID
                    INNER JOIN Siniflar s ON k.SinifID = s.SinifID
                    INNER JOIN DersSonuclari ds ON d.DenemeID = ds.DenemeID
                    WHERE d.SiralamaYayinlandiMi = 1
                      AND d.DenemeAdi = (
                          SELECT TOP 1 DenemeAdi 
                          FROM Denemeler 
                          WHERE SiralamaYayinlandiMi = 1 
                          ORDER BY DenemeTarihi DESC
                      )
                    GROUP BY k.Ad, k.Soyad, s.SinifAdi, d.DenemeAdi, d.DenemeTarihi
                    ORDER BY ToplamNet DESC";

                using (SqlCommand cmd = new SqlCommand(sql, conn))
                using (SqlDataReader reader = cmd.ExecuteReader())
                {
                    int sira = 1;
                    while (reader.Read())
                    {
                        siralamaListesi.Add(new
                        {
                            Sira = sira++,
                            Ogrenci = reader["OgrenciAdSoyad"].ToString(),
                            Sinif = reader["SinifAdi"].ToString(),
                            DenemeAdi = reader["DenemeAdi"].ToString(),
                            Tarih = Convert.ToDateTime(reader["DenemeTarihi"]).ToString("dd.MM.yyyy"),
                            ToplamNet = Convert.ToDecimal(reader["ToplamNet"])
                        });
                    }
                }
            }

            return Ok(siralamaListesi);
        }

        // 2. ÖĞRENCİ PROFİLİ (Sadece ilgili öğrencinin kendi denemelerini getirir)
        [HttpGet("ogrenci/{kullaniciId}")]
        public IActionResult OgrenciDenemeleriniGetir(int kullaniciId)
        {
            var denemeler = new List<object>();

            using (SqlConnection conn = new SqlConnection(_baglantiCumlesi))
            {
                conn.Open();
                string sql = @"
                    SELECT 
                        d.DenemeID,
                        d.DenemeAdi,
                        d.YayinEvi,
                        d.DenemeTarihi,
                        dr.DersAdi,
                        ds.DogruSayisi,
                        ds.YanlisSayisi,
                        ds.BosSayisi,
                        ds.Net
                    FROM Denemeler d
                    INNER JOIN DersSonuclari ds ON d.DenemeID = ds.DenemeID
                    INNER JOIN Dersler dr ON ds.DersID = dr.DersID
                    WHERE d.KullaniciID = @KullaniciID
                    ORDER BY d.DenemeTarihi DESC";

                using (SqlCommand cmd = new SqlCommand(sql, conn))
                {
                    cmd.Parameters.AddWithValue("@KullaniciID", kullaniciId);
                    using (SqlDataReader reader = cmd.ExecuteReader())
                    {
                        while (reader.Read())
                        {
                            denemeler.Add(new
                            {
                                DenemeID = Convert.ToInt32(reader["DenemeID"]),
                                DenemeAdi = reader["DenemeAdi"].ToString(),
                                YayinEvi = reader["YayinEvi"].ToString(),
                                Tarih = Convert.ToDateTime(reader["DenemeTarihi"]).ToString("dd.MM.yyyy"),
                                Ders = reader["DersAdi"].ToString(),
                                Dogru = Convert.ToInt32(reader["DogruSayisi"]),
                                Yanlis = Convert.ToInt32(reader["YanlisSayisi"]),
                                Bos = Convert.ToInt32(reader["BosSayisi"]),
                                Net = Convert.ToDecimal(reader["Net"])
                            });
                        }
                    }
                }
            }

            return Ok(denemeler);
        }

        // 3. ÖĞRETMEN ONAYI (Belirli bir denemenin sıralamasını öğrencilere açar)
        [HttpPost("yayinla")]
        public IActionResult SiralamayiYayinla([FromQuery] string denemeAdi)
        {
            using (SqlConnection conn = new SqlConnection(_baglantiCumlesi))
            {
                conn.Open();
                string sql = "UPDATE Denemeler SET SiralamaYayinlandiMi = 1 WHERE DenemeAdi = @DenemeAdi";
                using (SqlCommand cmd = new SqlCommand(sql, conn))
                {
                    cmd.Parameters.AddWithValue("@DenemeAdi", denemeAdi);
                    int etkilenen = cmd.ExecuteNonQuery();
                    return Ok(new { Mesaj = $"{denemeAdi} sıralaması yayınlandı.", EtkilenenKayit = etkilenen });
                }
            }
        }
    }
}