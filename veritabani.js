const express = require('express');
const mysql = require('mysql2');
const session = require('express-session');
const bcrypt = require('bcrypt'); 
const app = express();

app.use(express.static('.')); 
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const e_baglanti = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '1234', 
    database: 'e_kurs_merkezi'
});

// hocam baglanti kopunca hatayı görebilmek icin throw kullandim
e_baglanti.connect((hata) => {
    if (hata) throw hata;
    console.log("MySQL Bağlantısı Başarılı!");
});

// hocam oturum yönetimi icin express-session ekledim
app.use(session({
    secret: 'ozel-anahtar-e-kurs',
    resave: false,
    saveUninitialized: true
}));

// Oturum Durumu Kontrolü
app.get('/api/session-durum', (req, res) => {
    if (req.session.kullaniciId) {
        res.json({ girisYapildi: true, rol: req.session.rol });
    } else {
        res.json({ girisYapildi: false });
    }
});

// Kullanıcı Kayıt (POST)
app.post('/api/21040001/kayit', async (req, res) => {
    const { ad, eposta, sifre } = req.body;
    
    // Sifreleri direk kaydetmemek icin bcrypt ile hashledim
    const e_sifreli_sifre = await bcrypt.hash(sifre, 10);

    // hocam sql injection önlemek icin prepared statement kullandim
    const sorgu = 'INSERT INTO 21040001_kullanicilar (e_ad_soyad, e_eposta, e_sifre) VALUES (?, ?, ?)';
    e_baglanti.query(sorgu, [ad, eposta, e_sifreli_sifre], (hata, sonuc) => {
        if (hata) return res.send("Kayıt sırasında bir hata oluştu.");
        res.send("<script>alert('Kayıt başarılı!'); window.location.href='/giris.html';</script>");
    });
});

// Kullanıcı Girişi 
app.post('/api/21040001/giris', (req, res) => {
    const { eposta, sifre } = req.body;
    const sorgu = 'SELECT * FROM 21040001_kullanicilar WHERE e_eposta = ?';
    
    e_baglanti.query(sorgu, [eposta], async (hata, sonuclar) => {
        if (hata) throw hata;
        if (sonuclar.length === 0) return res.send("Kullanıcı bulunamadı.");

        const kullanici = sonuclar[0];
        const sifreDogruMu = await bcrypt.compare(sifre, kullanici.e_sifre);

        if (sifreDogruMu) {
            // hocam kullanicinin id ve rol bilgisini sessiona atadim
            req.session.kullaniciId = kullanici.id;
            req.session.rol = kullanici.e_rol; 
            res.send("<script>alert('Giriş Başarılı!'); window.location.href='/anasayfa.html';</script>");
        } else {
            res.send("Şifre hatalı.");
        }
    });
});

// Oturum Kapatma
app.post('/api/cikis', (req, res) => {
    req.session.destroy(() => { res.json({ basarili: true }); });
});

app.get('/api/21040001/kurslar', (req, res) => {
    // hocam listeleme icin get metodunu kullandim
    const sorgu = 'SELECT * FROM 21040001_kurslar';
    e_baglanti.query(sorgu, (hata, sonuclar) => {
        if (hata) return res.status(500).json({ hata: "Hata oluştu" });
        res.json(sonuclar);
    });
});


app.post('/api/21040001/kurslar', (req, res) => {
    const { kurs_adi, fiyat } = req.body;
    // hocam yeni kurs eklemek icin post endpointi olusturdum
    const sorgu = 'INSERT INTO 21040001_kurslar (e_kurs_adi, e_fiyat) VALUES (?, ?)';
    
    e_baglanti.query(sorgu, [kurs_adi, fiyat], (hata, sonuc) => {
        if (hata) return res.status(500).json({ hata: "Hata oluştu" });
        res.json({ basarili: true });
    });
});


app.put('/api/21040001/kurslar/:id', (req, res) => {
    const { kurs_adi, fiyat } = req.body;
    const sorgu = 'UPDATE 21040001_kurslar SET e_kurs_adi=?, e_fiyat=? WHERE id=?';
    
    e_baglanti.query(sorgu, [kurs_adi, fiyat, req.params.id], (hata, sonuc) => {
        if (hata) return res.status(500).json({ hata: "Hata oluştu" });
        res.json({ basarili: true });
    });
});


app.delete('/api/21040001/kurslar/:id', (req, res) => {
    const sorgu = 'DELETE FROM 21040001_kurslar WHERE id = ?';
    
    e_baglanti.query(sorgu, [req.params.id], (hata, sonuc) => {
        if (hata) return res.status(500).json({ hata: "Hata oluştu" });
        res.json({ basarili: true });
    });
});

app.get('/api/21040001/kullanicilar', (req, res) => {
    const sorgu = 'SELECT id, e_ad_soyad, e_eposta, e_rol FROM 21040001_kullanicilar';
    e_baglanti.query(sorgu, (hata, sonuclar) => {
        if (hata) return res.status(500).json({ hata: "Hata oluştu" });
        res.json(sonuclar);
    });
});

app.delete('/api/21040001/kullanicilar/:id', (req, res) => {
    const sorgu = 'DELETE FROM 21040001_kullanicilar WHERE id = ?';
    e_baglanti.query(sorgu, [req.params.id], (hata, sonuc) => {
        if (hata) return res.status(500).json({ hata: "Hata oluştu" });
        res.json({ basarili: true });
    });
});

app.get('/api/21040001/admin/kayitlar', (req, res) => {
    // hocam 3 tabloyu birbirine bagladim
    const sorgu = `
        SELECT k.e_ad_soyad, ku.e_kurs_adi, ku.e_fiyat 
        FROM 21040001_kayitlar ka
        JOIN 21040001_kullanicilar k ON ka.e_kullanici_id = k.id
        JOIN 21040001_kurslar ku ON ka.e_kurs_id = ku.id
    `;
    e_baglanti.query(sorgu, (hata, sonuclar) => {
        if (hata) return res.status(500).json({ hata: "Hata oluştu" });
        res.json(sonuclar);
    });
});

app.listen(3000, () => {
    console.log("Sunucu çalışıyor: http://localhost:3000");
});