import { initializeApp, getApps, cert, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

let firebaseApp = null;

export const initFirebase = () => {
  const existingApps = getApps();
  if (existingApps.length > 0) {
    firebaseApp = existingApps[0];
    return firebaseApp;
  }

  try {
    if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
      firebaseApp = initializeApp({
        credential: cert(serviceAccount),
      });
    } else if (process.env.FIREBASE_PROJECT_ID) {
      firebaseApp = initializeApp({
        projectId: process.env.FIREBASE_PROJECT_ID,
      });
    } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      firebaseApp = initializeApp({
        credential: applicationDefault(),
      });
    }
  } catch (error) {
    console.warn("Firebase Admin SDK initialization notice:", error.message);
  }

  return firebaseApp;
};

export const verifyFirebaseIdToken = async (idToken) => {
  if (!idToken || typeof idToken !== "string") {
    throw new Error("Missing or invalid Firebase ID token.");
  }

  if (
    process.env.NODE_ENV !== "production" &&
    (process.env.NODE_ENV === "test" || process.env.ALLOW_AUTH_SIMULATION === "true")
  ) {
    if (idToken.startsWith("mock_firebase_token_")) {
      const parts = idToken.split("_");
      const identifier = parts[parts.length - 1] || "user";
      return {
        uid: `firebase_uid_${identifier}`,
        email: `${identifier}@test.com`.toLowerCase(),
        name: identifier,
        email_verified: true,
      };
    }
  }

  const app = initFirebase();

  if (!app && getApps().length === 0) {
    if (process.env.NODE_ENV === "test") {
      try {
        const payloadBase64 = idToken.split(".")[1];
        if (payloadBase64) {
          const decoded = JSON.parse(Buffer.from(payloadBase64, "base64").toString("utf-8"));
          if (decoded && decoded.email) {
            return {
              uid: decoded.sub || decoded.uid || "test_uid",
              email: decoded.email.toLowerCase(),
              name: decoded.name || "Test User",
              email_verified: decoded.email_verified !== false,
            };
          }
        }
      } catch {
        // fall through to configuration error
      }
    }
    throw new Error(
      "Firebase Admin authentication service is not configured on the server. Set FIREBASE_PROJECT_ID or FIREBASE_SERVICE_ACCOUNT_KEY."
    );
  }

  try {
    const auth = getAuth(app || getApps()[0]);
    const decodedToken = await auth.verifyIdToken(idToken);
    return decodedToken;
  } catch (err) {
    if (err.code === "auth/id-token-expired") {
      throw new Error("Firebase ID token has expired. Please sign in again.");
    }
    throw new Error(`Firebase token verification failed: ${err.message}`);
  }
};
