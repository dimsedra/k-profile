---
title: "RFC-001: Unified A&R Scouting System — OVR, Natural Roles, Earned Archetypes & Lineup Synergy"
status: Draft
date: 2026-12-26
---

# RFC-001: Unified A&R Scouting System — OVR, Natural Roles, Earned Archetypes & Lineup Synergy

## TL;DR

Proposal ini merombak total cara K-Profile menilai dan menceritakan seorang idol maupun grup agar terasa seperti **game manajemen agensi & A&R scouting K-Pop sejati** (*Football Manager* / *NBA 2K* versi industri idol). Alih-alih punya tiga sistem terpisah yang sering bertabrakan (jabatan manual `idol.roles`, rumus rata-rata OVR, dan arketipe `(max + min) / 2`), seluruh aplikasi disatukan di atas **satu mesin scouting berbasis 20 sub-atribut** yang menggerakkan empat hal sekaligus:

1. **10 Profil Gaya Panggung (*Signature Scouting Profiles*):** Dua gaya kontras di masing-masing 5 domain agar sub-atribut benar-benar menentukan identitas (misal *Vocal Powerhouse* vs *Sonic Siren*, *Choreo Dynamo* vs *Groove Stylist*, *Visual Muse* vs *Concept Chameleon*).
2. **OVR Berbasis Nilai Rekrut A&R (`Primary Weapon` + `Stage Readiness` + `Lineup Flex Bonus`):** Menghargai spesialis kelas dunia tanpa menghukumnya di jalur yang bukan tugasnya, sambil mengunci kasta *Holo (`90+`)* khusus untuk paket superstar utuh.
3. **Pemisahan *Official Agency Billing* vs *Natural Scouted Roles*:** Mendukung realita grup Gen 4/5 yang sering debut tanpa posisi resmi, sekaligus memunculkan insight *"Underutilized Talent"* saat bakat alami idol melampaui jabatan agensinya.
4. **Sistem *Earned Build Archetype* & *Group Lineup Synergy*:** Mengganti rumus arketipe `(max + min) / 2` (yang membuat rookie rata `70` disebut *All-Rounder*) dengan standar kelayakan absolut menuju gelar puncak **`Hexagonal Ace`**, serta mengganti rata-rata grup pukul rata dengan sistem **pembagian tugas (*Division of Labor*)** layaknya lagu K-Pop sungguhan.

---

## Masalah Struktural di Sistem Sekarang (Kenapa Imersinya Bocor?)

Jika kita melihat seluruh pengalaman K-Profile hari ini dengan kacamata direktur A&R, ada **empat kebocoran imersi** yang sebenarnya saling berkaitan:

### 1. OVR: Pemain Serba Tanggung Mengalahkan Spesialis Elit
Pada sistem lama, seorang **Main Vocalist berkaliber 91** (Stage 78, Visual 74, Dance 70, Rap 54) ketarik turun dua kali oleh pencampuran matriks role dan rata-rata kumulatif 5 pilar hingga jatuh ke **OVR 81** — kalah dari idol fiktif **rata 80 di semua lini (`OVR 82`)** yang tidak punya satu pun *killing part* di panggung. Selain itu, 20 sub-atribut langsung dirata-rata di awal sehingga vokalis warna suara khas (*Tone color* 94, *Range* 73) dan penari spesialis satu kutub (*Power* 94, *Flexibility* 74) kehilangan ketajamannya.

### 2. Archetype `(max + min) / 2`: Rookie Rata 70 Jadi "All-Rounder" & Latihan Malah Menghapus Keahlian
Rumus arketipe saat ini menentukan pilar aktif menggunakan garis tengah relatif `threshold = (max + min) / 2`. Di balik kesederhanaannya, rumus ini menyimpan dua bug logika scouting yang fatal:
- **Inflasi Rookie Datar:** Idol *rookie* dengan nilai `70 / 70 / 70 / 70 / 70` memiliki `max = 70, min = 70` → `threshold = 70`. Kelima pilarnya dinyatakan aktif sehingga rookie OVR 70 langsung menyandang gelar tertinggi **"All-Rounder: *Unrivaled master excelling across every single pillar of idol craft*"**.
- **Hukuman Saat Melatih Kelemahan:** Bayangkan idol dengan `Vocal 90, Dance 84, Stage 84, Visual 84, Rap 54`. Karena Rap-nya jeblok (`54`), `threshold`-nya rendah (`72`) sehingga ia punya **4 pilar aktif (*Protagonist*)**. Begitu ia berlatih keras menaikkan Rap dari `54` ke `80`, `threshold` naik menjadi `(90 + 80) / 2 = 85` — akibatnya keahlian Dance, Stage, dan Visual bernilai `84` miliknya **mendadak terhapus semua**, dan ia turun kasta menjadi spesialis 1 sumbu!

### 3. Role Manual: Tidak Cocok dengan Era Gen 4/5 & Tumpang Tindih dengan Kasta Skor
Saat ini admin wajib memilih minimal satu role manual (`Main/Lead/Sub Vocalist`, dst.) saat menambah idol, padahal:
- Grup K-Pop Gen 4 dan Gen 5 (*NewJeans, LE SSERAFIM, RIIZE, ILLIT, Hearts2Hearts, KISS OF LIFE*, dll.) banyak yang debut **tanpa posisi resmi** selain *Leader*. Memaksa pengisian `Main/Lead/Sub` membuat data jadi tebak-tebakan subjektif.
- Dalam game manajemen, **Vocal / Rap / Dance / Center / Visual** adalah *fungsi lapangan*, sedangkan **Main / Lead / Sub** bukanlah jenis bakat yang berbeda, melainkan **kasta kedalaman skuad (*Depth Chart*)** dari seberapa tinggi kemampuan idol di fungsi tersebut.

### 4. Skor Grup: Rata-Rata Pukul Rata Merusak Nilai Grup K-Pop Nyata
Saat ini [src/engine/groups.ts](file:///home/eds/Code/k-profile/src/engine/groups.ts) menghitung skor 5 pilar grup dengan merata-ratakan seluruh member. Akibatnya, grup yang punya satu **Main Rapper kelas dewa (Rap 95)** dan empat vokalis/visual (Rap 60) akan memiliki **skor Rap Grup ~67** — seolah-olah grup itu buruk dalam rap! Padahal dalam lagu K-Pop nyata, member yang tidak nge-rap cukup diberi 0 baris rap, tetapi member yang tarinya berantakan **tidak bisa disembunyikan** dari formasi koreografi (*kalgunmu*).

---

## Arsitektur Baru: Satu Mesin Scouting untuk Seluruh K-Profile

Seluruh angka, peran alami, gelar arketipe, dan kekuatan grup dibangun dari satu alur tunggal tanpa mengubah daftar 20 sub-atribut yang sudah tersimpan di database:

```mermaid
flowchart TD
    Subs["20 Sub-Atribut Idol (Skala 50–99)"]

    subgraph P1["1. Mesin 10 Signature Profiles (2 Gaya Kontras × 5 Domain)"]
        Voc["Domain Vocal<br/>Vocal Powerhouse vs Sonic Siren"]
        Rap["Domain Rap<br/>Flow Architect vs Stage Igniter"]
        Dnc["Domain Dance<br/>Choreo Dynamo vs Groove Stylist"]
        Stg["Domain Stage<br/>Fancam Centerpiece vs Crowd Commander"]
        Vis["Domain Visual<br/>Visual Muse vs Concept Chameleon"]
    end

    subgraph P2["2. Tiga Output Individu yang Selaras 100%"]
        OVR["A&R OVR Rating<br/>55% Primary Weapon + 45% Stage Readiness<br/>+ Lineup Flex Bonus (>=78) ± Market Buzz"]
        Roles["Natural Scouted Roles & Squad Tier<br/>Main (85+) · Lead (78–84) · Sub (74–77)<br/>Disandingkan dengan Official Agency Billing"]
        Arch["Earned Build Archetype (Standar Absolut >=82)<br/>0 Aktif: Emerging [Style]<br/>1 Aktif: 10 Signature Specialist Titles<br/>2–4 Aktif: 25 Multi-Domain Personas<br/>5 Aktif: Hexagonal Ace"]
    end

    subgraph P3["3. Mesin Grup: Division-of-Labor Lineup Synergy"]
        Grp["Skor Grup Realistis & Lineup Coverage Board<br/>Rap: Top Spearhead · Vocal: Vocal Line + Ensemble<br/>Dance: Spearhead + Kalgunmu Sync Floor"]
    end

    Subs --> Voc & Rap & Dnc & Stg & Vis
    Voc & Rap & Dnc & Stg & Vis --> OVR
    Voc & Rap & Dnc & Stg & Vis --> Roles
    Voc & Rap & Dnc & Stg & Vis --> Arch
    OVR & Roles --> Grp
```

---

## Pilar 1 — 10 *Signature Scouting Profiles* (Menghidupkan 20 Sub-Atribut)

Setiap domain di K-Pop nyata selalu memiliki minimal **dua mazhab keahlian yang sama-sama berharga**. Dengan mendefinisikan **2 profil gaya kontras per domain (total 10 profil)** langsung dari 20 sub-atribut, setiap satu dari ke-20 sub-atribut kini punya peran penentu:

| Domain | Signature Profile | Gambaran Idol Nyata di Panggung | Resep Sub-Atribut (Total 100%) |
| :--- | :--- | :--- | :--- |
| **Vocal** | **Vocal Powerhouse** | Penopang *high-note*, klimaks chorus, & teknik vokal penuh | `vocal.technique` 35% · `vocal.range` 30% · `vocal.stability` 25% · `stage.energy` 10% |
| **Vocal** | **Sonic Siren** | *Intro/killing-part fairy* dengan warna suara ikonik & penghayatan | `vocal.tone` 40% · `vocal.stability` 20% · `vocal.technique` 20% · `stage.expression` 20% |
| **Rap** | **Flow Architect** | Rapper teknis berkecepatan tinggi, rima rapat, & diksi tajam | `rap.flow` 35% · `rap.speed` 25% · `rap.diction` 25% · `rap.delivery` 15% |
| **Rap** | **Stage Igniter** | Rapper berkarisma dengan *delivery* menggigit & pemantik *hype* | `rap.delivery` 35% · `rap.flow` 25% · `stage.charisma` 25% · `rap.diction` 15% |
| **Dance** | **Choreo Dynamo** | Penari eksplosif penguasa *dance break* & koreografi mengentak | `dance.power` 35% · `dance.precision` 30% · `dance.musicality` 20% · `stage.energy` 15% |
| **Dance** | **Groove Stylist** | Penari luwes dengan *groove* musik, kontrol tubuh, & garis indah | `dance.musicality` 30% · `dance.flexibility` 30% · `dance.precision` 25% · `visual.silhouette` 15% |
| **Stage** | **Fancam Centerpiece** | Titik fokus formasi, magnet kamera, & penguasa ekspresi wajah | `stage.charisma` 30% · `visual.camera` 25% · `stage.expression` 25% · `dance.musicality` 10% · `visual.harmony` 10% |
| **Stage** | **Crowd Commander** | Jenderal konser & festival yang menghidupkan energi penonton live | `stage.engagement` 35% · `stage.energy` 30% · `stage.charisma` 20% · `vocal.stability` 15% |
| **Visual** | **Visual Muse** | Visual klasik dengan harmoni wajah, proporsi tubuh, & aura bintang | `visual.harmony` 40% · `visual.silhouette` 30% · `visual.camera` 20% · `stage.charisma` 10% |
| **Visual** | **Concept Chameleon** | Bunglon konsep & editorial yang melahap segala gaya *styling* era | `visual.styling` 35% · `visual.camera` 25% · `stage.expression` 20% · `visual.silhouette` 20% |

- **Skor Domain (`F_vocal`, `F_rap`, `F_dance`, `F_stage`, `F_visual`):** Diambil dari **gaya tertinggi** di antara 2 profil pada domain tersebut, sekaligus mencatat gaya mana yang menjadi *signature* si idol.
- **Skor 5 Pilar Tampilan (untuk Grafik Pentagon & Tabel):** Menggunakan formula **`80% Rata-Rata Berbobot + 20% Sub-Atribut Tertinggi`** pada masing-masing kategori agar grafik radar tetap murni mencerminkan kategori tersebut tanpa menekan spesialis satu gaya.

---

## Pilar 2 — Rumus OVR A&R: *Peak Weapon + Stage Readiness + Lineup Flex*

Untuk menjawab *"Seberapa tinggi nilai rekrut idol ini untuk lineup?"*, angka OVR dibangun dari tiga lapis bakat ditambah satu lapis konteks pasar:

### 1. *Primary Weapon* (55% dari Base) — Senjata Nomor Satu
Skor tertinggi di antara ke-5 domain (`max(F_vocal, F_rap, F_dance, F_stage, F_visual)`). Ini menjamin spesialis murni berkelas tinggi punya lantai nilai yang kuat tanpa dipedulikan apakah ia bisa nge-rap atau tidak.

### 2. *Stage Readiness* (45% dari Base) — Kesiapan Tampil Utuh 3,5 Menit
Menguji apakah sang idol siap tampil utuh sebagai *performer* K-Pop lewat tiga pilar wajib panggung:
- **40% *Best Musical/Performance Craft*** (`max(F_vocal, F_rap, F_dance)`): harus punya minimal **satu** kontribusi nyata pada lagu atau tarian (menahan *Rookie Visual* bernilai 92 yang vokal dan tarinya masih 66 agar tidak langsung melompat ke kasta *Superstar*).
- **40% *Star & Camera Aura*** (`55% F_stage + 45% F_visual`): daya pikat panggung dan kamera (menahan spesialis teknis yang kaku di depan kamera di kasta *Prism*, belum menembus *Holo*).
- **20% *Live Performance Floor*** (`50% vocal.stability + 50% dance.precision`): ketahanan dasar bernyanyi live dan menjaga kerapian formasi grup.

### 3. *Lineup Flex Bonus* (Murni Aditif di Atas Ambang `>= 78`)
Melihat 4 domain lainnya di luar senjata utama. Setiap domain tambahan yang menembus **batas layak lineup (`>= 78`, setara tier *Core*)** memberi bonus poin bertahap (domain ke-2 `×0.10`, ke-3 `×0.08`, ke-4 `×0.05`, ke-5 `×0.03`).
- Domain di bawah `78` memberi bonus **`0` (nol penalti!)**.
- Inilah kunci yang memungkinkan seorang *multi-threat* atau *Hexagonal Ace* sejati menembus angka **`91–95 (Holo)`**, di atas spesialis satu dimensi (`86–88 Prism`).

### 4. *Market Buzz* (*Popularity Drift*) & Sinyal Scouting Otomatis
Drift popularitas (`±driftMax`, dengan `0 = Pure A&R Scout Mode`) tetap berada di lapisan terluar. Dengan memisahkan **Pure Scout Grade** (murni bakat) dari **Popularity**, antarmuka K-Profile kini bisa memunculkan *badge* laporan scouting organik:
- **Hidden Gem:** *Pure Scout Grade* `>= 85`, tetapi *Popularity* `< 60` (permata tersembunyi dari grup/agensi kecil).
- **Live Ironclad:** `vocal.stability >= 88` dan `dance.precision >= 86` (monster performa konser/encore).

---

## Pilar 3 — Rombak *Roles* & *Archetypes*: Jujur, Bebas Bug, dan Kontekstual

### A. Pemisahan *Official Agency Billing* vs *Natural Scouted Roles*
Di dunia nyata, jabatan dari agensi dan kemampuan riil di panggung sering kali berbeda — dan di grup Gen 4/5 jabatan resmi bahkan sering tidak ada. Karena itu kita memisahkan keduanya secara bersih:

1. **Official Billing (`idol.roles` — Opsional & Faktual):**
   - Tidak lagi wajib diisi dengan tebak-tebakan saat menambah idol grup Gen 5 tanpa posisi resmi (cukup kosongkan atau tandai **`Leader`** jika ia kapten grup).
   - Untuk grup yang memang punya posisi resmi dari agensi, data yang sudah ada di database tetap dipertahankan 100%.
2. **Natural Scouted Roles (Otomatis dari 5 Skor Domain):**
   - Mesin membaca keahlian alami idol dan langsung menyematkan kasta kedalaman skuad yang konsisten:
     - **`85+`** → **Main** (*Main Vocal*, *Main Rapper*, *Main Dancer*, *Main Center*, *Main Visual*)
     - **`78–84`** → **Lead** (*Lead Vocal*, *Lead Rapper*, *Lead Dancer*, *Center Line*, *Visual Line*)
     - **`74–77`** → **Sub** (*Sub Vocal*, *Sub Rapper*, *Sub Dancer* — pelapis rotasi; Center/Visual di bawah 78 tidak perlu ditampilkan agar kartu tetap bersih)
   - Jika suatu grup tidak punya posisi resmi agensi, `PhotoCard` dan `ScoutingTable` otomatis menampilkan **Top Natural Roles** idol tersebut.
   - Jika idol punya posisi resmi agensi tetapi skor domain alaminya mencapai level **Main (`>= 85`)** di bidang yang diabaikan agensi, laporan scouting memunculkan sinyal **Underutilized Talent** (misal: *"Billed as Sub Vocalist · Scouted as Main Visual (89) & Lead Dancer (84)"*).

### B. Sistem *Earned Build Archetype* (Mengganti `(max + min) / 2`)
Menggantikan ambang relatif `(max + min) / 2` yang bermasalah, keaktifan domain untuk gelar **Archetype** kini memakai **Standar Kelayakan Absolut `F_domain >= 82`** (level *Solid Starter / Lead* ke atas):

- **0 Domain `>= 82` (Kasta Trainee / Developing / Utility):**
  Tidak lagi diberi gelar palsu *All-Rounder*! Idol menyandang gelar **`Emerging [Gaya Tertingginya]`** (misal *Emerging Sonic Siren* atau *Emerging Groove Stylist*) — terasa jujur layaknya *prospect report* di game manajemen.
- **1 Domain `>= 82` (Spesialis Murni — 10 Gelar Gaya Tajam):**
  Langsung menggunakan nama **10 Signature Profiles** di Pilar 1! Jadi vokalis teknik penuh bergelar **`Vocal Powerhouse`** sedangkan vokalis warna suara khas bergelar **`Sonic Siren`**; penari eksplosif bergelar **`Choreo Dynamo`** sedangkan penari luwes bergelar **`Groove Stylist`** (naik dari 5 gelar generik lama menjadi 10 identitas spesifik).
- **2 s/d 4 Domain `>= 82` (Multi-Domain Performer — 25 Gelar Persona):**
  Memetakan kombinasi domain aktif ke **25 gelar persona panggung terkurasi** yang sudah kita miliki (10 Dual Focus seperti *Stage Engine*, *Visual Siren*, *Rhythm Striker*; 10 Triple Threat seperti *Showstopper*, *Headliner*, *Powerhouse*; 5 Quad Focus seperti *Protagonist*, *Stage Vanguard*, *Trailblazer*), dilengkapi sub-judul gaya utamanya (contoh: **`Protagonist`** · *Fancam Centerpiece × Sonic Siren*).
- **5 Domain `>= 82` (Puncak K-Pop Sejati — 1 Gelar Ikonik):**
  **`Hexagonal Ace`** (*육각형 아이돌* — istilah asli A&R dan kultur scouting K-Pop untuk idol sempurna tanpa sisi lemah di kelima sumbu). Gelar ini kini benar-benar langka dan harus diperjuangkan, mustahil didapat oleh rookie rata 70, dan **melatih atribut lemah tidak akan pernah lagi menghapus keahlian lain**.

---

## Pilar 4 — *Group Lineup Synergy*: Pembagian Tugas Layaknya Lagu K-Pop

Agar halaman detail grup (`#/group/:id`) terasa seperti meracik tim di game manajemen, perhitungan kekuatan grup di [src/engine/groups.ts](file:///home/eds/Code/k-profile/src/engine/groups.ts) tidak lagi merata-ratakan semua member secara membabi buta, melainkan mengikuti **hukum pembagian porsi panggung K-Pop**:

| Dimensi Grup | Cara Kerja di Panggung K-Pop Nyata | Formula Sinergi Lineup Grup |
| :--- | :--- | :--- |
| **Group Rap** | Verse rap hanya dibawakan oleh *Rap Line* (1–2 orang); vokalis yang tidak nge-rap tidak merusak kualitas rap grup. | **75% Top-2 Rapper** (atau Top-1 untuk grup `<= 4` member) + **25% Rata-Rata Tim** |
| **Group Vocal** | Chorus, bridge, & ad-lib ditopang *Vocal Line*, sementara member lain mengisi verse penghubung. | **60% Top-2 Vocalist** + **40% Rata-Rata Tim** |
| **Group Dance** | *Dance break* dipimpin penari utama, **tetapi formasi grup (*kalgunmu*) akan rusak jika ada satu member yang keteteran**. | **40% Top-2 Dancer** + **40% Rata-Rata Tim** + **20% Presisi Member Terendah (*Sync Floor*)** |
| **Group Stage & Visual** | *Center* dan *Visual* menjadi wajah pembuka/thumbnail, diperkuat aura kolektif seluruh member (bisa berbobot popularitas). | **45% Top-2 Anchor** + **55% Rata-Rata Tim** (mendukung mode *Popularity* atau *Equal*) |

Selain grafik Pentagon grup yang jauh lebih akurat, halaman `#/group/:id` juga dapat menampilkan panel ringkas **Lineup Coverage (Peta Kekuatan Formasi)** yang menunjuk siapa pemegang peran terbaik di 5 pos (*Vocal Carry*, *Rap Spearhead*, *Dance Leader*, *Centerpiece*, *Visual Muse*) sekaligus menandai apakah formasi grup tersebut berstatus *Balanced Lineup*, *Vocal-Heavy*, *Performance Powerhouse*, atau punya celah posisi yang kosong.

---

## Simulasi Uji Realisme End-to-End (6 Profil Idol Nyata)

Tabel berikut memperlihatkan bagaimana **OVR, Kartu, Archetype, dan Natural Roles** bekerja serempak pada 6 profil idol (mode *Pure Craft*, sebelum *Popularity Drift*):

| Profil Idol | Ringkasan Atribut | OVR Lama → **Baru** | Archetype Lama → **Baru** | Natural Scouted Roles (Otomatis) |
| :--- | :--- | :---: | :--- | :--- |
| **1. "Rookie / Member Serba Tanggung"** | Semua 20 sub-atribut rata **75** | `77` → **`75`** (*Rookie*) | ~~All-Rounder~~ → **Emerging Prospect** | *Sub-level across lineup (`75`)* |
| **2. "Rata-Rata 80 Tanpa Killing Part"** | Semua 20 sub-atribut rata **80** | `82` → **`81`** (*Core*) | ~~All-Rounder~~ → **Emerging Utility** *(belum ada domain >=82)* | `Lead` di tiap pos (`80`), tanpa satu pun senjata `Main` |
| **3. "Main Vocalist Murni Elit"** *(nol rap)* | `Tech 94, Range 92, Stab 92`, Stage **78**, Visual **74**, Dance **70**, Rap **54** | `81` → **`88`** (*Prism*) | Vocal Maestro → **Vocal Powerhouse** | `Main Vocal (91)` · `Lead Stage (80)` |
| **4. "Intro Fairy / Vokalis Warna Khas"** | `Tone 94, Expr 88, Stab 86, Range 73`, Stage **84**, Visual **83**, Dance **79**, Rap **58** | `82` → **`88`** (*Prism*) | Headliner → **Headliner** *(Sonic Siren build)* | `Main Vocal (88)` · `Lead Center (85)` · `Lead Visual (84)` · `Sub Dancer (80)` |
| **5. "Rookie Visual Murni (Panggung Mentah)"** | Visual **92**, Stage **75**, Dance **68**, Vocal **66**, Rap **54** | `80` → **`84`** (*Core*) | Visual Muse → **Visual Muse** | `Main Visual (90)` · `Lead Center (79)` *(tertahan di Core sampai latih vokal/tari)* |
| **6. "Superstar Center" / "Hexagonal Ace"** | Visual **93**, Center **92**, Dance **86**, Vocal **82**, Rap **66** *(atau Rap **85** untuk Ace)* | `86/89` → **`93–94`** (*Holo*) | Protagonist / All-Rounder → **Protagonist** / **Hexagonal Ace** | `Main Visual (93)` · `Main Center (92)` · `Main Dancer (86)` · `Lead Vocal (82)` |

---

## Strategi Transisi Data & Halaman Settings

- **Nol Kehilangan Data Idol:** Seluruh data 20 sub-atribut (`idol_attrs`), popularitas (`idols`), dan jabatan resmi (`idol_roles`) yang sudah dikurasi di Supabase tetap utuh 100% tanpa perlu input ulang.
- **Panel `#/settings` Ala Direktur A&R:** Halaman pengaturan disederhanakan dari tabel matriks *Main/Lead/Sub* yang membingungkan menjadi kontrol tingkat direktur scouting:
  1. Bobot dasar 20 sub-atribut & slider *Signature Peak Emphasis* (default `20%`).
  2. Resep 10 *Signature Scouting Profiles* (bisa dibuka jika ingin *fine-tuning*, dengan tombol *Reset to A&R Defaults*).
  3. Slider keseimbangan *Primary Weapon vs Stage Readiness* (default `55% / 45%`), ambang *Lineup Flex* (`78`), ambang *Earned Archetype* (`82`), serta *Popularity Drift*.

---

## Pertanyaan Kalibrasi Akhir Sebelum Lanjut ke Implementasi

Karena proposal ini sudah merangkum keempat elemen (OVR, Role, Archetype, dan Sinergi Grup) menjadi satu sistem utuh, ada **4 poin rasa produk** untuk kamu konfirmasi:

1. **10 *Signature Profiles* & Gelar Puncak `Hexagonal Ace`:**
   Apakah nama ke-10 profil spesialis (*Vocal Powerhouse, Sonic Siren, Flow Architect, Stage Igniter, Choreo Dynamo, Groove Stylist, Fancam Centerpiece, Crowd Commander, Visual Muse, Concept Chameleon*) dan istilah puncak **`Hexagonal Ace`** sudah pas dengan selera bahasamu di K-Profile?
2. **Tampilan Role di Photocard (`PhotoCard`) & Tabel Scouting:**
   Untuk tampilan chip role di bagian bawah Photocard, mana yang paling kamu sukai:
   - **Opsi A (Full A&R Auto-Scouted):** Selalu tampilkan Top 2–3 *Natural Scouted Roles* dari mesin (plus tag `Leader` jika dia leader grup), sementara *Official Agency Billing* tetap tampil di tabel profil halaman detail idol.
   - **Opsi B (Hybrid Fallback):** Tampilkan *Official Agency Billing* jika diisi admin, dan otomatis gunakan *Natural Scouted Roles* untuk grup Gen 4/5 yang posisinya dikosongkan.
3. **Rumus Grup *Division-of-Labor* (`GroupDetail`):**
   Apakah kamu setuju kita sekalian merombak skor 5 pilar grup di `#/group/:id` menggunakan prinsip pembagian porsi lagu di atas (Rap ditentukan Rap Line, Dance ikut menguji *Sync Floor* member terlemah) + panel *Lineup Coverage*?
4. **Kasta Angka Simulasi (`84` untuk Rookie Visual Mentah, `88` untuk Main Vocalist Murni, `93+` untuk Superstar/Ace):**
   Apakah distribusi kasta kartu (*Rookie `<78`*, *Core `78–84`*, *Prism `85–89`*, *Holo `90+`*) pada tabel simulasi di atas sudah terasa "klik"?

---

## Appendix: Spesifikasi Matematika Ringkas & Jaminan Invarian

1. **Skor Pilar Tampilan ($\alpha = 0.20$):**
   $$\text{Cat}(c) = (1 - \alpha) \cdot \text{WeightedMean}(S_c) + \alpha \cdot \max(S_c)$$
2. **10 Signature Profiles & 5 Domain ($d \in \{\text{vocal}, \text{rap}, \text{dance}, \text{stage}, \text{visual}\}$):**
   $$P_j(x) = \sum_{k} w_{j,k} x_k \quad (\sum_k w_{j,k} = 1), \qquad F_d = \max_{j \in \text{Domain}(d)} P_j(x)$$
3. **Individual Scout Grade & OVR:**
   - $\text{PeakWeapon} = \max_d F_d$, $\quad \text{BestCraft} = \max(F_{\text{vocal}}, F_{\text{rap}}, F_{\text{dance}})$
   - $\text{StarAura} = 0.55 F_{\text{stage}} + 0.45 F_{\text{visual}}$, $\quad \text{LiveFloor} = 0.50 x_{\text{vocal.stability}} + 0.50 x_{\text{dance.precision}}$
   - $\text{StageReadiness} = 0.40 \text{BestCraft} + 0.40 \text{StarAura} + 0.20 \text{LiveFloor}$
   - $\text{CoreBase} = 0.55 \text{PeakWeapon} + 0.45 \text{StageReadiness}$
   - Untuk urutan menurun $F_{(1)} \ge F_{(2)} \ge F_{(3)} \ge F_{(4)} \ge F_{(5)}$, ambang $T_{\text{flex}} = 78$, dan $\beta = [0.10, 0.08, 0.05, 0.03]$:
     $$\text{FlexBonus} = \sum_{i=2}^{5} \beta_{i-1} \max(0, F_{(i)} - T_{\text{flex}})$$
   - $\text{ScoutGrade} = \text{CoreBase} + \text{FlexBonus} + \text{calibrationOffset}$
   - $\text{OVR} = \text{round}(\text{clamp}_{[40, 99]}(\text{ScoutGrade} + \text{PopularityDrift}))$
4. **Earned Build Archetype (Ambang Absolut $T_{\text{arch}} = 82$):**
   - Himpunan domain aktif $A = \{d \mid \text{round}(F_d) \ge T_{\text{arch}}\}$.
   - Karena syarat keaktifan setiap domain $d$ hanya bergantung pada $F_d$ sendiri (independen dari $\min_d F_d$ maupun $\max_d F_d$), menaikkan sub-atribut mana pun **dijamin secara matematis tidak pernah menghapus domain aktif yang sudah dimiliki ($A(x') \supseteq A(x)$ untuk $x' \ge x$)**.
5. **Group Division-of-Labor Rollup (Untuk Grup dengan $N$ Member):**
   Dengan rata-rata Top-$K$ ($K = \min(2, N)$, atau $K = 1$ pada Rap jika $N \le 4$) dan rata-rata tim berbobot $\bar{C}_d$:
   - $G_{\text{rap}} = 0.75 \cdot \text{TopK}(C_{\text{rap}}) + 0.25 \cdot \bar{C}_{\text{rap}}$
   - $G_{\text{vocal}} = 0.60 \cdot \text{Top2}(C_{\text{vocal}}) + 0.40 \cdot \bar{C}_{\text{vocal}}$
   - $G_{\text{dance}} = 0.40 \cdot \text{Top2}(C_{\text{dance}}) + 0.40 \cdot \bar{C}_{\text{dance}} + 0.20 \cdot \min_{m}(x_{m,\text{dance.precision}})$
   - $G_{\text{stage}} = 0.45 \cdot \text{Top2}(C_{\text{stage}}) + 0.55 \cdot \bar{C}_{\text{stage}}$
   - $G_{\text{visual}} = 0.45 \cdot \text{Top2}(C_{\text{visual}}) + 0.55 \cdot \bar{C}_{\text{visual}}$
