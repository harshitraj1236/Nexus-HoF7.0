import React, { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Briefcase, User } from "lucide-react"
import SpiralParticles from "./SpiralParticles"
import {
  apiRequest,
  saveStoredAuth,
} from "../lib/api"
import {
  connectWallet,
  signWalletMessage,
} from "../lib/wallet"


const walletButtonStyles = {
  METAMASK:
    "bg-orange-500/10 border-orange-400/30 text-orange-300 hover:bg-orange-500/20",
  PHANTOM:
    "bg-purple-500/10 border-purple-400/30 text-purple-300 hover:bg-purple-500/20",
}

function formatWalletAddress(walletAddress = "") {
  if (!walletAddress) {
    return ""
  }

  return `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`
}

function normalizeSkills(skillsValue) {
  return skillsValue
    .split(",")
    .map((skill) => skill.trim())
    .filter(Boolean)
}

export default function FreelancerSignup({ setAuthSession }) {
  const navigate = useNavigate()
  const [formValues, setFormValues] = useState({
    username: "",
    skills: "",
  })
  const [walletSession, setWalletSession] = useState(null)
  const [isConnecting, setIsConnecting] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")
  const [successMessage, setSuccessMessage] = useState("")

  function handleChange(event) {
    const { name, value } = event.target

    setFormValues((currentValues) => ({
      ...currentValues,
      [name]: value,
    }))
  }

  async function handleConnect(walletType) {
    try {
      setIsConnecting(true)
      setErrorMessage("")
      setSuccessMessage("")
      setWalletSession(null)

      const nextWalletSession = await connectWallet(walletType)
      setWalletSession(nextWalletSession)
      setSuccessMessage(
        `Wallet connected: ${formatWalletAddress(nextWalletSession.walletAddress)}`,
      )
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsConnecting(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (!formValues.username.trim()) {
      setErrorMessage("Username is required")
      return
    }

    if (!walletSession) {
      setErrorMessage("Connect MetaMask or Phantom first")
      return
    }

    try {
      setIsSubmitting(true)
      setErrorMessage("")
      setSuccessMessage("")

      const nonceResponse = await apiRequest("/api/users/auth/nonce", {
        method: "POST",
        body: {
          walletAddress: walletSession.walletAddress,
        },
      })

      const signature = await signWalletMessage(
        walletSession.provider,
        walletSession.walletAddress,
        nonceResponse.nonce,
      )

      const verifyResponse = await apiRequest("/api/users/auth/verify", {
        method: "POST",
        body: {
          walletAddress: walletSession.walletAddress,
          signature,
          username: formValues.username.trim(),
          role: "FREELANCER",
          walletProvider: walletSession.walletType,
        },
      })

      const syncResponse = await apiRequest("/api/users/sync-registration", {
        method: "PATCH",
        token: verifyResponse.accessToken,
        body: {
          username: formValues.username.trim(),
          role: "FREELANCER",
          walletProvider: walletSession.walletType,
          skills: normalizeSkills(formValues.skills),
        },
      })

      const nextSession = {
        accessToken: verifyResponse.accessToken,
        user: syncResponse.user,
      }

      saveStoredAuth(nextSession)
      setAuthSession(nextSession)
      setSuccessMessage("Wallet connected and freelancer profile created")
      navigate("/")
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="min-h-screen bg-[#0B0F19] flex items-center justify-center px-6">
      <div className="w-full max-w-7xl grid lg:grid-cols-2 gap-12 items-center">
        <div className="flex justify-center items-center">
          <SpiralParticles />
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-8 shadow-2xl"
        >
          <h2 className="text-3xl font-bold text-white mb-6">
            Join as Freelancer
          </h2>

          <div className="mb-4">
            <label className="text-gray-400 text-sm flex items-center gap-2 mb-1">
              <User size={16} /> Username
            </label>
            <input
              name="username"
              type="text"
              value={formValues.username}
              onChange={handleChange}
              placeholder="mateo_builder"
              className="w-full px-4 py-3 rounded-lg bg-[#0B0F19] border border-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="mb-6">
            <label className="text-gray-400 text-sm flex items-center gap-2 mb-1">
              <Briefcase size={16} /> Skills
            </label>
            <input
              name="skills"
              type="text"
              value={formValues.skills}
              onChange={handleChange}
              placeholder="Solidity, Next.js, Product Design"
              className="w-full px-4 py-3 rounded-lg bg-[#0B0F19] border border-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center gap-3 my-6">
            <div className="flex-1 h-px bg-gray-700"></div>
            <span className="text-gray-500 text-sm">Connect Wallet</span>
            <div className="flex-1 h-px bg-gray-700"></div>
          </div>

          <div className="space-y-3">
            {["METAMASK", "PHANTOM"].map((walletType) => (
              <button
                key={walletType}
                type="button"
                onClick={() => handleConnect(walletType)}
                disabled={isConnecting || isSubmitting}
                className={`w-full flex items-center justify-center gap-3 px-4 py-3 rounded-lg border transition disabled:opacity-60 ${walletButtonStyles[walletType]}`}
              >
                {walletSession?.walletType === walletType
                  ? walletType === "METAMASK"
                    ? "🦊 MetaMask Connected"
                    : "👻 Phantom Connected"
                  : walletType === "METAMASK"
                    ? "🦊 Connect MetaMask"
                    : "👻 Connect Phantom"}
              </button>
            ))}
          </div>

          {walletSession ? (
            <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
              Connected wallet: {formatWalletAddress(walletSession.walletAddress)}
            </div>
          ) : null}

          {errorMessage ? (
            <p className="mt-4 text-sm text-red-400">{errorMessage}</p>
          ) : null}

          {successMessage ? (
            <p className="mt-4 text-sm text-emerald-400">{successMessage}</p>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-6 w-full py-3 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-semibold text-lg shadow-lg shadow-indigo-500/30 hover:scale-[1.02] transition disabled:opacity-70"
          >
            {isSubmitting ? "Creating account..." : "Continue"}
          </button>

          <button
            type="button"
            onClick={() => navigate("/signin")}
            className="mt-3 w-full py-3 rounded-lg border border-white/10 text-gray-300 font-semibold text-lg hover:bg-white/5 transition"
          >
            Already Registered? Sign In
          </button>
        </form>
      </div>
    </section>
  )
}
