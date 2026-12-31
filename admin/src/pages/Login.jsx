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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const { serverUrl } = useContext(AuthDataContext);
  const { getAdmin } = useContext(adminDataContext);
  const navigate = useNavigate();

  const adminLogin = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMsg("Please enter your admin email and password.");
      return;
    }

    try {
      setLoading(true);
      await axios.post(
        `${serverUrl}/api/auth/adminLogin`,
        { email: trimmedEmail, password },
        { withCredentials: true }
      );
      setEmail("");
      setPassword("");
      await getAdmin();
      navigate("/");
    } catch (error) {
      setErrorMsg(error.response?.data?.message || "Invalid administrator credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full min-h-screen py-6 bg-gradient-to-l from-gray-900 to-cyan-950 text-[white] flex flex-col items-center justify-start">
      <div className="w-[100%] h-[80px] flex items-center justify-start px-[30px] gap-[10px] cursor-pointer">
        <img className="w-[40px]" src={Logo} alt="OneCart logo" />
        <h1 className="text-[22px] font-sans">OneCart</h1>
      </div>
      <div className="w-[100%] h-[100px] flex items-center justify-center flex-col gap-[10px]">
        <span className="text-[25px] font-semibold">Admin Executive Portal</span>
        <span className="text-[16px] text-gray-300">Marketplace administration and moderation login</span>
      </div>
      <div className="max-w-[600px] w-[90%] min-h-[400px] bg-black/40 border-[1px] rounded-lg border-white/50 backdrop-blur-2xl shadow-lg flex items-center justify-center p-6">
        <form
          onSubmit={adminLogin}
          autoComplete="off"
          className="w-[90%] flex flex-col items-center justify-start gap-[16px]"
        >
          {errorMsg && (
            <div
              role="alert"
              className="w-[100%] p-2 bg-red-950/80 border border-red-500 text-red-200 text-xs rounded text-center"
            >
              {errorMsg}
            </div>
          )}
          <div className="relative w-[100%] flex flex-col items-center justify-center gap-[15px]">
            <div className="w-full">
              <label htmlFor="admin-email" className="block text-xs font-medium text-gray-300 mb-1.5">
                Admin Email
              </label>
              <input
                id="admin-email"
                name="admin-email"
                type="email"
                autoComplete="off"
                placeholder="Enter your admin email"
                required
                className="w-[100%] h-[50px] border-[2px] border-gray-500 bg-transparent rounded-lg backdrop-blur-sm shadow-lg placeholder-gray-400 px-[20px] font-semibold text-white focus:outline-none focus:border-teal-400"
                onChange={(e) => setEmail(e.target.value)}
                value={email}
              />
            </div>
            <div className="relative w-full">
              <label htmlFor="admin-password" className="block text-xs font-medium text-gray-300 mb-1.5">
                Password
              </label>
              <div className="relative w-full">
                <input
                  id="admin-password"
                  name="admin-password"
                  type={show ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Enter your password"
                  required
                  className="w-[100%] h-[50px] border-[2px] border-gray-500 bg-transparent rounded-lg backdrop-blur-sm shadow-lg placeholder-gray-400 px-[20px] pr-[48px] font-semibold text-white focus:outline-none focus:border-teal-400"
                  onChange={(e) => setPassword(e.target.value)}
                  value={password}
                />
                <button
                  type="button"
                  aria-label={show ? "Hide password" : "Show password"}
                  onClick={() => setShow((prev) => !prev)}
                  className="absolute right-[14px] top-1/2 -translate-y-1/2 text-gray-400 hover:text-white cursor-pointer"
                >
                  {show ? <FaEye className="w-[20px] h-[20px]" /> : <FaEyeSlash className="w-[20px] h-[20px]" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-[100%] h-[50px] bg-[#5429b0] hover:bg-[#431f8f] disabled:opacity-60 rounded-lg flex items-center justify-center mt-[10px] text-[17px] font-semibold text-white cursor-pointer"
            >
              {loading ? "Verifying..." : "Login to Executive Console"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default Login
