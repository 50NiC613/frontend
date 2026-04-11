import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCTr7AMALmKxS8WuJuZ91kUSL-lsHrZHek",
  authDomain: "ajm-renewals-pro.firebaseapp.com",
  projectId: "ajm-renewals-pro",
  storageBucket: "ajm-renewals-pro.firebasestorage.app",
  messagingSenderId: "979980738485",
  appId: "1:979980738485:web:094780efc0303f9c0583fc",
  measurementId: "G-RHP3M0G8Y3"
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// Validamos si estamos en cliente (browser) para inicializar analytics
export let analytics;
if (typeof window !== "undefined") {
  analytics = getAnalytics(app);
}
