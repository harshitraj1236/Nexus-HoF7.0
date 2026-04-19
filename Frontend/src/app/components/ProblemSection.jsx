import React from 'react'
import { motion } from 'framer-motion'
import { ShieldAlert, Scissors, Globe } from 'lucide-react'

const problems = [
  {
    id: 1,
    title: "The Trust Gap",
    description:
      "Freelancers are afraid of doing work and not getting paid. Clients are afraid of paying and not getting the work.",
    icon: ShieldAlert,
    color: "text-rose-500",
    bgColor: "bg-rose-50",
  },
  {
    id: 2,
    title: 'The "Middleman Tax"',
    description:
      "Large websites often take 10% to 20% of a freelancer's pay just for hosting the job. That's your hard-earned money.",
    icon: Scissors,
    color: "text-amber-500",
    bgColor: "bg-amber-50",
  },
  {
    id: 3,
    title: "Banking Borders",
    description:
      "Sending money globally is slow, takes days to clear, and involves hidden fees that eat into the project budget.",
    icon: Globe,
    color: "text-indigo-500",
    bgColor: "bg-indigo-50",
  },
]

export function ProblemSection() {
  return (
    <section id="problems" className="py-24 bg-[#0B0F19]">
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Heading */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-base text-indigo-600 font-semibold tracking-wide uppercase">
            The Core Problem
          </h2>

          <p className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Freelancing shouldn't be a compromise.
          </p>

          <p className="mt-4 max-w-2xl text-xl text-slate-500 mx-auto">
            In the current world of independent work, three major hurdles stand between you and a successful partnership.
          </p>
        </div>

        {/* Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {problems.map((item, index) => {
            const Icon = item.icon
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-100px" }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="relative p-8 bg-[#111827] rounded-2xl border border-slate-100 hover:shadow-lg transition-shadow"
              >
                <div className={`w-14 h-14 rounded-xl ${item.bgColor} flex items-center justify-center mb-6`}>
                  <Icon className={`w-7 h-7 ${item.color}`} />
                </div>

                <h3 className="text-xl font-bold text-white mb-3">
                  {item.title}
                </h3>

                <p className="text-slate-400 leading-relaxed">
                  {item.description}
                </p>
              </motion.div>
            )
          })}
        </div>

      </div>
    </section>
  )
}