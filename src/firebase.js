import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

/**
 * Calc+ Cloudinary Configuration (Unsigned Uploads for Photos, Moments & Chat)
 * Ensure "calc_vault" is configured as an Unsigned upload preset in Cloudinary.
 */
export const CLOUDINARY_CLOUD_NAME = 'ndm5ftoc';
export const CLOUDINARY_UPLOAD_PRESET = 'calc_vault';

/**
 * Calc+ Live Firebase Configuration
 * Auth: Email/Password (persistent across reloads)
 * Database: Cloud Firestore (real-time two-phone sync)
 * Media: Cloudinary unsigned uploads above (Firebase Storage is not used)
 */
export const firebaseConfig = {
  apiKey: 'AIzaSyAeUB9zJobeX14_Mpvcf-c_V3Wke17zv6Y',
  authDomain: 'calc-plus-app.firebaseapp.com',
  projectId: 'calc-plus-app',
  storageBucket: 'calc-plus-app.firebasestorage.app',
  messagingSenderId: '657896751675',
  appId: '1:657896751675:web:2ce0ec131cc8b8ba01521e',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

/** @type {import('firebase/app').FirebaseApp | null} */
let app = null;
/** @type {import('firebase/auth').Auth | null} */
let auth = null;
/** @type {import('firebase/firestore').Firestore | null} */
let db = null;
/** @type {string | null} */
let firebaseInitError = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  } catch (error) {
    firebaseInitError =
      error instanceof Error ? error.message : 'Unable to initialize Firebase.';
    app = null;
    auth = null;
    db = null;
  }
}

export { app, auth, db, firebaseInitError };
