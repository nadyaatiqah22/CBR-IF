const { initializeApp, getApps } = require('firebase/app');
const { getFirestore, collection, getDocs, addDoc, doc, updateDoc, deleteDoc } = require('firebase/firestore');

// Konfigurasi Firebase Web Project Anda
const firebaseConfig = {
  apiKey: process.env.FIREBASE_API_KEY || "AIzaSyDI05z5hN5dXKbV4zm8s7XVYid9RH1Cf9c",
  authDomain: process.env.FIREBASE_AUTH_DOMAIN || "cbr-if.firebaseapp.com",
  projectId: process.env.FIREBASE_PROJECT_ID || "cbr-if",
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET || "cbr-if.firebasestorage.app",
  messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || "50979850893",
  appId: process.env.FIREBASE_APP_ID || "1:50979850893:web:8614ff04786705f51cb0c4",
  measurementId: process.env.FIREBASE_MEASUREMENT_ID || "G-MBS43ZRKPT"
};

let app = null;
let db = null;

try {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  db = getFirestore(app);
} catch (err) {
  console.warn('[Firebase] Warning:', err.message);
  db = null;
}

module.exports = {
  app,
  db,
  collection,
  getDocs,
  addDoc,
  doc,
  updateDoc,
  deleteDoc,
  firebaseConfig
};
