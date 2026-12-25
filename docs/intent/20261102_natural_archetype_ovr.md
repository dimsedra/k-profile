---
title: "Intent: Natural Multi-Role Archetype OVR"
type: intent
last_updated: 2026-12-25
---

# Intent: Natural Multi-Role Archetype OVR

Selama ini skor keseluruhan (OVR) dihitung hanya dari peran resmi grup (`idol.roles`) yang diinput manual. Padahal penugasan peran dari agensi sering bersifat administratif dan tidak mencerminkan seluruh bakat seorang idol. Jika idol punya nilai Visual sangat tinggi tetapi di grup hanya ditugaskan sebagai Lead Vocalist, potensi visualnya hampir tidak terhitung dan membuat OVR-nya turun secara tidak adil.

Kita ingin perhitungan OVR membaca kemampuan alami idol secara objektif dan matematis murni dari data atributnya, terlepas dari apa peran administratifnya di grup — sekaligus memastikan idol yang serba bisa tidak pernah dirugikan oleh kelebihannya sendiri.

## Apa yang Kita Inginkan
- **Penghapusan Total `allRounder` dari Pool Role**: Peran `allRounder` tidak lagi menjadi baris di matriks role (namun tampil sebagai gelar di sistem Archetype Traits).
- **Pool 11 Peran Fungsional & 5 Rumpun Unik**: Penilaian OVR mengevaluasi 11 peran fungsional aktif (Main/Lead/Sub Vocalist, Main/Lead/Sub Rapper, Main/Lead/Sub Dancer, Visual, Center) dan mengambil **1 peran terbaik dari masing-masing 5 rumpun** (`vocal`, `rap`, `dance`, `visual`, `center`). Visual dan Center berdiri mandiri sehingga keduanya ikut dihitung.
- **Role Synergy Monoton (Pengganti `(max + min) / 2` & Ranked Decay)**: Seluruh 5 peran terbaik per rumpun digabungkan dengan *smooth Log-Sum-Exp synergy* di atas peran puncak (`peak + synergy`) tanpa garis potong biner `(max + min) / 2`. Dengan begitu, menaikkan atribut apa pun **tidak pernah menurunkan OVR** dan tidak ada efek jurang.
- **Paduan dengan Total Kumulatif 5 Pilar & Kalibrasi di Settings**: Skor Role Synergy dipadukan dengan rata-rata kumulatif 5 pilar (default `75%` Role Synergy / `25%` Kumulatif) ditambah `calibrationOffset` (default `+0.15`), lalu Popularity Drift (`±driftMax`). Keduanya bisa diatur langsung lewat halaman `#/settings`.
- **Peran Administratif Tetap Ada**: Peran resmi grup (`idol.roles`) tetap disimpan untuk konteks profil grup, tetapi tidak pernah mengunci OVR.

## Apa yang Kita Hindari (Non-Goals)
- Tidak mengunci perhitungan OVR pada peran manual (`idol.roles`).
- Tidak menggunakan potongan biner `(max + min) / 2` atau rata-rata berbobot yang bisa menghukum idol serba bisa.
- Tidak menggunakan konsep *scarcity* relatif terhadap populasi database — OVR tetap murni dari angka atribut idol itu sendiri.
- Tidak menyatukan Visual dan Center sebagai satu rumpun yang saling menggugurkan.
- Tidak meloloskan dua peran dari rumpun berjenjang yang sama (misalnya Main Vocalist dan Lead Vocalist sekaligus).
