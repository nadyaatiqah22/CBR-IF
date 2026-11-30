# ROUTING – Matriks URL, Metode, Role, dan Controller

Dokumen ini memetakan seluruh rute yang didukung oleh Front Controller & Router sistem.

---

## 1. Konvensi Role & Akses
- **`guest`**: Dapat diakses tanpa login (publik). Jika pengguna sudah login, diarahkan ke halaman yang sesuai bila mengakses `/login` atau `/register`.
- **`user`**: Pengguna terautentikasi (role `user` atau `admin`).
- **`admin`**: Hanya pengguna terautentikasi dengan role `admin`. Akses oleh role lain menghasilkan status `403 Forbidden` atau redirect disertai pesan error.

Semua request dengan metode `POST` wajib melampirkan valid token `_csrf_token`.

---

## 2. Tabel Matriks Routing

### A. Autentikasi & Akun Publik
| URL | HTTP Method | Role Minimal | Controller & Action Method | Keterangan |
|---|---|---|---|---|
| `/login` | `GET` | `guest` | `AuthController@showLogin` | Halaman form login |
| `/login` | `POST` | `guest` | `AuthController@login` | Verifikasi kredensial + Regenerate Session ID |
| `/register` | `GET` | `guest` | `AuthController@showRegister` | Halaman registrasi akun pengguna baru |
| `/register` | `POST` | `guest` | `AuthController@register` | Simpan pengguna baru dengan password hash |
| `/logout` | `POST` | `user` | `AuthController@logout` | Hancurkan sesi dan cookie |

---

### B. Antarmuka Pengguna (User / Publik)
| URL | HTTP Method | Role Minimal | Controller & Action Method | Keterangan |
|---|---|---|---|---|
| `/` | `GET` | `guest` | `user\HomeController@index` | Beranda, form pencarian, contoh query, kategori |
| `/search` | `GET` | `guest` | `user\SearchController@search` | Eksekusi Metode A & B sekaligus, panel ekspansi |
| `/document/{id}` | `GET` | `guest` | `user\DocumentController@show` | Detail dokumen lengkap |
| `/history` | `GET` | `user` | `user\HistoryController@index` | Riwayat pencarian pengguna yang sedang login |
| `/history/clear` | `POST` | `user` | `user\HistoryController@clear` | Hapus riwayat pencarian pengguna |
| `/profile` | `GET` | `user` | `user\ProfileController@index` | Halaman profil pengguna |
| `/profile` | `POST` | `user` | `user\ProfileController@update` | Ubah profil dan ganti kata sandi |

---

### C. Antarmuka Administrator (Admin)

#### 1. Dashboard & Statistik
| URL | HTTP Method | Role Minimal | Controller & Action Method | Keterangan |
|---|---|---|---|---|
| `/admin` | `GET` | `admin` | `admin\DashboardController@index` | Ringkasan metrik statistik sistem & grafik |

#### 2. Kategori Dokumen & Query
| URL | HTTP Method | Role Minimal | Controller & Action Method | Keterangan |
|---|---|---|---|---|
| `/admin/categories` | `GET` | `admin` | `admin\CategoryController@index` | Daftar kategori |
| `/admin/categories/create` | `POST` | `admin` | `admin\CategoryController@store` | Tambah kategori baru |
| `/admin/categories/{id}/edit` | `POST` | `admin` | `admin\CategoryController@update` | Perbarui data kategori |
| `/admin/categories/{id}/delete` | `POST` | `admin` | `admin\CategoryController@destroy` | Hapus kategori |

#### 3. Manajemen Dokumen & Impor CSV
| URL | HTTP Method | Role Minimal | Controller & Action Method | Keterangan |
|---|---|---|---|---|
| `/admin/documents` | `GET` | `admin` | `admin\DocumentController@index` | Tabel dokumen, paginasi, filter kategori, search |
| `/admin/documents/create` | `GET` | `admin` | `admin\DocumentController@create` | Form tambah dokumen |
| `/admin/documents` | `POST` | `admin` | `admin\DocumentController@store` | Simpan dokumen baru |
| `/admin/documents/{id}/edit` | `GET` | `admin` | `admin\DocumentController@edit` | Form edit dokumen |
| `/admin/documents/{id}` | `POST` | `admin` | `admin\DocumentController@update` | Simpan perubahan dokumen |
| `/admin/documents/{id}/delete` | `POST` | `admin` | `admin\DocumentController@destroy` | Hapus dokumen |
| `/admin/documents/import` | `GET` | `admin` | `admin\DocumentController@showImport` | Form upload CSV dokumen |
| `/admin/documents/import-preview` | `POST` | `admin` | `admin\DocumentController@previewImport`| Validasi header/encoding & preview data |
| `/admin/documents/import-commit` | `POST` | `admin` | `admin\DocumentController@commitImport` | Simpan data CSV, tangani duplikat & buat laporan gagal |

#### 4. Kamus Sinonim (Kata Utama & Sinonim)
| URL | HTTP Method | Role Minimal | Controller & Action Method | Keterangan |
|---|---|---|---|---|
| `/admin/synonyms` | `GET` | `admin` | `admin\SynonymController@index` | Daftar kata utama & sinonim, pencarian |
| `/admin/synonyms/create` | `POST` | `admin` | `admin\SynonymController@store` | Tambah kata utama & relasi sinonim |
| `/admin/synonyms/{id}/update` | `POST` | `admin` | `admin\SynonymController@update` | Perbarui kata utama & daftar sinonim |
| `/admin/synonyms/{id}/delete` | `POST` | `admin` | `admin\SynonymController@destroy` | Hapus grup sinonim |
| `/admin/synonyms/import` | `POST` | `admin` | `admin\SynonymController@import` | Impor CSV kamus sinonim format `kata_utama,sinonim1;sinonim2` |

#### 5. Query Pengujian & Ground Truth
| URL | HTTP Method | Role Minimal | Controller & Action Method | Keterangan |
|---|---|---|---|---|
| `/admin/queries` | `GET` | `admin` | `admin\QueryController@index` | Daftar query pengujian per kategori |
| `/admin/queries/create` | `POST` | `admin` | `admin\QueryController@store` | Tambah query baru |
| `/admin/queries/{id}/update` | `POST` | `admin` | `admin\QueryController@update` | Edit query |
| `/admin/queries/{id}/delete` | `POST` | `admin` | `admin\QueryController@destroy` | Hapus query |
| `/admin/ground-truth` | `GET` | `admin` | `admin\GroundTruthController@index` | Pilih query, tampilkan kandidat dokumen |
| `/admin/ground-truth/save` | `POST` | `admin` | `admin\GroundTruthController@save` | Simpan massal label relevansi (1/0) |

#### 6. Preprocessing & Indexing
| URL | HTTP Method | Role Minimal | Controller & Action Method | Keterangan |
|---|---|---|---|---|
| `/admin/preprocess` | `GET` | `admin` | `admin\PreprocessController@index` | Tampilan visualisasi perbandingan teks asli vs tahap preprocessing |
| `/admin/preprocess/batch` | `POST` | `admin` | `admin\PreprocessController@runBatch` | Eksekusi massal preprocessing dokumen |
| `/admin/indexer/rebuild` | `POST` | `admin` | `admin\IndexerController@rebuild` | Bangun ulang indeks Term Frequency & TF-IDF |

#### 7. Pengujian, Eksperimen & Evaluasi
| URL | HTTP Method | Role Minimal | Controller & Action Method | Keterangan |
|---|---|---|---|---|
| `/admin/experiments` | `GET` | `admin` | `admin\ExperimentController@index` | Riwayat eksperimen evaluasi IR |
| `/admin/experiments/run` | `GET` | `admin` | `admin\ExperimentController@create` | Form penyiapan pengujian (pilih query, set K) |
| `/admin/experiments/run` | `POST` | `admin` | `admin\ExperimentController@run` | Eksekusi Metode A vs B, simpan skor & ranking |
| `/admin/experiments/{id}` | `GET` | `admin` | `admin\ExperimentController@show` | Rincian hasil evaluasi, ranking, dan perbandingan |

#### 8. Laporan & Ekspor
| URL | HTTP Method | Role Minimal | Controller & Action Method | Keterangan |
|---|---|---|---|---|
| `/admin/reports` | `GET` | `admin` | `admin\ReportController@index` | Halaman laporan performa evaluasi komparatif |
| `/admin/reports/{id}/export-csv` | `GET` | `admin` | `admin\ReportController@exportCsv` | Ekspor hasil eksperimen ke CSV (UTF-8 BOM) |
| `/admin/reports/{id}/export-pdf` | `GET` | `admin` | `admin\ReportController@exportPdf` | Cetak/ekspor hasil laporan ke PDF |

#### 9. Manajemen Akun Pengguna
| URL | HTTP Method | Role Minimal | Controller & Action Method | Keterangan |
|---|---|---|---|---|
| `/admin/users` | `GET` | `admin` | `admin\UserController@index` | Daftar pengguna, pencarian, status |
| `/admin/users/create` | `POST` | `admin` | `admin\UserController@store` | Tambah pengguna oleh admin |
| `/admin/users/{id}/role` | `POST` | `admin` | `admin\UserController@changeRole`| Ubah hak akses (admin/user) |
| `/admin/users/{id}/status` | `POST` | `admin` | `admin\UserController@toggleStatus`| Aktifkan / nonaktifkan pengguna |
| `/admin/users/{id}/reset-password` | `POST` | `admin` | `admin\UserController@resetPassword`| Reset kata sandi pengguna |

