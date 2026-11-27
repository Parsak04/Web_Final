/*
CREATE DATABASE DenemeAnalizDB;
GO
*/

USE DenemeAnalizDB;
GO

/*
CREATE TABLE Siniflar(
	SinifID INT IDENTITY(1,1) PRIMARY KEY,
	sinifAdi NVARCHAR(50) NOT NULL,
	AlanTuru NVARCHAR(20) NOT NULL,
	AkademikYil NVARCHAR(15) NOT NULL
);

CREATE TABLE Kullanicilar(
	KullaniciID INT IDENTITY(1,1) PRIMARY KEY,
	SinifID INT NULL FOREIGN KEY REFERENCES Siniflar(SinifID),
	Ad NVARCHAR(50) NOT NULL,
	Soyad NVARCHAR(50) NOT NULL,
	Email NVARCHAR(100) NOT NULL UNIQUE,
	SifreHash NVARCHAR(255) NOT NULL,
	Rol NVARCHAR(20) NOT NULL CHECK  (rol IN ('Ogrenci', 'Ogretmen')),
	KayitTarihi DATETIME NOT NULL DEFAULT GETDATE()
);

CREATE TABLE Dersler(
	DersID INT IDENTITY(1,1) PRIMARY KEY,
	SinavTuru NVARCHAR(20) NOT NULL,
	DersAdi NVARCHAR(50) NOT NULL,
	SoruSayisi INT NOT NULL
);

CREATE TABLE Konular(
	KonuID INT IDENTITY(1,1) PRIMARY KEY,
	DersID INT NOT NULL FOREIGN KEY REFERENCES Dersler(DersID),
	KonuAdi NVARCHAR(100) NOT NULL
);

CREATE TABLE Denemeler(
	DenemeID INT IDENTITY(1,1) PRIMARY KEY,
	KullaniciID INT NOT NULL FOREIGN KEY REFERENCES Kullanicilar(KullaniciID),
	SinavTuru NVARCHAR(20) NOT NULL,
	DenemeAdi NVARCHAR(100) NOT NULL,
	YayinEvi NVARCHAR(50) NOT NULL,
	DenemeTarihi DATE NOT NULL
);

CREATE TABLE DersSonuclari(
	SonucID INT IDENTITY(1,1) PRIMARY KEY,
	DenemeID INT NOT NULL FOREIGN KEY REFERENCES Denemeler(DenemeID),
	DersID INT NOT NULL FOREIGN KEY REFERENCES Dersler(DersID),
	DogruSayisi INT NOT NULL DEFAULT 0,
	YanlisSayisi INT NOT NULL DEFAULT 0,
	BosSayisi INT NOT NULL DEFAULT 0,
	Net AS (CAST(DogruSayisi - (YanlisSayisi / 4.0) AS DECIMAL(5,2))) PERSISTED
);

CREATE TABLE KonuHatalari (
	HataID INT IDENTITY(1,1) PRIMARY KEY,
	SonucID INT NOT NULL FOREIGN KEY REFERENCES DersSonuclari(SonucID),
	KonuID INT NOT NULL FOREIGN KEY REFERENCES Konular(KonuID),
	YanlisAdedi INT NOT NULL DEFAULT 0,
	BosAdedi INT NOT NULL DEFAULT 0,
	HataNedeni NVARCHAR(30) NOT NULL CHECK (HataNedeni IN ('Bilgi Eksigi', 'Dikkat Hatasi', 'Sure Yetmedi', 'Yanlis Okuma'))
);
GO

ALTER TABLE Denemeler
ADD SiralamaYayinlandiMi BIT NOT NULL DEFAULT 0;
*/

/*
INSERT INTO Siniflar (SinifAdi, AlanTuru, AkademikYil) VALUES
('12-SAY-A', 'Sayısal', '2026-2027'),
('12-SAY-B', 'Sayısal', '2026-2027'),
('MEZUN-SAY-1', 'Sayısal', '2026-2027'),
('MEZUN-SAY-2', 'Sayısal', '2026-2027'),
('12-EA-A', 'Eşit Ağırlık', '2026-2027'),
('12-EA-B', 'Eşit Ağırlık', '2026-2027'),
('MEZUN-EA-1', 'Eşit Ağırlık', '2026-2027'),
('12-SOZ-A', 'Sözel', '2026-2027'),
('DGS-HAFTASONU-1', 'DGS', '2026-2027'),
('DGS-HAFTAICI-1', 'DGS', '2026-2027');

INSERT INTO Kullanicilar (SinifID, Ad, Soyad, Email, SifreHash, Rol, KayitTarihi) VALUES
(1, 'Ahmet', 'Yılmaz', 'ahmet.yilmaz@ogrenci.com', 'hash_101', 'Ogrenci', '2026-09-01'),
(1, 'Zeynep', 'Kaya', 'zeynep.kaya@ogrenci.com', 'hash_102', 'Ogrenci', '2026-09-02'),
(3, 'Mehmet', 'Demir', 'mehmet.demir@ogrenci.com', 'hash_103', 'Ogrenci', '2026-09-03'),
(3, 'Elif', 'Çelik', 'elif.celik@ogrenci.com', 'hash_104', 'Ogrenci', '2026-09-04'),
(5, 'Can', 'Şahin', 'can.sahin@ogrenci.com', 'hash_105', 'Ogrenci', '2026-09-05'),
(5, 'Selin', 'Yıldız', 'selin.yildiz@ogrenci.com', 'hash_106', 'Ogrenci', '2026-09-06'),
(7, 'Burak', 'Aydın', 'burak.aydin@ogrenci.com', 'hash_107', 'Ogrenci', '2026-09-07'),
(2, 'Deniz', 'Arslan', 'deniz.arslan@ogrenci.com', 'hash_108', 'Ogrenci', '2026-09-08'),
(9, 'Emre', 'Koç', 'emre.koc@ogrenci.com', 'hash_109', 'Ogrenci', '2026-09-09'),
(10, 'Ece', 'Kurt', 'ece.kurt@ogrenci.com', 'hash_110', 'Ogrenci', '2026-09-10'),
(1, 'Mustafa', 'Öztürk', 'mustafa.hoca@dershane.com', 'hash_201', 'Ogretmen', '2026-08-20'),
(3, 'Ayşe', 'Aksoy', 'ayse.hoca@dershane.com', 'hash_202', 'Ogretmen', '2026-08-21');

INSERT INTO Dersler (SinavTuru, DersAdi, SoruSayisi) VALUES
('TYT', 'TYT Türkçe', 40),
('TYT', 'TYT Matematik', 40),
('TYT', 'TYT Sosyal Bilimler', 20),
('TYT', 'TYT Fen Bilimleri', 20),
('AYT', 'AYT Matematik', 40),
('AYT', 'AYT Fizik', 14),
('AYT', 'AYT Kimya', 13),
('AYT', 'AYT Biyoloji', 13),
('AYT', 'AYT Türk Dili ve Edebiyatı', 24),
('DGS', 'DGS Sayısal Yetenek', 50);

INSERT INTO Konular (DersID, KonuAdi) VALUES
(2, 'Problemler'),
(1, 'Paragrafta Anlam'),
(2, 'Fonksiyonlar'),
(1, 'Yazım Kuralları ve Noktalama'),
(4, 'Optik ve Dalgalar'),
(5, 'Türev ve Uygulamaları'),
(6, 'Çembersel Hareket'),
(2, 'Polinomlar'),
(3, 'Osmanlı Kültür ve Medeniyeti'),
(9, 'Divan Edebiyatı'),
(7, 'Kimyasal Denge'),
(8, 'Duyu Organları');

INSERT INTO Denemeler (KullaniciID, SinavTuru, DenemeAdi, YayinEvi, DenemeTarihi) VALUES
(1, 'TYT', 'TYT Türkiye Geneli - 1', '345 Yayınları', '2026-10-05'),
(2, 'TYT', 'TYT Türkiye Geneli - 1', '345 Yayınları', '2026-10-05'),
(3, 'TYT', 'TYT Kurumsal Deneme - 2', 'Orijinal Yayınları', '2026-10-12'),
(4, 'TYT', 'TYT Kurumsal Deneme - 2', 'Orijinal Yayınları', '2026-10-12'),
(1, 'AYT', 'AYT Sayısal Deneme - 1', 'Apotemi Yayınları', '2026-10-19'),
(3, 'AYT', 'AYT Sayısal Deneme - 1', 'Apotemi Yayınları', '2026-10-19'),
(2, 'TYT', 'TYT Güz Dönemi Finali', 'Bilgi Sarmal', '2026-10-26'),
(5, 'TYT', 'TYT Güz Dönemi Finali', 'Bilgi Sarmal', '2026-10-26'),
(6, 'AYT', 'AYT Eşit Ağırlık - 1', 'Limit Yayınları', '2026-11-02'),
(4, 'AYT', 'AYT Sayısal Deneme - 2', 'Acil Yayınları', '2026-11-09'),
(8, 'AYT', 'AYT Sayısal Deneme - 2', 'Acil Yayınları', '2026-11-09'),
(9, 'DGS', 'DGS Deneme Sınavı - 1', 'Tasarı Yayınları', '2026-11-15');

INSERT INTO DersSonuclari (DenemeID, DersID, DogruSayisi, YanlisSayisi, BosSayisi) VALUES
(1, 2, 32, 4, 4),
(2, 1, 34, 5, 1),
(3, 2, 28, 8, 4),
(4, 1, 30, 6, 4),
(5, 5, 31, 5, 4),
(6, 6, 10, 3, 1),
(7, 2, 35, 4, 1),
(8, 3, 16, 2, 2),
(9, 9, 19, 4, 1),
(10, 7, 10, 2, 1),
(11, 8, 11, 1, 1),
(12, 10, 41, 6, 3);

INSERT INTO KonuHatalari (SonucID, KonuID, YanlisAdedi, BosAdedi, HataNedeni) VALUES
(1, 1, 3, 2, 'Sure Yetmedi'),
(2, 2, 4, 1, 'Dikkat Hatasi'),
(3, 3, 5, 2, 'Bilgi Eksigi'),
(4, 4, 4, 2, 'Dikkat Hatasi'),
(5, 6, 3, 3, 'Bilgi Eksigi'),
(6, 7, 2, 1, 'Bilgi Eksigi'),
(7, 8, 3, 1, 'Dikkat Hatasi'),
(8, 9, 2, 1, 'Yanlis Okuma'),
(9, 10, 3, 1, 'Bilgi Eksigi'),
(10, 11, 2, 0, 'Dikkat Hatasi'),
(11, 12, 1, 1, 'Bilgi Eksigi'),
(12, 1, 4, 2, 'Sure Yetmedi');
GO
*/

/*
SELECT 
    k.KullaniciID,
    UPPER(CONCAT(k.Ad, ' ', k.Soyad)) AS OgrenciTamAd,
    LEFT(s.SinifAdi, 3) AS KademeKodu,
    s.SinifAdi,
    k.Email
FROM Kullanicilar k
INNER JOIN Siniflar s ON k.SinifID = s.SinifID
WHERE k.Rol = 'Ogrenci';

SELECT 
    d.DenemeAdi,
    d.YayinEvi,
    d.DenemeTarihi,
    DATEDIFF(DAY, d.DenemeTarihi, GETDATE()) AS GecenGunSayisi
FROM Denemeler d
ORDER BY GecenGunSayisi ASC;

SELECT 
    dr.DersAdi,
    COUNT(ds.SonucID) AS CozulenTestSayisi,
    SUM(ds.DogruSayisi) AS ToplamDogru,
    CAST(AVG(ds.Net) AS DECIMAL(5,2)) AS OrtalamaNet
FROM DersSonuclari ds
INNER JOIN Dersler dr ON ds.DersID = dr.DersID
GROUP BY dr.DersAdi
ORDER BY OrtalamaNet DESC;


SELECT 
    dr.DersAdi,
    kn.KonuAdi,
    kh.HataNedeni,
    SUM(kh.YanlisAdedi) AS ToplamYanlis,
    SUM(kh.BosAdedi) AS ToplamBos
FROM KonuHatalari kh
INNER JOIN Konular kn ON kh.KonuID = kn.KonuID
INNER JOIN Dersler dr ON kn.DersID = dr.DersID
GROUP BY dr.DersAdi, kn.KonuAdi, kh.HataNedeni
ORDER BY ToplamYanlis DESC;


SELECT 
    CONCAT(k.Ad, ' ', k.Soyad) AS Ogrenci,
    d.DenemeAdi,
    dr.DersAdi,
    ds.Net
FROM DersSonuclari ds
INNER JOIN Denemeler d ON ds.DenemeID = d.DenemeID
INNER JOIN Kullanicilar k ON d.KullaniciID = k.KullaniciID
INNER JOIN Dersler dr ON ds.DersID = dr.DersID
WHERE ds.Net > (SELECT AVG(Net) FROM DersSonuclari);

UPDATE KonuHatalari
SET HataNedeni = 'Dikkat Hatasi'
WHERE HataID = 1;

DELETE FROM KonuHatalari
WHERE HataID = 12;
GO
*/

/*
-- 1. INDEX KULLANIMI: Öğrenci bazlı deneme sorgularını hızlandırmak için indeks[cite: 1]
CREATE INDEX IX_Denemeler_KullaniciTarih
ON Denemeler (KullaniciID, DenemeTarihi DESC);
GO

-- 2. STORED PROCEDURE: Yeni bir deneme ve ilk ders sonucunu tek seferde güvenli ekler[cite: 1]
CREATE PROCEDURE sp_DenemeVeSonucEkle
    @KullaniciID INT,
    @SinavTuru NVARCHAR(20),
    @DenemeAdi NVARCHAR(100),
    @YayinEvi NVARCHAR(50),
    @DenemeTarihi DATE,
    @DersID INT,
    @Dogru INT,
    @Yanlis INT,
    @Bos INT
AS
BEGIN
    SET NOCOUNT ON;
    
    INSERT INTO Denemeler (KullaniciID, SinavTuru, DenemeAdi, YayinEvi, DenemeTarihi)
    VALUES (@KullaniciID, @SinavTuru, @DenemeAdi, @YayinEvi, @DenemeTarihi);

    DECLARE @YeniDenemeID INT = SCOPE_IDENTITY();

    INSERT INTO DersSonuclari (DenemeID, DersID, DogruSayisi, YanlisSayisi, BosSayisi)
    VALUES (@YeniDenemeID, @DersID, @Dogru, @Yanlis, @Bos);
END;
GO

-- Stored Procedure Test Çağrısı:
EXEC sp_DenemeVeSonucEkle 
    @KullaniciID = 1, 
    @SinavTuru = 'TYT', 
    @DenemeAdi = 'TYT Hız ve Renk Deneme - 3', 
    @YayinEvi = 'Hız ve Renk', 
    @DenemeTarihi = '2026-11-20', 
    @DersID = 2, 
    @Dogru = 34, 
    @Yanlis = 3, 
    @Bos = 3;
GO

-- 3. TRIGGER TANIMLAMASI: Bir deneme silindiğinde bağlı tüm ders sonuçları ve konu hatalarını otomatik siler[cite: 1]
CREATE TRIGGER trg_DenemeSilindigindeBagliKayitlariSil
ON Denemeler
INSTEAD OF DELETE
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM KonuHatalari
    WHERE SonucID IN (
        SELECT ds.SonucID 
        FROM DersSonuclari ds
        INNER JOIN deleted d ON ds.DenemeID = d.DenemeID
    );

    DELETE FROM DersSonuclari
    WHERE DenemeID IN (SELECT DenemeID FROM deleted);

    DELETE FROM Denemeler
    WHERE DenemeID IN (SELECT DenemeID FROM deleted);
END;
GO
*/