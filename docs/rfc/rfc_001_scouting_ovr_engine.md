---
title: "RFC-001: Unified A&R Scouting System — OVR, Natural Roles, Earned Archetypes & Lineup Synergy"
status: Accepted
date: 2026-12-26
---

# RFC-001: Unified A&R Scouting System — OVR, Natural Roles, Earned Archetypes & Lineup Synergy

## TL;DR

Proposal ini merombak total mesin penilaian K-Profile menjadi **satu ekosistem A&R Scouting & manajemen agensi K-Pop yang utuh**, yang **sudah diuji, diaudit secara independen, dan dikalibrasi langsung di atas seluruh katalog live K-Profile (106 idol & 24 grup nyata)** tanpa mengubah satu pun dari 20 sub-atribut yang tersimpan di database.

Empat sistem yang sebelumnya saling lepas disatukan di atas **10 Profil Gaya Panggung (*Signature Scouting Profiles*)**:
1. **OVR A&R Tanpa *Offset* Buatan (`35% Peak Weapon + 30% Best Craft + 20% Star Aura + 15% Live Floor + Flex Bonus >= 87`):** Menghargai spesialis kelas dunia tanpa menghukum jalur non-tugasnya, menahan *Visual-only* agar tidak menembus puncak tanpa *Craft*, dan menjaga *Holo (`90+`)* tetap prestisius.
2. **Pemisahan *Official Agency Billing* vs *Natural Scouted Roles* (Terkalibrasi Per-Domain):** Mengakomodasi grup Gen 4/5 tanpa posisi resmi, mengakhiri kolom *Primary Role* yang hanya bertuliskan `"Leader"`, dan memunculkan sinyal ***Underutilized Talent***.
3. ***Earned Build Archetypes* dengan Gerbang Per-Domain & Kasta `Hexagonal Ace`:** Menghapus bug `(max + min) / 2` (yang membuat **Karina** terjebak jadi 1-sumbu *Visual Muse* meski semua pilarnya `>= 85`) serta mengunci gelar mitos **`Hexagonal Ace`** (*육각형 아이돌*) khusus untuk `5/5 domain aktif + Holo (>= 90)`.
4. ***Group Lineup Synergy* & *Coherent Group OVR* (`#/group/:id`):** Mengganti rata-rata grup pukul rata dengan **pembagian tugas proporsional (*Division of Labor*)** yang adil untuk grup kecil maupun besar, memakai bobot setara untuk *Craft* grup, serta menghitung *Group OVR* langsung dari 5 pilar grup agar radar dan skor grup selalu konsisten.

---

## Temuan Audit Katalog Live (106 Idol & 24 Grup Nyata)

Sebelum mengunci angka rumus maupun ambang batas, kami mengeksplorasi situs live K-Profile (`106 idol`, `24 grup`) dan menemukan **lima fakta nyata** yang tidak akan terlihat jika hanya menebak dari teori:

1. **Skala Sub-Atribut Katalog Nyata Berbeda Antar-Domain:**
   - Sebaran seluruh 2.120 sub-atribut live: `min = 68`, `P25 = 78`, **`median = 83`**, `P75 = 87`, `P90 = 90`, `max = 99`.
   - Median per pilar live **tidak seragam**: `Rap = 77.0`, `Vocal = 82.8`, `Dance = 82.9`, `Stage = 85.0`, **`Visual = 86.0` (max `97.7`)**.
   - *Implikasi:* Ambang datar tunggal (misal `>= 85` untuk semua domain) akan membanjiri >50% katalog dengan label *Main Visual*/*Main Center* sekaligus membuat *Rap* hampir mustahil ditembus. Ambang keaktifan **harus terkalibrasi per-domain**.
2. **Bug Nyata `(max + min) / 2` di Katalog Live:**
   - **KARINA (aespa)** memiliki skor pilar `Vocal 85, Rap 87, Dance 87, Stage 87, Visual 97` (semua `>= 85`), namun garis tengah `(97 + 85) / 2 = 91` menghapus empat pilar lainnya sehingga ia terjebak sebagai 1-sumbu **"Visual Muse"**.
   - **YEJI (ITZY)** (`85 / 79 / 91 / 92 / 86`) kehilangan sumbu Vocal `85` karena ambang `(92 + 79) / 2 = 85.5`, dan **SOYEON (I-dle)** (`83 / 94 / 83 / 92 / 74`) kehilangan Vocal `83` dan Dance `83`.
3. **Friksi `Leader` sebagai Primary Role:**
   - Sebanyak **14 idol papan atas** (*Karina, Chaewon, Yujin, Haewon, Soyeon, Yeji, Jiwoo H2H, Chanelle*, dll.) menaruh `Leader` di urutan #1 role — akibatnya kolom *Primary Role* di tabel scouting hanya menampilkan `"Leader"` tanpa memberi informasi kemampuan panggung apa pun.
4. **Konfigurasi Live & Drift Popularitas:**
   - Di `#/settings` live, `cumulativeWeight` sudah diturunkan ke `0` (tanda bahwa rata-rata kumulatif 5 pilar memang menekan spesialis).
   - Rentang `Popularity` live adalah **`76–97` (median `87`)**, sedangkan `driftNeutral` masih `70` — akibatnya 100% idol mendapat drift positif. Sebaliknya, memakai median dinamis katalog berisiko menggeser OVR idol lama setiap kali rookie baru ditambahkan.
5. **Skor Grup Pukul Rata Menggerus Identitas Grup:**
   - Di mesin lama, **I-dle** (dengan Soyeon) hanya mendapat `RAP 80`, **NMIXX** `VOC 87`, dan **BABYMONSTER** `VOC 84 / RAP 82` karena dirata-ratakan dengan member di luar lini spesialisnya — padahal dalam lagu K-Pop nyata, member non-rapper cukup diberi 0 baris rap, sementara member yang lemah di tari **tidak bisa disembunyikan** dari formasi *kalgunmu*.

---

## Arsitektur Baru: Satu Mesin Scouting Terpadu

```mermaid
flowchart TD
    Subs["20 Sub-Atribut Idol (Data Existing Supabase, Tanpa Migrasi Nilai)"]

    subgraph P1["1. 10 Purified Signature Profiles (80–90% Murni Per-Domain)"]
        Voc["Vocal: Vocal Powerhouse vs Sonic Siren"]
        Rap["Rap: Flow Architect vs Stage Igniter"]
        Dnc["Dance: Choreo Dynamo vs Groove Stylist"]
        Stg["Stage: Fancam Centerpiece vs Crowd Commander"]
        Vis["Visual: Visual Muse vs Concept Chameleon"]
    end

    subgraph P2["2. Tiga Output Individu yang 100% Konsisten"]
        OVR["Zero-Offset A&R OVR<br/>35% Peak + 30% Best Craft + 20% Star Aura + 15% Live Floor<br/>+ Flex Bonus (>87, cap +2.5) ± Fixed Popularity Drift (85)"]
        Roles["Natural Scouted Roles (Gerbang Per-Domain)<br/>Main · Lead (Main-6) · Sub (Main-10, Craft only)<br/>Hybrid Fallback + Sinyal Underutilized Talent"]
        Arch["Earned Build Archetype (Monoton Ketat)<br/>0 Aktif: Emerging [Style] · 1 Aktif: 10 Signature Titles<br/>2–4 Aktif: 25 Personas · 5 Aktif: Hexagonal Ace (>=90) / Five-Tool (<90)"]
    end

    subgraph P3["3. Group Division-of-Labor & Coherent Group OVR"]
        Grp["5 Pilar Grup Proporsional (Top-K & Bottom-25% Sync Floor)<br/>Craft = Bobot Setara · Stage/Visual = Popularity/Equal<br/>Group OVR dihitung langsung dari 5 Pilar Grup"]
    end

    Subs --> Voc & Rap & Dnc & Stg & Vis
    Voc & Rap & Dnc & Stg & Vis --> OVR
    Voc & Rap & Dnc & Stg & Vis --> Roles
    Voc & Rap & Dnc & Stg & Vis --> Arch
    OVR & Roles --> Grp
```

---

## Pilar 1 — 10 *Purified Signature Scouting Profiles*

Setiap domain memiliki **dua gaya kontras nyata di industri K-Pop**. Berdasarkan temuan audit agar Visual/Stage tidak mencemari domain lain, setiap resep profil dijaga **80–90% murni berada di dalam domainnya sendiri** (dan diperlakukan sebagai konstanta mesin yang bersih, bukan 40 slider di `#/settings`):

| Domain | Signature Profile | Gambaran Idol Nyata | Resep Sub-Atribut (Total 100%) |
| :--- | :--- | :--- | :--- |
| **Vocal** | **Vocal Powerhouse** | Penopang *high-note*, klimaks chorus, & teknik penuh (*Lily, Haewon, Ahyeon*) | `vocal.technique` 35% · `vocal.range` 30% · `vocal.stability` 25% · `stage.energy` 10% |
| **Vocal** | **Sonic Siren** | *Intro/killing-part fairy* dengan warna suara ikonik (*Winter, Ningning, Rami, Belle, Liz*) | `vocal.tone` 40% · `vocal.stability` 25% · `vocal.technique` 20% · `stage.expression` 15% |
| **Rap** | **Flow Architect** | Rapper teknis berkecepatan tinggi & rima padat (*Asa, Keena*) | `rap.speed` 35% · `rap.flow` 35% · `rap.diction` 20% · `rap.delivery` 10% |
| **Rap** | **Stage Igniter** | Rapper berkarisma dengan *delivery* tajam & pemantik *hype* (*Soyeon, Julie, Ryujin, Rei*) | `rap.delivery` 45% · `rap.flow` 25% · `rap.diction` 15% · `stage.charisma` 15% |
| **Dance** | **Choreo Dynamo** | Penari eksplosif penguasa *dance break* (*Daniela, Yeji, Kyujin*) | `dance.power` 35% · `dance.precision` 30% · `dance.musicality` 20% · `stage.energy` 15% |
| **Dance** | **Groove Stylist** | Penari luwes ber-groove & garis tubuh memikat (*Kazuha, Chaeryeong, Natty*) | `dance.musicality` 35% · `dance.flexibility` 30% · `dance.precision` 25% · `visual.silhouette` 10% |
| **Stage** | **Fancam Centerpiece** | Magnet kamera, ekspresi wajah tajam, & fokus formasi (*Chaewon, Yeji, Asa*) | `stage.charisma` 35% · `stage.expression` 35% · `visual.camera` 20% · `stage.energy` 10% |
| **Stage** | **Crowd Commander** | Jenderal konser & festival penggerak energi penonton (*An Yujin*) | `stage.engagement` 35% · `stage.energy` 35% · `stage.charisma` 20% · `vocal.stability` 10% |
| **Visual** | **Visual Muse** | Visual klasik dengan harmoni wajah & siluet ikonik (*Wonyoung, Karina, Sullyoon, Xiaoting, Yuna*) | `visual.harmony` 40% · `visual.silhouette` 30% · `visual.camera` 20% · `stage.charisma` 10% |
| **Visual** | **Concept Chameleon** | Bunglon konsep & *editorial styling* (*Ian, Winter, Jeemin*) | `visual.styling` 45% · `visual.camera` 30% · `visual.silhouette` 15% · `stage.expression` 10% |

- **Skor Domain (`F_vocal`..`F_visual`):** Diambil dari skor tertinggi di antara 2 profil pada domain tersebut.
- **Skor 5 Pilar Tampilan (untuk Grafik Pentagon & Tabel):** Tetap murni per-kategori menggunakan **`80% Rata-Rata Berbobot + 20% Sub-Atribut Tertinggi`** di kategori tersebut agar profil non-datar dihargai tanpa merusak kemurnian grafik radar.

---

## Pilar 2 — Rumus OVR A&R (*Zero-Offset, Craft-First*)

Menghilangkan *calibration offset* buatan, OVR dibangun dari empat fondasi transparan ditambah bonus fleksibilitas dan drift popularitas berjangkar tetap:

1. **`CoreBase` (100% Transparan, Tanpa Offset Buatan):**
   - **35% `PeakWeapon`** (`max` dari 5 domain) — alasan nomor satu idol ini direkrut ke grup.
   - **30% `BestCraft`** (`max(F_vocal, F_rap, F_dance)`) — bukti eksekusi musik/koreografi nyata.
   - **20% `StarAura`** (`55% F_stage + 45% F_visual`) — daya pikat panggung & kamera sebagai idol.
   - **15% `LiveFloor`** (`50% vocal.stability + 50% dance.precision`) — ketahanan menyanyi live & presisi formasi.
   - *Simetri alami:* Spesialis *Craft* (vokalis/dancer/rapper) dinilai dengan porsi **65% Craft / 20% Star / 15% Live Floor**; spesialis *Visual/Center* dinilai dengan porsi **35% Craft / 50% Star-Visual / 15% Live Floor**. Tidak ada satu sisi pun yang bisa mendominasi puncak tanpa kematangan sisi lainnya.
2. **`FlexBonus` (Aditif Murni untuk Senjata Tambahan Berkelas Main):**
   - Hanya menghitung 4 domain lainnya yang melampaui **ambang `87`** dengan koefisien menurun `[0.08, 0.06, 0.04, 0.02]` (dibatasi maksimal **`+2.5`**). Domain di bawah `87` bernilai `0` (nol penalti).
3. **Fixed Popularity Anchor (`driftNeutral = 85`, `driftMax = 1.5`, span `15`):**
   - Menggunakan titik netral tetap (`85`, bisa diatur/dimatikan ke `0 = Pure Scout Mode` di `#/settings`) alih-alih median dinamis, sehingga memasukkan 20 rookie baru ke database **tidak pernah menggeser OVR idol lama secara retroaktif**.
4. **Sinyal Scouting Organik (Terkalibrasi pada Data Live):**
   - **Hidden Gem:** `ScoutGrade >= 85` dan `ScoutGrade - Popularity >= 6` (kualitas panggung jauh melampaui *hype* saat ini — pada data live langsung menyorot *Xiaoting, Belle, Gawon, Chanelle, Chaehyun, Dayeon, Hikaru, Youngeun*).
   - **Live Ironclad:** `vocal.stability >= 88` dan `dance.precision >= 86` (monster live konser — pada data live langsung menyorot *An Yujin* dan *Jungeun*).

---

## Pilar 3 — *Domain-Calibrated Roles* & *Earned Build Archetypes*

### A. Gerbang Per-Domain (*Main / Lead / Sub*) & *Hybrid Role Chips*
Mengakomodasi skala nyata masing-masing domain di katalog K-Profile, gerbang keaktifan dan kasta *Natural Scouted Role* ditetapkan per-domain:

| Domain | Gerbang `Main` & Aktif Archetype | Gerbang `Lead` (`Main - 6`) | Gerbang `Sub` (`Main - 10`, Craft Only) |
| :--- | :---: | :---: | :---: |
| **Vocal** | `>= 86` | `80–85` | `76–79` |
| **Dance** | `>= 86` | `80–85` | `76–79` |
| **Rap** | `>= 82` | `76–81` | `72–75` |
| **Stage / Center** | `>= 88` | `82–87` | *(tidak ditampilkan)* |
| **Visual** | `>= 88` | `82–87` | *(tidak ditampilkan)* |

- **Tampilan Role (*Hybrid Fallback*) & Pembenahan `Leader`:**
  - *Official Agency Billing* (`idol.roles`) menjadi **opsional** di `#/add` (grup Gen 4/5 tanpa posisi resmi cukup dikosongkan atau hanya menandai **`Leader`**).
  - Pada `ScoutingTable`, kolom **Primary Role** menampilkan peran panggung utama non-Leader (jika *Official Billing* hanya `Leader` atau kosong, otomatis menampilkan **Top Natural Role**). Tag `Leader` tetap tampil sebagai lencana kapten terpisah.
  - Pada `IdolDetail`, jika idol memiliki domain alami berstatus `Main` yang tidak tercantum di jabatan resmi agensinya, muncul catatan A&R ***Underutilized Talent***.

### B. *Earned Build Archetypes* & Kasta Mitos **`Hexagonal Ace`**
Menggantikan `(max + min) / 2` dengan himpunan domain aktif `A = {d | round(F_d) >= MainGate[d]}` yang **100% monoton** (melatih kelemahan tidak pernah menghapus keahlian lain):
- **0 Domain Aktif (Belum Tembus Gerbang `Main`):**
  - Jika skor domain tertinggi `>= 82` (member grup mapan / veteran di kasta *Lead*): **`Core [Gaya Tertinggi]`** (misal *Core Vocal Powerhouse*, *Core Visual Muse*) — akurat dan menghormati member solid tanpa terkesan menyebut senior sebagai rookie.
  - Jika skor domain tertinggi `< 82` (trainee / rookie yang masih berkembang): **`Prospect · [Gaya Tertinggi]`**.
- **1 Domain Aktif:** Langsung menggunakan **10 Gelar Spesialis** dari Pilar 1 (*Vocal Powerhouse*, *Sonic Siren*, *Flow Architect*, *Stage Igniter*, *Choreo Dynamo*, *Groove Stylist*, *Fancam Centerpiece*, *Crowd Commander*, *Visual Muse*, *Concept Chameleon*).
- **2–4 Domain Aktif:** Menggunakan **25 gelar persona majemuk** (*Showstopper*, *Headliner*, *Protagonist*, *Trailblazer*, *Stage Vanguard*, dll.) dengan satu baris identitas terpadu: **`[Archetype] · [Top Signature Style]`**.
- **5 Domain Aktif:**
  - Jika **`OVR >= 90` (Holo):** **`Hexagonal Ace`** (*육각형 아이돌* — puncak paling langka; pada 106 idol live saat ini hanya **YEJI (91)** yang menembusnya!).
  - Jika **`OVR < 90` (Prism/Core):** **`Five-Tool All-Rounder`** (misal **YUQI (88)** — dihormati sebagai serba bisa 5-sumbu tanpa mencederai prestise kasta *Holo Hexagonal Ace*).

---

## Pilar 4 — *Group Division-of-Labor* & *Coherent Group OVR*

Di [src/engine/groups.ts](file:///home/eds/Code/k-profile/src/engine/groups.ts), kekuatan grup $N$ member dihitung dengan **pembagian tugas proporsional** agar adil untuk grup beranggotakan 3–4 orang maupun 8–12+ orang:

- **Ukuran Lini Proporsional:** `K_rap = max(1, round(N * 0.25))`, `K_line = max(1, round(N * 0.35))`, `K_floor = max(1, floor(N * 0.25))`.
- **Bobot Craft Selalu Setara:** Untuk `Vocal`, `Rap`, dan `Dance`, rata-rata tim selalu menggunakan **bobot setara antar-member** (popularitas tidak membuat tarian *kalgunmu* lebih rapi). Opsi *Popularity vs Equal* di `#/settings` dikhususkan bagi `Stage` dan `Visual`.
- **Formula 5 Pilar Grup:**
  - **Group Rap:** `75% Top-K_rap + 25% Equal Mean`
  - **Group Vocal:** `60% Top-K_line + 40% Equal Mean`
  - **Group Dance:** `40% Top-K_line + 40% Equal Mean + 20% Bottom-K_floor(dance.precision)` *(menguji kekompakan formasi secara adil tanpa menghancurkan grup besar hanya gara-gara 1 member)*.
  - **Group Stage & Visual:** `45% Top-K_line + 55% Weighted Mean (Popularity/Equal)`.
- **Coherent Group OVR:** Dihitung langsung dari kelima pilar grup (`25% Vocal + 25% Dance + 20% Stage + 15% Visual + 15% Rap`) sehingga skor *Group OVR* tidak pernah bertentangan dengan grafik Pentagon grup.
- **Lineup Coverage Board di `#/group/:id`:** Menampilkan siapa pemegang pos utama grup di 5 domain (*Vocal Anchor*, *Rap Spearhead*, *Dance Leader*, *Centerpiece*, *Visual Muse*) dan mendeteksi celah formasi.

---

## Benchmark Nyata: Hasil Simulasi pada 106 Idol & 24 Grup Live

Seluruh angka di bawah ini dihitung langsung dari data 20 sub-atribut asli yang tersimpan di katalog live K-Profile hari ini:

### A. Ringkasan Distribusi 106 Idol Live
- **Mesin Lama:** `Holo 29 (27%)` · `Prism 68 (64%)` · `Core 9 (8%)` · Rentang `82–94`
- **RFC-001 (v3.1 Terkalibrasi):** `Holo 28 (26%)` · `Prism 54 (51%)` · `Core 24 (23%)` · Rentang `80–93` *(sebaran Core jauh lebih sehat hampir 3× lipat, tanpa inflasi offset, dan puncak 90+ jauh lebih seimbang antara Vocal, Dance, Rap, Stage, dan Visual)*.

### B. Sampel Idol Nyata (Lama vs RFC-001)

| Idol (Grup) | OVR Lama → **Baru** | Top Signature Build | Domain Aktif (Gerbang Baru) | Catatan Imersi Scouting |
| :--- | :---: | :--- | :--- | :--- |
| **KARINA** (aespa) | `94` → **`93`** (*Holo*) | Visual Muse (`96.1`) | `4` (`rap, dance, stage, visual`) | Bebas dari bug 1-sumbu *Visual Muse*; tampil sebagai 4-sumbu **Trailblazer**! |
| **WINTER** (aespa) | `92` → **`93`** (*Holo*) | Concept Chameleon / Sonic Siren (`91.7`) | `4` (`vocal, dance, stage, visual`) | **Protagonist** utuh dengan Craft `91.7`, Star `91.8`, & Live Floor `87.0`. |
| **DANIELA** (KATSEYE) | `92` → **`93`** (*Holo*) | Choreo Dynamo (`93.3`) | `3` (`dance, stage, visual`) | Penari elit dengan Craft `93.3` berdiri sejajar di puncak katalog. |
| **SOYEON** (I-dle) | `92` → **`92`** (*Holo*) | Stage Igniter (`94.5`) | `2` (`rap, stage`) | Rapper & panggung puncak yang tidak ketarik turun oleh Visual `74`. |
| **ASA** (BABYMONSTER) | `91` → **`92`** (*Holo*) | Fancam Centerpiece / Flow Architect (`92.7`) | `4` (`rap, dance, stage, visual`) | Rapper teknis elit + paket panggung 4-sumbu. |
| **YEJI** (ITZY) | `91` → **`91`** (*Holo*) | Fancam Centerpiece / Choreo Dynamo (`91.6`) | **`5` (`Hexagonal Ace`)** | Satu-satunya **Hexagonal Ace** (5/5 aktif + Holo) di antara 106 idol live! |
| **YUJIN** (IVE) | `91` → **`91`** (*Holo*) | Crowd Commander (`90.8`) | `3` (`vocal, dance, stage`) | Otomatis terbaca **Crowd Commander** + lencana **Live Ironclad** (`Floor 90.0`). |
| **AHYEON** (BABYMONSTER) | `90` → **`91`** (*Holo*) | Vocal Powerhouse (`91.8`) | `4` (`vocal, rap, dance, stage`) | Vokal utama + 4-sumbu **Stage Vanguard**. |
| **BELLE** (KISS OF LIFE) | `91` → **`91`** (*Holo*) | Sonic Siren (`94.3`) | `1` (`vocal`) | Spesialis vokal `94.3` menembus Holo + lencana **Hidden Gem**. |
| **WONYOUNG** (IVE) | `93` → **`90`** (*Holo*) | Visual Muse (`97.3`) | `2` (`stage, visual`) | Tetap ikon **Holo**, namun secara realistis di belakang ace multi-craft karena `Craft 80.6 / Floor 74.5`. |
| **NINGNING** (aespa) / **RAMI** (BM) | `90/89` → **`90`** (*Holo*) | Sonic Siren (`92.1` / `92.8`) | `1` (`vocal`) | Vokalis utama kelas atas mendapat kasta Holo yang layak. |
| **KAZUHA** (LE SSERAFIM) | `88` → **`90`** (*Holo*) | Groove Stylist (`92.1`) | `2` (`dance, visual`) | Keunggulan tari balet/fleksibilitasnya langsung terbaca oleh *Groove Stylist*! |
| **HAEWON** / **LILY** / **KYUJIN** (NMIXX) | `89/88/87` → **`89/88/88`** | Vocal Powerhouse / Choreo Dynamo | `1` / `1` / `3` | Tulang punggung vokal & performa NMIXX berdiri kokoh di puncak Prism. |

### C. Sampel 8 Grup Nyata (Division-of-Labor + Coherent Group OVR)

| Grup | Group OVR | VOC | RAP | DNC | STG | VIS | Sorotan Perubahan vs Mesin Lama |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **aespa** (`n=4`) | **88** | 91 | 88 | 83 | 89 | 93 | Kuartet paling seimbang di vokal, rap, & visual (`VOC 88→91`, `RAP 83→88`). |
| **KISS OF LIFE** (`n=4`) | **87** | 92 | 85 | 84 | 87 | 87 | Kekuatan vokal & rap lini utama langsung menonjol (`VOC 85→92`, `RAP 79→85`). |
| **BABYMONSTER** (`n=7`) | **87** | 89 | 88 | 84 | 89 | 86 | Lini vokal & rap monster tidak lagi tergerus rata-rata 7 member (`RAP 82→88`). |
| **I-dle** (`n=5`) | **87** | 88 | 91 | 82 | 88 | 88 | Rap Soyeon langsung mengangkat identitas rap grup (`RAP 80→91`). |
| **ITZY** (`n=5`) | **86** | 84 | 84 | 87 | 89 | 87 | Unggul di *Dance Sync Floor* (`DNC 87`) & *Stage Presence* (`89`). |
| **KATSEYE** (`n=5`) | **86** | 89 | 78 | 88 | 89 | 85 | Skor *Dance* tertinggi (`88`) berkat *Spearhead* Daniela + kekompakan tim. |
| **IVE** (`n=6`) | **86** | 87 | 83 | 83 | 90 | 90 | Identitas *Stage & Visual* terkuat (`90 / 90`) + vokal Liz/Yujin (`82→87`). |
| **NMIXX** (`n=6`) | **86** | 92 | 82 | 83 | 87 | 86 | Terbaca jujur sebagai puncak vokal grup (`VOC 87→92`). |

### D. Bukti Uji Stres Matematis (10.000 Iterasi Acak & Kasus Ekstrem)
- **Monotonisitas Ketat (10.000 percobaan mutasi acak):** `0` pelanggaran OVR (`after.raw < before.raw`) dan `0` pelanggaran Archetype (menaikkan sub-atribut tidak pernah menghapus domain aktif).
- **Kasus Batas Ekstrem (`drift = 0`):**
  - *All-50 Raw Trainee* → **`50` (Rookie)** · *All-70 Debut Rookie* → **`70` (Rookie)** · *All-80 Flat Utility* → **`80` (Core)** (titik tetap identitas eksak).
  - *Visual 99 / Lainnya 50 (Model IG tanpa skill idol)* → **`72` (Rookie)**.
  - *Vocal 99 / Lainnya 50 (Penyanyi studio tanpa panggung/tari)* → **`83` (Core)**.
  - *Main Vocalist Elit 94 + Stage/Visual 84 + Dance 78 + Rap 50* → **`90` (Holo)**.
  - *Superstar Center Visual/Stage 95 + Craft 82 + Rap 60* → **`90` (Holo)**.
  - *Hexagonal Ace (92 Craft/Stage/Visual + 85 Rap)* → **`93` (Holo · `Hexagonal Ace`)**.

---

## Ringkasan UI & Pengaturan (`#/settings`) yang Ramping

- **Satu Baris Identitas di Kartu & Detail:** `[Earned Archetype]` (untuk 1-sumbu, namanya sudah sekaligus *Signature Style*; untuk 2–4 sumbu, tampilkan sub-judul *Signature Build* utama).
- **`#/settings` Tetap Ramping:** 10 resep *Signature Profiles* menjadi konstanta mesin (bukan 40 slider membingungkan). Halaman `#/settings` cukup menyajikan: (1) Bobot dasar sub-atribut per kategori, (2) *Popularity Drift* (`driftMax` & `driftNeutral`, default `1.5` & `85`), (3) Preset gerbang *Role/Archetype*, dan (4) Mode bobot *Stage/Visual* grup (*Popularity* vs *Equal*).

---

## Keputusan Final untuk Konfirmasi

Dengan seluruh rumus sudah diverifikasi di atas 106 idol & 24 grup aslimu, tinggal **3 hal kecil** untuk kamu konfirmasi sebelum kita lanjut ke `/intent` & `/blueprint`:
1. **Rasa Ranking & Kasta (Tabel Benchmark B & C):** Apakah penempatan idol nyata (*Karina/Winter/Daniela/Ian 93*, *Soyeon/Asa 92*, *Yeji/Yujin/Ahyeon/Belle/Chaewon/Sullyoon 91*, *Wonyoung/Ningning/Rami/Kazuha 90*, *Haewon 89*, *Lily/Kyujin 88*) dan ranking 24 grup sudah klik dengan seleramu?
2. **Aturan `Hexagonal Ace` (`5/5 aktif + Holo >= 90`) vs `Five-Tool All-Rounder` (`5/5 aktif + < 90`):** Di katalogmu sekarang, **Yeji (91)** menjadi satu-satunya *Hexagonal Ace* dan **Yuqi (88)** menjadi *Five-Tool All-Rounder* — apakah tingkat kelangkaan ini pas?
3. **Cakupan Implementasi Tahap 1:** Apakah kita langsung mengeksekusi keempat pilar ini dalam satu rangkaian implementasi terstruktur (*Engine OVR + Natural Roles + Earned Archetypes + Group Division-of-Labor*), atau mau memecah *Group Division-of-Labor* ke iterasi kedua?

---

## Appendix: Formula Eksak & Jaminan Invarian

1. **Skor Pilar Tampilan ($\alpha = 0.20$):**
   $$\text{Cat}(c) = 0.80 \cdot \text{WeightedMean}(S_c) + 0.20 \cdot \max(S_c)$$
2. **10 Purified Signature Profiles & 5 Domain:**
   $$P_j(x) = \sum_{k} w_{j,k} x_k \quad (\sum_k w_{j,k} = 1), \qquad F_d = \max_{j \in \text{Domain}(d)} P_j(x)$$
3. **Individual OVR (Zero-Offset, Monoton Ketat, Bebas Jurang):**
   - $\text{PeakWeapon} = \max_d F_d$, $\quad \text{BestCraft} = \max(F_{\text{vocal}}, F_{\text{rap}}, F_{\text{dance}})$
   - $\text{StarAura} = 0.55 F_{\text{stage}} + 0.45 F_{\text{visual}}$, $\quad \text{LiveFloor} = 0.50 x_{\text{vocal.stability}} + 0.50 x_{\text{dance.precision}}$
   - $\text{CoreBase} = 0.35 \text{PeakWeapon} + 0.30 \text{BestCraft} + 0.20 \text{StarAura} + 0.15 \text{LiveFloor}$
   - Urutan menurun $F_{(1)} \ge \dots \ge F_{(5)}$, $\beta = [0.08, 0.06, 0.04, 0.02]$:
     $$\text{FlexBonus} = \min\!\left(2.5,\;\sum_{i=2}^{5} \beta_{i-1}\max(0, F_{(i)} - 87)\right)$$
   - $\text{ScoutGrade} = \text{CoreBase} + \text{FlexBonus}$
   - $\text{Drift} = \text{clamp}_{[-d_{\max}, +d_{\max}]}\!\left(\frac{\text{pop} - 85}{15}\cdot d_{\max}\right)$ (default $d_{\max} = 1.5$; $0$ jika *Pure Scout Mode*)
   - $\text{OVR} = \text{round}(\text{clamp}_{[40, 99]}(\text{ScoutGrade} + \text{Drift}))$
4. **Earned Build Archetype (Monoton Ketat):**
   - Gerbang per-domain: $G = \{\text{vocal}: 86,\; \text{rap}: 82,\; \text{dance}: 86,\; \text{stage}: 88,\; \text{visual}: 88\}$.
   - Domain aktif $A(x) = \{d \mid \text{round}(F_d(x)) \ge G_d\}$. Untuk setiap $x' \ge x$, berlaku $A(x') \supseteq A(x)$.
5. **Group Division-of-Labor & Coherent Group OVR (Grup $N$ Member):**
   - $K_{\text{rap}} = \max(1, \text{round}(0.25 N))$, $\; K_{\text{line}} = \max(1, \text{round}(0.35 N))$, $\; K_{\text{floor}} = \max(1, \lfloor 0.25 N \rfloor)$.
   - $G_{\text{rap}} = 0.75\,\text{Top}_{K_{\text{rap}}}(\text{rap}) + 0.25\,\text{EqMean}(\text{rap})$
   - $G_{\text{vocal}} = 0.60\,\text{Top}_{K_{\text{line}}}(\text{vocal}) + 0.40\,\text{EqMean}(\text{vocal})$
   - $G_{\text{dance}} = 0.40\,\text{Top}_{K_{\text{line}}}(\text{dance}) + 0.40\,\text{EqMean}(\text{dance}) + 0.20\,\text{Bottom}_{K_{\text{floor}}}(\text{dance.precision})$
   - $G_{\text{stage}}, G_{\text{visual}} = 0.45\,\text{Top}_{K_{\text{line}}} + 0.55\,\text{WeightedMean}_{\text{pop|eq}}$
   - $\text{GroupOVR} = \text{round}(0.25 G_{\text{vocal}} + 0.25 G_{\text{dance}} + 0.20 G_{\text{stage}} + 0.15 G_{\text{visual}} + 0.15 G_{\text{rap}})$
