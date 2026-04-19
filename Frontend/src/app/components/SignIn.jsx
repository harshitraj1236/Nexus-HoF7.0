import React, { useState } from "react"
import { useNavigate } from "react-router-dom"
import SpiralParticles from "./SpiralParticles"
import { apiRequest, clearStoredAuth, saveStoredAuth } from "../lib/api"
import { connectWallet, signWalletMessage } from "../lib/wallet"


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

export default function SignIn({ setAuthSession }) {
  const navigate = useNavigate()
  const [walletSession, setWalletSession] = useState(null)
  const [isConnecting, setIsConnecting] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")

  async function handleConnect(walletType) {
    try {
      setIsConnecting(true)
      setErrorMessage("")
      setWalletSession(null)
      const nextWalletSession = await connectWallet(walletType)
      setWalletSession(nextWalletSession)
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsConnecting(false)
    }
  }

  async function handleSignIn() {
    if (!walletSession) {
      setErrorMessage("Connect MetaMask or Phantom first")
      return
    }

    try {
      setIsSubmitting(true)
      setErrorMessage("")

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
          walletProvider: walletSession.walletType,
        },
      })

      if (!verifyResponse.user?.role || !verifyResponse.user?.isVerified) {
        clearStoredAuth()
        setAuthSession(null)
        navigate("/choose-role", {
          state: {
            message:
              "This wallet has not completed signup yet. Choose a role to finish creating the profile saved in the user model.",
          },
        })
        return
      }

      const nextSession = {
        accessToken: verifyResponse.accessToken,
        user: verifyResponse.user,
      }

      saveStoredAuth(nextSession)
      setAuthSession(nextSession)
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

        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-8 shadow-2xl">
          <h2 className="text-3xl font-bold text-white mb-3">Sign In</h2>
          <p className="text-gray-400 mb-6">
            Connect your wallet and sign the nonce to log back into Nexus.
          </p>
          <p className="text-gray-500 text-sm mb-6">
            First-time wallets should use Sign Up so role-specific profile data
            gets saved correctly.
          </p>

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

          <button
            type="button"
            onClick={handleSignIn}
            disabled={isSubmitting}
            className="mt-6 w-full py-3 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-semibold text-lg shadow-lg shadow-indigo-500/30 hover:scale-[1.02] transition disabled:opacity-70"
          >
            {isSubmitting ? "Signing in..." : "Continue"}
          </button>

          <button
            type="button"
            onClick={() => navigate("/choose-role")}
            className="mt-3 w-full py-3 rounded-lg border border-white/10 text-gray-300 font-semibold text-lg hover:bg-white/5 transition"
          >
            New Wallet? Sign Up
          </button>
        </div>
      </div>
    </section>
  )
}
