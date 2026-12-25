---
title: "Intent: Unified A&R Scouting System (OVR, Natural Roles, Earned Archetypes & Group Lineup Synergy)"
type: intent
last_updated: 2026-12-26
---

# Intent: Unified A&R Scouting System

Kita ingin mengubah K-Profile dari katalog statistik dengan rata-rata terpisah menjadi **mesin A&R Scouting & manajemen agensi K-Pop yang imersif dan realistis**, berangkat dari 20 sub-atribut idol yang sudah dikurasi tanpa perlu migrasi atau input ulang nilai idol di database.

Seluruh spesifikasi ini merujuk pada [RFC-001](file:///home/eds/Code/k-profile/docs/rfc/rfc_001_scouting_ovr_engine.md) yang sudah dikalibrasi pada 106 idol & 24 grup live serta lolos uji stres 10.000 iterasi monotonisitas.

## Apa yang Kita Inginkan
1. **10 *Purified Signature Scouting Profiles* (5 Domain × 2 Gaya Kontras):** Membaca 20 sub-atribut langsung ke 10 gaya panggung nyata (*Vocal Powerhouse* vs *Sonic Siren*, *Flow Architect* vs *Stage Igniter*, *Choreo Dynamo* vs *Groove Stylist*, *Fancam Centerpiece* vs *Crowd Commander*, *Visual Muse* vs *Concept Chameleon*) yang 80–90% murni di domainnya masing-masing.
2. **Skor 5 Pilar (*Foundation + Signature Peak*):** Grafik Pentagon dan tabel pilar memakai `80% Rata-Rata Berbobot + 20% Sub-Atribut Tertinggi` agar profil non-datar dihargai tanpa inflasi bagi profil datar.
3. **OVR A&R Nol-*Offset* & Monoton Ketat:** `CoreBase = 35% PeakWeapon + 30% BestCraft + 20% StarAura + 15% LiveFloor` ditambah `FlexBonus` aditif (untuk domain tambahan `> 87`, maks `+2.5`) dan `Popularity Drift` berjangkar tetap (`neutral = 85`, `driftMax = 1.5`, dapat diatur atau dimatikan ke `0 = Pure Scout Mode` di `#/settings`).
4. **Pemisahan *Official Agency Billing* vs *Natural Scouted Roles*:** Posisi resmi agensi (`idol.roles`) menjadi opsional (cocok untuk grup Gen 4/5 tanpa posisi resmi), kolom *Primary Role* di tabel tidak lagi berhenti di `"Leader"`, dan halaman detail idol menampilkan *Natural Scouted Roles* (`Main / Lead / Sub` terkalibrasi per-domain) beserta sinyal A&R (*Hidden Gem*, *Live Ironclad*, *Underutilized Talent*).
5. ***Earned Build Archetypes* (Pengganti `(max + min) / 2`):** Keaktifan domain memakai gerbang absolut per-domain (`Vocal/Dance >= 86`, `Rap >= 82`, `Stage/Visual >= 88`) sehingga 100% monoton, memecah 0-domain menjadi `Core [Style]` (`>= 82`) vs `Prospect · [Style]` (`< 82`), 1-domain memakai 10 gelar spesialis, 2–4 domain memakai 25 gelar persona + sub-judul gaya utama, dan 5-domain menghasilkan **`Hexagonal Ace`** (`OVR >= 90`) atau **`Five-Tool All-Rounder`** (`OVR < 90`).
6. ***Group Division-of-Labor* & *Coherent Group OVR* (`#/group/:id`):** Menghitung 5 pilar grup dengan proporsi *Top-K* & *Bottom-25% Precision Sync Floor* (bobot setara untuk *Craft*, opsi *Popularity/Equal* khusus *Stage & Visual*), menurunkan *Group OVR* langsung dari 5 pilar grup, dan menampilkan **Lineup Coverage Board** di halaman grup.
7. **Halaman `#/settings` Ramping Ala Direktur A&R:** Fokus pada bobot 20 sub-atribut, *Popularity Drift*, dan mode bobot *Stage/Visual* grup — menghapus matriks 12 baris *Main/Lead/Sub* yang tumpang tindih.

## Apa yang Kita Hindari (Non-Goals)
- Tidak mengubah skema atau isi 20 sub-atribut (`idol_attrs`), tabel `idols`, maupun menghapus data posisi resmi (`idol_roles`) yang sudah tersimpan di Supabase.
- Tidak mengekspos 40 slider bobot 10 *Signature Profiles* di `#/settings` (dijaga sebagai konstanta mesin yang bersih).
- Tidak memaksa median popularitas dinamis sebagai default drift (menggunakan jangkar tetap `85` agar penambahan rookie baru tidak menggeser OVR idol lama).
