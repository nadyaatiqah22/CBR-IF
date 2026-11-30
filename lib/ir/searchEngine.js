const { db, collection, getDocs } = require('../firebase');
const Preprocessor = require('./preprocessor');
const CosineSimilarity = require('./cosineSimilarity');

// Data default / in-memory jika koleksi Firestore masih kosong
let inMemoryDocs = [];
let inMemorySynonyms = [];

class SearchEngine {
  /**
   * Mengambil sinonim dari Firestore atau memory
   */
  static async getSynonymMap() {
    const map = {};

    if (db) {
      try {
        const querySnapshot = await getDocs(collection(db, 'synonyms'));
        querySnapshot.forEach(doc => {
          const data = doc.data();
          const main = (data.main || '').toLowerCase().trim();
          const syns = (data.synonyms || []).map(s => s.toLowerCase().trim());
          const allTerms = [main, ...syns];

          allTerms.forEach(term => {
            map[term] = {
              main: main,
              expansion: allTerms.filter(t => t !== term)
            };
          });
        });
        if (Object.keys(map).length > 0) return map;
      } catch (err) {
        console.warn('Error fetching synonyms from Firestore:', err.message);
      }
    }

    inMemorySynonyms.forEach(group => {
      const main = group.main.toLowerCase().trim();
      const syns = group.synonyms.map(s => s.toLowerCase().trim());
      const allTerms = [main, ...syns];
      allTerms.forEach(term => {
        map[term] = {
          main: main,
          expansion: allTerms.filter(t => t !== term)
        };
      });
    });

    return map;
  }

  /**
   * Ekspansi query berbasis sinonim
   */
  static async expandQuery(rawQuery) {
    const query = (rawQuery || '').trim();
    const lowerQuery = query.toLowerCase();
    const synonymMap = await this.getSynonymMap();

    const detectedMainWords = [];
    const addedSynonyms = [];

    const keys = Object.keys(synonymMap).sort((a, b) => b.length - a.length);
    const matchedTerms = new Set();

    for (const candidate of keys) {
      if (lowerQuery.includes(candidate)) {
        if (!matchedTerms.has(candidate)) {
          matchedTerms.add(candidate);
          const entry = synonymMap[candidate];
          if (!detectedMainWords.includes(entry.main)) {
            detectedMainWords.push(entry.main);
          }
          entry.expansion.forEach(syn => {
            if (!addedSynonyms.includes(syn)) {
              addedSynonyms.push(syn);
            }
          });
        }
      }
    }

    let expandedQuery = query;
    if (addedSynonyms.length > 0) {
      expandedQuery = `${query} ${addedSynonyms.join(' ')}`;
    }

    return {
      original_query: query,
      expanded_query: expandedQuery,
      detected_main_words: detectedMainWords,
      added_synonyms: addedSynonyms
    };
  }

  /**
   * Mengambil semua dokumen korpus dari Firestore / memory
   */
  static async getDocuments() {
    if (db) {
      try {
        const querySnapshot = await getDocs(collection(db, 'documents'));
        const docs = [];
        querySnapshot.forEach(d => {
          docs.push({ id: d.id, ...d.data() });
        });
        if (docs.length > 0) return docs;
      } catch (err) {
        console.warn('Error fetching documents from Firestore:', err.message);
      }
    }
    return inMemoryDocs;
  }

  /**
   * Membangun Indeks TF-IDF Korpus
   */
  static async buildIndex() {
    const docs = await this.getDocuments();
    const N = docs.length;

    const docTokens = {};
    const docTf = {};
    const df = {};

    docs.forEach(doc => {
      const fullText = `${doc.title || ''} ${doc.content || ''}`;
      const tokens = Preprocessor.process(fullText);
      docTokens[doc.id] = tokens;

      const tf = {};
      const uniqueTerms = new Set(tokens);

      tokens.forEach(term => {
        tf[term] = (tf[term] || 0) + 1;
      });
      docTf[doc.id] = tf;

      uniqueTerms.forEach(term => {
        df[term] = (df[term] || 0) + 1;
      });
    });

    // Hitung IDF: log10(N / DF)
    const idf = {};
    for (const [term, freq] of Object.entries(df)) {
      idf[term] = Math.log10(N / freq);
    }

    // Hitung Bobot Dokumen & L2 Norm
    const docWeights = {};
    const docNorms = {};

    docs.forEach(doc => {
      const tf = docTf[doc.id] || {};
      const weights = {};
      let sumSq = 0;

      for (const [term, count] of Object.entries(tf)) {
        const w = count * (idf[term] || 0);
        weights[term] = w;
        sumSq += (w * w);
      }

      docWeights[doc.id] = weights;
      docNorms[doc.id] = Math.sqrt(sumSq);
    });

    return {
      documents: docs,
      N,
      df,
      idf,
      doc_tf: docTf,
      doc_weights: docWeights,
      doc_norms: docNorms
    };
  }

  /**
   * Pencarian Vektor dengan rincian perhitungan TF-IDF
   */
  static executeVectorSearch(tokens, index, limit = 20) {
    if (!tokens || tokens.length === 0 || !index.documents.length) return [];

    // Query TF
    const qTf = {};
    tokens.forEach(t => {
      qTf[t] = (qTf[t] || 0) + 1;
    });

    // Query Weights
    const qWeights = {};
    let sumSq = 0;
    for (const [t, freq] of Object.entries(qTf)) {
      const termIdf = index.idf[t] || 0;
      const w = freq * termIdf;
      qWeights[t] = w;
      sumSq += (w * w);
    }

    const qNorm = Math.sqrt(sumSq);

    const scores = [];
    index.documents.forEach(doc => {
      const dWeights = index.doc_weights[doc.id] || {};
      const dNorm = index.doc_norms[doc.id] || 0;
      const score = CosineSimilarity.calculate(qWeights, qNorm, dWeights, dNorm);

      if (score > 0) {
        // Rincian perhitungan TF-IDF per term yang cocok
        const termDetails = [];
        let dotProduct = 0.0;

        for (const [term, qW] of Object.entries(qWeights)) {
          const docTermFreq = (index.doc_tf[doc.id] && index.doc_tf[doc.id][term]) || 0;
          const termIdf = index.idf[term] || 0;
          const dW = dWeights[term] || 0;
          const product = qW * dW;
          dotProduct += product;

          if (docTermFreq > 0) {
            termDetails.push({
              term,
              query_tf: qTf[term],
              doc_tf: docTermFreq,
              idf: Number(termIdf.toFixed(4)),
              query_weight: Number(qW.toFixed(4)),
              doc_weight: Number(dW.toFixed(4)),
              product: Number(product.toFixed(4))
            });
          }
        }

        scores.push({
          document_id: doc.id,
          id: doc.id,
          title: doc.title,
          category: doc.category || 'Umum',
          content: doc.content,
          url: doc.url || '',
          score: Number(score.toFixed(5)),
          tfidf_details: {
            terms: termDetails,
            dot_product: Number(dotProduct.toFixed(5)),
            query_norm: Number(qNorm.toFixed(5)),
            doc_norm: Number(dNorm.toFixed(5)),
            formula: `(${dotProduct.toFixed(4)}) / (${qNorm.toFixed(4)} × ${dNorm.toFixed(4)}) = ${score.toFixed(5)}`
          }
        });
      }
    });

    scores.sort((a, b) => b.score - a.score);
    return scores.slice(0, limit);
  }

  /**
   * Eksekusi Pencarian Metode A & B
   */
  static async search(rawQuery, method = 'both', limit = 20) {
    const raw = (rawQuery || '').trim();
    if (!raw) {
      return {
        query_info: { original: '', expansion: '', detected: [], added: [] },
        method_a: [],
        method_b: []
      };
    }

    const index = await this.buildIndex();
    const expansionInfo = await this.expandQuery(raw);

    const tokensA = Preprocessor.process(raw);
    const tokensB = Preprocessor.process(expansionInfo.expanded_query);

    let resultsA = [];
    let resultsB = [];

    if (method === 'original' || method === 'both') {
      resultsA = this.executeVectorSearch(tokensA, index, limit);
    }

    if (method === 'expansion' || method === 'both') {
      resultsB = this.executeVectorSearch(tokensB, index, limit);
    }

    return {
      query_info: {
        original: expansionInfo.original_query,
        expansion: expansionInfo.expanded_query,
        detected: expansionInfo.detected_main_words,
        added: expansionInfo.added_synonyms,
        tokens_a: tokensA,
        tokens_b: tokensB
      },
      method_a: resultsA,
      method_b: resultsB
    };
  }
}

module.exports = { SearchEngine, inMemoryDocs, inMemorySynonyms };
