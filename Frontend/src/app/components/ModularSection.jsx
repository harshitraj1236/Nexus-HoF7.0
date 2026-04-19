import React from 'react'
import { motion } from 'framer-motion'
import { Blocks, ArrowRight } from 'lucide-react'

export function ModularSection() {
  return (
    <section className="py-24 bg-white border-t border-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="bg-slate-900 rounded-3xl overflow-hidden shadow-2xl flex flex-col md:flex-row">
          
          {/* Left Content */}
          <div className="flex-1 p-12 lg:p-16 flex flex-col justify-center">
            <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center mb-6 border border-blue-500/30">
              <Blocks className="w-6 h-6 text-blue-400" />
            </div>

            <h2 className="text-3xl font-bold text-white mb-4">
              Modular Design{" "}
              <span className="text-slate-400 font-medium text-2xl">
                (Easy to Change)
              </span>
            </h2>

            <p className="text-slate-300 text-lg leading-relaxed mb-8">
              This system is built like a set of blocks. If you want to change it later—for example,
              by adding a specific way to handle disagreements or changing how people verify their identity—you can do so without breaking the core way the money moves.
            </p>

            <div>
              <button className="bg-white text-slate-900 px-6 py-3 rounded-full font-semibold hover:bg-slate-100 transition-colors inline-flex items-center gap-2">
                Explore the Tech <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right Blocks */}
          <div className="flex-1 bg-slate-800 relative min-h-[300px] flex items-center justify-center p-8">
            <div className="grid grid-cols-2 gap-4 w-full max-w-sm">
              
              <motion.div
                initial={{ opacity: 0.8 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4 }}
                className="bg-indigo-500/20 border border-indigo-500/30 rounded-xl p-6 flex flex-col items-center justify-center text-center"
              >
                <span className="text-indigo-400 font-semibold mb-1">Module A</span>
                <span className="text-xs text-indigo-300/70">Core Engine</span>
              </motion.div>

              <motion.div
                initial={{ opacity: 0.8 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: 0.1 }}
                className="bg-blue-500/20 border border-blue-500/30 rounded-xl p-6 flex flex-col items-center justify-center text-center"
              >
                <span className="text-blue-400 font-semibold mb-1">Module B</span>
                <span className="text-xs text-blue-300/70">Escrow</span>
              </motion.div>

              <motion.div
                initial={{ opacity: 0.8 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: 0.2 }}
                className="bg-purple-500/20 border border-purple-500/30 rounded-xl p-6 flex flex-col items-center justify-center text-center"
              >
                <span className="text-purple-400 font-semibold mb-1">Module C</span>
                <span className="text-xs text-purple-300/70">Identity</span>
              </motion.div>

              <motion.div
                initial={{ opacity: 0.8 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: 0.3 }}
                className="bg-emerald-500/20 border border-emerald-500/30 rounded-xl p-6 flex flex-col items-center justify-center text-center border-dashed"
              >
                <span className="text-emerald-400 font-semibold mb-1">New Module</span>
                <span className="text-xs text-emerald-300/70">+ Plug in</span>
              </motion.div>

            </div>
          </div>

        </div>
      </div>
    </section>
  )
}