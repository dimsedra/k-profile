---
title: "Blueprint: Unified A&R Scouting System Implementation"
type: blueprint
last_updated: 2026-12-26
---

# Blueprint: Unified A&R Scouting System

Rencana implementasi teknis dari [Intent: Unified A&R Scouting System](file:///home/eds/Code/k-profile/docs/intent/20261226_unified_scouting_ovr_system.md) dan [RFC-001](file:///home/eds/Code/k-profile/docs/rfc/rfc_001_scouting_ovr_engine.md) di branch `rfc/scouting-ovr-engine`.

## Langkah Implementasi & Metode Verifikasi

1. **Core Scouting Engine (`src/engine/ovr.ts` + TDD `src/engine/ovr.test.ts`):**
   - Definisikan `SIGNATURE_PROFILES` (10 profil murni 80–90% per-domain), `DOMAIN_MAIN_GATES` (`vocal: 86, rap: 82, dance: 86, stage: 88, visual: 88`), `computeCategoryScores` (`80% weighted + 20% peak`), `computeNaturalRoles` (`Main / Lead / Sub`), `computeEarnedArchetype` (`Prospect`, `Core`, 10 spesialis, 25 persona, `Five-Tool All-Rounder`, `Hexagonal Ace`), `computeScoutingSignals` (`Hidden Gem`, `Live Ironclad`, `Underutilized Talent`), dan `computeOvr` (`35% Peak + 30% BestCraft + 20% StarAura + 15% LiveFloor + FlexBonus(>87, cap 2.5) + Drift`).
   - Pertahankan helper `displayRolesForIdol` (Hybrid Fallback untuk `PhotoCard` dan `ScoutingTable` non-Leader primary role).
   - Verifikasi TDD: uji 10.000 iterasi monotonisitas acak, uji batas ekstrem, uji setiap sinyal scouting, dan uji arketipe.

2. **Group Division-of-Labor Engine (`src/engine/groups.ts` + TDD `src/engine/groups.test.ts`):**
   - Perbarui `computeGroupStats` memakai `Top-K` proporsional (`K_rap`, `K_line`, `K_floor`), bobot setara untuk `vocal/rap/dance`, bobot `popularity|equal` untuk `stage/visual`, `Bottom-K_floor(dance.precision)` untuk *Sync Floor*, `Group OVR` langsung dari 5 pilar grup, serta `lineupCoverage` (pemegang pos #1 di tiap 5 domain grup).
   - Verifikasi TDD: grup kecil (3–4 member) vs besar (8–12 member), pengaruh 1 rapper kuat vs 1 dancer lemah, konsistensi `Group OVR` dengan 5 pilar.

3. **Supabase Migration & Store (`supabase/migrations/20261226020000_scouting_engine_defaults.sql`, `src/store.tsx`):**
   - Migrasi non-destruktif yang memperbarui nilai default `engine_config` (`drift_max = 1.5`, `drift_neutral = 85`, menjaga kolom lama agar kompatibel).
   - Perbarui `src/store.tsx` agar memetakan `EngineConfig` baru dengan bersih dan meneruskan `dancePrecision` + domain scores ke `computeGroupStats`.

4. **Integrasi UI di Seluruh Halaman:**
   - `src/pages/IdolDetail.tsx`: Popover **A&R Scouting Report** (5 domain + winning style + squad grade, *Core Base* 4 komponen, *Flex Bonus*, *Popularity Drift*, & lencana sinyal *Hidden Gem / Live Ironclad / Underutilized Talent*), serta panel **Archetype Trait** dengan sub-judul gaya utama & *Natural Scouted Roles*.
   - `src/components/ui.tsx` (`PhotoCard`): Chip role *Hybrid Fallback* (Official Billing jika ada, selain itu Top 2 Natural Roles + `Leader`).
   - `src/pages/ScoutingTable.tsx`: Kolom Primary Role non-Leader (fallback ke Top Natural Role) + filter & kolom Archetype baru.
   - `src/pages/IdolForm.tsx`: Jadikan *Official Agency Roles* opsional (tidak lagi memaksa `Main Vocalist` default atau menolak form tanpa role resmi).
   - `src/pages/GroupDetail.tsx`: Tampilkan **Lineup Coverage Board** (5 pos kunci grup) bersama radar *Division-of-Labor* dan *Coherent Group OVR*.
   - `src/pages/Compare.tsx`: Tampilkan *Archetype* + *Signature Style* di panel perbandingan.
   - `src/pages/Settings.tsx`: Panel ramping ala Direktur A&R (bobot 20 sub-atribut, *Popularity Drift* default `85 / ±1.5`, mode bobot *Stage/Visual* grup) tanpa matriks 12 role lama.

5. **Verifikasi Build, Local Supabase & Visual Browser Check:**
   - Jalankan `node --test src/engine/*.test.ts` dan `npm run build`.
   - Nyalakan Supabase Docker lokal (`npx supabase start`), muat 106 idol & 24 grup nyata ke database lokal, jalankan dev server Vite, dan periksa visual halaman `#/table`, `#/binder`, `#/idol/:id`, `#/group/:id`, `#/compare`, dan `#/settings` via BrowserOS neo.

## Rencana Commit Atomik
1. `docs: accept RFC-001 and add unified scouting system intent and blueprint`
2. `feat(engine): implement unified A&R scouting OVR, natural roles, earned archetypes, and group synergy`
3. `feat(db,store): update engine config defaults and store integration for scouting engine`
4. `feat(ui): upgrade idol detail, group lineup coverage, scouting table, cards, form, compare, and settings`
