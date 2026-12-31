import React, { useContext } from 'react'
import { useNavigate } from 'react-router-dom'
import Logo from "../assets/Logo.png"
import axios from 'axios'
import { AuthDataContext } from '../context/AuthContext'
import { adminDataContext } from '../context/AdminContext'
function Nav() {
  let navigate=useNavigate()
  let {serverUrl}=useContext(AuthDataContext)
  let {getAdmin}=useContext(adminDataContext)
  const logout=async()=>{
    try {
      const result=await axios.get(serverUrl+"/api/auth/logout?scope=admin",{withCredentials:true})
      console.log(result.data)
      getAdmin()
      navigate("/login")
    } catch (error) {
      console.log(error)
    }
  }
  return (
    <div className='w-[100vw] h-[70px] bg-gray-300 z-10 fixed top-0 flex items-center justify-between px-[30px] overflow-x-hidden shadow-md shadow-black'>
      <div className='w-[30%] flex items-center justify-start gap-[10px] cursor-pointer' onClick={()=>navigate("/")}>
        <img src={Logo} alt="" className='w-[30px]' />
        <h1 className='text-[25px] text-[black] font-sans'>OneCart</h1>
      </div>
      <button className='text-[15px] hover:border-[2px] border-[#49848b] cursor-pointer bg-zinc-800 text-[white] py-[10px] px-[20px] rounded-2xl' onClick={logout}>LogOut</button>
    </div>
  )
}

export default Nav
