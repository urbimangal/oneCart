import React, { createContext, useContext, useEffect, useState } from 'react'
import { authDataContext } from './AuthContext';
export const userDataContext=createContext();
import axios from 'axios';
function UserContext({children}) {
    let [userData,setUserData]=useState(null)
    let [authLoading,setAuthLoading]=useState(true)
    let {serverUrl}=useContext(authDataContext)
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
        getCurrentUser()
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
