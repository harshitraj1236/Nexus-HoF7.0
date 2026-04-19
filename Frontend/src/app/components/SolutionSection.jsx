import React from 'react'
import { motion } from 'framer-motion'
import { Lock, LayoutDashboard, CheckCircle2 } from 'lucide-react'

export function SolutionSection() {
  return (
    <section id="solutions" className="py-24 bg-slate-900 text-white overflow-hidden">
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-20">
          <h2 className="text-base text-indigo-400 font-semibold tracking-wide uppercase">
            The Solution
          </h2>

          <p className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            How Nexus Works
          </p>

          <p className="mt-4 max-w-2xl text-xl text-slate-400 mx-auto">
            We solve these problems by focusing on two main pillars.
          </p>
        </div>

        {/* Feature 1 */}
        <div className="flex flex-col lg:flex-row items-center gap-16 mb-32">

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.6 }}
            className="flex-1"
          >
            <div className="w-12 h-12 rounded-xl bg-indigo-500/20 flex items-center justify-center mb-6 border border-indigo-500/30">
              <Lock className="w-6 h-6 text-indigo-400" />
            </div>

            <h3 className="text-3xl font-bold mb-6">
              The Secure "Locked Box" <br />
              <span className="text-slate-400 font-medium text-2xl">
                (Digital Escrow)
              </span>
            </h3>

            <div className="space-y-6 text-slate-300 text-lg leading-relaxed">
              <p>
                Instead of the client holding the money or the freelancer asking for a deposit, the budget is placed into a Digital Locked Box the moment the job starts.
              </p>

              <ul className="space-y-4">
                <li className="flex gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
                  <span>The freelancer can see the money is there, eliminating wasted time.</span>
                </li>

                <li className="flex gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
                  <span>The client knows funds won't be released until they approve the final result.</span>
                </li>
              </ul>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0.9 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.6 }}
            className="flex-1 w-full"
          >
            <div className="relative rounded-2xl overflow-hidden border border-slate-700 aspect-[4/3]">
              <div className="absolute inset-0 bg-indigo-500/10 mix-blend-overlay z-10" />

              <img
                src="https://images.unsplash.com/photo-1614064746579-4918e0ef6e9c?auto=format&fit=crop&q=80&w=1000"
                alt="Digital Escrow Lock"
                className="w-full h-full object-cover"
              />
            </div>
          </motion.div>
        </div>

        {/* Feature 2 */}
        <div className="flex flex-col lg:flex-row-reverse items-center gap-16">

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.6 }}
            className="flex-1"
          >
            <div className="w-12 h-12 rounded-xl bg-purple-500/20 flex items-center justify-center mb-6 border border-purple-500/30">
              <LayoutDashboard className="w-6 h-6 text-purple-400" />
            </div>

            <h3 className="text-3xl font-bold mb-6">
              The Integrated Task Board
            </h3>

            <div className="space-y-6 text-slate-300 text-lg leading-relaxed">
              <p>
                The project is managed on a simple, shared visual board. Jobs are broken down into Milestones like "First Draft" or "Final Revision."
              </p>

              <ul className="space-y-4">
                <li className="flex gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
                  <span>When a freelancer finishes a task, they move it to the "Review" column.</span>
                </li>

                <li className="flex gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
                  <span>As soon as the client clicks "Approve," the Digital Locked Box opens automatically and sends payment instantly.</span>
                </li>
              </ul>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0.9 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.6 }}
            className="flex-1 w-full"
          >
            <div className="relative rounded-2xl overflow-hidden border border-slate-700 aspect-[4/3]">
              <div className="absolute inset-0 bg-purple-500/10 mix-blend-overlay z-10" />

              <img
                src="https://images.unsplash.com/photo-1676276374803-36e48196d5ac?auto=format&fit=crop&q=80&w=1000"
                alt="Kanban Task Board"
                className="w-full h-full object-cover"
              />
            </div>
          </motion.div>

        </div>

      </div>
    </section>
  )
}