import React from 'react'
import { createContext } from 'react'
export const AuthDataContext=createContext()
const PROD_BACKEND_URL = "https://onecart-backend-8d6y.onrender.com";
const DEV_BACKEND_URL = "http://localhost:8000";

function resolveServerUrl() {
  const configured = import.meta.env.VITE_SERVER_URL;
  if (configured && configured.trim()) {
    return configured.trim().replace(/\/+$/, "");
  }
  return import.meta.env.PROD ? PROD_BACKEND_URL : DEV_BACKEND_URL;
}

function AuthContext({ children }) {
  const serverUrl = resolveServerUrl();
    let value={
        serverUrl
    }
  return (
    <div>
      <AuthDataContext.Provider value={value}>
        {children}
      </AuthDataContext.Provider>
    </div>
  )
}

export default AuthContext
