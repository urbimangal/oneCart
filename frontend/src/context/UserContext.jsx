import React, { createContext, useContext, useEffect, useState } from 'react'
import { authDataContext } from './AuthContext';
export const userDataContext=createContext();
import axios from 'axios';
function UserContext({children}) {
    let [userData,setUserData]=useState(null)
    let [authLoading,setAuthLoading]=useState(true)
    let {serverUrl}=useContext(authDataContext)
    const checkSession=async()=>{
        try {
            let result=await axios.get(serverUrl+"/api/auth/session",{withCredentials:true})
            if (result.data?.authenticated && result.data?.user) {
              setUserData(result.data.user)
            } else {
              setUserData(null)
            }
        } catch (error) {
            setUserData(null)
            if (import.meta.env.DEV) {
              console.debug("[UserContext] Session check failed:", error.response?.status || error.message)
            }
        } finally {
            setAuthLoading(false)
        }
    }
    const getCurrentUser=async()=>{
        try {
            let result=await axios.get(serverUrl+"/api/user/getCurrentUser",{withCredentials:true})
            setUserData(result.data)
        } catch {
            setUserData(null)
        } finally {
            setAuthLoading(false)
        }
    }
    useEffect(()=>{
        checkSession()
    },[])
    let value={
        userData,setUserData,getCurrentUser,authLoading
    }
  return (
    <div>
      <userDataContext.Provider value={value}>
        {children}
      </userDataContext.Provider>
    </div>
  )
}

export default UserContext
