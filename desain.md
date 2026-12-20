# Desain Sistem & Arah Visual — Web Artefax

Dokumen ini menjadi acuan tunggal untuk seluruh tampilan antarmuka (UI/UX) Web Artefax, melengkapi kebutuhan fungsional pada [PRD.md](PRD.md).

## 1. Konteks & Karakter Produk

- **Jenis aplikasi:** Aplikasi operasional internal (event production, penugasan karyawan, inventori barang, dan keuangan event).
- **Arah & Dials:** `Dial: ENERGY 1 / RHYTHM 2 / MOTION 1`
  - **Tenang & tegas:** fokus pada kecepatan baca dan ketepatan tindakan, bukan dekorasi.
  - **Mobile-first untuk karyawan:** dipakai di lapangan dan gudang lewat HP dengan satu tangan; tombol utama harus mudah dijangkau ibu jari.
  - **Padat & terstruktur untuk admin:** dipakai untuk memantau event, status barang, persetujuan akun, dan arus kas event.
- **Bahasa & Format:** Bahasa Indonesia, zona waktu **WIB**, format mata uang **Rp** dengan pemisah ribuan titik (`Rp 1.500.000`).

---

## 2. Tema & Palet Warna

Aplikasi menggunakan **Light Mode** sebagai standar utama agar teks, nominal keuangan, dan detail lokasi tetap jelas terbaca baik di ruang kantor maupun di bawah cahaya luar ruangan.

### Warna Inti & Netral
| Peran | Hex | Penggunaan |
|---|---|---|
| Latar Utama | `#F4F7FA` | Background halaman (cool crisp slate-white) |
| Permukaan / Kartu | `#FFFFFF` | Kartu event, tabel data, form, modal |
| Permukaan Sekunder | `#F1F5F9` | Header tabel, area ringkasan, hover baris |
| Garis / Border | `#E2E8F0` | Pembatas kartu, input, dan sel tabel (`1px solid`) |
| Teks Utama | `#0F172A` | Judul, isi utama, nominal penting |
| Teks Sekunder | `#64748B` | Label, metadata waktu/tempat, teks bantu |
| Primary (Aksen CTA) | `#00AADE` | Tombol aksi utama (Simpan, Setujui, Buat Event) & indikator fokus; teks `#07131F` (kontras 6.96:1, lulus WCAG AA) |
| Secondary (Brand) | `#0E5176` | Sidebar/navigasi aktif, tombol sekunder tegas, elemen identitas; teks `#FFFFFF` (kontras 8.55:1) |
| Tertiary (Highlight) | `#E18929` | Penanda perhatian, ikon antrean/persetujuan |

### Warna Status Semantik (Hanya untuk Status Nyata)
| Status | Teks | Latar | Contoh Pemakaian |
|---|---|---|---|
| Sukses / Aktif | `#15803D` | `#DCFCE7` | Akun Aktif, Invoice Lunas, Kondisi Baik, WA Terhubung |
| Peringatan / Proses | `#B45309` | `#FEF3C7` | Akun Menunggu Persetujuan, Dibayar Sebagian, Sedang Dibawa |
| Bahaya / Kritis | `#B91C1C` | `#FEE2E2` | Barang Rusak, Terlambat Kembali, Invoice Terlambat, WA Terputus, Pengeluaran (`-`) |

> **Aturan:** Jangan gunakan warna aksen atau status sebagai hiasan semata. Kontras teks wajib memenuhi standar WCAG AA (minimal `4.5:1` untuk teks normal, `3:1` untuk teks besar).

---

## 3. Tipografi

- **Font Utama:** `Poppins` — bersih, geometris, dan mudah dibaca pada layar HP maupun tabel desktop.
- **Angka & Nominal:** Wajib menggunakan `font-variant-numeric: tabular-nums` pada seluruh nominal Rupiah (RAB, uang masuk, pengeluaran, invoice), jumlah stok, dan jam WIB agar kolom angka sejajar rapi.
- **Hierarki Ukuran:**
  - Judul Halaman: `20px–24px`, `font-semibold` (`600`)
  - Judul Bagian / Kartu: `16px–18px`, `font-semibold` (`600`)
  - Teks Utama / Isi Tabel: `14px`, `font-normal` (`400`)
  - Label / Metadata / Badge: `12px`, `font-medium` (`500`)

---

## 4. Tata Letak, Bentuk & Elevasi

- **Border Radius:**
  - Kartu, tabel, dan modal: `16px` (`rounded-2xl`)
  - Tombol, input form, dan kotak ikon KPI: `12px` (`rounded-xl`) atau `8px` (`rounded-lg`)
  - Badge status, tombol profil topbar, dan floating bottom nav HP: `9999px` (`rounded-full`)
- **Elevasi:** Kartu utama memakai border `1px solid #E2E8F0` dengan shadow lembut (`0 2px 10px rgba(15,23,42,0.04)`) dan hover halus. Modal popup dan dropdown memakai shadow mengambang yang lebih tegas.
- **Lebar Konten Admin:** Full-width (`w-full`) di samping sidebar desktop agar kartu ringkasan, grafik arus kas, dan tabel memanfaatkan layar secara optimal.
- **Target Sentuh (Mobile):** Seluruh tombol, tautan aksi, dan item navigasi di layar HP wajib memiliki tinggi/area sentuh minimal `44px`.
- **Responsivitas:** Tidak boleh ada scroll horizontal yang memotong halaman di layar HP (`360px+`). Tabel lebar di desktop diubah menjadi daftar kartu ringkas (*stacked cards*) saat dibuka di HP.

---

## 5. Struktur Navigasi & Pola Layar

### Tampilan Karyawan (Desktop Sidebar & Mobile Drawer Seragam dengan Admin)
- **Navigasi & Shell:** Menggunakan pola shell yang seragam dengan Panel Admin:
  - **Desktop (`lg:`):** Sidebar kiri *sticky* (`h-dvh`) dengan pill menu aktif bergradien `#0088BD` → `#0E5176` dalam 2 kelompok (**Operasional:** `Job Saya`, `Barang Saya` dengan badge jumlah barang aktif; **Akun:** `Profil`), dilengkapi Topbar *sticky* berisi breadcrumb di kiri dan pill profil (nama, tanggal WIB, avatar inisial, dropdown **Edit Profil** & **Logout**) di kanan.
  - **Mobile (`< lg:`):** Topbar ringkas dengan tombol **Menu** yang membuka *slide-out drawer* navigasi lengkap beserta aksi Edit Profil & Logout.
- **Halaman Job Saya:** Header + 3 kartu ringkasan KPI (**Total Job**, **Job Aktif**, **Sebagai PIC Barang**) dan daftar kartu event terurut dari waktu terdekat (menampilkan judul event, tanggal & jam WIB, tempat, peran, rekan tim, daftar alat inventori maupun luar inventori, tombol **Buka Lokasi**, serta tombol **Catat Barang Dibawa** khusus PIC Barang aktif).
- **Halaman Barang Saya:** Header + tombol kanan atas **Catat Barang Dibawa** + 3 kartu KPI (**Jenis Barang Dibawa**, **Total Unit Dibawa**, **Event PIC**), diikuti daftar barang yang sedang dibawa beserta form **Kembalikan** (pilihan kondisi Baik/Rusak dan catatan).
- **Halaman Profil:** Informasi akun karyawan, form pembaruan nama & nomor WhatsApp, serta tombol **Keluar dari Akun** dengan popup konfirmasi.

### Tampilan Admin (Desktop & Mobile Responsive)
- **Sidebar & Topbar:**
  - Sidebar desktop bersifat **sticky (`h-dvh`)** agar tidak ikut terscroll bersama konten, dengan pill menu aktif bergradien `#0088BD` → `#0E5176` dalam 4 kelompok:
    1. **Operasional:** Dashboard, Event, Penugasan, Inventori, Kategori, Peminjaman
    2. **Tim & Klien:** Karyawan (dengan penanda jumlah pendaftar *Menunggu*), User, Klien
    3. **Keuangan (Khusus Admin):** Keuangan & RAB, Invoice
    4. **Sistem:** Pengaturan WhatsApp
  - Topbar desktop menampilkan **breadcrumb** dinamis di kiri, tombol notifikasi berangka merah untuk antrean persetujuan, dan tombol profil berbentuk pill (nama, tanggal WIB, avatar inisial) di kanan dengan dropdown **Edit Profil** (membuka popup modal) dan **Logout** (membuka popup konfirmasi).
- **Dashboard Admin:**
  - Banner sambutan bergradien `#0077A8` → `#0E5176` dengan tanggal & jam WIB.
  - 4 kartu KPI seragam (label uppercase, angka besar `tabular-nums`, kotak ikon di kanan): **Total Event**, **Karyawan**, **Barang Dibawa & Rusak**, dan **Keuntungan**.
  - **Grafik Arus Kas Event** full-width: data awal dimulai dari paling kiri, dilengkapi filter periode dropdown (**Per Hari**, **2 Minggu**, **Per Bulan**, **Per Tahun**) dan ringkasan Uang Masuk, Pengeluaran, serta Laba Bersih.
  - Layout 2 kolom di bawah grafik: **Event Terdekat (WIB)** di kiri, serta **Pendaftar Karyawan Menunggu** dan **Barang Rusak** di kanan.
- **Standar Halaman Daftar & Tabel Admin:**
  - Header judul + kartu statistik bergaya sama dengan KPI Dashboard.
  - Toolbar **Pencarian Data**, **Filter Status** berbentuk dropdown (`<select>`), serta tombol segmented pill **Tampilan (Tabel / Card)** pada halaman **Event**, **Penugasan**, dan **Inventori**.
  - Tabel dengan kolom header **Aksi** berbasis tombol ikon (*Edit* membuka popup modal; *Hapus / Aktifkan / Nonaktifkan* membuka popup konfirmasi).
  - **Pagination** di footer tabel dengan batas maksimal **15 data per halaman**.
- **Halaman Penugasan (`/admin/penugasan`):** Menampilkan daftar berbasis **Nama Event** beserta karyawan yang bertugas (1 PIC Barang + Kru) dan **daftar alat yang dibawa** (dari Inventori maupun Barang Luar Inventori beserta keterangan tambahannya tanpa embel-embel tulisan pinjam/sewa), dilengkapi mode tampilan **Tabel / Card**, **tombol WhatsApp** (`wa.me/?text=...`) siap kirim ke grup berisi detail acara, lokasi, tim, dan alat, popup **Show** detail (termasuk tambah/hapus alat & karyawan), serta modal **Tambah Penugasan**.
- **Halaman Detail Event (`/admin/event/[id]`):** 3 tab dalam satu halaman — **Jadwal & Tim** (penugasan kru & PIC Barang), **Barang Dibawa**, dan **Keuangan Event** (khusus admin).

### Halaman Publik (Auth)
- **Login & Daftar Karyawan:** Tata letak fokus di tengah layar dalam kartu `rounded-2xl`, dengan validasi field yang jelas (termasuk format nomor WA) serta halaman `/menunggu` bagi akun berstatus *Menunggu Persetujuan Admin* atau *Nonaktif*.

---

## 6. State UI, Interaksi & Aksesibilitas

- **Wajib 3 State pada Data:** Setiap halaman/komponen yang memuat data wajib menangani **Loading**, **Empty**, dan **Error** menggunakan kartu terpusat (*centered card*) dengan ikon di bagian atas (`StatePanel`).
- **Popup Edit & Konfirmasi:** Form tambah/edit (*Event, Inventori, Kategori, Karyawan, User, Edit Profil*) berjalan di popup modal, dan tindakan penting (*Hapus, Nonaktifkan, Aktifkan, Logout*) wajib menampilkan popup konfirmasi sebelum dieksekusi.
- **Interaksi & Gerak (`MOTION 1`):** Hanya gunakan transisi halus untuk hover, fokus, dan buka/tutup modal atau drawer (`150ms–200ms`). Hindari animasi berulang (*pulse/bounce* terus-menerus).
- **Keyboard & Fokus:** Semua elemen interaktif harus bisa diakses dengan `Tab`, diaktifkan dengan `Enter`/`Space`, modal & dropdown bisa ditutup dengan `Escape`, tombol ikon wajib memiliki `aria-label`, dan memiliki *focus ring* yang terlihat jelas.
- **Kejujuran Data:** Jangan menampilkan angka atau statistik tiruan jika data asli belum ada.
