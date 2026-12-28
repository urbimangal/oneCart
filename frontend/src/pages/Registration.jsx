import React, { useContext, useState } from 'react'
import Logo from "../assets/Logo.png"
import google from "../assets/google.png"
import { FaEye } from "react-icons/fa";
import { FaEyeSlash } from "react-icons/fa";
import { useNavigate } from 'react-router-dom'
import { authDataContext } from '../context/AuthContext';
import axios from "axios"
import { signInWithPopup } from 'firebase/auth';
import { auth, provider } from '../../utils/firebase';
import { userDataContext } from '../context/UserContext';
function Registration() {
  let [show,setShow]=useState(false);
  let navigate=useNavigate();
  let [name,setName]=useState("");
  let [email,setEmail]=useState("");
  let [password,setPassword]=useState("");
  let [loading,setLoading]=useState(false);
  let [errorMsg,setErrorMsg]=useState("");
  let {serverUrl}=useContext(authDataContext)
  let {getCurrentUser}=useContext(userDataContext)

  const handleSignup=async (e) => {
    e.preventDefault()
    setErrorMsg("")
    try {
      setLoading(true)
      await axios.post(serverUrl+'/api/auth/registration',{name,email,password},{withCredentials:true});
      await getCurrentUser();
      navigate("/");
    } catch (error) {
      setErrorMsg(error.response?.data?.message || "Registration failed. Please check your credentials.");
      console.error(error.response?.data)
    } finally {
      setLoading(false)
    }
  }

  const googleSignup=async()=>{
    setErrorMsg("")
    try {
      setLoading(true)
      const response=await signInWithPopup(auth,provider)
      const idToken = await response.user.getIdToken();
      await axios.post(serverUrl+"/api/auth/googleLogin",{idToken},{withCredentials:true})
      await getCurrentUser();
      navigate("/");
    } catch (error) {
      console.error("Google Signup Error:", error)
      setErrorMsg(error.response?.data?.message || error.message || "Google registration failed.");
    } finally {
      setLoading(false)
    }
  }
  return (
    <div className='w-full min-h-screen py-6 bg-gradient-to-l from-gray-900 to-cyan-950 text-[white] flex flex-col items-center justify-start'>
      <div onClick={()=>navigate("/")} className='w-[100%] h-[80px] flex items-center justify-start px-[30px] gap-[10px] cursor-pointer'>
        <img className='w-[40px]' src={Logo} alt="OneCart logo" />
        <h1 className='text-[22px] font-sans'>OneCart</h1>
      </div>
      <div className='w-[100%] h-[100px] flex items-center justify-center flex-col gap-[10px]'>
        <span className='text-[25px] font-semibold'>Registration Page</span>
        <span className='text-[16px]'>Welcome to OneCart, Place your Order</span>
      </div>
      <div className='max-w-[600px] w-[90%] min-h-[470px] bg-black/40 border-[1px] rounded-lg border-white/50 backdrop-blur-2xl shadow-lg flex items-center justify-center p-6'>
        <form onSubmit={handleSignup} action="" className='w-[90%] flex flex-col items-center justify-start gap-[16px]'>
          <div onClick={googleSignup} className='w-[100%] h-[50px] bg-[#2c7264ad] hover:bg-[#2c7264] rounded-lg flex items-center justify-center gap-[10px] py-[20px] cursor-pointer text-sm font-medium'>
            <img className='w-[30px]' src={google} alt="Google logo" />Registration with Google
          </div>
          <div className='w-[100%] flex items-center justify-center gap-[15px]'>
            <div className='flex-1 h-[1px] bg-gray-600'></div> <span className="text-xs text-gray-400">OR</span> <div className='flex-1 h-[1px] bg-gray-600'></div>
          </div>
          {errorMsg && (
            <div className="w-[100%] p-2 bg-red-950/80 border border-red-500 text-red-200 text-xs rounded text-center">
              {errorMsg}
            </div>
          )}
          <div className='w-[100%] flex flex-col items-center justify-center gap-[15px]'>
            <input type="text" placeholder='Full name' required className='w-[100%] h-[50px] border-[2px] border-gray-500 bg-transparent rounded-lg backdrop-blur-sm shadow-lg placeholder-gray-400 px-[20px] font-semibold text-white' onChange={(e)=>setName(e.target.value)} value={name}/>
            <input type="email" placeholder='Email address' required className='w-[100%] h-[50px] border-[2px] border-gray-500 bg-transparent rounded-lg backdrop-blur-sm shadow-lg placeholder-gray-400 px-[20px] font-semibold text-white' onChange={(e)=>setEmail(e.target.value)} value={email}/>
            <div className="relative w-full">
              <input type={show?"text":"password"} placeholder='Password (min 8 chars)' required minLength={8} className='w-[100%] h-[50px] border-[2px] border-gray-500 bg-transparent rounded-lg backdrop-blur-sm shadow-lg placeholder-gray-400 px-[20px] font-semibold text-white' onChange={(e)=>setPassword(e.target.value)} value={password}/>
              {show && <FaEye className='w-[20px] h-[20px] cursor-pointer absolute right-[15px] top-[16px] text-gray-400 hover:text-white' onClick={()=>setShow(prev=>!prev)}/>}
              {!show && <FaEyeSlash className='w-[20px] h-[20px] cursor-pointer absolute right-[15px] top-[16px] text-gray-400 hover:text-white' onClick={()=>setShow(prev=>!prev)}/>}
            </div>
            <button disabled={loading} className='w-[100%] h-[50px] bg-[#5429b0] hover:bg-[#431f8f] disabled:opacity-60 rounded-lg flex items-center justify-center mt-[10px] text-[17px] font-semibold text-white cursor-pointer'>
              {loading ? "Creating Account..." : "Create Account"}
            </button>
            <p className='flex flex-wrap justify-center gap-[8px] text-sm'>Already have an account? <span className='text-[#c988fe] font-semibold cursor-pointer hover:underline' onClick={()=>navigate("/login")}>Login</span></p>
          </div>
        </form>
      </div>
    </div>
  )
}

export default Registration
