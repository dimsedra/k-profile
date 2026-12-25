---
title: "RFC-001: A&R Scouting & Management-Game OVR Engine"
status: Draft
date: 2026-12-26
---

# RFC-001: A&R Scouting & Management-Game OVR Engine

## TL;DR

Proposal ini merombak filosofi dan mesin perhitungan **Overall Rating (OVR)** K-Profile agar bekerja selayaknya mata seorang **A&R Scout / Direktur Agensi di game manajemen** (seperti *Football Manager* atau *NBA 2K*), bukan sekadar kalkulator rata-rata lima pilar. Tanpa mengubah satu pun dari 20 sub-atribut yang sudah ada di database, mesin baru ini membaca langsung kombinasi 20 sub-atribut ke dalam **8 Profil Fungsi Panggung K-Pop nyata**, memisahkan kodrat **Jalur Keahlian (*Craft*)** dari **Daya Tarik Panggung (*Idol Factor*)**, serta memberikan **Bonus Fleksibilitas Lineup (*Lineup Flex Bonus*)** yang murni bersifat aditif — sehingga spesialis kelas dunia tidak lagi ketarik turun oleh jalur yang bukan tugasnya, sementara kasta tertinggi (*Holo 90+*) hanya bisa ditembus oleh *Ace* yang punya senjata mematikan sekaligus kesiapan panggung utuh.

---

## Masalah & Konteks Saat Ini

Ketika kita menguji perilaku angka OVR di K-Profile dari kacamata pencari bakat (scouting) K-Pop, ada tiga masalah struktural yang membuat angka OVR sering berlawanan dengan intuisi dunia nyata:

### 1. Paradoks "Pemain Tanggung Mengalahkan Spesialis Elit"
Di dunia K-Pop nyata, seorang **Main Vocalist berkaliber 91** (dengan *Stage Presence* 78, *Visual* 74, *Dance* 70, dan *Rap* 54) adalah tulang punggung suara sebuah grup besar. Tidak ada satu pun produser musik yang menghukum vokalis utama karena tidak bisa *speed rap*.

Namun pada pola pencampuran matriks 5 pilar + rata-rata kumulatif saat ini:
- Skor peran `Main Vocalist` sendiri masih mencampur *Rap*, *Dance*, dan *Visual* sehingga nilai 91 tadi langsung tergerus ke ~82.8.
- Lalu pencampuran rata-rata kumulatif 5 pilar (`73.4`) menariknya turun sekali lagi menjadi **OVR 81**.
- Sebaliknya, idol fiktif yang **datar 80 di semua sub-atribut** — tidak punya *killing part*, tidak bisa pegang *high note*, tidak menonjol di *dance break*, dan tidak jadi magnet fancam — justru mendapat bonus sinergi menjadi **OVR 82**.

Bagi pemain game manajemen, fenomena *"pemain serba tanggung 80 mengalahkan spesialis elit 91"* merusak imersi scouting.

### 2. 20 Sub-Atribut Kehilangan Giginya Sebelum Masuk Penilaian Peran
Kita punya 20 sub-atribut yang sangat kaya dan sudah dikalibrasi berbasis riset (bukan angka kembar rata). Namun selama ini ke-20 sub-atribut tersebut langsung "digepengkan" menjadi 5 angka rata-rata pilar di tahap pertama, sehingga mesin OVR buta terhadap profil nyata di lapangan:
- Di **Vocal**, mesin tidak bisa membedakan *Power Vocalist* (`Technique` + `Range` tinggi) dengan *Vocal Stylist / Intro Fairy* (`Tone color` 94 + `Expression` 88 tapi `Range` 73). Akibatnya, vokalis berkarakter warna suara unik yang sangat dicari A&R K-Pop selalu tertekan nilainya oleh `Range`.
- Di **Dance**, `Power` (eksplosif/hip-hop) dan `Flexibility` (luwes/kontemporer) sering kali merupakan dua kutub gaya tari yang berbeda. Merata-ratakan keduanya secara lurus membuat spesialis salah satu gaya ketarik turun seolah-olah ia penari yang kurang mahir.
- Fungsi seperti **Center / Fancam Magnet** di panggung nyata sebenarnya adalah irisan lintas sub-atribut (`Camera presence` + `Charisma` + `Expression` + `Musicality`), bukan sekadar rata-rata gelondongan pilar Stage + Visual.

### 3. "Main / Lead / Sub" Bukanlah Jenis Bakat, Melainkan Kasta Kedalaman Skuad
Memasukkan `Sub Vocalist`, `Sub Rapper`, dan `Sub Dancer` sebagai rumus peran tersendiri menciptakan distorsi: tidak ada trainee yang bakat alaminya adalah "menjadi Sub Vocalist". Dalam game manajemen olahraga maupun produksi lineup agensi, fungsi panggungnya adalah **Vokal / Rap / Tari**, sedangkan label **Ace / Main / Lead / Sub** adalah **kasta hasil penilaian** dari seberapa tinggi skor si idol pada fungsi tersebut.

---

## Goals & Non-Goals

### Apa yang Kita Kejar (Goals)
1. **Rasa Game Manajemen & A&R Scouting yang Otentik:** Satu angka OVR langsung menjawab pertanyaan produser: *"Seberapa tinggi nilai jual dan kesiapan panggung idol ini kalau aku rekrut ke lineup debut?"*
2. **20 Sub-Atribut Menjadi Mesin Utama:** Perhitungan fungsi panggung membaca langsung resep sub-atribut lintas kategori sehingga sinergi mikro (misal `Tone color` + `Expression`, atau `Charisma` + `Camera presence`) benar-benar terasa dampaknya.
3. **Adil bagi Spesialis, Ketat di Puncak (*Holo 90+*):** Spesialis murni kelas atas dihargai layak di kasta *Star / Prism (85–89)* tanpa dihukum oleh jalur keahlian lain yang rendah, namun kasta *Superstar / Holo (90+)* tetap terkunci hanya bagi idol yang punya senjata utama tajam, kesiapan panggung/kamera kuat, dan fleksibilitas lebih dari satu lini.
4. **100% Monoton & Bebas Efek Jurang (*Zero Cliff*):** Menaikkan sub-atribut apa pun, sekecil apa pun, tidak pernah menurunkan OVR dan tidak pernah memicu lompatan angka mendadak akibat garis potong biner.
5. **Nol Migrasi Data Idol:** Seluruh katalog idol yang sudah ada di Supabase langsung berjalan di atas mesin baru tanpa perlu input ulang satu pun angka atribut.

### Batasan (Non-Goals)
- **Tidak mengubah daftar 5 kategori dan 20 sub-atribut** yang sudah tersimpan di tabel `idol_attrs`.
- **Tidak mengunci OVR pada jabatan resmi agensi (`idol.roles`)** — jabatan resmi tetap disimpan sebagai fakta profil grup, bukan pengunci perhitungan bakat alami.
- **Tidak membongkar katalog 31 *MBTI-Style Archetype Traits*** yang sudah menjadi identitas kepribadian panggung di halaman detail idol.

---

## Desain yang Diusulkan: 4 Lapis Mesin Scouting A&R

Ketika seorang A&R Scout menilai seorang idol, ia tidak menjumlahkan lima pelajaran sekolah secara pukul rata. Ia membedakan antara **Jalur Keahlian Lagu (*Craft*: Vocal, Rap, Dance)** — di mana punya satu senjata tajam saja sudah cukup untuk punya peran jelas — dengan **Faktor Pengali Panggung (*Idol Factor*: Stage Presence, Visual & Ketahanan Live)** yang selalu diuji kamera di setiap detik penampilan.

```mermaid
flowchart TD
    Subs["20 Sub-Atribut Idol (50–99)"]

    subgraph L1["Lapis 1: Pembacaan 5 Pilar (Untuk Grafik Pentagon & 31 Archetype)"]
        Cats["5 Skor Pilar (Vocal, Rap, Dance, Stage, Visual)<br/>80% Fondasi Berbobot + 20% Ciri Khas Tertinggi"]
    end

    subgraph L2["Lapis 2: 8 Profil Fungsi Panggung (5 Rumpun Scouting)"]
        V["Rumpun Vocal<br/>max(Vocal Powerhouse, Vocal Stylist)"]
        R["Rumpun Rap<br/>max(Rap Technician, Hype Rapper)"]
        D["Rumpun Dance<br/>max(Choreo Powerhouse, Groove & Line Dancer)"]
        C["Rumpun Center<br/>Center / Fancam Magnet"]
        Vis["Rumpun Visual<br/>Visual / Concept Muse"]
    end

    subgraph L3["Lapis 3: Nilai Rekrut A&R (Pure Scout Grade)"]
        Peak["Primary Weapon (55%)<br/>Fungsi Panggung #1 Terbaik"]
        Ready["Stage Readiness (45%)<br/>40% Best Craft + 40% Star Aura + 20% Live Floor"]
        Flex["Lineup Flex Bonus (Aditif, +0 s/d ~4.4)<br/>Rumpun Tambahan yang Tembus Batas Core (>= 78)"]
    end

    subgraph L4["Lapis 4: Konteks Industri (Opsional)"]
        Drift["Market / Fandom Buzz (±driftMax)<br/>0 = Pure A&R Scout Mode"]
    end

    Subs --> Cats
    Subs --> V & R & D & C & Vis
    V & R & D & C & Vis --> Peak
    V & R & D & C & Vis --> Ready
    V & R & D & C & Vis --> Flex
    Subs --> Ready
    Peak & Ready & Flex --> Drift
    Drift --> Final["Final OVR & Tier Kartu (Rookie / Core / Prism / Holo)"]
```

---

### Lapis 1 — Pembacaan 5 Pilar: *Foundation + Signature Peak*

Sebelum masuk ke OVR, kelima skor pilar (`Vocal`, `Rap`, `Dance`, `Stage Presence`, `Visual`) tetap ditampilkan di grafik Pentagon, tabel scouting, dan dipakai oleh penentu 31 gelar *Archetype Trait*.

Agar skor tiap pilar mencerminkan ciri khas idol (bukan menekan idol yang punya satu gaya menonjol di antara dua kutub seperti `Power` vs `Flexibility` atau `Tone color` vs `Range`), skor pilar dihitung dari:
- **80% Fondasi Berbobot (`subWeights`)**: rata-rata berbobot ke-4 sub-atribut seperti sekarang.
- **20% Dorongan Ciri Khas (`Signature Peak`)**: nilai tertinggi dari 4 sub-atribut di pilar tersebut.

**Efek produknya:**
- Idol dengan lembar angka datar `80 / 80 / 80 / 80` tetap menghasilkan skor pilar tepat **`80.0`** (tidak ada inflasi gratis untuk profil datar).
- Idol dengan karakter tajam (misal penari *powerhouse* `Precision 88, Musicality 88, Power 94, Flexibility 74`) tidak lagi terkesan turun kelas hanya karena bukan penari balet/kontemporer.

---

### Lapis 2 — 8 Profil Fungsi Panggung (*On-Stage Scouting Profiles*)

Menggantikan matriks *Main/Lead/Sub* lama, mesin langsung memetakan 20 sub-atribut ke **8 fungsi panggung nyata** yang dicari produser K-Pop saat menyusun formasi grup, terbagi ke dalam **5 Rumpun (*Domain Families*)**:

| Rumpun | Profil Fungsi Panggung | Peran Nyata di Grup K-Pop | Resep Sub-Atribut (Total 100%) |
| :--- | :--- | :--- | :--- |
| **Vocal** | **Vocal Powerhouse** | Penopang *high-note*, klimaks chorus, & vokal utama | `Technique` 35% · `Range` 30% · `Live stability` 25% · `Energy` 10% |
| **Vocal** | **Vocal Stylist** | *Intro/killing-part fairy*, warna suara khas & penghayatan lagu | `Tone color` 40% · `Live stability` 20% · `Technique` 20% · `Expression` 20% |
| **Rap** | **Rap Technician** | Arsitek *verse* cepat, rima padat, & artikulasi tajam | `Flow` 35% · `Speed` 25% · `Diction` 25% · `Delivery` 15% |
| **Rap** | **Hype Rapper** | Pemantik energi lagu, *attitude* panggung, & *punchline* | `Delivery` 35% · `Flow` 25% · `Charisma` 25% · `Diction` 15% |
| **Dance** | **Choreo Powerhouse** | Pemimpin *dance break* eksplosif & koreografi intensitas tinggi | `Power` 35% · `Precision` 30% · `Musicality` 20% · `Energy` 15% |
| **Dance** | **Groove & Line Dancer** | Keluwesan garis tubuh, *groove* musik, & tarian memikat kamera | `Musicality` 30% · `Flexibility` 30% · `Precision` 25% · `Silhouette` 15% |
| **Center** | **Center / Fancam Magnet** | Titik gravitasi formasi, *ending fairy*, & penguasa panggung | `Charisma` 30% · `Camera presence` 25% · `Expression` 25% · `Musicality` 10% · `Fan engagement` 10% |
| **Visual** | **Visual / Concept Muse** | Wajah identitas grup, pemotretan, & daya adaptasi konsep era | `Facial harmony` 35% · `Silhouette` 25% · `Camera presence` 20% · `Styling range` 20% |

Di setiap rumpun yang punya dua gaya (*Vocal*, *Rap*, *Dance*), sistem mengambil **gaya terkuat** milik idol tersebut sebagai nilai rumpunnya — sehingga seorang *Vocal Stylist* dan *Vocal Powerhouse* dinilai adil sesuai jalurnya masing-masing tanpa terhitung ganda.

**Kasta Kedalaman Skuad Otomatis (*Depth Chart Grade*):**
Skor pada fungsi panggung langsung diterjemahkan ke bahasa manajemen skuad yang selaras dengan batas tier kartu K-Profile:
- **90+**: *Franchise Ace* (Level ikon generasi di fungsi tersebut)
- **85–89**: *Main Option* (Andalan utama grup)
- **78–84**: *Lead / Starter* (Layak memegang bagian penting secara reguler)
- **< 78**: *Sub / Rotation* (Pelengkap formasi / masih berkembang)

---

### Lapis 3 — Komposisi Nilai Rekrut A&R (*Pure Scout Grade*)

Inilah jantung rasa game manajemennya. Seorang scout menilai seorang idol lewat tiga pertanyaan berurutan:

#### 1. *Primary Weapon* (Bobot 55% dari Base) — *"Apa alasan nomor satu aku merekrut dia?"*
Diambil dari **skor tertinggi di antara 5 rumpun fungsi panggung**. Komponen ini menentukan lantai kelas (*class floor*) si idol: selama ia punya satu fungsi panggung yang benar-benar elit, nilainya punya pijakan kuat.

#### 2. *Stage Readiness* (Bobot 45% dari Base) — *"Seberapa utuh dia saat tampil 3,5 menit di panggung & kamera?"*
Seorang idol K-Pop tidak bisa hanya modal wajah tampan/cantik tapi kosong saat menyanyi dan menari, dan sebaliknya tidak bisa hanya modal suara studio tapi mati gaya di depan kamera maupun lepas dari formasi tari grup. Karena itu *Stage Readiness* menguji keseimbangan tiga syarat dasar tampil sebagai idol:
- **40% *Best Musical/Performance Craft*** (`max(Vocal, Rap, Dance)`): setidaknya ada **satu** kontribusi nyata pada eksekusi lagu atau koreografi. (Ini mencegah *Rookie Visual* bernilai 92 yang vokal dan tarinya masih 66 langsung melompat ke kasta *Superstar*).
- **40% *Star & Camera Aura*** (`55% Center Magnet + 45% Visual Muse`): magnet panggung dan kamera sebagai figur publik. (Ini menahan spesialis teknis murni yang kaku di panggung agar berhenti di kasta *Star/Prism*, belum menembus *Holo*).
- **20% *Live Performance Floor*** (`50% Live stability + 50% Dance precision`): ketahanan dasar bernyanyi live dan kerapian baris formasi grup.

#### 3. *Lineup Flex Bonus* (Murni Aditif di Atas Base) — *"Berapa banyak lubang lineup lain yang bisa dia tambal?"*
Di game manajemen, pemain yang bisa mengisi 2–3 peran sekaligus di level *Starter* selalu lebih mahal nilainya bagi pelatih/produser.
- Sistem melihat **4 rumpun sisanya** di luar senjata utama si idol.
- Hanya rumpun tambahan yang menembus **Ambang Layak Lineup (`>= 78`, batas tier *Core*)** yang memberi bonus poin OVR secara bertahap (dengan bobot menurun halus: rumpun ke-2 `×0.10`, ke-3 `×0.08`, ke-4 `×0.05`, ke-5 `×0.03`).
- Rumpun di bawah `78` (misalnya Rap `54` milik seorang Main Vocalist) memberi bonus **`0` — sama sekali bukan pengurang**.

---

### Lapis 4 — Pemisahan Jujur *Pure Scout Grade* vs *Market Buzz* (*Popularity Drift*)

Mekanisme *Popularity Drift* (`±driftMax` di sekitar titik netral/median katalog, atau `0` saat dimatikan) tetap dipertahankan sebagai lapisan paling luar, tetapi kini punya peran naratif yang jauh lebih imersif:
- **`driftMax = 0` (Pure A&R Scout Mode):** Mengukur murni kualitas panggung dan bakat idol, cocok untuk berburu *underrated hidden gem* dari agensi kecil.
- **`driftMax > 0` (Industry Standing Mode):** Memasukkan momentum popularitas/fandom dunia nyata ke dalam rating akhir.
- **Sinyal Scouting Baru di Profil Idol:** Selisih antara *Pure Scout Grade* dan tingkat *Popularity* bisa langsung terbaca sebagai cerita scouting — misalnya idol dengan kualitas panggung `87` tetapi popularitas `52` otomatis terlihat sebagai ***Hidden Gem / Underrated Ace***.

---

## Simulasi Uji Realisme: Mesin Lama vs Proposal RFC-001

Tabel di bawah membandingkan hasil perhitungan murni (*Pure Craft*, sebelum *Popularity Drift*) pada 6 arketipe idol yang sering ditemui di industri K-Pop nyata:

| Profil Idol (Gambaran Nyata) | Ringkasan Angka Atribut | OVR Lama | OVR Baru (RFC-001) | Tier Kartu Baru | Kenapa Rasanya Lebih Masuk Akal? |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **1. "Serba Tanggung Tanpa Killing Part"** | Semua 20 sub-atribut rata **80** | **82** | **81** | **Core** | Tidak lagi mengalahkan spesialis elit; ia anggota grup yang solid tapi tanpa senjata puncak. |
| **2. "Main Vocalist Murni Elit"** *(tipe vokalis utama klasik, nol rap)* | Vocal Powerhouse **91** (`Tech 94, Stab 92`), Stage **78**, Visual **74**, Dance **70**, Rap **54** | **81** | **87** | **Prism** | Tidak lagi dihukum karena Rap 54! Dihargai sebagai bintang penopang lagu (`87`), tapi tertahan di bawah `90` karena paket visual/tarinya standar. |
| **3. "Vocal Stylist / Intro Fairy"** *(warna suara ikonik + ekspresif, range sedang)* | `Tone 94, Expr 88, Stab 86, Range 73`, Stage **84**, Visual **83**, Dance **79**, Rap **58** | **82** | **88** | **Prism** | Mesin mengenali nilai jual vokal warna khas + aura panggungnya tanpa memaksanya punya *range* 3 oktaf. |
| **4. "Rookie Visual Murni (Panggung Mentah)"** *(wajah 92, vokal & tari masih kaku)* | Visual **92**, Stage **75**, Dance **68**, Vocal **66**, Rap **54** | **80** | **85** | **Prism (batas bawah)** | Visual 92 memberinya daya tarik debut tinggi, tapi *Best Craft* (`71.6`) dan *Live Floor* (`67`) menahannya agar tidak melampaui vokalis/dancer matang sebelum berlatih. |
| **5. "Superstar Visual Center"** *(magnet kamera & visual elit + tari & vokal matang)* | Visual **93**, Center **92** (`Camera 94, Charisma 93`), Dance **85**, Vocal **80**, Rap **66** | **86** | **93** | **Holo** | Tembus kasta *Superstar/Holo* seperti realita industri karena ia menggabungkan magnet kamera puncak dengan eksekusi panggung yang matang di banyak lini. |
| **6. "Generational Hexagonal Ace"** *(kuat di vokal, tari, panggung, visual, & rap sekaligus)* | Vocal **91**, Dance **90**, Stage **90**, Visual **87**, Rap **83** | **89** | **93–94** | **Holo** | *All-rounder* generasi yang hampir tanpa celah akhirnya menembus kasta `93+ Holo` berkat sinergi *Core Base* tinggi + *Lineup Flex Bonus* penuh di 4 rumpun tambahan. |

---

## Dampak ke Pengalaman Produk (UI & Gameplay Feel)

Perombakan ini menjaga struktur halaman K-Profile tetap bersih sekaligus mengubah bahasa antarmukanya dari *"bahasa rumus statistik"* menjadi *"bahasa laporan pencari bakat"*:

1. **Popover *Scouting Report* di Halaman Detail Idol (`#/idol/:id`):**
   - Saat pengguna mengeklik lencana OVR, mereka tidak lagi disuguhi istilah matematis abstrak seperti *Log-Sum-Exp Role Synergy* atau *5-pillar cumulative 25%*.
   - Sebagai gantinya, popover menampilkan ringkasan laporan A&R yang langsung bercerita:
     - **Primary On-Stage Fit:** misal `Vocal Stylist — 88 (Main Option)`
     - **5 Rumpun Fungsi Panggung:** daftar gaya terbaik idol di tiap rumpun beserta penanda rumpun mana saja yang lolos batas *Lineup Ready (`>= 78`)*.
     - **Stage Readiness:** rincian singkat *Best Craft*, *Star Aura*, dan *Live Floor*.
     - **Lineup Flex Bonus & Market Buzz:** berapa poin tambah dari fleksibilitas multi-peran dan drift popularitas.
2. **Panel *Archetype Trait* & Grafik Pentagon Tetap Utuh:**
   - Panel 31 gelar *MBTI-Style Archetype Traits* di sebelah grafik Pentagon tetap bekerja persis seperti sekarang menggunakan 5 skor pilar dari Lapis 1.
3. **Halaman Pengaturan Mesin (`#/settings`) yang Lebih Bermakna:**
   - Kontrol pengaturan tidak lagi membingungkan admin dengan matriks 12 baris *Main/Lead/Sub* yang tumpang tindih, melainkan berfokus pada tuas direktur A&R yang jelas maknanya: bobot sub-atribut per pilar, penekanan *Signature Peak*, keseimbangan *Primary Weapon vs Stage Readiness*, ambang *Lineup Flex*, serta *Popularity Drift*.
4. **Kompatibilitas Penuh dengan Halaman Grup (`#/group/:id`) & Compare (`#/compare`):**
   - Skor grup dan perbandingan *head-to-head* otomatis menikmati distribusi OVR baru tanpa perubahan struktur data, sekaligus membuka jalan di masa depan jika kita ingin menambahkan fitur **"Analisis Kelengkapan Formasi Grup"** (misalnya mendeteksi apakah sebuah grup sudah punya *Vocal Carry*, *Choreo Spearhead*, dan *Center Magnet*).

---

## Alternatif yang Dipertimbangkan

1. **5-Pillar Power Mean (misal `p = 12`):**
   - *Kenapa dilewati:* Rumus *Power Mean* dengan pangkat tinggi memang mengangkat nilai pilar terkuat, tetapi ia **buta terhadap perbedaan kodrat pilar**. Seorang *Rookie Visual 93* yang sama sekali tidak bisa menyanyi atau menari (`60`) akan langsung mendapat OVR ~89–90 setara vokalis/dancer kelas dunia, dan seluruh kekayaan 20 sub-atribut tetap hilang karena dirata-rata lebih dulu.
2. **Mempertahankan Matriks 11 Role (*Main/Lead/Sub*) + Mengurangi Bobot `cumulativeWeight` ke `0%`:**
   - *Kenapa dilewati:* Sekalipun rata-rata kumulatif dimatikan (`0%`), baris `mainVocal` pada matriks 5 pilar sendiri masih mencampur 45% kategori non-vokal, dan tetap gagal menangkap profil lintas sub-atribut seperti *Vocal Stylist* (`Tone color` + `Expression`) atau memisahkan *Power Dancer* dari *Groove & Line Dancer*.
3. **Penilaian Persentil Relatif Terhadap Populasi Database (*Z-Score / Scarcity*):**
   - *Kenapa dilewati:* Jika OVR idol A bergantung pada rata-rata seluruh database, setiap kali kita memasukkan 10 idol *rookie* baru ke katalog, OVR idol lama bisa ikut bergeser sendiri. Dalam game manajemen, atribut intrinsik seorang idol harus menghasilkan *Pure Scout Grade* yang deterministik dan stabil.

---

## Pertanyaan Terbuka untuk Kalibrasi Bersama

Sebelum proposal ini dikunci menjadi `/intent` dan `/blueprint` implementasi, ada 4 keputusan rasa produk yang paling pas dikalibrasi dari sudut pandangmu sebagai Product Owner:

1. **Keseimbangan Spesialis Murni vs Paket Panggung (*55% Primary Weapon / 45% Stage Readiness*):**
   Pada simulasi di atas, *Main Vocalist Murni 91* (visual/tari standar, nol rap) jatuh di **`87` (Prism)**, *Rookie Visual 92* (vokal/tari masih mentah 66–68) jatuh di **`85`**, sedangkan *Superstar Center / Hexagonal Ace* jatuh di **`93` (Holo)**. Apakah rentang pemisahan kasta ini sudah pas dengan bayanganmu, atau kamu ingin spesialis murni bisa menembus `90 Holo` meski visual/tarinya biasa saja?
2. **Daftar 8 Profil Fungsi Panggung:**
   Apakah ke-8 profil (*Vocal Powerhouse*, *Vocal Stylist*, *Rap Technician*, *Hype Rapper*, *Choreo Powerhouse*, *Groove & Line Dancer*, *Center Magnet*, *Visual Muse*) sudah terasa pas dan mencakup tipe-tipe idol yang selama ini kamu temui saat mengkurasi katalog K-Profile?
3. **Garis Batas *Lineup Flex Bonus* di Angka `78` (Batas Kartu *Core*):**
   Apakah angka `78` terasa pas sebagai standar *"kemampuan keduanya sudah cukup matang untuk dikasih jatah part sungguhan di lagu/koreo grup"*?
4. **Kedalaman Tuas di Halaman `#/settings`:**
   Untuk halaman pengaturan admin nanti, apakah kamu lebih suka **ringkas** (cukup mengedit bobot dasar sub-atribut + 3–4 slider filosofi scouting utama), atau **lengkap** (resep persentase ke-8 profil fungsi panggung juga bisa diutak-atik lewat slider seperti matriks role sekarang)?

---

## Appendix: Spesifikasi Matematika & Invarian Teknis

Bagian ini merangkum formula eksak untuk memastikan tidak ada celah matematis saat tahap implementasi di [src/engine/ovr.ts](file:///home/eds/Code/k-profile/src/engine/ovr.ts).

### A. Formula Lapis demi Lapis

1. **Skor Pilar (Lapis 1 — untuk Pentagon & 31 Archetype Traits):**
   Untuk setiap kategori $c \in \{\text{vocal}, \text{rap}, \text{dance}, \text{stage}, \text{visual}\}$ dengan 4 sub-atribut $s \in S_c$ dan penekanan ciri khas $\alpha = 0.20$:
   $$\text{Cat}(c) = (1 - \alpha) \cdot \frac{\sum_{s \in S_c} w_s \cdot x_s}{\sum_{s \in S_c} w_s} + \alpha \cdot \max_{s \in S_c}(x_s)$$

2. **Skor 8 Profil & 5 Rumpun Fungsi Panggung (Lapis 2):**
   Setiap profil $p$ adalah rata-rata berbobot ternormalisasi ($\sum w_{p,k} = 1$) langsung atas sub-atribut $x_k$:
   $$\text{Profile}(p) = \sum_{k} w_{p,k} \cdot x_k$$
   Skor ke-5 rumpun unik:
   - $F_{\text{vocal}} = \max(\text{Profile}(\text{vocalPowerhouse}), \text{Profile}(\text{vocalStylist}))$
   - $F_{\text{rap}} = \max(\text{Profile}(\text{rapTechnician}), \text{Profile}(\text{hypeRapper}))$
   - $F_{\text{dance}} = \max(\text{Profile}(\text{choreoPowerhouse}), \text{Profile}(\text{grooveLineDancer}))$
   - $F_{\text{center}} = \text{Profile}(\text{centerMagnet})$
   - $F_{\text{visual}} = \text{Profile}(\text{visualMuse})$

3. **Core Base & Lineup Flex Bonus (Lapis 3):**
   - $\text{PeakWeapon} = \max(F_{\text{vocal}}, F_{\text{rap}}, F_{\text{dance}}, F_{\text{center}}, F_{\text{visual}})$
   - $\text{BestCraft} = \max(F_{\text{vocal}}, F_{\text{rap}}, F_{\text{dance}})$
   - $\text{StarAura} = 0.55 \cdot F_{\text{center}} + 0.45 \cdot F_{\text{visual}}$
   - $\text{LiveFloor} = 0.50 \cdot x_{\text{vocal.stability}} + 0.50 \cdot x_{\text{dance.precision}}$
   - $\text{StageReadiness} = 0.40 \cdot \text{BestCraft} + 0.40 \cdot \text{StarAura} + 0.20 \cdot \text{LiveFloor}$
   - $\text{CoreBase} = 0.55 \cdot \text{PeakWeapon} + 0.45 \cdot \text{StageReadiness}$

   Urutkan ke-5 skor rumpun dari terbesar ke terkecil menjadi $F_{(1)} \ge F_{(2)} \ge F_{(3)} \ge F_{(4)} \ge F_{(5)}$ (di mana $F_{(1)} = \text{PeakWeapon}$). Dengan ambang layak lineup $T = 78$ dan koefisien slot menurun $\beta = [0.10, 0.08, 0.05, 0.03]$:
   $$\text{FlexBonus} = \sum_{i=2}^{5} \beta_{i-1} \cdot \max(0, F_{(i)} - T)$$
   $$\text{ScoutGrade} = \text{CoreBase} + \text{FlexBonus} + \text{calibrationOffset}$$

4. **Market Buzz / Popularity Drift & Pembulatan Akhir (Lapis 4):**
   Tetap menggunakan formula drift simetris terhadap `driftNeutral` (50–90 atau median katalog) dengan batas $\pm\text{driftMax}$, lalu dibatasi ke rentang $[40, 99]$ dan dibulatkan dengan `Math.round`.

### B. Jaminan Invarian Matematis
- **Titik Tetap Identitas (*Identity Fixed-Point*):** Untuk sembarang nilai seragam $X \le 78$ di ke-20 sub-atribut (dengan `calibrationOffset = 0` dan `drift = 0`), setiap profil, rumpun, `StageReadiness`, `CoreBase`, dan `ScoutGrade` bernilai tepat **$X$**.
- **Monotonisitas Ketat & Kontinuitas (*Piecewise-Linear Continuous, Zero Cliff*):** Fungsi rata-rata berbobot positif, operator $\max(\cdot)$, statistik urutan terurut $F_{(i)}$, serta fungsi engsel $\max(0, F_{(i)} - T)$ semuanya kontinu dan monoton tak-turun di seluruh domain $[50, 99]^{20}$. Saat rumpun kedua menyalip rumpun pertama ($F_{(2)} \to F_{(1)}$), pertukaran indeks urutan terjadi pada titik seri $F_{(1)} = F_{(2)}$ sehingga kurva tetap mulus tanpa loncatan nilai.

### C. Pemetaan Area Kode yang Akan Terdampak (Saat Masuk Tahap Build)
- [src/engine/ovr.ts](file:///home/eds/Code/k-profile/src/engine/ovr.ts) & [src/engine/ovr.test.ts](file:///home/eds/Code/k-profile/src/engine/ovr.test.ts): Perhitungan Lapis 1–4, definisi 8 profil fungsi panggung, struktur `OvrBreakdown` baru, dan pengujian invarian monotonisitas/arketipe.
- [src/pages/IdolDetail.tsx](file:///home/eds/Code/k-profile/src/pages/IdolDetail.tsx): Pembaruan isi popover `#ovr-breakdown-popover` ke format *A&R Scouting Report*.
- [src/pages/Settings.tsx](file:///home/eds/Code/k-profile/src/pages/Settings.tsx), [src/store.tsx](file:///home/eds/Code/k-profile/src/store.tsx), & migrasi konfigurasi `engine_config` di Supabase: Penyesuaian parameter konfigurasi mesin (tanpa menyentuh tabel `idols`, `idol_attrs`, maupun `idol_roles`).
