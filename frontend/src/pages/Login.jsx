import React, { useContext, useState } from "react";
import google from "../assets/google.png";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { authDataContext } from "../context/AuthContext";
import axios from "axios";
import { auth, provider, isFirebaseConfigured, getGoogleAuthErrorMessage } from "../../utils/firebase";
import { signInWithPopup } from "firebase/auth";
import { userDataContext } from "../context/UserContext";
import AuthLayout from "../component/AuthLayout";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotMessage, setForgotMessage] = useState("");
  const [forgotError, setForgotError] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { serverUrl } = useContext(authDataContext);
  const { getCurrentUser } = useContext(userDataContext);

  const redirectTo = location.state?.from || "/";
  const redirectReason = location.state?.reason || "";

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setErrorMsg("Please enter your password.");
      return;
    }

    try {
      setLoading(true);
      await axios.post(
        `${serverUrl}/api/auth/login`,
        { email: trimmedEmail, password },
        { withCredentials: true }
      );
      await getCurrentUser();
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setErrorMsg(
        error.response?.data?.message || "Invalid email or password. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const googleLogin = async () => {
    setErrorMsg("");
    if (!isFirebaseConfigured) {
      setErrorMsg("Google Sign-In is missing Firebase configuration. Please check frontend environment variables.");
      return;
    }
    try {
      setLoading(true);
      const response = await signInWithPopup(auth, provider);
      const idToken = await response.user.getIdToken();
      await axios.post(
        `${serverUrl}/api/auth/googleLogin`,
        { idToken },
        { withCredentials: true }
      );
      await getCurrentUser();
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setErrorMsg(getGoogleAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setForgotMessage("");
    setForgotError("");

    const trimmed = forgotEmail.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setForgotError("Please enter a valid email address.");
      return;
    }

    try {
      setForgotLoading(true);
      const res = await axios.post(`${serverUrl}/api/auth/forgot-password`, {
        email: trimmed,
      });
      setForgotMessage(
        res.data.message ||
          "If an account exists for that email, a password reset link has been sent."
      );
    } catch (err) {
      setForgotError(
        err.response?.data?.message || "Could not process password reset request."
      );
    } finally {
      setForgotLoading(false);
    }
  };

  if (forgotMode) {
    return (
      <AuthLayout
        title="Reset your password"
        subtitle="Enter the email address linked to your OneCart account and we will send a reset link."
      >
        {forgotMessage && (
          <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-[#ecfdf5] border border-[#a7f3d0] text-[#065f46] text-sm">
            {forgotMessage}
          </div>
        )}
        {forgotError && (
          <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-sm">
            {forgotError}
          </div>
        )}

        <form onSubmit={handleForgotPassword} className="space-y-4">
          <div>
            <label
              htmlFor="forgot-email"
              className="block text-sm font-medium text-[#1f2937] mb-1.5"
            >
              Email address
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-[#cfd8d8] bg-white text-sm text-[#111827] placeholder-[#9ca3af] focus:outline-none focus:border-[#122528] focus:ring-2 focus:ring-[#122528]/15"
            />
          </div>

          <button
            type="submit"
            disabled={forgotLoading}
            className="w-full h-11 rounded-lg bg-[#1e351e] hover:bg-[#162816] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {forgotLoading ? "Sending reset link..." : "Send reset link"}
          </button>

          <button
            type="button"
            onClick={() => {
              setForgotMode(false);
              setForgotMessage("");
              setForgotError("");
            }}
            className="w-full text-sm font-medium text-[#122528] hover:underline pt-1 cursor-pointer"
          >
            Back to login
          </button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Sign in to OneCart"
      subtitle="Access your orders, saved cart, and seller tools."
    >
      {redirectReason && (
        <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-[#eff6f6] border border-[#b9d6d7] text-[#123336] text-sm">
          {redirectReason}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mb-4 px-3.5 py-2.5 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-sm"
        >
          {errorMsg}
        </div>
      )}

      <button
        type="button"
        onClick={googleLogin}
        disabled={loading}
        className="w-full h-11 rounded-lg border border-[#cfd8d8] bg-white hover:bg-[#f6f9f9] disabled:opacity-60 text-[#111827] text-sm font-medium flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
      >
        <img src={google} alt="" className="w-5 h-5 object-contain" />
        Continue with Google
      </button>

      <div className="flex items-center gap-3 my-5">
        <div className="flex-1 h-px bg-[#e2e8e8]" />
        <span className="text-xs font-medium text-[#6b7280] uppercase tracking-wider">
          or
        </span>
        <div className="flex-1 h-px bg-[#e2e8e8]" />
      </div>

      <form onSubmit={handleLogin} className="space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="block text-sm font-medium text-[#1f2937] mb-1.5"
          >
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full h-11 px-3.5 rounded-lg border border-[#cfd8d8] bg-white text-sm text-[#111827] placeholder-[#9ca3af] focus:outline-none focus:border-[#122528] focus:ring-2 focus:ring-[#122528]/15"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="login-password"
              className="block text-sm font-medium text-[#1f2937]"
            >
              Password
            </label>
            <button
              type="button"
              onClick={() => {
                setForgotMode(true);
                setForgotEmail(email);
              }}
              className="text-xs font-medium text-[#125256] hover:underline cursor-pointer"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              required
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-11 pl-3.5 pr-11 rounded-lg border border-[#cfd8d8] bg-white text-sm text-[#111827] placeholder-[#9ca3af] focus:outline-none focus:border-[#122528] focus:ring-2 focus:ring-[#122528]/15"
            />
            <button
              type="button"
              aria-label={show ? "Hide password" : "Show password"}
              onClick={() => setShow((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7280] hover:text-[#111827] p-1 cursor-pointer"
            >
              {show ? <FaEye className="w-4 h-4" /> : <FaEyeSlash className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full h-11 mt-1 rounded-lg bg-[#1e351e] hover:bg-[#162816] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>

      <p className="text-sm text-[#4b5563] text-center mt-6">
        New to OneCart?{" "}
        <Link
          to="/signup"
          state={location.state}
          className="font-semibold text-[#125256] hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}

export default Login;
