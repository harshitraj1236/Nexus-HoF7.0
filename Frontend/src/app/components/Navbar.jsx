import React from 'react'
import { Menu, X, User } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from "react-router-dom";
import { clearStoredAuth } from "../lib/api";

export function Navbar({ isLoggedIn, setIsLoggedIn, user }) {
  const [isOpen, setIsOpen] = React.useState(false)
  const [isProfileOpen, setIsProfileOpen] = React.useState(false)
  const profileDropdownRef = React.useRef(null)
  const navigate = useNavigate();

  React.useEffect(() => {
    function handlePointerDown(event) {
      if (!profileDropdownRef.current?.contains(event.target)) {
        setIsProfileOpen(false)
      }
    }

    document.addEventListener("mousedown", handlePointerDown)

    return () => {
      document.removeEventListener("mousedown", handlePointerDown)
    }
  }, [])

  function handleLogout() {
    clearStoredAuth()
    setIsLoggedIn(false)
    setIsProfileOpen(false)
    navigate("/")
  }

  function formatWalletAddress(walletAddress = "") {
    if (!walletAddress) {
      return "Wallet not connected"
    }

    return `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`
  }

  return (
    <nav className="fixed w-full z-50 bg-[#0B0F19]/80 backdrop-blur-md border-b border-gray-800">
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="flex justify-between items-center h-16">
          
          {/* Logo */}
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-2"
          >
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
              <div className="w-3 h-3 bg-white rounded-full" />
            </div>
            <span className="font-bold text-xl tracking-tight text-white">
              Nexus
            </span>
          </button>

          {/* Desktop Menu */}
          <div className="hidden md:flex items-center space-x-8">

            <a href="#problems" className="text-gray-400 hover:text-indigo-400 text-sm">
              The Problem
            </a>

            <a href="#solutions" className="text-gray-400 hover:text-indigo-400 text-sm">
              How it Works
            </a>

            <a href="#benefits" className="text-gray-400 hover:text-indigo-400 text-sm">
              Benefits
            </a>

            {/* AUTH */}
            {!isLoggedIn ? (
              <>
                {/* Sign In */}
                <button
                  onClick={() => navigate("/signin")}
                  className="text-gray-300 hover:text-white text-sm"
                >
                  Sign In
                </button>

                {/* ✅ FIXED SIGN UP */}
                <button
                  onClick={() => navigate("/choose-role")}
                  className="bg-indigo-600 text-white px-5 py-2 rounded-full text-sm hover:bg-indigo-500 transition shadow-lg shadow-indigo-500/20"
                >
                  Sign Up
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => navigate("/find-work")}
                  className="text-gray-300 hover:text-white text-sm"
                >
                  Jobs
                </button>

                <button
                  onClick={() => navigate("/dashboard")}
                  className="text-gray-300 hover:text-white text-sm"
                >
                  Dashboard
                </button>

                <div className="relative" ref={profileDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setIsProfileOpen((currentValue) => !currentValue)}
                    className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center"
                  >
                    <User className="w-5 h-5 text-white" />
                  </button>

                  <AnimatePresence>
                    {isProfileOpen ? (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 8 }}
                        className="absolute right-0 top-14 w-72 rounded-2xl border border-white/10 bg-[#111827]/95 backdrop-blur-xl shadow-2xl shadow-black/30 p-4"
                      >
                        <div className="flex items-center gap-3 mb-4">
                          <div className="w-11 h-11 rounded-full bg-indigo-600 flex items-center justify-center">
                            <User className="w-5 h-5 text-white" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-white truncate">
                              {user?.username || "User"}
                            </div>
                            <div className="text-xs text-gray-400">
                              {user?.role || "Member"}
                            </div>
                          </div>
                        </div>

                        <div className="space-y-3 text-sm">
                          <div>
                            <div className="text-xs uppercase tracking-[0.18em] text-gray-500 mb-1">
                              Full Name
                            </div>
                            <div className="text-gray-200">
                              {user?.fullName || "Not added yet"}
                            </div>
                          </div>

                          <div>
                            <div className="text-xs uppercase tracking-[0.18em] text-gray-500 mb-1">
                              Wallet
                            </div>
                            <div className="text-gray-200">
                              {formatWalletAddress(user?.walletAddress)}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>

                <button
                  onClick={handleLogout}
                  className="text-sm text-gray-400 hover:text-white"
                >
                  Logout
                </button>
              </>
            )}

          </div>

          {/* Mobile Toggle */}
          <div className="md:hidden">
            <button onClick={() => setIsOpen(!isOpen)} className="text-gray-300">
              {isOpen ? <X /> : <Menu />}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="md:hidden bg-[#0B0F19] border-b border-gray-800"
          >
            <div className="px-4 pt-2 pb-4 space-y-2">
              
              <a href="#problems" className="block px-3 py-2 text-gray-300">
                The Problem
              </a>

              <a href="#solutions" className="block px-3 py-2 text-gray-300">
                How it Works
              </a>

              <a href="#benefits" className="block px-3 py-2 text-gray-300">
                Benefits
              </a>

              {!isLoggedIn ? (
                <>
                  {/* Sign In */}
                  <button
                    onClick={() => navigate("/signin")}
                    className="w-full text-left px-3 py-2 text-gray-300"
                  >
                    Sign In
                  </button>

                  {/* ✅ FIXED MOBILE SIGN UP */}
                  <button
                    onClick={() => navigate("/choose-role")}
                    className="w-full bg-indigo-600 text-white px-4 py-2 rounded-lg"
                  >
                    Sign Up
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => navigate("/find-work")}
                    className="w-full text-left px-3 py-2 text-gray-300"
                  >
                    Jobs
                  </button>

                  <button
                    onClick={() => navigate("/dashboard")}
                    className="w-full text-left px-3 py-2 text-gray-300"
                  >
                    Dashboard
                  </button>

                  <div className="flex items-center gap-3 px-3 py-2">
                    <User />
                    <span>{user?.username || "User"}</span>
                  </div>

                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-3 py-2 text-gray-400"
                  >
                    Logout
                  </button>
                </>
              )}

            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </nav>
  )
}
