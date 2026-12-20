# PRD Web Artefax

## Ringkasan

Web Artefax adalah aplikasi internal untuk mengatur job event, penugasan karyawan, dan barang inventori yang dibawa, serta RAB dan invoice event. Karyawan menerima WhatsApp otomatis begitu ditambahkan ke sebuah event.

Aplikasi dibangun dengan Next.js, Supabase, dan Vercel. Dokumen ini masih draf, dan usulan yang belum disepakati ditandai "(usulan)".

## Tujuan

- Karyawan langsung tahu job event miliknya, waktunya, dan lokasinya.
- Admin bisa memantau di mana setiap barang berada sekarang dan siapa pemakai terakhirnya, terutama jika ada kerusakan.
- Admin bisa menambah barang atau stok baru dengan cepat.
- Admin bisa menyusun RAB per event, membuat invoice ke klien, memantau status pembayarannya, serta mencatat uang masuk dan pengeluaran event (gaji karyawan, transportasi, dll.).
- Informasi penugasan terkirim tanpa admin mengetik pesan satu per satu.

## Ukuran keberhasilan (usulan)

| Ukuran | Target |
|---|---|
| Penugasan baru yang pesannya berhasil dikirim | Minimal 95% |
| Waktu dari simpan penugasan sampai pesan dikirim | Di bawah 1 menit |
| Peminjaman yang tercatat lengkap (barang, orang, tanggal) | 100% |
| Pengembalian yang tercatat dengan kondisi barang | 100% |
| Invoice bernomor unik dan berurutan | 100% |

## Pengguna dan hak akses

Ada dua role: admin dan karyawan. Karyawan mendaftar sendiri melalui halaman pendaftaran mandiri, dengan role otomatis sebagai karyawan. Akun admin tidak dapat didaftarkan secara mandiri.

| Kemampuan | Admin | Karyawan |
|---|---|---|
| Daftar akun sendiri | Tidak (dibuat internal) | Ya (halaman pendaftaran) |
| Kelola akun karyawan (setujui, ubah, nonaktifkan) | Ya | Tidak |
| Lihat seluruh user & ubah role (admin/karyawan) | Ya | Tidak |
| Tambah barang baru dan tambah stok | Ya | Tidak |
| Catat barang dibawa | Ya (opsional/koreksi) | Ya, mencatat sendiri barang yang dibawanya |
| Tandai barang sudah kembali | Hanya koreksi darurat (usulan) | Ya, untuk barang miliknya |
| Pantau lokasi dan riwayat barang | Ya | Tidak |
| Buat event dan tugaskan karyawan | Ya | Tidak |
| Lihat event dan sharelok | Semua event | Hanya event miliknya |
| Atur koneksi WhatsApp | Ya | Tidak |
| Kelola klien | Ya | Tidak |
| Kelola RAB, uang masuk, dan pengeluaran event (gaji, transport, dll.) | Ya | Tidak (tidak terlihat) |
| Kelola invoice dan pembayaran | Ya | Tidak (tidak terlihat) |

## Ruang lingkup

**Masuk versi 1:** login, pendaftaran mandiri karyawan (dengan persetujuan admin), kelola karyawan, event dan penugasan, sharelok, notifikasi WhatsApp, inventori (tambah barang dan stok), peminjaman mandiri oleh karyawan, pengembalian oleh karyawan, pemantauan lokasi dan riwayat barang, klien, RAB per event, uang masuk dan pengeluaran event (gaji karyawan, transportasi, dll.), invoice dan pencatatan pembayaran, dashboard.

**Tidak masuk versi 1:**

- Konfirmasi hadir dari karyawan
- Foto kondisi barang
- QR code per barang
- Kalender event dan ekspor laporan
- Slip gaji atau sistem payroll otomatis (gaji karyawan per event dicatat sebagai pengeluaran event)
- Pengiriman invoice otomatis lewat WhatsApp atau email, versi 1 cukup cetak atau unduh PDF (usulan)
- Integrasi akuntansi dan faktur pajak resmi (usulan)

## Kebutuhan fungsional

Semua kebutuhan di bawah wajib ada di versi 1, kecuali yang ditandai (usulan).

| ID | Kebutuhan | Diterima jika |
|---|---|---|
| F-01 | Login | Halaman pertama adalah login dengan tautan ke halaman pendaftaran karyawan. Setelah masuk, pengguna aktif diarahkan sesuai role. Akun yang belum aktif/dinonaktifkan tidak bisa mengakses menu utama. |
| F-01a | Pendaftaran karyawan | Karyawan mendaftar sendiri dengan mengisi nama, email, password, dan nomor WA (wajib). Role otomatis diset sebagai karyawan. Akun baru berstatus menunggu dan wajib disetujui admin sebelum aktif. |
| F-02 | Kelola karyawan | Admin menyetujui/mengaktifkan pendaftar baru, mengubah data/nomor WA, dan menonaktifkan akun karyawan. Nomor WA wajib diisi. |
| F-02a | Kelola user & role | Admin dapat melihat seluruh akun pengguna dan mengubah role (`admin` atau `karyawan`) serta status akun, dengan proteksi agar admin tidak menurunkan role akunnya sendiri. |
| F-03 | Kelola event | Admin menginput event terlebih dahulu: judul, nama & nomor WA klien, tempat, waktu mulai dan selesai (WIB, selesai harus lebih akhir dari mulai), link sharelok, pembayaran/DP awal, dan catatan. Event dapat diubah lewat popup edit (termasuk validasi bentrok jadwal kru yang sudah ditugaskan), dikelola detailnya (tab Jadwal & Tim, Barang Dibawa, Keuangan Event), atau dihapus dengan popup konfirmasi. |
| F-04 | Link sharelok | Hanya menerima link https. Tombol Buka Lokasi membuka peta. |
| F-05 | Penugasan & daftar alat | Melalui menu **Penugasan** (atau tab Jadwal & Tim / Barang Dibawa di detail event), admin memilih event, menugaskan satu atau banyak karyawan aktif sekaligus (peran **Kru** dan maksimal **1 PIC Barang**), serta melist alat yang akan dibawa baik dari **Inventori** maupun **Barang Luar Inventori** beserta keterangan tambahan (mis. `Kamera NX200` dengan keterangan `Swara`, tanpa label pinjam/sewa). |
| F-06 | Validasi bentrok jadwal & selesai otomatis | Karyawan yang sudah memiliki penugasan pada hari dan jam yang beririsan (overlap) di event aktif lain **tidak dapat ditambahkan** dan ditandai bentrok. Karyawan tetap bisa ditugaskan ke lebih dari satu event di hari yang sama asalkan rentang jam mulai dan selesai berbeda (tidak beririsan). Jika waktu selesai event (`ends_at`) sudah lewat, status event otomatis berubah menjadi `selesai` dan seluruh kru otomatis bebas untuk ditugaskan kembali. |
| F-07 | Job Saya | Karyawan melihat event miliknya, urut dari yang terdekat, beserta tempat, jam, rekan tim, dan sharelok. |
| F-08 | Tambah barang | Admin memilih kategori, mengisi nama, jumlah, dan kondisi, sementara **kode barang dibuat otomatis** mengikuti kategori yang dipilih (mis. `Kamera` -> `KAM-001`, `Audio` -> `AUD-001`, termasuk kategori baru yang ditambahkan kemudian). Stok tersedia dihitung otomatis. |
| F-08a | Tambah stok | Pada barang yang sudah ada, admin membuka popup Edit/Tambah Stok dan mengisi jumlah tambahan. Total dan stok tersedia bertambah, dan penambahan tercatat di riwayat stok (siapa, kapan, berapa). |
| F-08b | Kelola kategori barang | Admin menambah, mengubah, dan menghapus kategori barang melalui menu **Kategori**; perubahan nama kategori otomatis menyinkronkan data barang terkait. |
| F-09 | Catat & checklist alat event | Karyawan yang ditunjuk sebagai **PIC Barang** pada sebuah event (atau Admin) mencatat barang yang dibawa, serta mencentang status **Ready Dibawa** untuk setiap alat inventori maupun luar inventori yang sudah dilist dari menu Penugasan. Karyawan non-PIC hanya melihat daftar dan status alat secara read-only. |
| F-10 | Batas stok | Jumlah dibawa tidak boleh melebihi stok tersedia, termasuk saat beberapa pengguna menyimpan bersamaan. |
| F-11 | Barang sudah kembali (wajib centang manual) | Untuk barang **event**, pengembalian wajib dicentang manual oleh **PIC Barang** atau Admin melalui checklist event di halaman Job Saya / Detail Event (memilih kondisi baik atau rusak per item, tidak kembali otomatis saat event selesai). Untuk barang **non-event**, karyawan menekan Kembalikan di Barang Saya. Tanggal kembali tercatat otomatis, stok tersedia bertambah, dan riwayat tetap tersimpan. |
| F-11a | Pengembalian sebagian (usulan) | Karyawan boleh mengembalikan sebagian jumlah, dan sisanya tetap berstatus dibawa. |
| F-12 | Barang Saya | Karyawan melihat barang yang sedang dibawanya, dapat mencatat barang dibawa baru, serta menekan Kembalikan di setiap barang. |
| F-13 | Dashboard | Admin melihat 4 kartu ringkasan (**Total Event**, **Karyawan**, **Barang Dibawa & Rusak**, **Keuntungan**), **Grafik Arus Kas Event** (filter Per Hari, 2 Minggu, Per Bulan, Per Tahun), event terdekat, pendaftar menunggu persetujuan, dan barang rusak. |
| F-14 | Lokasi barang sekarang | Setiap barang menampilkan posisinya: di gudang, atau dibawa oleh siapa, sejak kapan, dan untuk event apa. |
| F-15 | Pemakai terakhir | Halaman detail barang menampilkan riwayat pemakaian (siapa, tanggal bawa, tanggal kembali, kondisi saat kembali). Jika kondisi rusak, pemakai terakhir ditandai jelas. |
| F-16 | Barang rusak (usulan) | Barang yang dikembalikan dengan kondisi rusak tidak dihitung sebagai stok tersedia sampai admin mengubah kondisinya. |
| F-17 | Koreksi darurat admin (usulan) | Jika karyawan lupa menekan Kembalikan, admin bisa menandai kembali. Tindakan ini tercatat di riwayat beserta nama admin. |
| F-18 | Kelola klien | Admin menambah, mengubah, dan menonaktifkan klien (nama, kontak, alamat). Event bisa dikaitkan ke satu klien. |
| F-19 | RAB per event | Admin menyusun RAB untuk sebuah event. Setiap baris berisi kategori, deskripsi, jumlah, satuan, dan harga satuan. Subtotal dan total dihitung otomatis. |
| F-19a | Status RAB (usulan) | RAB berstatus draft atau disetujui. Setelah disetujui, RAB terkunci dan perubahan dicatat sebagai revisi. |
| F-20 | Uang masuk & pengeluaran event | Admin mencatat uang masuk dari event (dari pembayaran invoice atau input langsung), lalu mencatat pengeluaran event sebagai pengurang (seperti gaji karyawan, transportasi, dan biaya lainnya). Sisa/laba bersih per event dihitung otomatis. |
| F-21 | Buat invoice | Admin membuat invoice untuk klien dari RAB sebuah event atau secara manual. Nomor dibuat otomatis dan berurutan, dengan tanggal terbit, jatuh tempo, rincian item, dan total. PPN bisa diaktifkan (usulan). |
| F-22 | Status invoice | Status: draft, terkirim, dibayar sebagian, lunas, dan terlambat. Status terlambat muncul otomatis saat lewat jatuh tempo dan belum lunas. |
| F-23 | Catat pembayaran | Admin mencatat tanggal, jumlah, dan metode pembayaran. Sisa tagihan dan status invoice berubah otomatis. Pembayaran tidak dihapus, hanya dikoreksi dengan catatan. |
| F-24 | Cetak invoice | Invoice bisa diunduh sebagai PDF dengan identitas perusahaan (usulan). |
| F-25 | Kerahasiaan keuangan | RAB, harga, uang masuk, pengeluaran event (termasuk gaji/transportasi), dan invoice tidak bisa dilihat karyawan dalam bentuk apa pun, termasuk lewat permintaan data langsung ke database. |

## Notifikasi WhatsApp

Setiap karyawan yang baru ditambahkan ke event otomatis dikirimi WhatsApp. Mengedit event tidak mengirim ulang pesan penugasan ke karyawan lama.

### Aturan

- Nomor diubah otomatis ke format 62….
- Setiap pengiriman dicatat: tujuan, isi, status, pesan error, dan waktu.
- Status "terkirim" berarti pesan diterima layanan pengirim, belum tentu sudah dibaca.
- Menu Pengaturan WhatsApp menampilkan status Terhubung atau Terputus.
- Tombol wa.me menjadi cadangan manual jika pengiriman otomatis gagal.
- (usulan) Kirim pesan juga saat jadwal atau lokasi berubah, dan saat event dibatalkan.

### Isi pesan

```
Halo {nama}, kamu ditugaskan ke event {judul}.
Waktu: {tanggal}, {jam} WIB
Tempat: {tempat}
Lokasi: {link sharelok}
Detail: {link web Artefax}
```

### Layanan pengirim

Usulan untuk versi 1 adalah Fonnte dengan nomor khusus kantor. Nomor admin juga bisa dipakai lewat scan QR.

| Aspek | Fonnte | WhatsApp Cloud API |
|---|---|---|
| Status | Tidak resmi | Resmi dari Meta |
| Setup | Scan QR | Akun bisnis, nomor, dan persetujuan template |
| Biaya | Gratis 1.000 pesan per bulan dengan watermark, berbayar mulai Rp25.000 (Fonnte) | Sekitar Rp357 per pesan notifikasi, belum PPN (ChatMaxima, pihak ketiga) |
| Risiko nomor diblokir | Ada, juga di paket berbayar | Jauh lebih kecil |

## Halaman

| Role | Halaman | Isi |
|---|---|---|
| Publik | Login | Email, password, dan tautan ke halaman daftar |
| Publik | Daftar Karyawan | Form pendaftaran mandiri (nama, email, password, nomor WA) |
| Admin | Dashboard | Banner sambutan, 4 kartu KPI (Total Event, Karyawan, Barang Dibawa & Rusak, Keuntungan), grafik arus kas, event terdekat, pendaftar menunggu, barang rusak |
| Admin | Event | Daftar event (pagination 15), popup tambah/edit event (fokus data event), hapus dengan konfirmasi, serta halaman detail event 3 tab (Jadwal & Tim/PIC, Barang Dibawa, Keuangan Event) |
| Admin | Penugasan | Daftar event beserta tim karyawan yang ditugaskan di dalamnya (pagination 15, filter status & pencarian), tombol WA yang langsung mengarahkan ke WhatsApp dengan pesan siap kirim berisi detail acara, lokasi, dan daftar karyawan (admin tinggal pilih grup), tombol Show membuka popup detail acara & tim (termasuk hapus per karyawan), serta popup Tambah Penugasan banyak karyawan sekaligus dengan 1 PIC Barang |
| Admin | Inventori | Daftar barang dengan stok tersedia, popup Tambah Barang, popup Edit & Tambah Stok, hapus dengan konfirmasi |
| Admin | Kategori | Daftar kategori barang inventori (tambah, edit sinkron otomatis, hapus) |
| Admin | Peminjaman | Pantauan barang yang sedang dibawa, form bawa (opsional), riwayat |
| Admin | Karyawan | Daftar karyawan, persetujuan pendaftar baru, edit data, dan nomor WA |
| Admin | User | Daftar seluruh pengguna, edit role (admin/karyawan) dan status akun |
| Admin | Klien | Daftar klien dan kontak |
| Admin | Keuangan & RAB | RAB per event, ringkasan uang masuk event (termasuk DP & Pelunasan digabung per event), pengeluaran, export PDF/Excel, dan sisa bersih |
| Admin | Pengeluaran | Catat dan kelola pengeluaran per event (total gaji karyawan tanpa per orang, sewa alat, beli perlengkapan, transport, konsumsi, dll.) beserta hapus konfirmasi dan export PDF/Excel |
| Admin | Invoice | Daftar bukti event otomatis dari setiap event yang dibuat, status pembayaran (Lunas / DP / Belum Bayar), rincian pembayaran masuk, dan tombol cetak bukti event (PDF) |
| Karyawan | Job Saya | Halaman utama setelah login |
| Karyawan | Barang Saya | Form catat barang dibawa, daftar barang yang sedang dibawa, tombol Kembalikan dengan pilihan kondisi |
| Karyawan | Profil | Ganti password |

## Data

| Tabel | Isi utama |
|---|---|
| profiles | nama, nomor WA, role, status (menunggu/aktif/nonaktif) |
| item_categories | nama kategori barang inventori (unik) |
| items | kode, nama, kategori, jumlah total, kondisi |
| item_stock_logs | barang, jumlah tambahan, ditambah oleh, waktu |
| loans | barang, karyawan, event, jumlah, tanggal bawa, rencana kembali, tanggal kembali, kondisi kembali, catatan kembali, dikembalikan oleh |
| events | judul, tempat, link sharelok, waktu mulai dan selesai, catatan, status, klien |
| clients | nama, kontak, alamat, status aktif |
| budgets | event, status, total |
| budget_lines | RAB, kategori, deskripsi, jumlah, satuan, harga satuan, realisasi |
| event_transactions | event, tipe (masuk/keluar), kategori (uang masuk event, gaji karyawan, transportasi, dll.), deskripsi, jumlah, tanggal, dicatat oleh |
| invoices | nomor, klien, event, tanggal terbit, jatuh tempo, PPN, total, status |
| invoice_lines | invoice, deskripsi, jumlah, satuan, harga satuan |
| payments | invoice, tanggal, jumlah, metode, catatan |
| event_assignments | event, karyawan, tugas |
| event_external_items | event, nama barang luar inventori, jumlah, keterangan tambahan |
| notifications | penugasan, nomor tujuan, isi, status, error, waktu kirim |

## Kebutuhan non-fungsional

- **Tampilan:** mengutamakan layar HP, terutama halaman karyawan.
- **Bahasa dan waktu:** Bahasa Indonesia, zona waktu WIB.
- **Keamanan:** Row Level Security aktif, sehingga karyawan hanya membaca data miliknya, hanya bisa mencatat peminjaman dan mengubah kolom pengembalian pada pinjaman miliknya sendiri, dan pendaftaran mandiri tidak dapat memilih atau mengubah role menjadi admin.
- **Rahasia:** kunci server Supabase dan token WhatsApp hanya ada di environment variable server.
- **Keandalan:** kegagalan WhatsApp tidak membatalkan penyimpanan event atau penugasan.
- **Riwayat:** karyawan dinonaktifkan, tidak dihapus, agar catatan lama dan riwayat pemakai barang tetap utuh.
- **Keuangan:** data RAB, harga, uang masuk, pengeluaran event, invoice, dan pembayaran hanya bisa dibaca dan diubah admin lewat Row Level Security. Nomor invoice tidak boleh ganda.

## Tahapan rilis

1. **Fondasi:** setup project, database, login, pendaftaran mandiri karyawan, dan role. Selesai jika karyawan bisa mendaftar, dan admin serta karyawan masuk ke halaman berbeda.
2. **Karyawan:** kelola akun. Selesai jika admin bisa menyetujui/mengaktifkan pendaftar baru, mengubah data, dan menonaktifkan akun.
3. **Event:** penugasan, sharelok, dan WhatsApp otomatis. Selesai jika karyawan menerima pesan setelah ditambahkan.
4. **Inventori:** tambah barang dan stok, pencatatan peminjaman dan pengembalian oleh karyawan, pemantauan lokasi dan pemakai terakhir. Selesai jika stok berubah saat dibawa dan dikembalikan, dan admin bisa melihat pemakai terakhir barang rusak.
5. **Keuangan, RAB, dan invoice:** klien, RAB per event, uang masuk dan pengeluaran event (gaji karyawan, transportasi, dll.), invoice, dan pembayaran. Selesai jika admin bisa membuat RAB, mencatat uang masuk & pengeluaran event, menerbitkan invoice, dan mencatat pembayaran sampai lunas.
6. **Rilis:** dashboard, pengujian di HP, dan deploy ke Vercel.

## Risiko

| Risiko | Penanganan |
|---|---|
| Nomor WhatsApp diblokir | Pakai nomor khusus, siapkan opsi pindah ke API resmi |
| Koneksi WhatsApp terputus | Tampilkan status, sediakan kirim ulang dan wa.me |
| Layanan pihak ketiga tersambung ke akun WA | Jangan pakai nomor yang berisi chat pribadi |
| Batas paket gratis hosting dan database | Cek ketentuan Vercel dan Supabase sebelum dipakai untuk usaha |
| Harga dan margin terlihat karyawan | RLS khusus admin untuk semua tabel keuangan, diuji dengan akun karyawan |
| Invoice dianggap dokumen pajak resmi | Aplikasi ini bukan pengganti faktur pajak atau akuntansi, tanyakan ke akuntan sebelum dipakai untuk penagihan resmi |
| Karyawan lupa menekan Kembalikan | Dashboard menandai barang terlambat, admin punya koreksi darurat yang tercatat (F-17) |
| Kondisi rusak sulit dibuktikan tanpa foto | Catatan teks wajib dipertimbangkan saat memilih kondisi rusak, foto menyusul di versi berikutnya |
| Orang luar mendaftar sebagai karyawan | Pendaftar baru berstatus menunggu dan wajib disetujui admin sebelum aktif dan bisa ditugaskan |

## Pertanyaan terbuka

- Apakah invoice perlu PPN, dan apakah ada template atau logo perusahaan yang harus dipakai?
- Apakah satu event cukup satu RAB, atau perlu beberapa versi?