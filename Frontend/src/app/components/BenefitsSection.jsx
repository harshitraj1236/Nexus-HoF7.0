import React from 'react'
import { motion } from 'framer-motion'
import { Banknote, Zap, Globe } from 'lucide-react'

const benefits = [
  {
    title: "Fair Pay (1% Fee)",
    description:
      "Because there is no big corporation in the middle, the platform only needs a tiny fee to keep the lights on. You keep almost everything you earn.",
    icon: Banknote,
    stat: "1%",
  },
  {
    title: "Instant Access",
    description:
      "No more 14-day waiting periods to withdraw money. Once a client clicks approve, the money is instantly yours.",
    icon: Zap,
    stat: "0s",
  },
  {
    title: "Global Reach",
    description:
      "Whether the client is in New York and the freelancer is in Mumbai, it works exactly the same way. No extra international fees.",
    icon: Globe,
    stat: "100%",
  },
]

export function BenefitsSection() {
  return (
    <section id="benefits" className="py-24 bg-gradient-to-br from-indigo-600 via-purple-600 text-white relative overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-white rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-full h-1/2 bg-gradient-to-t from-black/20 to-transparent" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl mb-4">
            Why This is Better
          </h2>
          <p className="text-xl text-indigo-200">
            Nexus removes the overhead so both clients and freelancers win.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {benefits.map((benefit, index) => {
            const Icon = benefit.icon
            return (
              <motion.div
                key={benefit.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="bg-white/10 backdrop-blur-sm border border-white/20 p-8 rounded-2xl hover:bg-white/15 transition-colors"
              >
                <div className="flex justify-between items-start mb-6">
                  <div className="w-12 h-12 rounded-lg bg-white/20 flex items-center justify-center">
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <span className="text-4xl font-black text-white/30">
                    {benefit.stat}
                  </span>
                </div>

                <h3 className="text-2xl font-bold mb-3">
                  {benefit.title}
                </h3>

                <p className="text-indigo-100 leading-relaxed">
                  {benefit.description}
                </p>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}