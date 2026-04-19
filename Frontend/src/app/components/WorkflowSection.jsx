import React from 'react'
import { motion } from 'framer-motion'
import { FileEdit, Users, Briefcase, Wallet } from 'lucide-react'

const steps = [
  {
    title: "Post",
    description:
      "A client posts a job with a set budget, describing exactly what they need.",
    icon: FileEdit,
  },
  {
    title: "Hire",
    description:
      "A freelancer is chosen, and the client 'locks' the budget into the project agreement.",
    icon: Users,
  },
  {
    title: "Work",
    description:
      "The freelancer updates the task board as they progress through milestones.",
    icon: Briefcase,
  },
  {
    title: "Pay",
    description:
      "Client approves the work. The system sends payment to the freelancer immediately.",
    icon: Wallet,
  },
]

export function WorkflowSection() {
  return (
    <section className="py-24 bg-[#0B0F19] relative">
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-20">
          <h2 className="text-base text-indigo-400 font-semibold uppercase tracking-wide">
            The Workflow
          </h2>

          <p className="mt-2 text-4xl font-bold text-white sm:text-4xl">
            Four simple steps to success.
          </p>
        </div>

        <div className="relative max-w-4xl mx-auto">
          
          {/* Connector Line */}
          <div className="hidden md:block absolute top-1/2 left-0 w-full h-1 bg-gray-800 -translate-y-1/2" />

          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {steps.map((step, index) => {
              const Icon = step.icon
              return (
                <motion.div
                  key={step.title}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-50px" }}
                  transition={{ duration: 0.5, delay: index * 0.15 }}
                  className="relative z-10 flex flex-col items-center text-center"
                >
                  <div className="w-16 h-16 rounded-full bg-indigo-500/10 border-4 border-indigo-500/20 flex items-center justify-center mb-6 shadow-sm">
                    <Icon className="w-7 h-7 text-indigo-400" />
                  </div>

                  <h3 className="text-xl font-bold text-white mb-2">
                    {index + 1}. {step.title}
                  </h3>

                  <p className="text-slate-500 text-sm leading-relaxed">
                    {step.description}
                  </p>
                </motion.div>
              )
            })}
          </div>

        </div>
      </div>
    </section>
  )
}