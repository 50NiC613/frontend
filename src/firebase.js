import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";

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

// Validamos si estamos en cliente (browser) para inicializar analytics
export let analytics;
if (typeof window !== "undefined") {
  analytics = getAnalytics(app);
}
