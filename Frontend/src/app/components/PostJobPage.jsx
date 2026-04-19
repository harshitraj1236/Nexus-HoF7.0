import React, { useState } from "react"
import { motion } from "framer-motion"
import {
  Briefcase,
  DollarSign,
  FileText,
  Calendar,
  ShieldCheck,
  User,
  Plus,
  Trash2,
} from "lucide-react"
import { apiRequest, getStoredUser } from "../lib/api"
import {
  createOnChainJob,
  getDefaultReferralWallet,
  isEscrowContractConfigured,
} from "../lib/contracts"
import { getWalletProvider } from "../lib/wallet"

function convertEthToWei(ethValue) {
  const normalizedValue = String(ethValue ?? "").trim()

  if (!normalizedValue || !/^\d+(\.\d+)?$/.test(normalizedValue)) {
    return null
  }

  const [wholePart, fractionalPart = ""] = normalizedValue.split(".")
  const normalizedFraction = `${fractionalPart}000000000000000000`.slice(0, 18)

  return (
    BigInt(wholePart || "0") * 1000000000000000000n +
    BigInt(normalizedFraction || "0")
  ).toString()
}

function sumMilestoneBudget(milestones) {
  return milestones.reduce((sum, milestone) => {
    const weiValue = convertEthToWei(milestone.amount)
    return weiValue ? sum + BigInt(weiValue) : sum
  }, 0n)
}


export default function PostJobPage() {
  const currentUser = getStoredUser()
  const [formValues, setFormValues] = useState({
    title: "",
    description: "",
    deadline: "",
    arbiter: "",
    tags: "",
    referralWallet: "",
  })
  const [milestones, setMilestones] = useState([
    { title: "", amount: "" },
  ])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")
  const [successState, setSuccessState] = useState(null)

  function handleChange(event) {
    const { name, value } = event.target

    setFormValues((currentValues) => ({
      ...currentValues,
      [name]: value,
    }))
  }

  function handleMilestoneChange(index, field, value) {
    setMilestones((currentMilestones) =>
      currentMilestones.map((milestone, milestoneIndex) =>
        milestoneIndex === index
          ? {
              ...milestone,
              [field]: value,
            }
          : milestone,
      ),
    )
  }

  function handleAddMilestone() {
    setMilestones((currentMilestones) =>
      currentMilestones.length >= 4
        ? currentMilestones
        : [...currentMilestones, { title: "", amount: "" }],
    )
  }

  function handleRemoveMilestone(index) {
    setMilestones((currentMilestones) =>
      currentMilestones.length === 1
        ? currentMilestones
        : currentMilestones.filter((_, milestoneIndex) => milestoneIndex !== index),
    )
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (!formValues.arbiter.trim()) {
      setErrorMessage("Arbiter wallet address is required by the backend")
      return
    }

    const normalizedMilestones = milestones
      .map((milestone) => ({
        title: milestone.title.trim(),
        amount: milestone.amount.trim(),
        amountWei: convertEthToWei(milestone.amount),
      }))
      .filter((milestone) => milestone.title || milestone.amount)

    if (
      normalizedMilestones.length === 0 ||
      normalizedMilestones.some(
        (milestone) => !milestone.title || !milestone.amountWei,
      )
    ) {
      setErrorMessage("Add 1 to 4 milestones with title and valid ETH amount")
      return
    }

    try {
      setIsSubmitting(true)
      setErrorMessage("")
      setSuccessState(null)

      if (!isEscrowContractConfigured()) {
        throw new Error(
          "Contract address is not configured yet. Set VITE_NEXUS_ESCROW_ADDRESS before posting on-chain jobs.",
        )
      }

      const contractProvider = getWalletProvider(currentUser?.walletProvider)

      if (!contractProvider) {
        throw new Error(
          "Reconnect your wallet before posting a job so the contract transaction can be signed.",
        )
      }

      const totalBudgetWei = sumMilestoneBudget(milestones).toString()

      const metadataResponse = await apiRequest("/api/jobs/metadata", {
        method: "POST",
        body: {
          title: formValues.title.trim(),
          description: formValues.description.trim(),
          budget: totalBudgetWei,
          deadline: formValues.deadline,
          arbiter: formValues.arbiter.trim(),
          tags: formValues.tags
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean),
          referralWallet: formValues.referralWallet.trim() || undefined,
          milestones: normalizedMilestones.map(({ title, amountWei }, index) => ({
            index,
            title,
            amountWei,
          })),
        },
      })

      const onChainJob = await createOnChainJob({
        provider: contractProvider,
        title: formValues.title.trim(),
        metadataCid: metadataResponse.job.metadataCid,
        arbiter: formValues.arbiter.trim(),
        deadline: formValues.deadline,
        milestones: normalizedMilestones,
        referralWallet:
          formValues.referralWallet.trim() ||
          getDefaultReferralWallet(currentUser),
      })

      await apiRequest(
        `/api/jobs/metadata/${metadataResponse.job.metadataCid}/transaction`,
        {
          method: "PATCH",
          body: {
            transactionHash: onChainJob.transactionHash,
            jobId: onChainJob.jobId,
          },
        },
      )

      setSuccessState({
        ...metadataResponse.job,
        jobId: onChainJob.jobId,
        transactionHash: onChainJob.transactionHash,
      })
      setFormValues({
        title: "",
        description: "",
        deadline: "",
        arbiter: "",
        tags: "",
        referralWallet: "",
      })
      setMilestones([{ title: "", amount: "" }])
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0B0F19] via-[#0F172A] to-black text-white relative overflow-hidden">
      <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-indigo-500/20 blur-[140px]" />
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-purple-500/20 blur-[140px]" />

      <div className="max-w-7xl mx-auto px-6 py-20 relative z-10">
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          <div>
            <h1 className="text-5xl font-extrabold leading-tight mb-6">
              Post a Smart Contract Job
              <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">
                Secure • Transparent • Decentralized
              </span>
            </h1>

            <p className="text-gray-400 text-lg mb-8">
              This flow now stores metadata in the backend, pins the structured
              job payload to IPFS, then posts the escrowed job on-chain using
              your connected wallet.
            </p>

            <div className="space-y-3 text-gray-300">
              <p>🟢 Pending → Metadata prepared before contract confirmation</p>
              <p>🟢 Open → Freelancer can discover the job</p>
              <p>🟡 In Progress → Work ongoing</p>
              <p>🔵 In Review → Client verifies</p>
              <p>✅ Completed → Payment released</p>
            </div>

            <div className="mt-8 flex items-center gap-3 text-indigo-300">
              <ShieldCheck />
              Smart escrow, milestones, and dispute protection are wired together
            </div>

            {successState ? (
              <div className="mt-8 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-4 text-emerald-200">
                <p className="font-semibold mb-1">Job metadata created successfully.</p>
                <p>Metadata CID: {successState.metadataCid}</p>
                <p>Job ID: {successState.jobId}</p>
                <p>Transaction: {successState.transactionHash}</p>
                <p className="mt-2 text-sm text-emerald-300/90">
                  The backend record and on-chain escrow job are both linked now.
                </p>
              </div>
            ) : null}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/5 backdrop-blur-xl border border-white/10 p-8 rounded-2xl shadow-2xl"
          >
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="text-sm text-gray-300 mb-2 flex items-center gap-2">
                  <Briefcase size={16} /> Job Title
                </label>
                <input
                  name="title"
                  type="text"
                  value={formValues.title}
                  onChange={handleChange}
                  placeholder="Build Web3 Dashboard"
                  className="w-full px-4 py-3 rounded-lg bg-black/40 border border-gray-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 outline-none"
                />
              </div>

              <div>
                <label className="text-sm text-gray-300 mb-2 flex items-center gap-2">
                  <FileText size={16} /> Description
                </label>
                <textarea
                  name="description"
                  rows="4"
                  value={formValues.description}
                  onChange={handleChange}
                  placeholder="Describe the work, milestones, and expected delivery."
                  className="w-full px-4 py-3 rounded-lg bg-black/40 border border-gray-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 outline-none"
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm text-gray-300 flex items-center gap-2">
                    <DollarSign size={16} /> Milestones
                  </label>
                  <button
                    type="button"
                    onClick={handleAddMilestone}
                    disabled={milestones.length >= 4}
                    className="inline-flex items-center gap-2 rounded-lg border border-indigo-500/30 px-3 py-2 text-sm text-indigo-300 disabled:opacity-50"
                  >
                    <Plus size={14} />
                    Add Milestone
                  </button>
                </div>

                {milestones.map((milestone, index) => (
                  <div
                    key={`milestone-${index}`}
                    className="grid gap-3 md:grid-cols-[1.4fr_1fr_auto]"
                  >
                    <input
                      type="text"
                      value={milestone.title}
                      onChange={(event) =>
                        handleMilestoneChange(index, "title", event.target.value)
                      }
                      placeholder={`Milestone ${index + 1} title`}
                      className="w-full px-4 py-3 rounded-lg bg-black/40 border border-gray-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 outline-none"
                    />
                    <input
                      type="text"
                      value={milestone.amount}
                      onChange={(event) =>
                        handleMilestoneChange(index, "amount", event.target.value)
                      }
                      placeholder="0.15 ETH"
                      className="w-full px-4 py-3 rounded-lg bg-black/40 border border-gray-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveMilestone(index)}
                      disabled={milestones.length === 1}
                      className="px-4 py-3 rounded-lg border border-red-500/30 text-red-300 disabled:opacity-40"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}

                <div className="rounded-lg border border-white/10 bg-black/30 px-4 py-3 text-sm text-gray-300">
                  Total Budget:{" "}
                  <span className="font-semibold text-white">
                    {(
                      Number(sumMilestoneBudget(milestones)) / 1e18
                    ).toLocaleString(undefined, {
                      maximumFractionDigits: 6,
                    })}{" "}
                    ETH
                  </span>
                </div>
              </div>

              <div>
                <label className="text-sm text-gray-300 mb-2 flex items-center gap-2">
                  <Calendar size={16} /> Deadline
                </label>
                <input
                  name="deadline"
                  type="date"
                  value={formValues.deadline}
                  onChange={handleChange}
                  className="w-full px-4 py-3 rounded-lg bg-black/40 border border-gray-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 outline-none"
                />
              </div>

              <div>
                <label className="text-sm text-gray-300 mb-2 flex items-center gap-2">
                    <User size={16} /> Arbiter Wallet
                </label>
                 <input
                  name="arbiter"
                  type="text"
                  value={formValues.arbiter}
                  onChange={handleChange}
                  placeholder="0x..."
                  className="w-full px-4 py-3 rounded-lg bg-black/40 border border-gray-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 outline-none"
                />
                
              </div>

              <div>
                <label className="text-sm text-gray-300 mb-2 flex items-center gap-2">
                  <Briefcase size={16} /> Tags
                </label>
                <input
                  name="tags"
                  type="text"
                  value={formValues.tags}
                  onChange={handleChange}
                  placeholder="react, web3, dashboard"
                  className="w-full px-4 py-3 rounded-lg bg-black/40 border border-gray-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 outline-none"
                />
              </div>

              <div>
                <label className="text-sm text-gray-300 mb-2 flex items-center gap-2">
                  <User size={16} /> Referral Wallet (Optional)
                </label>
                <input
                  name="referralWallet"
                  type="text"
                  value={formValues.referralWallet}
                  onChange={handleChange}
                  placeholder="0x..."
                  className="w-full px-4 py-3 rounded-lg bg-black/40 border border-gray-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 outline-none"
                />
              </div>

              {errorMessage ? (
                <p className="text-sm text-red-400">{errorMessage}</p>
              ) : null}

              <motion.button
                type="submit"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                disabled={isSubmitting}
                className="w-full py-3.5 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-lg font-semibold text-lg shadow-lg shadow-indigo-500/30 disabled:opacity-70"
              >
                {isSubmitting ? "Creating Escrow Job..." : "Post Job"}
              </motion.button>
            </form>
          </motion.div>
        </div>

        <div className="text-center mt-16 text-gray-500 text-sm">
          Powered by React, IPFS metadata, backend indexing, and on-chain escrow
        </div>
      </div>
    </div>
  )
}
