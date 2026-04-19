import React, { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Briefcase, Calendar, Clock3, Search, Wallet } from "lucide-react"
import { apiRequest } from "../lib/api"

function formatWalletAddress(walletAddress = "") {
  if (!walletAddress) {
    return "TBD"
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

export default function FindJob({ isLoggedIn }) {
  const navigate = useNavigate()
  const [jobs, setJobs] = useState([])
  const [searchValue, setSearchValue] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")

  useEffect(() => {
    let isMounted = true

    async function loadJobs() {
      try {
        setIsLoading(true)
        setErrorMessage("")
        const response = await apiRequest("/api/jobs/open")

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

  const filteredJobs = jobs.filter((job) => {
    const searchTerm = searchValue.trim().toLowerCase()

    if (!searchTerm) {
      return true
    }

    return [job.title, job.metadataCid, ...(job.tags ?? [])]
      .join(" ")
      .toLowerCase()
      .includes(searchTerm)
  })

  return (
    <div className="min-h-screen bg-[#0B0F19] text-gray-200 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-500/20 blur-[140px]" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-purple-500/20 blur-[140px]" />

      <div className="max-w-7xl mx-auto px-6 py-20 relative z-10">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8 mb-12">
          <div>
            <h1 className="text-5xl font-extrabold leading-tight mb-4">
              Find Open Jobs
            </h1>
            <p className="text-gray-400 text-lg max-w-2xl">
              Browse jobs already indexed by the backend. When the smart
              contract flow is connected, this page will naturally reflect those
              on-chain status updates too.
            </p>
          </div>

          <div className="flex gap-4 flex-wrap">
            <button
              onClick={() => navigate(isLoggedIn ? "/post-job" : "/choose-role")}
              className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full font-semibold transition shadow-lg shadow-indigo-500/30"
            >
              Post a Job
            </button>
            <button
              onClick={() => navigate(isLoggedIn ? "/dashboard" : "/signin")}
              className="px-6 py-3 border border-gray-700 text-gray-300 rounded-full font-semibold hover:bg-[#111827] transition"
            >
              My Dashboard
            </button>
          </div>
        </div>

        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 shadow-2xl mb-8">
          <div className="relative">
            <Search
              className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
              size={18}
            />
            <input
              type="text"
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder="Search by title, tag, or metadata CID"
              className="w-full pl-11 pr-4 py-3 rounded-lg bg-black/40 border border-gray-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 outline-none"
            />
          </div>
        </div>

        {errorMessage ? (
          <div className="mb-8 rounded-xl border border-red-500/30 bg-red-500/10 px-5 py-4 text-red-300">
            { errorMessage }
          </div>
        ) : null}

        {isLoading ? (
          <div className="text-gray-400">Loading open jobs...</div>
        ) : filteredJobs.length === 0 ? (
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-8 text-gray-400">
            No open jobs found yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredJobs.map((job) => (
              <div
                key={job._id}
                className="h-full p-6 rounded-2xl bg-[#111827] border border-gray-800 hover:border-indigo-500 transition hover:-translate-y-1 shadow-lg shadow-black/20 flex flex-col"
              >
                <div className="flex items-start justify-between gap-4 mb-5">
                  <div>
                    <h3 className="text-xl font-semibold mb-2 break-words">{job.title}</h3>
                    <p className="text-xs uppercase tracking-[0.18em] text-gray-500 mb-1">
                      Status
                    </p>
                    <p className="text-sm font-medium text-indigo-200">{job.status}</p>
                  </div>
                  <span className="shrink-0 px-3 py-1 rounded-full text-xs bg-indigo-500/10 border border-indigo-400/20 text-indigo-300">
                    {formatBudget(job.totalBudget)}
                  </span>
                </div>

                <div className="space-y-3 text-sm text-gray-300 flex-1">
                  <div className="flex items-center gap-2">
                    <Wallet size={16} className="text-indigo-300" />
                    Client: {formatWalletAddress(job.client)}
                  </div>
                  <div className="flex items-start gap-2">
                    <Briefcase size={16} className="text-indigo-300 mt-0.5 shrink-0" />
                    <span className="break-all">CID: {job.metadataCid}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar size={16} className="text-indigo-300" />
                    Deadline: {new Date(job.deadline).toLocaleDateString()}
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock3 size={16} className="text-indigo-300" />
                    Created: {new Date(job.createdAt).toLocaleDateString()}
                  </div>
                </div>

                {job.tags?.length ? (
                  <div className="flex flex-wrap gap-2 mt-4">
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

                <button
                  onClick={() => navigate(`/job/${job.jobId || job.metadataCid}`)}
                  className="mt-6 w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 transition font-semibold"
                >
                  View Details
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
