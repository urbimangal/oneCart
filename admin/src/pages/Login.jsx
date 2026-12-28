import React from 'react'
import Logo from "../assets/Logo.png"
import { FaEyeSlash,FaEye } from "react-icons/fa";
import { useState } from 'react';
import axios from "axios"
import { useContext } from 'react';
import { AuthDataContext } from '../context/AuthContext';
import { adminDataContext } from '../context/AdminContext';
import { useNavigate } from 'react-router-dom';
function Login() {
  let [email,setEmail]=useState("");
  let [password,setPassword]=useState("");
  let [show,setShow]=useState(false);
  let [loading,setLoading]=useState(false);
  let [errorMsg,setErrorMsg]=useState("");
  let {serverUrl}=useContext(AuthDataContext)
  let {getAdmin}=useContext(adminDataContext)
  let navigate=useNavigate()
  const adminLogin=async(e)=>{
    e.preventDefault()
    setErrorMsg("")
    try {
      setLoading(true)
      await axios.post(serverUrl+"/api/auth/adminLogin",{email,password},{withCredentials:true})
      await getAdmin()
      navigate("/")
    } catch (error) {
      setErrorMsg(error.response?.data?.message || "Invalid administrator credentials.");
      console.error(error)
    } finally {
      setLoading(false)
    }
  }
  return (
      <div className='w-full min-h-screen py-6 bg-gradient-to-l from-gray-900 to-cyan-950 text-[white] flex flex-col items-center justify-start'>
        <div className='w-[100%] h-[80px] flex items-center justify-start px-[30px] gap-[10px] cursor-pointer'>
          <img className='w-[40px]' src={Logo} alt="" />
          <h1 className='text-[22px] font-sans'>OneCart</h1>
        </div>
        <div className='w-[100%] h-[100px] flex items-center justify-center flex-col gap-[10px]'>
          <span className='text-[25px] font-semibold'>Admin Executive Portal</span>
          <span className='text-[16px] text-gray-300'>Marketplace administration and moderation login</span>
        </div>
        <div className='max-w-[600px] w-[90%] min-h-[400px] bg-black/40 border-[1px] rounded-lg border-white/50 backdrop-blur-2xl shadow-lg flex items-center justify-center p-6'>
          <form action="" onSubmit={adminLogin} className='w-[90%] flex flex-col items-center justify-start gap-[16px]'>
            {errorMsg && (
              <div className="w-[100%] p-2 bg-red-950/80 border border-red-500 text-red-200 text-xs rounded text-center">
                {errorMsg}
              </div>
            )}
            <div className='relative w-[100%] flex flex-col items-center justify-center gap-[15px]'>
              <input type="email" placeholder='Administrator email' required className='w-[100%] h-[50px] border-[2px] border-gray-500 bg-transparent rounded-lg backdrop-blur-sm shadow-lg placeholder-gray-400 px-[20px] font-semibold text-white' onChange={(e)=>setEmail(e.target.value)} value={email}/>
              <div className="relative w-full">
                <input type={show?"text":"password"} placeholder='Password' required className='w-[100%] h-[50px] border-[2px] border-gray-500 bg-transparent rounded-lg backdrop-blur-sm shadow-lg placeholder-gray-400 px-[20px] font-semibold text-white' onChange={(e)=>setPassword(e.target.value)} value={password}/>
                {show && <FaEye className='w-[20px] h-[20px] cursor-pointer absolute right-[15px] top-[16px] text-gray-400 hover:text-white' onClick={()=>setShow(prev=>!prev)}/>}
                {!show && <FaEyeSlash className='w-[20px] h-[20px] cursor-pointer absolute right-[15px] top-[16px] text-gray-400 hover:text-white' onClick={()=>setShow(prev=>!prev)}/>}
              </div>
              <button disabled={loading} className='w-[100%] h-[50px] bg-[#5429b0] hover:bg-[#431f8f] disabled:opacity-60 rounded-lg flex items-center justify-center mt-[10px] text-[17px] font-semibold text-white cursor-pointer'>
                {loading ? "Verifying..." : "Login to Executive Console"}
              </button>
            </div>
          </form>
        </div>
      </div>
    )
}

export default Login
