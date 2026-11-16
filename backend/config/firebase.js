import admin from "firebase-admin";

let firebaseInitialized = false;

export const initFirebase = () => {
  if (firebaseInitialized) return admin;

  try {
    // 1. Check for complete service account JSON string in env
    if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
      firebaseInitialized = true;
    } else if (process.env.FIREBASE_PROJECT_ID) {
      // 2. Initialize with project ID if available
      admin.initializeApp({
        projectId: process.env.FIREBASE_PROJECT_ID,
      });
      firebaseInitialized = true;
    } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      // 3. Application default credentials
      admin.initializeApp({
        credential: admin.credential.applicationDefault(),
      });
      firebaseInitialized = true;
    }
  } catch (error) {
    console.warn("Firebase Admin SDK initialization notice:", error.message);
  }

  return admin;
};

/**
 * Verifies a Firebase ID token sent from the client.
 * Returns decoded token containing { uid, email, name, email_verified }.
 * Fails closed in production if token cannot be verified or Firebase is unconfigured.
 */
export const verifyFirebaseIdToken = async (idToken) => {
  if (!idToken || typeof idToken !== "string") {
    throw new Error("Missing or invalid Firebase ID token.");
  }

  // Support test mode simulation for local testing or test tokens
  if (process.env.NODE_ENV === "test" || process.env.ALLOW_AUTH_SIMULATION === "true") {
    if (idToken.startsWith("mock_firebase_token_")) {
      const parts = idToken.split("_");
      const identifier = parts[parts.length - 1] || "user";
      const testEmail = `${identifier}@test.com`;
      const testName = identifier;
      return {
        uid: `firebase_uid_${identifier}`,
        email: testEmail.toLowerCase(),
        name: testName,
        email_verified: true,
      };
    }
  }

  initFirebase();

  if (!firebaseInitialized && admin.apps.length === 0) {
    if (process.env.NODE_ENV === "test") {
      // Decode JWT payload for testing without live network to Google servers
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
      } catch (_e) {
        // Fall through to error
      }
    }
    throw new Error(
      "Firebase Admin authentication service is not configured on the server. Set FIREBASE_PROJECT_ID or FIREBASE_SERVICE_ACCOUNT_KEY."
    );
  }

  try {
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    return decodedToken;
  } catch (err) {
    if (err.code === "auth/id-token-expired") {
      throw new Error("Firebase ID token has expired. Please sign in again.");
    }
    throw new Error(`Firebase token verification failed: ${err.message}`);
  }
};
