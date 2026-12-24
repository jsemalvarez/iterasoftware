/** Conexión con Firebase. La configuración web no es secreta: el acceso lo deciden las reglas de `firestore.rules`. */

import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

// Next reemplaza cada variable por su valor al compilar: hay que nombrarlas enteras.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseReady = Object.values(config).every(Boolean);

/** Sin Firebase configurado, en desarrollo el panel abre con datos de ejemplo. En producción no abre. */
export const previewAllowed = !firebaseReady && process.env.NODE_ENV === "development";

const app = () => (getApps().length ? getApp() : initializeApp(config));

export function auth(): Auth {
  const instance = getAuth(app());
  instance.languageCode = "es";
  return instance;
}

export const db = (): Firestore => getFirestore(app());
