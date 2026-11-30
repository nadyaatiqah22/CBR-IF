class Evaluator {
  /**
   * Hitung metrik evaluasi IR untuk 1 query: Precision@K, Recall@K, F1@K, AP, nDCG@K
   */
  static evaluateQuery(rankedResults, relevantDocIds, k = 10) {
    k = Math.max(1, k);
    const totalRelevantInGroundTruth = relevantDocIds.length;
    const relevantSet = new Set(relevantDocIds.map(String));

    const topK = rankedResults.slice(0, k);
    let relevantInTopK = 0;
    const binaryRelevance = [];

    for (const item of topK) {
      const isRel = relevantSet.has(String(item.document_id || item.id)) ? 1 : 0;
      binaryRelevance.push(isRel);
      if (isRel === 1) relevantInTopK++;
    }

    const precisionK = (relevantInTopK / k);
    const recallK = totalRelevantInGroundTruth > 0 ? (relevantInTopK / totalRelevantInGroundTruth) : 0.0;
    const f1K = (precisionK + recallK) > 0 ? (2 * precisionK * recallK) / (precisionK + recallK) : 0.0;

    // Average Precision
    let averagePrecision = 0.0;
    if (totalRelevantInGroundTruth > 0) {
      let runningRel = 0;
      let sumPrec = 0.0;
      rankedResults.forEach((item, idx) => {
        const rank = idx + 1;
        if (relevantSet.has(String(item.document_id || item.id))) {
          runningRel++;
          sumPrec += (runningRel / rank);
        }
      });
      averagePrecision = sumPrec / totalRelevantInGroundTruth;
    }

    // nDCG@K
    let dcgK = 0.0;
    binaryRelevance.forEach((rel, idx) => {
      const rank = idx + 1;
      if (rel > 0) {
        dcgK += 1.0 / (Math.log2(rank + 1));
      }
    });

    let idcgK = 0.0;
    const idealCount = Math.min(k, totalRelevantInGroundTruth);
    for (let r = 1; r <= idealCount; r++) {
      idcgK += 1.0 / (Math.log2(r + 1));
    }

    const ndcgK = idcgK > 0 ? (dcgK / idcgK) : 0.0;

    return {
      k,
      total_relevant_gt: totalRelevantInGroundTruth,
      relevant_retrieved: relevantInTopK,
      precision_k: Number(precisionK.toFixed(5)),
      recall_k: Number(recallK.toFixed(5)),
      f1_k: Number(f1K.toFixed(5)),
      average_precision: Number(averagePrecision.toFixed(5)),
      ndcg_k: Number(ndcgK.toFixed(5))
    };
  }

  static calculateAverages(queryMetrics) {
    const count = queryMetrics.length;
    if (count === 0) {
      return {
        precision_k: 0.0,
        recall_k: 0.0,
        f1_k: 0.0,
        average_precision: 0.0, // MAP
        ndcg_k: 0.0
      };
    }

    let sumP = 0, sumR = 0, sumF1 = 0, sumAP = 0, sumNdcg = 0;
    for (const m of queryMetrics) {
      sumP += (m.precision_k || 0);
      sumR += (m.recall_k || 0);
      sumF1 += (m.f1_k || 0);
      sumAP += (m.average_precision || 0);
      sumNdcg += (m.ndcg_k || 0);
    }

    return {
      precision_k: Number((sumP / count).toFixed(5)),
      recall_k: Number((sumR / count).toFixed(5)),
      f1_k: Number((sumF1 / count).toFixed(5)),
      average_precision: Number((sumAP / count).toFixed(5)), // MAP
      ndcg_k: Number((sumNdcg / count).toFixed(5))
    };
  }
}

module.exports = Evaluator;
