// Algoritma Stemming Morfologi Nazief & Adriani untuk Bahasa Indonesia
const rootwords = [
  'ada', 'adil', 'ajar', 'aju', 'akur', 'alat', 'alih', 'aman', 'ambil', 'ampun', 'anak', 
  'atur', 'arah', 'arti', 'awal', 'badan', 'bagi', 'bagus', 'bahas', 'baca', 'baik', 'bakar', 
  'balik', 'bangun', 'bantu', 'banyak', 'baring', 'baru', 'batas', 'bawa', 'bayar', 
  'bebas', 'beda', 'bela', 'beli', 'belok', 'benar', 'bentuk', 'berat', 'beres', 'beri', 
  'berita', 'bersih', 'besar', 'bicara', 'bimbing', 'bina', 'bintang', 'bisa', 'bobot', 
  'bocorkan', 'bocah', 'bongkar', 'buat', 'buka', 'bukti', 'buku', 'bunuh', 'butuh', 
  'cabang', 'cabut', 'cacat', 'cadang', 'cakup', 'calon', 'campur', 'cangkok', 'cantum', 
  'capai', 'cari', 'catat', 'cegah', 'cek', 'cepat', 'cerita', 'cetak', 'coba', 'cocok', 
  'contoh', 'cuci', 'curi', 'curiga', 'daerah', 'daftar', 'dampak', 'damping', 'dapat', 
  'dasar', 'data', 'daya', 'debat', 'dekat', 'dengar', 'depan', 'derajat', 'desa', 
  'desain', 'didik', 'diam', 'diri', 'dorong', 'duga', 'dukung', 'dunia', 'edar', 'ekor', 
  'evaluasi', 'fokus', 'fungsi', 'gabung', 'gagal', 'gaji', 'ganggu', 'ganti', 'garap', 
  'garis', 'gedung', 'gelar', 'gerak', 'giring', 'guna', 'guru', 'habis', 'hadap', 
  'hadir', 'hafal', 'hak', 'halang', 'hambat', 'hancur', 'hangat', 'hantar', 'hapus', 
  'harap', 'harga', 'harta', 'hasil', 'hati', 'hemat', 'henti', 'hibur', 'hidup', 
  'hilang', 'himpun', 'hindar', 'hubung', 'hukum', 'huni', 'idap', 'ikut', 'ilmu', 
  'imbang', 'imbau', 'impor', 'indah', 'informasi', 'ingat', 'ingin', 'isi', 'istilah', 
  'jaga', 'jalan', 'janji', 'jawab', 'jelas', 'jemput', 'jerat', 'juang', 'jual', 'judul', 
  'jurus', 'kabar', 'kaji', 'kalah', 'kalkulasi', 'kanal', 'kandung', 'kantor', 'kapasitas', 
  'karang', 'kartu', 'kategori', 'kaum', 'kawal', 'kawin', 'kaya', 'kelola', 'kelompok', 
  'keluar', 'kenal', 'kendali', 'kembang', 'kembali', 'kerja', 'koleksi', 'komputer', 
  'koneksi', 'konsep', 'korban', 'korpus', 'koreksi', 'kreatif', 'kunci', 'kurang', 
  'lacak', 'laku', 'latih', 'layan', 'lemah', 'lempar', 'lindung', 'makna', 'maksimal', 
  'mampu', 'manfaat', 'masuk', 'metode', 'minat', 'model', 'modern', 'mudah', 'muat', 
  'nama', 'nilai', 'normal', 'nyata', 'olah', 'optimal', 'paham', 'pakai', 'pilih', 
  'pikir', 'proses', 'pusat', 'rapat', 'rekayasa', 'relevan', 'rentan', 'riset', 'ruang', 
  'rumus', 'rupa', 'sadar', 'saji', 'saring', 'satu', 'sebut', 'selidik', 'serap', 
  'siber', 'simpan', 'simulasi', 'sinonim', 'sistem', 'skala', 'solusi', 'standar', 
  'struktur', 'susun', 'tahu', 'tambah', 'tampil', 'tanda', 'tangan', 'tarik', 'temu', 
  'tepat', 'terap', 'terima', 'tetap', 'tindak', 'tingkat', 'tuju', 'tulis', 'tumbuh', 
  'ukur', 'uji', 'unggah', 'unggul', 'unit', 'upaya', 'urai', 'usaha', 'utama', 'valid'
];

const rootSet = new Set(rootwords);

const preservedWords = new Set([
  'ai', 'api', 'cybersecurity', 'database', 'machine', 'learning', 'deep', 'cloud', 
  'computing', 'server', 'client', 'online', 'offline', 'big', 'data', 'information', 
  'retrieval', 'query', 'expansion', 'frontend', 'backend', 'framework', 'token', 
  'stemmer', 'indexer', 'cosine', 'similarity', 'precision', 'recall', 'ndcg', 'map'
]);

function isRootWord(word) {
  return rootSet.has(word);
}

function stem(word) {
  word = (word || '').toLowerCase().trim();
  if (word.length <= 3) return word;
  if (preservedWords.has(word)) return word;
  if (isRootWord(word)) return word;

  let current = word;

  // 1. Hapus Partikel: -lah, -kah, -tah, -pun
  const particleMatch = current.match(/^(.+?)(lah|kah|tah|pun)$/);
  if (particleMatch) {
    current = particleMatch[1];
    if (isRootWord(current)) return current;
  }

  // 2. Hapus Kata Ganti Kepunyaan (Possessive Pronoun): -ku, -mu, -nya
  const pronounMatch = current.match(/^(.+?)(ku|mu|nya)$/);
  if (pronounMatch) {
    current = pronounMatch[1];
    if (isRootWord(current)) return current;
  }

  // 3. Hapus Awalan (Prefix)
  // me-, di-, ke-, pe-, se-, ber-, ter-, per-
  const prefixes = [
    { regex: /^meng([aeghiuo])/, repl: '$1' },
    { regex: /^meny([s])(.*)/, repl: 's$2' },
    { regex: /^men([cdjz])/, repl: '$1' },
    { regex: /^mem([bfpv])/, repl: '$1' },
    { regex: /^me/, repl: '' },
    { regex: /^peng([aeghiuo])/, repl: '$1' },
    { regex: /^peny([s])(.*)/, repl: 's$2' },
    { regex: /^pen([cdjz])/, repl: '$1' },
    { regex: /^pem([bfpv])/, repl: '$1' },
    { regex: /^pe/, repl: '' },
    { regex: /^di/, repl: '' },
    { regex: /^ter/, repl: '' },
    { regex: /^ber/, repl: '' },
    { regex: /^belajar$/, repl: 'ajar' },
    { regex: /^se/, repl: '' },
    { regex: /^ke/, repl: '' },
    { regex: /^per/, repl: '' }
  ];

  for (const p of prefixes) {
    if (p.regex.test(current)) {
      const candidate = current.replace(p.regex, p.repl);
      if (isRootWord(candidate)) return candidate;
      if (candidate.length > 3) {
        current = candidate;
        break;
      }
    }
  }

  // 4. Hapus Akhiran (Suffix): -kan, -an, -i
  const suffixMatch = current.match(/^(.+?)(kan|an|i)$/);
  if (suffixMatch) {
    const candidate = suffixMatch[1];
    if (isRootWord(candidate)) return candidate;
  }

  return current;
}

module.exports = {
  stem,
  isRootWord
};
