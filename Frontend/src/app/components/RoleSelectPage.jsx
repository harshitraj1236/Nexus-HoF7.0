import React from "react";
import { motion } from "framer-motion";
import { Briefcase, User } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

export default function RoleSelectPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const message = location.state?.message;

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0B0F19] via-[#0F172A] to-black text-white flex items-center justify-center px-6">

      {/* Glow */}
      <div className="absolute top-0 left-0 w-[400px] h-[400px] bg-indigo-500/20 blur-[120px]" />
      <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-purple-500/20 blur-[120px]" />

      <div className="relative z-10 text-center">

        {/* Heading */}
        <h1 className="text-4xl md:text-5xl font-extrabold mb-4">
          Join Nexus
        </h1>
        <p className="text-gray-400 mb-12">
          Choose how you want to use the platform
        </p>

        {message ? (
          <div className="max-w-2xl mx-auto mb-8 rounded-xl border border-indigo-500/20 bg-indigo-500/10 px-5 py-4 text-sm text-indigo-200">
            {message}
          </div>
        ) : null}

        {/* Cards */}
        <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">

          {/* CLIENT CARD */}
          <motion.div
            whileHover={{ scale: 1.05 }}
            onClick={() => navigate("/client-signup")}
            className="cursor-pointer bg-white/5 backdrop-blur-xl border border-white/10 p-8 rounded-2xl shadow-xl hover:border-indigo-500 transition"
          >
            <div className="w-16 h-16 mx-auto mb-6 bg-indigo-600/20 rounded-xl flex items-center justify-center">
              <Briefcase className="w-8 h-8 text-indigo-400" />
            </div>

            <h2 className="text-2xl font-bold mb-2">
              I’m a Client
            </h2>

            <p className="text-gray-400">
              Post jobs, hire freelancers, and manage projects securely.
            </p>
          </motion.div>

          {/* FREELANCER CARD */}
          <motion.div
            whileHover={{ scale: 1.05 }}
            onClick={() => navigate("/signup-freelancer")}
            className="cursor-pointer bg-white/5 backdrop-blur-xl border border-white/10 p-8 rounded-2xl shadow-xl hover:border-purple-500 transition"
          >
            <div className="w-16 h-16 mx-auto mb-6 bg-purple-600/20 rounded-xl flex items-center justify-center">
              <User className="w-8 h-8 text-purple-400" />
            </div>

            <h2 className="text-2xl font-bold mb-2">
              I’m a Freelancer
            </h2>

            <p className="text-gray-400">
              Find work, get paid instantly, and grow your reputation.
            </p>
          </motion.div>

        </div>
      </div>
    </div>
  );
}
