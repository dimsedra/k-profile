---
title: "Intent: Natural Multi-Role Archetype OVR"
type: intent
last_updated: 2026-12-25
---

# Intent: Natural Multi-Role Archetype OVR

Selama ini skor keseluruhan (OVR) dihitung hanya dari peran resmi grup (`idol.roles`) yang diinput manual. Padahal penugasan peran dari agensi sering bersifat administratif dan tidak mencerminkan seluruh bakat seorang idol. Jika idol punya nilai Visual sangat tinggi tetapi di grup hanya ditugaskan sebagai Lead Vocalist, potensi visualnya hampir tidak terhitung dan membuat OVR-nya turun secara tidak adil.

Kita ingin perhitungan OVR membaca kemampuan alami idol secara objektif dan matematis murni dari data atributnya, terlepas dari apa peran administratifnya di grup — sekaligus memastikan idol yang serba bisa tidak pernah dirugikan oleh kelebihannya sendiri.

## Apa yang Kita Inginkan
- **Penghapusan Total `allRounder` dari Pool Role**: Peran `allRounder` tidak lagi menjadi opsi role (namun tampil sebagai gelar di sistem Archetype Traits).
- **5 Pilar Murni via Power-Mean ($L_p$-Norm)**: Perhitungan Tier 2 tidak lagi menggunakan matriks 11 peran ataupun garis potong `(max + min) / 2`. Kelima pilar (`Vocal`, `Rap`, `Dance`, `Stage Presence`, `Visual`) digabung langsung secara setara menggunakan *generalized power-mean* dengan satu pengaturan **Peak focus (`peakPower`, default `12`)** di `#/settings`. Menaikkan stat apa pun **tidak pernah menurunkan OVR**.
- **Median Popularity Drift (Dapat Dinonaktifkan)**: Tier 3 Popularity Drift berpusat pada **median (true middle)** katalog saat ini dengan rentang simetris `±driftMax`, dan memiliki tombol on/off di `#/settings` untuk menilai murni dari craft.
- **Peran Administratif Tetap Ada**: Peran resmi grup (`idol.roles`) tetap disimpan untuk konteks profil grup, kartu, dan filter, tetapi tidak pernah masuk ke hitungan OVR.

## Apa yang Kita Hindari (Non-Goals)
- Tidak mengunci perhitungan OVR pada peran manual (`idol.roles`) maupun matriks bobot per-role.
- Tidak menggunakan potongan biner `(max + min) / 2` atau rata-rata berbobot yang menghukum idol serba bisa.
- Tidak menggunakan konsep *scarcity* antar-pilar — kelima pilar diperlakukan setara.
