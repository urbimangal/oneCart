import React, { useState } from 'react'
import { useContext } from 'react'
import { createContext } from 'react'
import { AuthDataContext } from './AuthContext';
import axios from "axios"
import { useEffect } from 'react';
export const adminDataContext=createContext()
function AdminContext({children}) {
  let [adminData,setAdminData]=useState(null)
  let [authLoading,setAuthLoading]=useState(true)
  let {serverUrl}=useContext(AuthDataContext)
  const getAdmin=async()=>{
    try {
      let result=await axios.get(serverUrl+"/api/user/getAdmin",{withCredentials:true})
      setAdminData(result.data)
    } catch {
      setAdminData(null)
    } finally {
      setAuthLoading(false)
    }
  }
  useEffect(()=>{
    getAdmin()
  },[])
  let value={
    adminData,setAdminData,getAdmin,authLoading
  }
  return (
    <div>
      <adminDataContext.Provider value={value}>
        {children}
      </adminDataContext.Provider>
    </div>
  )
}

export default AdminContext
