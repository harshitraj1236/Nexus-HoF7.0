import React, { useEffect, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { ArrowLeft, Briefcase, Calendar, Wallet } from "lucide-react"
import { apiRequest, getStoredUser } from "../lib/api"
import {
  approveMilestoneOnChain,
  assignFreelancerToJob,
  fetchOnChainJob,
  isEscrowContractConfigured,
  raiseDisputeOnChain,
  requestRevisionOnChain,
  resolveDisputeOnChain,
  submitWorkOnChain,
  voteOnDisputeOnChain,
} from "../lib/contracts"
import { getWalletProvider } from "../lib/wallet"


function formatWalletAddress(walletAddress = "") {
  if (!walletAddress) {
    return "Unassigned"
  }

  return `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`
}

function formatBudget(totalBudget = "0") {
  const normalizedBudget = BigInt(totalBudget || "0")
  const whole = normalizedBudget / 1000000000000000000n
  const fraction = normalizedBudget % 1000000000000000000n

  if (fraction === 0n) {
    return `${whole.toString()} ETH`
  }

  const trimmedFraction = fraction
    .toString()
    .padStart(18, "0")
    .slice(0, 4)
    .replace(/0+$/, "")

  return trimmedFraction
    ? `${whole.toString()}.${trimmedFraction} ETH`
    : `${whole.toString()} ETH`
}

function getSubmissionPreviewUrl(job) {
  if (job?.submissionUrl?.startsWith("http")) {
    return job.submissionUrl
  }

  if (job?.submissionUrl?.startsWith("ipfs://")) {
    return `https://gateway.pinata.cloud/ipfs/${job.submissionUrl.replace("ipfs://", "")}`
  }

  if (job?.submissionCid) {
    return `https://gateway.pinata.cloud/ipfs/${job.submissionCid}`
  }

  return null
}

export default function JobDetailsPage() {
  const navigate = useNavigate()
  const { jobReference } = useParams()
  const [job, setJob] = useState(null)
  const [onChainJob, setOnChainJob] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")
  const [actionMessage, setActionMessage] = useState("")
  const [actionLoading, setActionLoading] = useState(false)
  const [revisionReason, setRevisionReason] = useState("")
  const [submissionFile, setSubmissionFile] = useState(null)
  const [submissionNotes, setSubmissionNotes] = useState("")
  const [applicationRoadmap, setApplicationRoadmap] = useState("")
  const currentUser = getStoredUser()

  function getContractProvider() {
    const provider = getWalletProvider(currentUser?.walletProvider)

    if (!provider) {
      throw new Error("Reconnect your wallet to use contract actions")
    }

    return provider
  }

  async function loadJobState(isMountedRef = { current: true }) {
    try {
      setIsLoading(true)
      setErrorMessage("")
      const response = await apiRequest(`/api/jobs/${jobReference}`)

      if (!isMountedRef.current) {
        return
      }

      setJob(response.job)

      if (
        response.job?.jobId &&
        isEscrowContractConfigured() &&
        currentUser?.walletProvider
      ) {
        try {
          const chainJob = await fetchOnChainJob({
            provider: getContractProvider(),
            jobId: response.job.jobId,
          })

          if (isMountedRef.current) {
            setOnChainJob(chainJob)
          }
        } catch {
          if (isMountedRef.current) {
            setOnChainJob(null)
          }
        }
      } else if (isMountedRef.current) {
        setOnChainJob(null)
      }
    } catch (error) {
      if (isMountedRef.current) {
        setErrorMessage(error.message)
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false)
      }
    }
  }

  useEffect(() => {
    const isMountedRef = { current: true }
    loadJobState(isMountedRef)

    return () => {
      isMountedRef.current = false
    }
  }, [jobReference])

  async function refreshAfterChainAction(successMessage) {
    setActionMessage(successMessage)
    await new Promise((resolve) => {
      window.setTimeout(resolve, 1500)
    })
    await loadJobState({ current: true })
  }

  async function handleSubmitWork() {
    if (!submissionFile) {
      setErrorMessage("Choose a work file before submitting")
      return
    }

    try {
      setActionLoading(true)
      setErrorMessage("")
      const formData = new FormData()
      formData.append("workFile", submissionFile)

      const uploadResponse = await apiRequest("/api/ipfs/upload-work", {
        method: "POST",
        body: formData,
      })

      const canSubmitOnChain =
        Boolean(job.jobId) && isEscrowContractConfigured()

      if (canSubmitOnChain) {
        const latestOnChainJob =
          onChainJob ||
          (await fetchOnChainJob({
            provider: getContractProvider(),
            jobId: job.jobId,
          }))

        if (!latestOnChainJob) {
          throw new Error(
            "On-chain job state is not ready yet. Refresh and try again.",
          )
        }

        await submitWorkOnChain({
          provider: getContractProvider(),
          jobId: job.jobId,
          milestoneIndex: latestOnChainJob.currentMilestone,
          workCid: uploadResponse.cid,
        })
      }

      await apiRequest(`/api/jobs/${jobActionReference}/submit`, {
        method: "PATCH",
        body: {
          submissionCid: uploadResponse.cid,
          submissionUrl: uploadResponse.url,
          submissionFileName: submissionFile.name,
          notes: submissionNotes,
        },
      })

      setSubmissionFile(null)
      setSubmissionNotes("")
      await refreshAfterChainAction(
        canSubmitOnChain
          ? "Work submitted to IPFS, blockchain, and backend."
          : "Work submitted to IPFS and backend. On-chain submission will be available once the job has an on-chain ID.",
      )
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setActionLoading(false)
    }
  }

  async function handleApplyToJob() {
    try {
      setActionLoading(true)
      setErrorMessage("")
      setActionMessage("")

      await apiRequest(`/api/jobs/${jobActionReference}/apply`, {
        method: "PATCH",
        body: {
          roadmap:
            applicationRoadmap.trim() ||
            "I can take this job and start working through the listed milestones.",
        },
      })

      setApplicationRoadmap("")
      await refreshAfterChainAction("Job accepted. It is now saved in your dashboard while the client reviews your request.")
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setActionLoading(false)
    }
  }

  async function handleAssignFreelancer(selectedFreelancer) {
    try {
      setActionLoading(true)
      setErrorMessage("")
      setActionMessage("")

      if (job.jobId && isEscrowContractConfigured()) {
        await assignFreelancerToJob({
          provider: getContractProvider(),
          jobId: job.jobId,
          freelancer: selectedFreelancer,
        })
      }

      await apiRequest(`/api/jobs/${jobActionReference}/assign`, {
        method: "PATCH",
        body: {
          freelancer: selectedFreelancer,
        },
      })

      await refreshAfterChainAction("Freelancer assigned successfully.")
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setActionLoading(false)
    }
  }

  async function handleApproveMilestone() {
    try {
      setActionLoading(true)
      setErrorMessage("")
      const canReviewOnChain =
        Boolean(job.jobId) && isEscrowContractConfigured()

      if (canReviewOnChain) {
        const latestOnChainJob =
          onChainJob ||
          (await fetchOnChainJob({
            provider: getContractProvider(),
            jobId: job.jobId,
          }))

        if (!latestOnChainJob) {
          throw new Error("On-chain job state is not ready yet. Refresh and try again.")
        }

        await approveMilestoneOnChain({
          provider: getContractProvider(),
          jobId: job.jobId,
          milestoneIndex: latestOnChainJob.currentMilestone,
        })
      }

      await apiRequest(`/api/jobs/${jobActionReference}/review`, {
        method: "PATCH",
        body: {
          action: "approve",
          notes: revisionReason,
        },
      })

      setRevisionReason("")
      await refreshAfterChainAction(
        canReviewOnChain
          ? "Work approved by the client and finalized on-chain."
          : "Work approved by the client.",
      )
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setActionLoading(false)
    }
  }

  async function handleRequestRevision() {
    try {
      setActionLoading(true)
      setErrorMessage("")
      const canReviewOnChain =
        Boolean(job.jobId) && isEscrowContractConfigured()

      if (canReviewOnChain) {
        const latestOnChainJob =
          onChainJob ||
          (await fetchOnChainJob({
            provider: getContractProvider(),
            jobId: job.jobId,
          }))

        if (!latestOnChainJob) {
          throw new Error("On-chain job state is not ready yet. Refresh and try again.")
        }

        await requestRevisionOnChain({
          provider: getContractProvider(),
          jobId: job.jobId,
          milestoneIndex: latestOnChainJob.currentMilestone,
          reason: revisionReason.trim() || "Needs revision",
        })
      }

      await apiRequest(`/api/jobs/${jobActionReference}/review`, {
        method: "PATCH",
        body: {
          action: "revision",
          notes: revisionReason,
        },
      })

      setRevisionReason("")
      await refreshAfterChainAction(
        canReviewOnChain
          ? "Revision requested and synced on-chain."
          : "Revision requested successfully.",
      )
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setActionLoading(false)
    }
  }

  async function handleRaiseDispute() {
    try {
      setActionLoading(true)
      setErrorMessage("")
      const canReviewOnChain =
        Boolean(job.jobId) && isEscrowContractConfigured()

      if (canReviewOnChain) {
        const latestOnChainJob =
          onChainJob ||
          (await fetchOnChainJob({
            provider: getContractProvider(),
            jobId: job.jobId,
          }))

        if (!latestOnChainJob) {
          throw new Error("On-chain job state is not ready yet. Refresh and try again.")
        }

        await raiseDisputeOnChain({
          provider: getContractProvider(),
          jobId: job.jobId,
          milestoneIndex: latestOnChainJob.currentMilestone,
        })
      }

      await apiRequest(`/api/jobs/${jobActionReference}/review`, {
        method: "PATCH",
        body: {
          action: "dispute",
          notes: revisionReason,
        },
      })

      await refreshAfterChainAction(
        canReviewOnChain
          ? "Dispute raised and synced on-chain."
          : "Dispute raised successfully.",
      )
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setActionLoading(false)
    }
  }

  async function handleVote(supportFreelancer) {
    try {
      setActionLoading(true)
      setErrorMessage("")
      await voteOnDisputeOnChain({
        provider: getContractProvider(),
        jobId: job.jobId,
        supportFreelancer,
      })
      setActionMessage("Your dispute vote was recorded on-chain.")
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setActionLoading(false)
    }
  }

  async function handleResolveDispute() {
    try {
      setActionLoading(true)
      setErrorMessage("")
      await resolveDisputeOnChain({
        provider: getContractProvider(),
        jobId: job.jobId,
      })
      await refreshAfterChainAction("Dispute resolved on-chain.")
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setActionLoading(false)
    }
  }

  const isClientOwner =
    currentUser?.walletAddress?.toLowerCase() === job?.client?.toLowerCase()
  const isAssignedFreelancer =
    currentUser?.walletAddress?.toLowerCase() === job?.freelancer?.toLowerCase()
  const canVoteOnDispute =
    Boolean(currentUser?.walletAddress) && !isClientOwner && !isAssignedFreelancer
  const applications = job?.applications ?? []
  const jobActionReference = job?.jobId || job?.metadataCid || jobReference
  const submissionPreviewUrl = getSubmissionPreviewUrl(job)
  const currentUserApplication = applications.find(
    (application) =>
      application.freelancer?.toLowerCase() ===
      currentUser?.walletAddress?.toLowerCase(),
  )

  return (
    <div className="min-h-screen bg-[#0B0F19] text-gray-200 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-500/20 blur-[140px]" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-purple-500/20 blur-[140px]" />

      <div className="max-w-5xl mx-auto px-6 py-20 relative z-10">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 text-gray-400 hover:text-white mb-8"
        >
          <ArrowLeft size={16} /> Back
        </button>

        {isLoading ? (
          <div className="text-gray-400">Loading job details...</div>
        ) : errorMessage ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-5 py-4 text-red-300">
            {errorMessage}
          </div>
        ) : (
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 p-8 rounded-2xl shadow-2xl">
            <h1 className="text-4xl font-bold mb-6">{job.title}</h1>

            <div className="grid md:grid-cols-2 gap-6 mb-8">
              <div className="rounded-xl bg-[#111827] border border-gray-800 p-5">
                <div className="text-sm text-gray-400 mb-2">Budget</div>
                <div className="text-2xl font-semibold text-indigo-400">
                  {formatBudget(job.totalBudget)}
                </div>
              </div>

              <div className="rounded-xl bg-[#111827] border border-gray-800 p-5">
                <div className="text-sm text-gray-400 mb-2">Status</div>
                <div className="text-2xl font-semibold">{job.status}</div>
              </div>
            </div>

            <div className="space-y-4 text-gray-300">
              <div className="flex items-center gap-3">
                <Wallet size={18} className="text-indigo-300" />
                Client: {formatWalletAddress(job.client)}
              </div>
              <div className="flex items-center gap-3">
                <Wallet size={18} className="text-indigo-300" />
                Arbiter: {formatWalletAddress(job.arbiter)}
              </div>
              <div className="flex items-center gap-3">
                <Briefcase size={18} className="text-indigo-300" />
                Metadata CID: {job.metadataCid}
              </div>
              <div className="flex items-center gap-3">
                <Calendar size={18} className="text-indigo-300" />
                Deadline: {new Date(job.deadline).toLocaleString()}
              </div>
            </div>

            {job.tags?.length ? (
              <div className="flex flex-wrap gap-2 mt-6">
                {job.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-full text-xs bg-purple-500/10 border border-purple-400/20 text-purple-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}

            {job.transactionHash ? (
              <div className="mt-6 text-sm text-gray-400">
                Linked transaction: {job.transactionHash}
              </div>
            ) : (
              <div className="mt-6 text-sm text-gray-400">
                No on-chain transaction attached yet. This is where the upcoming
                smart-contract step will connect.
              </div>
            )}

            {onChainJob ? (
              <div className="mt-8 rounded-xl bg-[#111827] border border-gray-800 p-5 space-y-3">
                <div className="text-sm text-gray-400">On-chain Escrow State</div>
                <div className="text-gray-300">
                  Current milestone: {onChainJob.currentMilestone + 1} / {onChainJob.milestoneCount}
                </div>
                <div className="text-gray-300">
                  Assigned freelancer: {formatWalletAddress(onChainJob.freelancer)}
                </div>
                <div className="text-gray-300">
                  Released: {formatBudget(onChainJob.amountReleased)}
                </div>
                {onChainJob.currentMilestoneData ? (
                  <div className="rounded-lg border border-white/10 bg-black/30 px-4 py-3 text-sm text-gray-300">
                    <div className="font-semibold text-white mb-1">
                      Current Milestone
                    </div>
                    <div>{onChainJob.currentMilestoneData.title}</div>
                    <div>Amount: {formatBudget(onChainJob.currentMilestoneData.amount)}</div>
                    {onChainJob.currentMilestoneData.workCid ? (
                      <div>Work CID: {onChainJob.currentMilestoneData.workCid}</div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            {actionMessage ? (
              <div className="mt-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-4 text-emerald-300">
                {actionMessage}
              </div>
            ) : null}

            {job.submissionCid ? (
              <div className="mt-8 rounded-xl bg-[#111827] border border-gray-800 p-5 space-y-4">
                <div className="text-lg font-semibold">Submitted Work</div>
                <div className="text-sm text-gray-400">
                  The freelancer has uploaded a deliverable for client review.
                </div>
                <div className="space-y-2 text-sm text-gray-300">
                  <div>File: {job.submissionFileName || "Uploaded file"}</div>
                  <div>CID: {job.submissionCid}</div>
                  {job.submissionNotes ? (
                    <div className="whitespace-pre-wrap">
                      Freelancer notes: {job.submissionNotes}
                    </div>
                  ) : null}
                  {job.clientReviewNotes ? (
                    <div className="whitespace-pre-wrap">
                      Client review notes: {job.clientReviewNotes}
                    </div>
                  ) : null}
                </div>
                {submissionPreviewUrl ? (
                  <a
                    href={submissionPreviewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex px-5 py-2 rounded-lg border border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/10 transition"
                  >
                    Open Submitted File
                  </a>
                ) : null}
              </div>
            ) : null}

            {!currentUser && job.status === "Open" ? (
              <div className="mt-8 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-5 py-4 text-indigo-200">
                Sign in as a freelancer to accept this job, or sign in as the
                client owner to manage applicants.
              </div>
            ) : null}

            {currentUser ? (
              <div className="mt-8 space-y-4">
                {currentUser.role === "FREELANCER" && job.status === "Open" ? (
                  <div className="rounded-xl bg-[#111827] border border-gray-800 p-5 space-y-4">
                    <div className="text-lg font-semibold">Accept This Job</div>
                    <div className="text-sm text-gray-400">
                      Accepting the job sends your request to the client and
                      saves it in your dashboard. The client still needs to
                      assign you on-chain.
                    </div>
                    <textarea
                      value={applicationRoadmap}
                      onChange={(event) => setApplicationRoadmap(event.target.value)}
                      rows="4"
                      placeholder="Optional: explain how you would approach the milestones, timeline, and delivery plan"
                      className="w-full px-4 py-3 rounded-lg bg-black/40 border border-gray-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 outline-none"
                    />
                    {currentUserApplication ? (
                      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
                        Your current application status is{" "}
                        <span className="font-semibold">
                          {currentUserApplication.status}
                        </span>
                        .
                      </div>
                    ) : null}
                    <button
                      type="button"
                      onClick={handleApplyToJob}
                      disabled={actionLoading}
                      className="w-full md:w-auto px-6 py-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 transition disabled:opacity-60"
                    >
                      {actionLoading
                        ? "Accepting..."
                        : currentUserApplication
                          ? "Update Accepted Job"
                          : "Accept Job"}
                    </button>
                  </div>
                ) : null}

                {currentUser.role === "CLIENT" &&
                isClientOwner &&
                job.status === "Open" ? (
                  <div className="rounded-xl bg-[#111827] border border-gray-800 p-5 space-y-4">
                    <div className="text-lg font-semibold">Freelancer Applications</div>
                    {applications.length === 0 ? (
                      <div className="text-sm text-gray-400">
                        No freelancers have applied yet.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {applications.map((application) => {
                          const isSelected = application.status === "Selected"

                          return (
                            <div
                              key={application.freelancer}
                              className="rounded-lg border border-white/10 bg-black/30 p-4"
                            >
                              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                                <div className="space-y-2">
                                  <div className="font-semibold text-white">
                                    {formatWalletAddress(application.freelancer)}
                                  </div>
                                  <div className="text-sm text-gray-400">
                                    Status: {application.status}
                                  </div>
                                  <div className="text-sm text-gray-300 whitespace-pre-wrap">
                                    {application.roadmap}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAssignFreelancer(application.freelancer)
                                  }
                                  disabled={actionLoading || isSelected}
                                  className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 transition disabled:opacity-60"
                                >
                                  {isSelected ? "Assigned" : "Assign Freelancer"}
                                </button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                ) : null}

                {currentUser.role === "FREELANCER" &&
                isAssignedFreelancer &&
                ["InProgress", "InReview"].includes(job.status) ? (
                  <div className="rounded-xl bg-[#111827] border border-gray-800 p-5 space-y-4">
                    <div className="text-lg font-semibold">Submit Work</div>
                    <div className="text-sm text-gray-400">
                      Upload your deliverable to IPFS and submit it for client
                      review. If this job is already linked on-chain, the same
                      work CID will also be written to the contract.
                    </div>
                    <input
                      type="file"
                      onChange={(event) =>
                        setSubmissionFile(event.target.files?.[0] ?? null)
                      }
                      className="w-full text-sm text-gray-300"
                    />
                    <textarea
                      value={submissionNotes}
                      onChange={(event) => setSubmissionNotes(event.target.value)}
                      rows="3"
                      placeholder="Add notes for the client"
                      className="w-full px-4 py-3 rounded-lg bg-black/40 border border-gray-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSubmitWork}
                      disabled={actionLoading}
                      className="px-6 py-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 transition disabled:opacity-60"
                    >
                      {actionLoading ? "Submitting..." : "Submit Work"}
                    </button>
                  </div>
                ) : null}

                {currentUser.role === "CLIENT" &&
                isClientOwner &&
                job.status === "InReview" ? (
                  <div className="rounded-xl bg-[#111827] border border-gray-800 p-5 space-y-4">
                    <div className="text-lg font-semibold">Review Actions</div>
                    <div className="text-sm text-gray-400">
                      Review the uploaded work and decide whether to approve it,
                      request a revision, or raise a dispute.
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={handleApproveMilestone}
                        disabled={actionLoading}
                        className="px-6 py-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 transition disabled:opacity-60"
                      >
                        Approve Milestone
                      </button>
                      <button
                        type="button"
                        onClick={handleRaiseDispute}
                        disabled={actionLoading}
                        className="px-6 py-3 rounded-lg border border-red-500/30 text-red-300 disabled:opacity-60"
                      >
                        Raise Dispute
                      </button>
                    </div>
                    <textarea
                      value={revisionReason}
                      onChange={(event) => setRevisionReason(event.target.value)}
                      rows="3"
                      placeholder="Explain what needs revision"
                      className="w-full px-4 py-3 rounded-lg bg-black/40 border border-gray-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleRequestRevision}
                      disabled={actionLoading}
                      className="px-6 py-3 rounded-lg border border-white/10 text-gray-300 disabled:opacity-60"
                    >
                      Request Revision
                    </button>
                  </div>
                ) : null}

                {job.status === "Disputed" ? (
                  <div className="rounded-xl bg-[#111827] border border-gray-800 p-5 space-y-4">
                    <div className="text-lg font-semibold">Dispute Voting</div>
                    {canVoteOnDispute ? (
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => handleVote(true)}
                          disabled={actionLoading}
                          className="px-6 py-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 transition disabled:opacity-60"
                        >
                          Vote Freelancer
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVote(false)}
                          disabled={actionLoading}
                          className="px-6 py-3 rounded-lg border border-white/10 text-gray-300 disabled:opacity-60"
                        >
                          Vote Client
                        </button>
                      </div>
                    ) : (
                      <div className="text-sm text-gray-400">
                        Connected community members can vote on this dispute.
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={handleResolveDispute}
                      disabled={actionLoading}
                      className="px-6 py-3 rounded-lg border border-red-500/30 text-red-300 disabled:opacity-60"
                    >
                      Resolve Dispute
                    </button>
                  </div>
                ) : null}

                {!isEscrowContractConfigured() ? (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-5 py-4 text-amber-200">
                    Set `VITE_NEXUS_ESCROW_ADDRESS` to enable on-chain actions for this job.
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}
