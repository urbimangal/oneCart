import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { initializeApp } from "firebase/app";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_APIKEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId
);

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });

export function getGoogleAuthErrorMessage(error) {
  const code = error?.code;
  if (code === "auth/popup-closed-by-user") {
    return "Google sign-in popup was closed before completing sign-in.";
  }
  if (code === "auth/popup-blocked") {
    return "Google sign-in popup was blocked by your browser. Please allow popups for this site and try again.";
  }
  if (code === "auth/cancelled-popup-request") {
    return "A Google sign-in window is already open. Please complete or close it first.";
  }
  if (code === "auth/unauthorized-domain") {
    return "This domain is not authorized for Google Sign-In. Add it in Firebase Console → Authentication → Settings → Authorized domains.";
  }
  if (code === "auth/configuration-not-found" || code === "auth/operation-not-allowed") {
    return "Google Sign-In is not enabled in Firebase Authentication settings.";
  }
  if (code === "auth/invalid-api-key") {
    return "Firebase API key is invalid. Please check VITE_FIREBASE_APIKEY configuration.";
  }
  if (code === "auth/network-request-failed") {
    return "Network error while contacting Google authentication servers. Check your connection and try again.";
  }
  return (
    error?.response?.data?.message ||
    "Google sign-in could not be completed. Please try again."
  );
}

export { auth, provider };
