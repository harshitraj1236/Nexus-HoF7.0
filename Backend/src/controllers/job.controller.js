import jobModel from "../models/job.model.js"
import { getIPFSGatewayURL, uploadFileToIPFS, uploadJSONToIPFS } from "../utils/pinata.js"

const EVM_WALLET_REGEX = /^0x[a-fA-F0-9]{40}$/

const CHAIN_JOB_STATUSES = new Set([
  "Open",
  "InProgress",
  "InReview",
  "Completed",
  "Disputed",
  "Resolved",
  "Cancelled",
])

function normalizeWalletAddress(walletAddress = "") {
  return walletAddress.trim().toLowerCase()
}

function normalizeTransactionHash(transactionHash = "") {
  return transactionHash.trim().toLowerCase()
}

function isValidEvmAddress(walletAddress = "") {
  return EVM_WALLET_REGEX.test(walletAddress)
}

function isValidTransactionHash(transactionHash = "") {
  return /^0x[a-fA-F0-9]{64}$/.test(transactionHash)
}

function createHttpError(statusCode, message) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function ensureUserCanWrite(req, res) {
  if (!req.user) {
    res.status(401).json({
      message: "Authentication required",
    })
    return false
  }

  if (req.user.isBanned) {
    res.status(403).json({
      message: "User is banned",
    })
    return false
  }

  return true
}

function normalizeBudgetString(value) {
  const normalizedValue = String(value ?? "").trim()

  if (!/^\d+$/.test(normalizedValue)) {
    return null
  }

  return normalizedValue
}

function normalizeDeadline(deadline) {
  const normalizedDeadline = new Date(deadline)

  if (Number.isNaN(normalizedDeadline.getTime())) {
    return null
  }

  return normalizedDeadline
}

function normalizeTags(tags) {
  if (!Array.isArray(tags)) {
    return []
  }

  return tags.map((tag) => String(tag).trim().toLowerCase()).filter(Boolean)
}

function assertClientOwnsJob(job, reqUser) {
  const jobClient = normalizeWalletAddress(job?.client)
  const userWalletAddress = normalizeWalletAddress(reqUser?.walletAddress)

  if (!jobClient || !userWalletAddress || jobClient !== userWalletAddress) {
    throw createHttpError(403, "Forbidden: you do not own this job")
  }
}

function assertAssignedFreelancer(job, reqUser) {
  const jobFreelancer = normalizeWalletAddress(job?.freelancer)
  const userWalletAddress = normalizeWalletAddress(reqUser?.walletAddress)

  if (!jobFreelancer) {
    throw createHttpError(403, "Forbidden: no freelancer is assigned to this job")
  }

  if (!userWalletAddress || jobFreelancer !== userWalletAddress) {
    throw createHttpError(403, "Forbidden: you are not the assigned freelancer")
  }
}

function normalizeRoadmap(roadmap = "") {
  return String(roadmap ?? "").trim()
}

async function findJobByReference(jobReference) {
  return jobModel.findOne({
    $or: [{ jobId: jobReference }, { metadataCid: jobReference }],
  })
}

function buildJobQuery({ metadataCid, jobId, transactionHash, client }) {
  if (metadataCid) {
    return { metadataCid }
  }

  if (jobId !== undefined) {
    return { jobId: String(jobId) }
  }

  if (transactionHash && client) {
    return {
      transactionHash: normalizeTransactionHash(transactionHash),
      client: normalizeWalletAddress(client),
    }
  }

  return null
}

export async function createJobMetadata(req, res) {
  try {
    if (!ensureUserCanWrite(req, res)) {
      return
    }

    const {
      title,
      description,
      tags = [],
      budget,
      deadline,
      arbiter,
      referralWallet,
      milestones = [],
    } = req.body

    if (!title || !description || !budget || !deadline || !arbiter) {
      return res.status(400).json({
        message: "title, description, budget, deadline, and arbiter are required",
      })
    }

    const normalizedArbiter = normalizeWalletAddress(arbiter)

    if (!isValidEvmAddress(normalizedArbiter)) {
      return res.status(400).json({
        message: "A valid arbiter address is required",
      })
    }

    const normalizedBudget = normalizeBudgetString(budget)

    if (!normalizedBudget) {
      return res.status(400).json({
        message: "budget must be a stringified whole-number Wei amount",
      })
    }

    const normalizedDeadline = normalizeDeadline(deadline)

    if (!normalizedDeadline) {
      return res.status(400).json({
        message: "deadline must be a valid date",
      })
    }

    const normalizedTags = normalizeTags(tags)
    const normalizedClient = normalizeWalletAddress(req.user.walletAddress)
    const normalizedReferralWallet = referralWallet
      ? normalizeWalletAddress(referralWallet)
      : null

    if (normalizedReferralWallet && !isValidEvmAddress(normalizedReferralWallet)) {
      return res.status(400).json({
        message: "referralWallet must be a valid wallet address",
      })
    }

    const normalizedMilestones = Array.isArray(milestones)
      ? milestones
          .map((milestone, index) => ({
            index,
            title: String(milestone?.title ?? "").trim(),
            amountWei: normalizeBudgetString(milestone?.amountWei),
          }))
          .filter((milestone) => milestone.title && milestone.amountWei)
      : []

    if (normalizedMilestones.length === 0 || normalizedMilestones.length > 4) {
      return res.status(400).json({
        message: "Provide between 1 and 4 milestones",
      })
    }

    const metadataCid = await uploadJSONToIPFS({
      title: title.trim(),
      description: String(description).trim(),
      tags: normalizedTags,
      budget: normalizedBudget,
      deadline: normalizedDeadline.toISOString(),
      client: normalizedClient,
      arbiter: normalizedArbiter,
      referralWallet: normalizedReferralWallet,
      milestones: normalizedMilestones,
    })

    const pendingJob = await jobModel.create({
      client: normalizedClient,
      arbiter: normalizedArbiter,
      title: title.trim(),
      description: String(description).trim(),
      metadataCid,
      tags: normalizedTags,
      referralWallet: normalizedReferralWallet,
      milestoneCount: normalizedMilestones.length,
      totalBudget: normalizedBudget,
      amountReleased: "0",
      status: "Pending",
      deadline: normalizedDeadline,
    })

    return res.status(201).json({
      message: "Job metadata created successfully",
      job: pendingJob,
    })
  } catch (error) {
    return res.status(500).json({
      message: "Failed to create job metadata",
      error: error.message,
    })
  }
}

export async function attachJobTransactionHash(req, res) {
  try {
    if (!ensureUserCanWrite(req, res)) {
      return
    }

    const { metadataCid } = req.params
    const { transactionHash, jobId } = req.body

    if (!metadataCid || !transactionHash) {
      return res.status(400).json({
        message: "metadataCid and transactionHash are required",
      })
    }

    const normalizedTransactionHash = normalizeTransactionHash(transactionHash)

    if (!isValidTransactionHash(normalizedTransactionHash)) {
      return res.status(400).json({
        message: "A valid transactionHash is required",
      })
    }

    const job = await jobModel.findOne({
      metadataCid,
    })

    if (!job) {
      return res.status(404).json({
        message: "Job not found for the provided metadataCid",
      })
    }

    assertClientOwnsJob(job, req.user)

    if (["Completed", "Resolved", "Cancelled"].includes(job.status)) {
      return res.status(400).json({
        message: "Transaction details cannot be attached to a closed job",
      })
    }

    if (
      job.transactionHash &&
      job.transactionHash !== normalizedTransactionHash
    ) {
      return res.status(400).json({
        message: "A different transaction hash is already attached to this job",
      })
    }

    if (
      jobId !== undefined &&
      jobId !== null &&
      String(jobId).trim() &&
      job.jobId &&
      job.jobId !== String(jobId).trim()
    ) {
      return res.status(400).json({
        message: "A different on-chain jobId is already attached to this job",
      })
    }

    job.transactionHash = normalizedTransactionHash

    if (jobId !== undefined && jobId !== null && String(jobId).trim()) {
      job.jobId = String(jobId).trim()
    }

    if (job.status === "Pending") {
      job.status = "Open"
    }

    await job.save()

    return res.status(200).json({
      message: "Transaction details attached successfully",
      job,
    })
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to attach transaction hash",
    })
  }
}

export async function submitWork(req, res) {
  try {
    if (!ensureUserCanWrite(req, res)) {
      return
    }

    const { jobId } = req.params
    const { notes } = req.body
    const workFile = req.file
    const submissionCidFromBody = String(req.body?.submissionCid ?? "").trim()
    const submissionUrlFromBody = String(req.body?.submissionUrl ?? "").trim()
    const submissionFileNameFromBody = String(
      req.body?.submissionFileName ?? "",
    ).trim()

    if (!jobId) {
      return res.status(400).json({
        message: "jobId is required",
      })
    }

    if (!workFile && !submissionCidFromBody) {
      return res.status(400).json({
        message: "workFile or submissionCid is required",
      })
    }

    const job = await findJobByReference(String(jobId))

    if (!job) {
      return res.status(404).json({
        message: "Job not found",
      })
    }

    assertAssignedFreelancer(job, req.user)

    if (["Completed", "Resolved", "Cancelled"].includes(job.status)) {
      return res.status(400).json({
        message: "Work cannot be submitted for this job status",
      })
    }

    const submissionCid =
      submissionCidFromBody ||
      (await uploadFileToIPFS(workFile.buffer, workFile.originalname))

    job.submissionCid = submissionCid
    job.submissionUrl = submissionUrlFromBody || `ipfs://${submissionCid}`
    job.submissionFileName =
      submissionFileNameFromBody || workFile?.originalname || `submission-${jobId}`
    job.submissionNotes = String(notes ?? "").trim() || null
    job.submittedAt = new Date()
    job.status = "InReview"
    await job.save()

    return res.status(200).json({
      message: "Work submitted successfully",
      submission: {
        cid: submissionCid,
        url: job.submissionUrl,
        gatewayUrl: getIPFSGatewayURL(submissionCid),
        fileName: job.submissionFileName,
        notes: job.submissionNotes,
      },
      job,
    })
  } catch (error) {
    const statusCode = error.statusCode || 500

    return res.status(statusCode).json({
      message: error.message || "Failed to submit work",
    })
  }
}

export async function reviewSubmission(req, res) {
  try {
    if (!ensureUserCanWrite(req, res)) {
      return
    }

    const { jobId } = req.params
    const action = String(req.body?.action ?? "").trim().toLowerCase()
    const notes = String(req.body?.notes ?? "").trim()

    if (!jobId) {
      return res.status(400).json({
        message: "jobId is required",
      })
    }

    if (!["approve", "revision", "dispute"].includes(action)) {
      return res.status(400).json({
        message: "action must be approve, revision, or dispute",
      })
    }

    const job = await findJobByReference(String(jobId))

    if (!job) {
      return res.status(404).json({
        message: "Job not found",
      })
    }

    assertClientOwnsJob(job, req.user)

    if (job.status !== "InReview") {
      return res.status(400).json({
        message: "This job is not currently waiting for client review",
      })
    }

    if (!job.submissionCid) {
      return res.status(400).json({
        message: "There is no submitted work to review yet",
      })
    }

    job.clientReviewNotes = notes || null
    job.reviewedAt = new Date()

    if (action === "approve") {
      job.status = "Completed"
      job.amountReleased = job.totalBudget
    } else if (action === "revision") {
      job.status = "InProgress"
    } else if (action === "dispute") {
      job.status = "Disputed"
    }

    await job.save()

    return res.status(200).json({
      message: "Submission reviewed successfully",
      job,
    })
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to review submission",
    })
  }
}

export async function applyToJob(req, res) {
  try {
    if (!ensureUserCanWrite(req, res)) {
      return
    }

    const { jobId } = req.params
    const roadmap = normalizeRoadmap(req.body?.roadmap)

    if (!jobId) {
      return res.status(400).json({
        message: "jobId is required",
      })
    }

    if (!roadmap) {
      return res.status(400).json({
        message: "roadmap is required",
      })
    }

    const job = await findJobByReference(String(jobId))

    if (!job) {
      return res.status(404).json({
        message: "Job not found",
      })
    }

    if (job.status !== "Open") {
      return res.status(400).json({
        message: "Applications are only allowed while the job is open",
      })
    }

    const freelancerWallet = normalizeWalletAddress(req.user.walletAddress)

    if (normalizeWalletAddress(job.client) === freelancerWallet) {
      return res.status(400).json({
        message: "Clients cannot apply to their own job",
      })
    }

    const existingApplication = job.applications.find(
      (application) =>
        normalizeWalletAddress(application.freelancer) === freelancerWallet,
    )

    if (existingApplication) {
      existingApplication.roadmap = roadmap
      existingApplication.status = "Applied"
      existingApplication.createdAt = new Date()
    } else {
      job.applications.push({
        freelancer: freelancerWallet,
        roadmap,
      })
    }

    await job.save()

    return res.status(200).json({
      message: "Application saved successfully",
      applications: job.applications,
    })
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to apply for job",
    })
  }
}

export async function assignFreelancer(req, res) {
  try {
    if (!ensureUserCanWrite(req, res)) {
      return
    }

    const { jobId } = req.params
    const freelancer = normalizeWalletAddress(req.body?.freelancer)

    if (!jobId || !freelancer) {
      return res.status(400).json({
        message: "jobId and freelancer are required",
      })
    }

    if (!isValidEvmAddress(freelancer)) {
      return res.status(400).json({
        message: "A valid freelancer wallet is required",
      })
    }

    const job = await findJobByReference(String(jobId))

    if (!job) {
      return res.status(404).json({
        message: "Job not found",
      })
    }

    assertClientOwnsJob(job, req.user)

    if (!["Open", "InProgress"].includes(job.status)) {
      return res.status(400).json({
        message: "Freelancer can only be assigned while the job is open or starting",
      })
    }

    const selectedApplication = job.applications.find(
      (application) =>
        normalizeWalletAddress(application.freelancer) === freelancer,
    )

    if (!selectedApplication) {
      return res.status(400).json({
        message: "Selected freelancer has not applied to this job",
      })
    }

    job.freelancer = freelancer
    job.status = "InProgress"
    job.applications = job.applications.map((application) => ({
      ...application.toObject?.() ?? application,
      status:
        normalizeWalletAddress(application.freelancer) === freelancer
          ? "Selected"
          : "Declined",
    }))

    await job.save()

    return res.status(200).json({
      message: "Freelancer assigned successfully",
      job,
    })
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to assign freelancer",
    })
  }
}

export async function getAllOpenJobs(_req, res) {
  try {
    const jobs = await jobModel
      .find({
        $or: [
          { status: "Open" },
          {
            status: "Pending",
            $or: [
              {
                transactionHash: {
                  $exists: true,
                  $ne: null,
                },
              },
              {
                jobId: {
                  $exists: true,
                  $ne: null,
                },
              },
            ],
          },
        ],
      })
      .sort({ createdAt: -1 })

    const jobsNeedingStatusRepair = jobs.filter(
      (job) =>
        job.status === "Pending" && (job.transactionHash || job.jobId),
    )

    if (jobsNeedingStatusRepair.length > 0) {
      await jobModel.updateMany(
        {
          _id: {
            $in: jobsNeedingStatusRepair.map((job) => job._id),
          },
        },
        {
          $set: {
            status: "Open",
          },
        },
      )

      jobs.forEach((job) => {
        if (job.status === "Pending" && (job.transactionHash || job.jobId)) {
          job.status = "Open"
        }
      })
    }

    return res.status(200).json({
      message: "Open jobs fetched successfully",
      jobs,
    })
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch open jobs",
      error: error.message,
    })
  }
}

export async function getJobDetails(req, res) {
  try {
    const { jobReference } = req.params

    const job = await findJobByReference(jobReference)

    if (!job) {
      return res.status(404).json({
        message: "Job not found",
      })
    }

    return res.status(200).json({
      message: "Job fetched successfully",
      job,
    })
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch job details",
      error: error.message,
    })
  }
}

export async function getMyJobs(req, res) {
  try {
    if (!req.user?.walletAddress) {
      return res.status(401).json({
        message: "Authentication required",
      })
    }

    const walletAddress = normalizeWalletAddress(req.user.walletAddress)

    const jobs = await jobModel
      .find({
        $or: [
          { client: walletAddress },
          { freelancer: walletAddress },
          { "applications.freelancer": walletAddress },
        ],
      })
      .sort({ createdAt: -1 })

    return res.status(200).json({
      message: "User jobs fetched successfully",
      jobs,
    })
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch user jobs",
      error: error.message,
    })
  }
}

export async function syncStatus(eventData, req = null) {
  try {
    if (req?.user?.isBanned) {
      const error = new Error("User is banned")
      error.statusCode = 403
      throw error
    }

    const {
      metadataCid,
      jobId,
      status,
      client,
      arbiter,
      title,
      freelancer,
      amountReleased,
      totalBudget,
      deadline,
      transactionHash,
      lastProcessedTx,
    } = eventData

    if (!status) {
      const error = new Error("status is required")
      error.statusCode = 400
      throw error
    }

    if (!CHAIN_JOB_STATUSES.has(status)) {
      const error = new Error("Invalid job status")
      error.statusCode = 400
      throw error
    }

    if (!metadataCid && !jobId) {
      const error = new Error("metadataCid or jobId is required")
      error.statusCode = 400
      throw error
    }

    const update = { status }

    if (jobId !== undefined) {
      update.jobId = String(jobId)
    }

    if (client) {
      const normalizedClient = normalizeWalletAddress(client)

      if (!isValidEvmAddress(normalizedClient)) {
        const error = new Error("Invalid client address")
        error.statusCode = 400
        throw error
      }

      update.client = normalizedClient
    }

    if (arbiter) {
      const normalizedArbiter = normalizeWalletAddress(arbiter)

      if (!isValidEvmAddress(normalizedArbiter)) {
        const error = new Error("Invalid arbiter address")
        error.statusCode = 400
        throw error
      }

      update.arbiter = normalizedArbiter
    }

    if (title) {
      update.title = String(title).trim()
    }

    if (metadataCid) {
      update.metadataCid = metadataCid
    }

    if (freelancer) {
      const normalizedFreelancer = normalizeWalletAddress(freelancer)

      if (!isValidEvmAddress(normalizedFreelancer)) {
        const error = new Error("Invalid freelancer address")
        error.statusCode = 400
        throw error
      }

      update.freelancer = normalizedFreelancer
    }

    if (amountReleased !== undefined) {
      const normalizedAmountReleased = normalizeBudgetString(amountReleased)

      if (!normalizedAmountReleased) {
        const error = new Error("amountReleased must be a stringified Wei amount")
        error.statusCode = 400
        throw error
      }

      update.amountReleased = normalizedAmountReleased
    }

    if (totalBudget !== undefined) {
      const normalizedTotalBudget = normalizeBudgetString(totalBudget)

      if (!normalizedTotalBudget) {
        const error = new Error("totalBudget must be a stringified Wei amount")
        error.statusCode = 400
        throw error
      }

      update.totalBudget = normalizedTotalBudget
    }

    if (deadline !== undefined) {
      const normalizedDeadline = normalizeDeadline(deadline)

      if (!normalizedDeadline) {
        const error = new Error("deadline must be a valid date")
        error.statusCode = 400
        throw error
      }

      update.deadline = normalizedDeadline
    }

    if (transactionHash) {
      const normalizedTransactionHash = normalizeTransactionHash(transactionHash)

      if (!isValidTransactionHash(normalizedTransactionHash)) {
        const error = new Error("Invalid transaction hash")
        error.statusCode = 400
        throw error
      }

      update.transactionHash = normalizedTransactionHash
    }

    if (lastProcessedTx) {
      update.lastProcessedTx = String(lastProcessedTx)
    }

    const query = buildJobQuery({
      metadataCid,
      jobId,
      transactionHash,
      client,
    })

    if (!query) {
      const error = new Error("No valid job lookup reference was provided")
      error.statusCode = 400
      throw error
    }

    let job = await jobModel.findOneAndUpdate(
      query,
      { $set: update },
      { returnDocument: "after" },
    )

    if (!job && status === "Open" && metadataCid && client && arbiter && title) {
      job = await jobModel.create({
        client: normalizeWalletAddress(client),
        arbiter: normalizeWalletAddress(arbiter),
        title: String(title).trim(),
        metadataCid,
        totalBudget: update.totalBudget ?? "0",
        amountReleased: update.amountReleased ?? "0",
        status,
        deadline: update.deadline ?? new Date(),
        jobId: update.jobId,
        transactionHash: update.transactionHash ?? null,
        lastProcessedTx: update.lastProcessedTx,
      })
    }

    if (!job) {
      const error = new Error("Job not found")
      error.statusCode = 404
      throw error
    }

    return job
  } catch (error) {
    if (error.statusCode) {
      throw error
    }

    const wrappedError = new Error(error.message || "Failed to sync job status")
    wrappedError.statusCode = 500
    throw wrappedError
  }
}
