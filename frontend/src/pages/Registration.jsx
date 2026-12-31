import React, { useContext, useState } from "react";
import google from "../assets/google.png";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { authDataContext } from "../context/AuthContext";
import axios from "axios";
import { signInWithPopup } from "firebase/auth";
import { auth, provider, isFirebaseConfigured, getGoogleAuthErrorMessage } from "../../utils/firebase";
import { userDataContext } from "../context/UserContext";
import AuthLayout from "../component/AuthLayout";

function Registration() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const navigate = useNavigate();
  const location = useLocation();
  const { serverUrl } = useContext(authDataContext);
  const { getCurrentUser } = useContext(userDataContext);

  const redirectTo = location.state?.from || "/";
  const redirectReason = location.state?.reason || "";

  const handleSignup = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setErrorMsg("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setErrorMsg("Password must be at least 8 characters long.");
      return;
    }

    try {
      setLoading(true);
      await axios.post(
        `${serverUrl}/api/auth/registration`,
        { name: trimmedName, email: trimmedEmail, password },
        { withCredentials: true }
      );
      await getCurrentUser();
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setErrorMsg(
        error.response?.data?.message ||
          "Could not create account. Please review your details and try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const googleSignup = async () => {
    setErrorMsg("");
    if (!isFirebaseConfigured) {
      setErrorMsg("Google Sign-Up is missing Firebase configuration. Please check frontend environment variables.");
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

  return (
    <AuthLayout
      title="Create your OneCart account"
      subtitle="Save your cart, track orders, and check out faster."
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
        onClick={googleSignup}
        disabled={loading}
        className="w-full h-11 rounded-lg border border-[#cfd8d8] bg-white hover:bg-[#f6f9f9] disabled:opacity-60 text-[#111827] text-sm font-medium flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
      >
        <img src={google} alt="" className="w-5 h-5 object-contain" />
        Sign up with Google
      </button>

      <div className="flex items-center gap-3 my-5">
        <div className="flex-1 h-px bg-[#e2e8e8]" />
        <span className="text-xs font-medium text-[#6b7280] uppercase tracking-wider">
          or
        </span>
        <div className="flex-1 h-px bg-[#e2e8e8]" />
      </div>

      <form onSubmit={handleSignup} className="space-y-4">
        <div>
          <label
            htmlFor="signup-name"
            className="block text-sm font-medium text-[#1f2937] mb-1.5"
          >
            Full name
          </label>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            required
            placeholder="Your full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full h-11 px-3.5 rounded-lg border border-[#cfd8d8] bg-white text-sm text-[#111827] placeholder-[#9ca3af] focus:outline-none focus:border-[#122528] focus:ring-2 focus:ring-[#122528]/15"
          />
        </div>

        <div>
          <label
            htmlFor="signup-email"
            className="block text-sm font-medium text-[#1f2937] mb-1.5"
          >
            Email address
          </label>
          <input
            id="signup-email"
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
          <label
            htmlFor="signup-password"
            className="block text-sm font-medium text-[#1f2937] mb-1.5"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="signup-password"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="At least 8 characters"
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
          <p className="text-xs text-[#6b7280] mt-1">
            Use at least 8 characters.
          </p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full h-11 mt-1 rounded-lg bg-[#1e351e] hover:bg-[#162816] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          {loading ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p className="text-sm text-[#4b5563] text-center mt-6">
        Already have an account?{" "}
        <Link
          to="/login"
          state={location.state}
          className="font-semibold text-[#125256] hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}

export default Registration;
