import React from 'react'
import { createContext } from 'react'
export const AuthDataContext=createContext()
function AuthContext({children}) {
    let serverUrl = import.meta.env.VITE_SERVER_URL || (import.meta.env.PROD ? "https://onecart-backend-8d6y.onrender.com" : "http://localhost:8000")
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
