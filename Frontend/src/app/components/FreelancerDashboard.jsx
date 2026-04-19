import React, { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { AlertCircle, CheckCircle, Clock, DollarSign, Wallet } from "lucide-react"
import { apiRequest } from "../lib/api"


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

function getStatusIndicator(status) {
  if (status === "Applied") {
    return {
      icon: Clock,
      label: "Accepted / Awaiting Client",
      className: "text-indigo-300",
    }
  }

  if (status === "InProgress" || status === "InReview") {
    return {
      icon: Clock,
      label: status === "InProgress" ? "In Progress" : "In Review",
      className: "text-yellow-400",
    }
  }

  if (status === "Pending" || status === "Open") {
    return {
      icon: AlertCircle,
      label: status,
      className: "text-blue-400",
    }
  }

  return {
    icon: CheckCircle,
    label: status,
    className: "text-green-400",
  }
}

export default function FreelancerDashboard({ user }) {
  const navigate = useNavigate()
  const [jobs, setJobs] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")

  useEffect(() => {
    let isMounted = true

    async function loadJobs() {
      try {
        setIsLoading(true)
        setErrorMessage("")
        const response = await apiRequest("/api/jobs/me")

        if (isMounted) {
          setJobs(response.jobs ?? [])
        }
      } catch (error) {
        if (isMounted) {
          setErrorMessage(error.message)
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    loadJobs()

    return () => {
      isMounted = false
    }
  }, [])

  const completedJobs = jobs.filter((job) =>
    ["Completed", "Resolved"].includes(job.status),
  )
  const normalizedWalletAddress = user?.walletAddress?.toLowerCase()
  const jobsForDashboard = jobs.map((job) => {
    const currentUserApplication = (job.applications ?? []).find(
      (application) =>
        application.freelancer?.toLowerCase() === normalizedWalletAddress,
    )

    if (
      user?.role === "FREELANCER" &&
      !job.freelancer &&
      currentUserApplication &&
      currentUserApplication.status === "Applied"
    ) {
      return {
        ...job,
        displayStatus: "Applied",
      }
    }

    return {
      ...job,
      displayStatus: job.status,
    }
  })
  const totalBudgetWei = jobs.reduce(
    (sum, job) => sum + BigInt(job.totalBudget || "0"),
    0n,
  )

  return (
    <div className="min-h-screen bg-[#0B0F19] text-gray-200 p-6 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-indigo-500/20 blur-[120px]" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-purple-500/20 blur-[120px]" />

      <div className="relative z-10 max-w-7xl mx-auto">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-8">
          <div>
            <h1 className="text-4xl font-bold mb-2">
              {user?.role === "CLIENT" ? "Client" : "Freelancer"}{" "}
              <span className="text-indigo-400">Dashboard</span>
            </h1>
            <p className="text-gray-400">
              {user?.username
                ? `Signed in as ${user.username}`
                : "Track your profile and jobs from the backend."}
            </p>
          </div>

          <div className="flex gap-4 flex-wrap">
            <button
              onClick={() => navigate("/find-work")}
              className="px-6 py-3 border border-gray-700 text-gray-300 rounded-full font-semibold hover:bg-[#111827] transition"
            >
              Browse Jobs
            </button>
            <button
              onClick={() => navigate("/post-job")}
              className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full font-semibold transition shadow-lg shadow-indigo-500/30"
            >
              Post a Job
            </button>
          </div>
        </div>

        {errorMessage ? (
          <div className="mb-8 rounded-xl border border-red-500/30 bg-red-500/10 px-5 py-4 text-red-300">
            {errorMessage}
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          <div className="p-6 rounded-xl bg-[#111827] border border-gray-800">
            <p className="text-gray-400">Wallet</p>
            <h2 className="text-2xl font-bold flex items-center gap-2 mt-2">
              <Wallet /> {formatWalletAddress(user?.walletAddress)}
            </h2>
          </div>

          <div className="p-6 rounded-xl bg-[#111827] border border-gray-800">
            <p className="text-gray-400">Tracked Budget</p>
            <h2 className="text-2xl font-bold flex items-center gap-2 mt-2">
              <DollarSign /> {formatBudget(totalBudgetWei.toString())}
            </h2>
          </div>

          <div className="p-6 rounded-xl bg-[#111827] border border-gray-800">
            <p className="text-gray-400">Completed Jobs</p>
            <h2 className="text-2xl font-bold mt-2">{completedJobs.length}</h2>
          </div>
        </div>

        <h2 className="text-2xl font-semibold mb-6">Your Jobs</h2>

        {isLoading ? (
          <div className="text-gray-400">Loading your jobs...</div>
        ) : jobsForDashboard.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#111827] border border-gray-800 text-gray-400">
            No jobs found yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {jobsForDashboard.map((job) => {
              const statusIndicator = getStatusIndicator(job.displayStatus)
              const StatusIcon = statusIndicator.icon

              return (
                <div
                  key={job._id}
                  className="p-6 rounded-xl bg-[#111827] border border-gray-800 hover:border-indigo-500 transition hover:scale-[1.02]"
                >
                  <h3 className="text-lg font-semibold mb-2">{job.title}</h3>

                  <p className="text-gray-400 text-sm mb-3">
                    Client: {formatWalletAddress(job.client)}
                  </p>

                  <p className="text-indigo-400 font-semibold mb-4">
                    {formatBudget(job.totalBudget)}
                  </p>

                  <div className={`flex items-center gap-2 text-sm ${statusIndicator.className}`}>
                    <StatusIcon size={16} /> {statusIndicator.label}
                  </div>

                  <div className="mt-4 text-sm text-gray-400">
                    Deadline: {new Date(job.deadline).toLocaleDateString()}
                  </div>

                  <button
                    onClick={() => navigate(`/job/${job.jobId || job.metadataCid}`)}
                    className="mt-5 w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 transition"
                  >
                    View Details
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
