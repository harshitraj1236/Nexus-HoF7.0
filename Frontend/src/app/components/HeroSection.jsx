import React, { useState } from 'react'
import Typewriter from 'typewriter-effect'
import { ShieldCheck } from 'lucide-react'
import { useNavigate } from "react-router-dom";
import ethImg from "./assets/eth.png";
export function HeroSection({ isLoggedIn }) {
  const [glow, setGlow] = useState(false)
  const navigate = useNavigate()

  return (
    <section className="relative pt-32 pb-20 lg:pt-48 lg:pb-32 overflow-hidden bg-[#0B0F19]">

      {/* Background */}
      <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-indigo-500/20 blur-[140px]" />
      <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-purple-500/20 blur-[140px]" />

      <div className="max-w-7xl mx-auto px-4 relative z-10">
        <div className="flex flex-col lg:flex-row items-center gap-12">

          {/* LEFT */}
          <div className="flex-1 text-center lg:text-left">

            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-sm mb-6">
              <ShieldCheck className="w-4 h-4" />
              A new era of secure freelancing
            </div>

            {/* ✅ FULL HEADING WITH GLOW */}
            <h1
              className={`text-5xl lg:text-7xl font-extrabold leading-[1.1] mb-6 text-gray-100 transition-all duration-500 ${
                glow ? 'drop-shadow-[0_0_25px_rgba(99,102,241,0.9)]' : ''
              }`}
            >
              <Typewriter
                onInit={(typewriter) => {
                  typewriter
                    .typeString(`Freelancing,\n Without the <span class="text-blue-500">Friction.</span>`)
                    .callFunction(() => setGlow(true)) // trigger glow for everything
                    .start()
                }}
                options={{ delay: 18 }}
              />
            </h1>

            {/* ✅ FULL PARAGRAPH WITH SAME GLOW */}
            <div
              className={`text-lg lg:text-xl mb-8 max-w-2xl leading-relaxed text-gray-400 transition-all duration-500 ${
                glow ? 'drop-shadow-[0_0_15px_rgba(99,102,241,0.6)]' : ''
              }`}
            >
              <Typewriter
                onInit={(typewriter) => {
                  typewriter
                    .pauseFor(600)
                    .typeString(
                      "Nexus solves the trust gap, cuts out the middleman tax, and erases banking borders. Start getting paid fairly, instantly, and globally."
                    )
                    .start()
                }}
                options={{ delay: 12 }}
              />
            </div>

            {/* Buttons */}
            <div className="flex gap-4 flex-wrap justify-center lg:justify-start">
              <button
                onClick={() => navigate(isLoggedIn ? "/post-job" : "/choose-role")}
                className="px-8 py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full font-semibold text-lg shadow-lg shadow-indigo-500/30 transition"
              >
                Post a Job →
              </button>

              <button
                onClick={() => navigate("/find-work")}
                className="px-8 py-3.5 border border-gray-700 text-gray-300 rounded-full font-semibold text-lg hover:bg-[#111827] transition"
              >
                Find Work
              </button>
            </div>
          </div>

          {/* RIGHT */}
          <div className="flex-1 w-full max-w-lg">
            <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-gray-800 bg-[#111827]">
            <img src={ethImg} alt="Ethereum" className="w-full h-full object-contain mx-auto"/>
            </div>
          </div>

        </div>
      </div>
    </section>
  )
}
