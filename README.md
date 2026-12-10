# Web Artefax

**Web Artefax** adalah aplikasi operasional internal untuk mengelola **event produksi**, **penugasan karyawan & PIC Barang**, **inventori & peminjaman peralatan**, **klien**, serta **keuangan event (uang masuk, pengeluaran gaji/transportasi, RAB, dan invoice)**.

---

## Fitur Utama

### Panel Admin (`/admin`)
- **Dashboard Operasional:** Banner sambutan WIB, 4 kartu KPI (*Total Event*, *Karyawan*, *Barang Dibawa & Rusak*, *Keuntungan*), **Grafik Arus Kas Event** (filter *Per Hari*, *2 Minggu*, *Per Bulan*, *Per Tahun*), daftar event terdekat, antrean persetujuan karyawan, dan pantauan barang rusak.
- **Manajemen Event (`/admin/event` & `/admin/event/[id]`):** Tambah/edit/hapus event dengan input nama & WA klien, jadwal WIB, link sharelok (`https://`), penunjukan **PIC Barang**, DP/uang masuk awal, serta halaman detail 3 tab (*Jadwal & Tim*, *Barang Dibawa*, *Keuangan Event*).
- **Inventori & Kategori (`/admin/inventori`, `/admin/kategori`):** Tambah barang baru, edit & tambah stok (tercatat di `item_stock_logs`), kelola kategori barang yang tersinkronisasi otomatis, dan pantau stok tersedia.
- **Peminjaman (`/admin/peminjaman`):** Pantau barang yang sedang dibawa karyawan dan riwayat kondisi pengembalian (*Baik* / *Rusak*).
- **Tim & Klien (`/admin/karyawan`, `/admin/users`, `/admin/klien`):** Persetujuan pendaftaran mandiri karyawan, ubah data & status akun, pengaturan role (`admin` / `karyawan`), serta daftar klien.
- **Keuangan & Invoice (`/admin/keuangan`, `/admin/invoice`):** Arus kas event, grafik bulanan, dan daftar invoice (terisolasi khusus admin).
- **Pengaturan WhatsApp (`/admin/whatsapp`):** Status koneksi Fonnte dan log riwayat notifikasi.

### Panel Karyawan — Mobile-First (`/karyawan`)
- **Job Saya (`/karyawan/job`):** Jadwal event yang ditugaskan (urut terdekat, zona waktu WIB), tombol **Buka Lokasi** (sharelok), daftar barang yang dibawa beserta nama PIC, dan tombol **Catat Barang Dibawa** khusus bagi karyawan yang ditunjuk sebagai **PIC Barang**.
- **Barang Saya (`/karyawan/barang`):** Daftar barang yang sedang dibawa dan form **Kembalikan** (pilihan kondisi *Baik* / *Rusak* & catatan).
- **Profil (`/karyawan/profil`):** Informasi akun, nomor WhatsApp, dan tombol keluar dengan konfirmasi.

---

## Teknologi

- **Framework:** Next.js 16 (App Router) & React 19
- **Bahasa & Styling:** TypeScript & Tailwind CSS v4 (Font `Poppins`, Light Mode `#F4F7FA` / `#FFFFFF`, aksen `#00AADE`, `#0E5176`, `#E18929`)
- **Database & Auth:** Supabase (PostgreSQL, Auth, Row Level Security)
- **Deploy:** Vercel

---

## Struktur Proyek

```text
app/
├── actions/          # Server Actions (auth, events, items, categories, loans, users, karyawan)
├── admin/            # Panel Admin (dashboard, event/[id], inventori, kategori, peminjaman, karyawan, users, klien, keuangan, invoice, whatsapp, profil)
├── karyawan/         # Panel Karyawan mobile-first (job, barang, profil)
├── daftar/           # Pendaftaran mandiri karyawan
├── menunggu/         # Halaman status akun menunggu/nonaktif
└── page.tsx          # Halaman login
components/
├── admin/            # Komponen modal, grafik arus kas, hero statistik, toolbar filter
├── auth/             # Form login & pendaftaran karyawan
├── karyawan/         # Form catat barang dibawa
├── layout/           # AdminShell (sidebar sticky + topbar breadcrumb) & KaryawanShell (floating pill nav)
└── ui/               # StatePanel, StatusBadge, Pagination (maks 15/halaman), ConfirmActionButton
lib/
├── security/         # Validasi UUID, sanitasi teks, URL https://, escape ILIKE, format WA & kode barang
└── supabase/         # Client, Server, Admin (service_role), Auth, & Proxy helpers
supabase/
└── schema.sql        # Skema tabel, trigger, RLS policies, least-privilege grants, & CHECK constraints
```

---

## Cara Menjalankan Secara Lokal

### 1. Instalasi Dependensi
```bash
npm install
```

### 2. Konfigurasi Environment (`.env.local`)
Buat file `.env.local` di root proyek dan isi variabel berikut:

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
FONNTE_TOKEN=
DEV_FORCE_ADMIN=false
```

### 3. Setup Database Supabase
Buka **Supabase Dashboard → SQL Editor → New query**, lalu jalankan seluruh isi file [`supabase/schema.sql`](supabase/schema.sql).

### 4. Jalankan Server Pengembangan
```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) di browser.

---

## Keamanan

- **Row Level Security (RLS):** Aktif pada seluruh tabel di PostgreSQL. Data keuangan (`budgets`, `budget_lines`, `event_transactions`, `invoices`, `invoice_lines`, `payments`) hanya dapat diakses oleh admin aktif.
- **Least Privilege:** Role `anon` tidak memiliki akses langsung ke tabel `public`; role `authenticated` hanya memiliki hak `SELECT, INSERT, UPDATE, DELETE` yang dibatasi RLS (tanpa `TRUNCATE` / `TRIGGER`).
- **Validasi Server-Side & Database:** Seluruh Server Actions memvalidasi UUID, panjang & sanitasi karakter kontrol, format URL `https://`, format nomor WA (`62...`), kode barang, serta escape pola `ILIKE`, diperkuat `CHECK` constraint di PostgreSQL dan HTTP security headers di `next.config.ts`.

---

## Dokumen Acuan

- [`PRD.md`](PRD.md) — Kebutuhan fungsional, hak akses role, alur bisnis, dan struktur data.
- [`desain.md`](desain.md) — Sistem desain, palet warna, tipografi, tata letak responsif, dan pola UI.
- [`supabase/schema.sql`](supabase/schema.sql) — Skema database dan kebijakan keamanan RLS.
