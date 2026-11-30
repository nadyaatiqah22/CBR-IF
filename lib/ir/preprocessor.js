const stopwords = require('./stopwords');
const stemmer = require('./stemmer');

class Preprocessor {
  static caseFolding(text) {
    return (text || '').toLowerCase();
  }

  static cleaning(text) {
    let t = (text || '').replace(/<[^>]*>?/gm, ' '); // Strip HTML
    t = t.replace(/https?:\/\/\S+|www\.\S+/gi, ' '); // Strip URL
    t = t.replace(/[^\p{L}\p{N}\s]/gu, ' '); // Hanya huruf & angka
    t = t.replace(/\s+/g, ' ').trim(); // Spasi berlebih
    return t;
  }

  static tokenize(text) {
    const cleaned = this.cleaning(this.caseFolding(text));
    if (!cleaned) return [];
    return cleaned.split(/\s+/).filter(t => t.length > 0);
  }

  static removeStopwords(tokens) {
    return stopwords.removeStopwords(tokens);
  }

  static stemming(tokens) {
    return tokens.map(t => stemmer.stem(t));
  }

  static process(text) {
    const tokens = this.tokenize(text);
    const filtered = this.removeStopwords(tokens);
    const stemmed = this.stemming(filtered);
    return stemmed;
  }

  static processWithSteps(text) {
    const caseFolded = this.caseFolding(text);
    const cleaned = this.cleaning(caseFolded);
    const tokens = this.tokenize(cleaned);
    const filtered = this.removeStopwords(tokens);
    const stemmed = this.stemming(filtered);

    return {
      original: text,
      case_folding: caseFolded,
      cleaning: cleaned,
      tokenizing: tokens,
      stopword_removal: filtered,
      stemming: stemmed
    };
  }
}

module.exports = Preprocessor;
