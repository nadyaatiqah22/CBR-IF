const fs = require('fs');
const path = require('path');
const { db, collection, addDoc, getDocs } = require('./lib/firebase');

async function seedData() {
  console.log('--- Memulai Seeding 120 Dokumen Google Scholar & Kamus Sinonim ke Firestore ---');

  if (!db) {
    console.error('Database Firebase belum terinisialisasi. Cek .env!');
    process.exit(1);
  }

  // 1. Ekstrak data dokumen dari database/dump_final.sql (UTF-16LE)
  const sql = fs.readFileSync(path.join(__dirname, 'database', 'dump_final.sql'), 'utf16le');
  const lines = sql.split('\r\n').filter(l => l.startsWith('INSERT INTO'));

  // Dokumen
  const docLine = lines[1];
  // Regex untuk menangkap tuple dokumen: (id, category_id, title, content, tokens, url, pub_date, created_at, updated_at)
  // Bentuk: (1005,1002,'Judul','Isi','[tokens]','url',...)
  const regexDoc = /\((\d+),\s*(\d+),\s*'((?:[^'\\]|\\.)*)',\s*'((?:[^'\\]|\\.)*)',\s*'((?:[^'\\]|\\.)*)',\s*'((?:[^'\\]|\\.)*)'/g;
  
  let match;
  const documents = [];
  while ((match = regexDoc.exec(docLine)) !== null) {
    const title = match[3].replace(/\\'/g, "'");
    const content = match[4].replace(/\\'/g, "'");
    const url = match[6].replace(/\\'/g, "'") || `https://scholar.google.com/scholar?q=${encodeURIComponent(title)}`;
    
    documents.push({
      old_id: match[1],
      category_id: match[2],
      title: title,
      content: content,
      category: 'Informatika & Ilmu Komputer',
      url: url,
      source: 'Google Scholar',
      createdAt: new Date().toISOString()
    });
  }

  console.log(`Ditemukan ${documents.length} dokumen riset Google Scholar dari dump SQL.`);

  // 2. Ekstrak Synonym Groups & Synonyms
  const synGroupLine = lines[5];
  const synLine = lines[6];

  const groupMap = {}; // { group_id: kata_utama }
  const regexGroup = /\((\d+),\s*'((?:[^'\\]|\\.)*)'/g;
  while ((match = regexGroup.exec(synGroupLine)) !== null) {
    groupMap[match[1]] = match[2].toLowerCase().trim();
  }

  const synonymsMap = {}; // { kata_utama: [sinonim1, sinonim2, ...] }
  const regexSyn = /\((\d+),\s*(\d+),\s*'((?:[^'\\]|\\.)*)'/g;
  while ((match = regexSyn.exec(synLine)) !== null) {
    const gId = match[2];
    const synWord = match[3].toLowerCase().trim();
    const mainWord = groupMap[gId];
    if (mainWord) {
      if (!synonymsMap[mainWord]) {
        synonymsMap[mainWord] = [];
      }
      if (!synonymsMap[mainWord].includes(synWord)) {
        synonymsMap[mainWord].push(synWord);
      }
    }
  }

  const synonymGroups = Object.entries(synonymsMap).map(([main, syns]) => ({
    main,
    synonyms: syns,
    createdAt: new Date().toISOString()
  }));

  console.log(`Ditemukan ${synonymGroups.length} grup sinonim.`);

  // 3. Simpan ke Firestore
  // Cek dokumen yang sudah ada terlebih dahulu agar tidak dobel
  const existingDocs = await getDocs(collection(db, 'documents'));
  console.log(`Jumlah dokumen saat ini di Firestore: ${existingDocs.size}`);

  if (existingDocs.size === 0) {
    console.log(`Mengunggah ${documents.length} dokumen Google Scholar ke Firestore...`);
    let count = 0;
    for (const docItem of documents) {
      await addDoc(collection(db, 'documents'), docItem);
      count++;
      if (count % 20 === 0) {
        console.log(`Tersimpan ${count}/${documents.length} dokumen...`);
      }
    }
    console.log(`Sukses mengunggah seluruh ${documents.length} dokumen!`);
  } else {
    console.log('Koleksi documents di Firestore sudah terisi, melewati proses upload dokumen.');
  }

  // Upload sinonim
  const existingSyns = await getDocs(collection(db, 'synonyms'));
  console.log(`Jumlah sinonim saat ini di Firestore: ${existingSyns.size}`);

  if (existingSyns.size === 0) {
    console.log(`Mengunggah ${synonymGroups.length} grup sinonim ke Firestore...`);
    for (const s of synonymGroups) {
      await addDoc(collection(db, 'synonyms'), s);
    }
    console.log(`Sukses mengunggah seluruh ${synonymGroups.length} grup sinonim!`);
  } else {
    console.log('Koleksi synonyms di Firestore sudah terisi.');
  }

  console.log('--- SEEDING SELESAI ---');
  process.exit(0);
}

seedData().catch(err => {
  console.error('Error saat seeding:', err);
  process.exit(1);
});
