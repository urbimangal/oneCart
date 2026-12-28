import React, { useContext, useState } from 'react'
import Logo from "../assets/Logo.png"
import google from "../assets/google.png"
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { useNavigate } from 'react-router-dom'
import { authDataContext } from '../context/AuthContext';
import axios from 'axios';
import { auth, provider } from '../../utils/firebase';
import { signInWithPopup } from 'firebase/auth';
import { userDataContext } from '../context/UserContext';

function Login() {
  let [email,setEmail]=useState("");
  let [password,setPassword]=useState("");
  let [show,setShow]=useState(false);
  let [loading,setLoading]=useState(false);
  let [errorMsg,setErrorMsg]=useState("");
  let [forgotMode,setForgotMode]=useState(false);
  let [forgotEmail,setForgotEmail]=useState("");
  let [forgotMessage,setForgotMessage]=useState("");
  let [forgotLoading,setForgotLoading]=useState(false);

  let navigate=useNavigate();
  let {serverUrl}=useContext(authDataContext)
  let {getCurrentUser}=useContext(userDataContext)

  const handleLogin=async (e) => {
    e.preventDefault()
    setErrorMsg("")
    try {
      setLoading(true)
      await axios.post(serverUrl+'/api/auth/login',{email,password},{withCredentials:true})
      await getCurrentUser()
      navigate("/")
    } catch (error) {
      setErrorMsg(error.response?.data?.message || "Invalid email or password.");
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  const googleLogin=async()=>{
    setErrorMsg("")
    try {
      setLoading(true)
      const response=await signInWithPopup(auth,provider)
      const idToken = await response.user.getIdToken();
      await axios.post(serverUrl+"/api/auth/googleLogin",{idToken},{withCredentials:true})
      await getCurrentUser();
      navigate("/");
    } catch (error) {
      console.error("Google Login Error:", error)
      setErrorMsg(error.response?.data?.message || error.message || "Google authentication failed.");
    } finally {
      setLoading(false)
    }
  }

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setForgotMessage("");
    try {
      setForgotLoading(true);
      const res = await axios.post(`${serverUrl}/api/auth/forgot-password`, { email: forgotEmail });
      setForgotMessage(res.data.message || "Password reset link sent to your email.");
    } catch (err) {
      setForgotMessage(err.response?.data?.message || "Could not process password reset request.");
    } finally {
      setForgotLoading(false);
    }
  };
  return (
    <div className='w-full min-h-screen py-6 bg-gradient-to-l from-gray-900 to-cyan-950 text-[white] flex flex-col items-center justify-start'>
      <div onClick={()=>navigate("/")} className='w-[100%] h-[80px] flex items-center justify-start px-[30px] gap-[10px] cursor-pointer'>
        <img className='w-[40px]' src={Logo} alt="" />
        <h1 className='text-[22px] font-sans'>OneCart</h1>
      </div>
      <div className='w-[100%] h-[100px] flex items-center justify-center flex-col gap-[10px]'>
        <span className='text-[25px] font-semibold'>Login Page</span>
        <span className='text-[16px]'>Welcome to OneCart, Place your Order</span>
      </div>
      <div className='max-w-[600px] w-[90%] min-h-[470px] bg-black/40 border-[1px] rounded-lg border-white/50 backdrop-blur-2xl shadow-lg flex items-center justify-center p-6'>
        {forgotMode ? (
          <form onSubmit={handleForgotPassword} className="w-[100%] flex flex-col items-center gap-[15px]">
            <h2 className="text-xl font-bold text-white">Reset Password</h2>
            <p className="text-xs text-gray-300 text-center">Enter your registered email address and we'll send a secure password reset link.</p>
            {forgotMessage && (
              <div className="w-[100%] p-2 bg-blue-950/80 border border-blue-500 text-blue-200 text-xs rounded text-center">
                {forgotMessage}
              </div>
            )}
            <input
              type="email"
              placeholder="Enter your email"
              required
              className="w-[100%] h-[48px] border-[2px] border-gray-500 bg-transparent rounded-lg placeholder-gray-400 px-[20px] text-white"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
            />
            <button
              disabled={forgotLoading}
              className="w-[100%] h-[48px] bg-[#5429b0] hover:bg-[#431f8f] disabled:opacity-60 rounded-lg text-white font-semibold cursor-pointer"
            >
              {forgotLoading ? "Dispatching Email..." : "Send Reset Link"}
            </button>
            <button
              type="button"
              onClick={() => { setForgotMode(false); setForgotMessage(""); }}
              className="text-sm text-cyan-400 hover:underline mt-2 cursor-pointer"
            >
              Back to Login
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} action="" className='w-[90%] flex flex-col items-center justify-start gap-[16px]'>
            <div onClick={googleLogin} className='w-[100%] h-[50px] bg-[#2c7264ad] hover:bg-[#2c7264] rounded-lg flex items-center justify-center gap-[10px] py-[20px] cursor-pointer text-sm font-medium'>
              <img className='w-[30px]' src={google} alt="" />Login account with Google
            </div>
            <div className='w-[100%] flex items-center justify-center gap-[15px]'>
              <div className='flex-1 h-[1px] bg-gray-600'></div> <span className="text-xs text-gray-400">OR</span> <div className='flex-1 h-[1px] bg-gray-600'></div>
            </div>

            {errorMsg && (
              <div className="w-[100%] p-2 bg-red-950/80 border border-red-500 text-red-200 text-xs rounded text-center">
                {errorMsg}
              </div>
            )}

            <div className='relative w-[100%] flex flex-col items-center justify-center gap-[15px]'>
              <input type="email" placeholder='Email address' required className='w-[100%] h-[50px] border-[2px] border-gray-500 bg-transparent rounded-lg backdrop-blur-sm shadow-lg placeholder-gray-400 px-[20px] font-semibold text-white' onChange={(e)=>setEmail(e.target.value)} value={email}/>
              <div className="relative w-full">
                <input type={show?"text":"password"} placeholder='Password' required className='w-[100%] h-[50px] border-[2px] border-gray-500 bg-transparent rounded-lg backdrop-blur-sm shadow-lg placeholder-gray-400 px-[20px] font-semibold text-white' onChange={(e)=>setPassword(e.target.value)} value={password}/>
                {show && <FaEye className='w-[20px] h-[20px] cursor-pointer absolute right-[15px] top-[16px] text-gray-400 hover:text-white' onClick={()=>setShow(prev=>!prev)}/>}
                {!show && <FaEyeSlash className='w-[20px] h-[20px] cursor-pointer absolute right-[15px] top-[16px] text-gray-400 hover:text-white' onClick={()=>setShow(prev=>!prev)}/>}
              </div>

              <div className="w-full flex justify-end">
                <button
                  type="button"
                  onClick={() => { setForgotMode(true); setForgotEmail(email); }}
                  className="text-xs text-purple-300 hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              <button disabled={loading} className='w-[100%] h-[50px] bg-[#5429b0] hover:bg-[#431f8f] disabled:opacity-60 rounded-lg flex items-center justify-center text-[17px] font-semibold text-white cursor-pointer'>
                {loading ? "Authenticating..." : "Login"}
              </button>
              <p className='flex flex-wrap justify-center gap-[8px] text-sm'>Don't have an account? <span className='text-[#c988fe] font-semibold cursor-pointer hover:underline' onClick={()=>navigate("/signup")}>Create New Account</span></p>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

export default Login
