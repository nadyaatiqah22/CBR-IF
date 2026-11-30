class CosineSimilarity {
  /**
   * Menghitung nilai Cosine Similarity antara dua vektor:
   * sim(q, d) = (q . d) / (||q|| * ||d||)
   */
  static calculate(queryWeights, queryNorm, docWeights, docNorm) {
    if (queryNorm <= 0 || docNorm <= 0) {
      return 0.0;
    }

    let dotProduct = 0.0;

    for (const [term, qWeight] of Object.entries(queryWeights)) {
      if (docWeights[term] !== undefined) {
        dotProduct += (qWeight * docWeights[term]);
      }
    }

    if (dotProduct <= 0) {
      return 0.0;
    }

    const similarity = dotProduct / (queryNorm * docNorm);
    return Math.max(0.0, Math.min(1.0, similarity));
  }
}

module.exports = CosineSimilarity;
