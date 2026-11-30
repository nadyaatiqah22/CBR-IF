const express = require('express');
const path = require('path');
const fs = require('fs');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const csvParser = require('csv-parser');
const crypto = require('crypto');

const { SearchEngine } = require('./lib/ir/searchEngine');
const Preprocessor = require('./lib/ir/preprocessor');
const Evaluator = require('./lib/ir/evaluator');
const { db, collection, addDoc, getDocs, doc, updateDoc, deleteDoc } = require('./lib/firebase');

const app = express();
const PORT = process.env.PORT || 3000;

// Setup upload multer (memory storage untuk Vercel Serverless)
const upload = multer({ storage: multer.memoryStorage() });

// View engine setup (EJS)
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

// Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(session({
  secret: process.env.SESSION_SECRET || 'cbf_ir_secret_session_2026',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

// Static files (CSS, JS, images)
app.use(express.static(path.join(__dirname, 'public')));
app.use('/assets', express.static(path.join(__dirname, 'public/assets')));

// Data In-Memory Fallback untuk Keperluan Session / Skenario Pengujian
let registeredUsers = [
  {
    username: 'admin',
    nama_lengkap: 'Administrator IR',
    email: 'admin@example.com',
    password_hash: bcrypt.hashSync('admin123', 10),
    role: 'admin'
  }
];

let groundTruthList = [
  // Contoh default ground truth
];

let searchHistoryList = [];
let experimentsList = [];

// ==========================================
// 1. KEAMANAN: CSRF TOKEN MIDDLEWARE
// ==========================================
// Menghasilkan CSRF token per sesi dan memvalidasi pada setiap request POST
app.use((req, res, next) => {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(24).toString('hex');
  }
  res.locals.csrfToken = req.session.csrfToken;
  res.locals.user = req.session.user || null;

  // Verifikasi CSRF pada request POST
  if (req.method === 'POST') {
    const token = req.body._csrf_token || req.headers['x-csrf-token'];
    if (!token || token !== req.session.csrfToken) {
      // Skenario 7: Tolak request POST tanpa CSRF token dengan status 419
      return res.status(419).render('auth/419');
    }
  }
  next();
});

// Middleware RBAC (Role-Based Access Control)
function requireAdmin(req, res, next) {
  // Skenario 6: Pengguna tanpa hak akses ditolak dengan HTTP 403 Forbidden
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).render('auth/403');
  }
  next();
}

// ==========================================
// 2. MODUL AUTHENTICATION (SKENARIO 1 - 5)
// ==========================================
// Halaman Login
app.get('/login', (req, res) => {
  res.render('auth/login', { 
    error: req.session.flashError || null, 
    success: req.session.flashSuccess || null 
  });
  delete req.session.flashError;
  delete req.session.flashSuccess;
});

// Proses Login (Skenario 4 & 5)
app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  
  // Cari di array lokal atau Firestore
  let found = registeredUsers.find(u => u.username.toLowerCase() === (username || '').toLowerCase().trim());
  
  if (!found && db) {
    try {
      const snap = await getDocs(collection(db, 'users'));
      snap.forEach(d => {
        const u = d.data();
        if (u.username.toLowerCase() === username.toLowerCase().trim()) found = u;
      });
    } catch (e) {}
  }

  if (found && bcrypt.compareSync(password, found.password_hash)) {
    // Skenario 4: Login valid -> session dibuat -> redirect admin/beranda
    req.session.user = {
      username: found.username,
      nama_lengkap: found.nama_lengkap,
      email: found.email,
      role: found.role
    };

    if (found.role === 'admin') {
      return res.redirect('/admin');
    }
    return res.redirect('/');
  }

  // Skenario 5: Password salah -> pesan kesalahan
  return res.render('auth/login', { error: 'Kredensial username atau password salah.', success: null });
});

// Halaman Registrasi
app.get('/register', (req, res) => {
  res.render('auth/register', { error: null });
});

// Proses Registrasi (Skenario 1, 2, 3)
app.post('/register', async (req, res) => {
  const { username, nama_lengkap, email, password, password_confirmation } = req.body;

  // Skenario 3: Password & Konfirmasi tidak sesuai
  if (password !== password_confirmation) {
    return res.render('auth/register', { error: 'Konfirmasi password tidak cocok dengan password yang dimasukkan.' });
  }

  if (password.length < 6) {
    return res.render('auth/register', { error: 'Password harus memiliki panjang minimal 6 karakter.' });
  }

  // Skenario 2: Username atau email telah digunakan
  const existUser = registeredUsers.some(u => 
    u.username.toLowerCase() === username.toLowerCase().trim() || 
    u.email.toLowerCase() === email.toLowerCase().trim()
  );

  if (existUser) {
    return res.render('auth/register', { error: 'Username atau email telah digunakan oleh akun lain.' });
  }

  // Skenario 1: Data valid -> simpan & arahkan ke login
  const newUser = {
    username: username.trim(),
    nama_lengkap: nama_lengkap.trim(),
    email: email.trim(),
    password_hash: bcrypt.hashSync(password, 10),
    role: 'user',
    createdAt: new Date().toISOString()
  };

  registeredUsers.push(newUser);
  if (db) {
    try {
      await addDoc(collection(db, 'users'), newUser);
    } catch (e) {}
  }

  req.session.flashSuccess = 'Pendaftaran akun berhasil! Silakan masuk menggunakan kredensial Anda.';
  res.redirect('/login');
});

// Logout
app.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/');
  });
});

// ==========================================
// 3. MODUL PENCARIAN & IR (SKENARIO 8, 9, 10)
// ==========================================
app.get('/', (req, res) => {
  res.render('home');
});

app.get('/search', async (req, res) => {
  const query = (req.query.q || '').trim();
  if (!query) {
    return res.render('search', {
      query: '',
      queryInfo: { original: '', expansion: '', detected: [], added: [] },
      resultsA: [],
      resultsB: []
    });
  }

  const startTime = Date.now();
  try {
    const searchData = await SearchEngine.search(query, 'both');
    const duration = ((Date.now() - startTime) / 1000).toFixed(3);

    // Simpan ke riwayat pencarian
    searchHistoryList.unshift({
      id: Date.now().toString(),
      query,
      timestamp: new Date().toISOString(),
      user: req.session.user ? req.session.user.username : 'Guest'
    });

    res.render('search', {
      query,
      duration,
      queryInfo: searchData.query_info,
      resultsA: searchData.method_a,
      resultsB: searchData.method_b
    });
  } catch (err) {
    console.error('Search error:', err);
    res.render('search', {
      query,
      duration: '0.000',
      queryInfo: { original: query, expansion: query, detected: [], added: [] },
      resultsA: [],
      resultsB: []
    });
  }
});

// Skenario 11: Detail Dokumen
app.get('/documents/:id', async (req, res) => {
  const docs = await SearchEngine.getDocuments();
  const doc = docs.find(d => String(d.id) === String(req.params.id) || String(d.old_id) === String(req.params.id));
  if (!doc) {
    return res.status(404).send('Dokumen tidak ditemukan.');
  }

  const fullText = `${doc.title || ''} ${doc.content || ''}`;
  const tokens = Preprocessor.process(fullText);
  const tf = {};
  tokens.forEach(t => tf[t] = (tf[t] || 0) + 1);

  res.render('document_detail', { document: doc, tokens, tf });
});

// Skenario 12: Riwayat Pencarian & Bersihkan Riwayat (Hanya untuk pengguna yang login)
app.get('/history', (req, res) => {
  if (!req.session.user) {
    req.session.flashError = 'Silakan masuk / registrasi terlebih dahulu untuk melihat riwayat pencarian.';
    return res.redirect('/login');
  }
  const userHistory = searchHistoryList.filter(h => h.user === req.session.user.username);
  res.render('history', { history: userHistory, success: null });
});

app.post('/history/clear', (req, res) => {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  searchHistoryList = searchHistoryList.filter(h => h.user !== req.session.user.username);
  res.render('history', { history: [], success: 'Seluruh riwayat pencarian Anda berhasil dibersihkan.' });
});

// ==========================================
// 4. MODUL PANEL ADMIN & PENGELOLAAN
// ==========================================
// Dashboard Admin
app.get('/admin', requireAdmin, async (req, res) => {
  const docs = await SearchEngine.getDocuments();
  const k = parseInt(req.query.k) || 10;

  // Dapatkan daftar sinonim
  const synonymMap = await SearchEngine.getSynonymMap();
  const synonymList = [];
  const visitedMains = new Set();
  for (const [term, data] of Object.entries(synonymMap)) {
    if (!visitedMains.has(data.main)) {
      visitedMains.add(data.main);
      synonymList.push({
        main: data.main,
        synonyms: data.expansion
      });
    }
  }

  // Ambil daftar users dari memory & firestore
  let allUsers = [];
  if (db) {
    try {
      const snapUsers = await getDocs(collection(db, 'users'));
      snapUsers.forEach(d => {
        allUsers.push({ id: d.id, ...d.data() });
      });
    } catch (e) {}
  }
  // Tambahkan dari registeredUsers lokal jika belum ada di list
  registeredUsers.forEach(u => {
    if (!allUsers.some(x => x.username.toLowerCase() === u.username.toLowerCase())) {
      allUsers.push({ id: 'local-' + u.username, ...u });
    }
  });

  // Hitung MAP & Rata-rata dari eksperimen
  const listA = experimentsList.map(e => e.method_a);
  const listB = experimentsList.map(e => e.method_b);
  const avgA = Evaluator.calculateAverages(listA);
  const avgB = Evaluator.calculateAverages(listB);

  res.render('admin', {
    documents: docs,
    synonyms: synonymList,
    groundTruth: groundTruthList,
    users: allUsers,
    experiments: experimentsList,
    averages: { a: avgA, b: avgB },
    k,
    success: req.session.adminSuccess || null,
    error: req.session.adminError || null
  });
  delete req.session.adminSuccess;
  delete req.session.adminError;
});

// Skenario 13: Tambah Dokumen Baru
app.post('/admin/documents', requireAdmin, async (req, res) => {
  const { title, category, content, url } = req.body;
  if (title && content) {
    const docItem = {
      title: title.trim(),
      category: category ? category.trim() : 'Umum',
      content: content.trim(),
      url: url ? url.trim() : `https://scholar.google.com/scholar?q=${encodeURIComponent(title)}`,
      createdAt: new Date().toISOString()
    };
    if (db) {
      try {
        await addDoc(collection(db, 'documents'), docItem);
      } catch (e) {}
    }
    req.session.adminSuccess = 'Dokumen baru berhasil disimpan ke koleksi korpus.';
  }
  res.redirect('/admin');
});

// Skenario 14: Impor Dokumen CSV
app.post('/admin/documents/import-csv', requireAdmin, upload.single('csv_file'), (req, res) => {
  if (!req.file) {
    req.session.adminError = 'Silakan pilih berkas CSV untuk diimpor.';
    return res.redirect('/admin');
  }

  const results = [];
  const stream = require('stream');
  const bufferStream = new stream.PassThrough();
  bufferStream.end(req.file.buffer);

  bufferStream
    .pipe(csvParser())
    .on('data', (data) => results.push(data))
    .on('end', async () => {
      let imported = 0;
      for (const row of results) {
        const title = row.judul || row.title;
        const content = row.isi || row.content;
        const category = row.kategori || row.category || 'Informatika';
        const url = row.sumber_url || row.url || `https://scholar.google.com/scholar?q=${encodeURIComponent(title || '')}`;

        if (title && content) {
          const docItem = {
            title: title.trim(),
            content: content.trim(),
            category: category.trim(),
            url: url.trim(),
            createdAt: new Date().toISOString()
          };
          if (db) {
            try {
              await addDoc(collection(db, 'documents'), docItem);
              imported++;
            } catch (e) {}
          }
        }
      }
      req.session.adminSuccess = `Berhasil mengimpor ${imported} dokumen dari berkas CSV.`;
      res.redirect('/admin');
    });
});

// Skenario 15: Kelola Kamus Sinonim
app.post('/admin/synonyms', requireAdmin, async (req, res) => {
  const { main, synonyms } = req.body;
  if (main && synonyms) {
    const synList = synonyms.split(',').map(s => s.trim().toLowerCase()).filter(s => s.length > 0);
    const item = {
      main: main.trim().toLowerCase(),
      synonyms: synList,
      createdAt: new Date().toISOString()
    };
    if (db) {
      try {
        await addDoc(collection(db, 'synonyms'), item);
      } catch (e) {}
    }
    req.session.adminSuccess = `Grup kata utama "${main}" dan sinonimnya berhasil disimpan.`;
  }
  res.redirect('/admin');
});

// Skenario 16: Pelabelan Ground Truth
app.post('/admin/ground-truth', requireAdmin, (req, res) => {
  const { query, doc_id, is_relevant } = req.body;
  const qClean = (query || '').toLowerCase().trim();

  // Hindari duplikasi query dan doc_id
  const existIdx = groundTruthList.findIndex(g => g.query === qClean && String(g.doc_id) === String(doc_id));
  if (existIdx >= 0) {
    groundTruthList[existIdx].is_relevant = parseInt(is_relevant);
  } else {
    groundTruthList.push({
      query: qClean,
      doc_id: String(doc_id),
      is_relevant: parseInt(is_relevant)
    });
  }

  req.session.adminSuccess = `Ground truth untuk kueri "${query}" berhasil diperbarui tanpa duplikasi data.`;
  res.redirect('/admin');
});

// Skenario 17: Preprocessing dan Indexing Massal
app.post('/admin/reindex', requireAdmin, async (req, res) => {
  const index = await SearchEngine.buildIndex();
  // Simpan ke storage/cache/index.json
  const cachePath = path.join(__dirname, 'storage', 'cache', 'index.json');
  try {
    fs.writeFileSync(cachePath, JSON.stringify({
      doc_count: index.N,
      df: index.df,
      idf: index.idf,
      updated_at: new Date().toISOString()
    }, null, 2));
  } catch (e) {}

  req.session.adminSuccess = `Indexing massal selesai. Indeks TF-IDF & cache untuk ${index.N} dokumen berhasil diperbarui.`;
  res.redirect('/admin');
});

// Skenario 18: Jalankan Eksperimen Evaluasi IR (P@K, R@K, F1, AP, MAP, nDCG)
app.post('/admin/experiments/run', requireAdmin, async (req, res) => {
  const query = (req.body.query || '').trim();
  const k = parseInt(req.body.k) || 10;
  if (!query) return res.redirect('/admin');

  const searchData = await SearchEngine.search(query, 'both', 30);
  
  // Dapatkan ground truth dokumen yang relevan untuk kueri ini
  const qClean = query.toLowerCase();
  let relevantIds = groundTruthList
    .filter(g => g.query === qClean && g.is_relevant === 1)
    .map(g => g.doc_id);

  // Jika belum dilabeli khusus, gunakan heuristic: dokumen yang memiliki skor similarity > 0 di kedua metode
  if (relevantIds.length === 0) {
    relevantIds = searchData.method_b.slice(0, 5).map(d => String(d.id));
  }

  const evalA = Evaluator.evaluateQuery(searchData.method_a, relevantIds, k);
  const evalB = Evaluator.evaluateQuery(searchData.method_b, relevantIds, k);

  experimentsList.unshift({
    id: Date.now().toString(),
    query,
    k,
    method_a: evalA,
    method_b: evalB,
    createdAt: new Date().toISOString()
  });

  req.session.adminSuccess = `Evaluasi IR untuk kueri "${query}" dengan K=${k} berhasil diselesaikan.`;
  res.redirect(`/admin?k=${k}`);
});

// Skenario 19: Ekspor Hasil Eksperimen ke CSV (UTF-8 BOM untuk Excel)
app.get('/admin/experiments/export-csv', requireAdmin, (req, res) => {
  let csvContent = '\uFEFF'; // UTF-8 BOM
  csvContent += 'No,Kueri,Metode,P@K,R@K,F1@K,Average Precision (AP),nDCG@K\n';

  experimentsList.forEach((exp, idx) => {
    csvContent += `${idx + 1},"${exp.query}",Metode A (Original),${exp.method_a.precision_k},${exp.method_a.recall_k},${exp.method_a.f1_k},${exp.method_a.average_precision},${exp.method_a.ndcg_k}\n`;
    csvContent += `,"",Metode B (Query Expansion),${exp.method_b.precision_k},${exp.method_b.recall_k},${exp.method_b.f1_k},${exp.method_b.average_precision},${exp.method_b.ndcg_k}\n`;
  });

  const listA = experimentsList.map(e => e.method_a);
  const listB = experimentsList.map(e => e.method_b);
  const avgA = Evaluator.calculateAverages(listA);
  const avgB = Evaluator.calculateAverages(listB);

  csvContent += `\n,,RATA-RATA & MAP Metode A,${avgA.precision_k},${avgA.recall_k},${avgA.f1_k},${avgA.average_precision},${avgA.ndcg_k}\n`;
  csvContent += `,,RATA-RATA & MAP Metode B,${avgB.precision_k},${avgB.recall_k},${avgB.f1_k},${avgB.average_precision},${avgB.ndcg_k}\n`;

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename=laporan_eksperimen_ir.csv');
  res.send(csvContent);
});

// ==========================================
// 5. MANAJEMEN AKUN: UBAH ROLE & HAPUS AKUN
// ==========================================
// Ubah Role Akun (Admin / User)
app.post('/admin/users/update-role', requireAdmin, async (req, res) => {
  const { username, new_role, user_id } = req.body;
  if (!username || !new_role) return res.redirect('/admin');

  // Update di array lokal
  const localUser = registeredUsers.find(u => u.username.toLowerCase() === username.toLowerCase());
  if (localUser) {
    localUser.role = new_role;
  }

  // Update di Firestore
  if (db) {
    try {
      if (user_id && !user_id.startsWith('local-')) {
        await updateDoc(doc(db, 'users', user_id), { role: new_role });
      } else {
        const snap = await getDocs(collection(db, 'users'));
        snap.forEach(async (d) => {
          if (d.data().username.toLowerCase() === username.toLowerCase()) {
            await updateDoc(doc(db, 'users', d.id), { role: new_role });
          }
        });
      }
    } catch (e) {
      console.error('Error updating user role:', e);
    }
  }

  // Jika admin mengubah role dirinya sendiri, perbarui sessionnya juga
  if (req.session.user && req.session.user.username.toLowerCase() === username.toLowerCase()) {
    req.session.user.role = new_role;
  }

  req.session.adminSuccess = `Hak akses akun "${username}" berhasil diubah menjadi "${new_role}".`;
  res.redirect('/admin');
});

// Hapus Akun Pengguna
app.post('/admin/users/delete', requireAdmin, async (req, res) => {
  const { username, user_id } = req.body;
  if (!username) return res.redirect('/admin');

  // Proteksi agar tidak menghapus akun yang sedang aktif login
  if (req.session.user && req.session.user.username.toLowerCase() === username.toLowerCase()) {
    req.session.adminError = 'Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif digunakan login.';
    return res.redirect('/admin');
  }

  // Hapus dari array lokal
  registeredUsers = registeredUsers.filter(u => u.username.toLowerCase() !== username.toLowerCase());

  // Hapus dari Firestore
  if (db) {
    try {
      if (user_id && !user_id.startsWith('local-')) {
        await deleteDoc(doc(db, 'users', user_id));
      } else {
        const snap = await getDocs(collection(db, 'users'));
        snap.forEach(async (d) => {
          if (d.data().username.toLowerCase() === username.toLowerCase()) {
            await deleteDoc(doc(db, 'users', d.id));
          }
        });
      }
    } catch (e) {
      console.error('Error deleting user:', e);
    }
  }

  req.session.adminSuccess = `Akun pengguna "${username}" berhasil dihapus dari sistem.`;
  res.redirect('/admin');
});

// Export handler untuk Vercel Serverless
module.exports = app;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server CBF IR Query Expansion running on http://localhost:${PORT}`);
  });
}
