import React, { useContext, useState } from "react";
import Logo from "../assets/Logo.png";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { useNavigate, useParams, Link } from "react-router-dom";
import { authDataContext } from "../context/AuthContext";
import axios from "axios";

function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { serverUrl } = useContext(authDataContext);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleReset = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (password.length < 8) {
      setErrorMsg("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      const res = await axios.post(`${serverUrl}/api/auth/reset-password/${token}`, {
        password,
      });

      if (res.data.success) {
        setSuccessMsg(res.data.message || "Password successfully reset! Redirecting to login...");
        setTimeout(() => {
          navigate("/login");
        }, 2500);
      }
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message || "Failed to reset password. The link may have expired."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-[100vw] min-h-[100vh] bg-gradient-to-l from-gray-900 to-cyan-950 text-white flex flex-col items-center justify-start py-8">
      <Link to="/" className="w-full h-[80px] flex items-center justify-start px-[30px] gap-[10px]">
        <img className="w-[40px]" src={Logo} alt="OneCart Logo" />
        <h1 className="text-[22px] font-sans">OneCart</h1>
      </Link>

      <div className="w-full text-center my-6">
        <h2 className="text-2xl font-bold">Choose a New Password</h2>
        <p className="text-sm text-gray-300 mt-1">Please enter and confirm your new password below</p>
      </div>

      <div className="max-w-[500px] w-[90%] bg-black/40 border border-white/30 rounded-xl p-8 backdrop-blur-xl shadow-2xl">
        {successMsg && (
          <div className="mb-4 p-3 bg-emerald-950/80 border border-emerald-500 text-emerald-200 text-sm rounded text-center">
            {successMsg}
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 p-3 bg-rose-950/80 border border-rose-500 text-rose-200 text-sm rounded text-center">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleReset} className="flex flex-col gap-4">
          <div className="relative">
            <input
              type={show ? "text" : "password"}
              placeholder="New password (min 8 chars)"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-12 border border-gray-600 bg-black/30 rounded-lg px-4 text-white placeholder-gray-400 focus:outline-none focus:border-cyan-400"
            />
            {show ? (
              <FaEye
                className="absolute right-4 top-4 text-gray-400 cursor-pointer hover:text-white"
                onClick={() => setShow(false)}
              />
            ) : (
              <FaEyeSlash
                className="absolute right-4 top-4 text-gray-400 cursor-pointer hover:text-white"
                onClick={() => setShow(true)}
              />
            )}
          </div>

          <div>
            <input
              type={show ? "text" : "password"}
              placeholder="Confirm new password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full h-12 border border-gray-600 bg-black/30 rounded-lg px-4 text-white placeholder-gray-400 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold rounded-lg mt-2 cursor-pointer transition-colors"
          >
            {loading ? "Updating Password..." : "Reset Password"}
          </button>

          <div className="text-center mt-3">
            <Link to="/login" className="text-sm text-cyan-400 hover:underline">
              Return to Login
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ResetPassword;
