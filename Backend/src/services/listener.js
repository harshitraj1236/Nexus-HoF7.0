import mongoose from "mongoose"
import { Contract, WebSocketProvider } from "ethers"
import userModel from "../models/user.model.js"
import contractAddress from "../constants/contractAddress.js"
import nexusEscrowAbi from "../constants/abi.json" with { type: "json" }
import { syncStatus } from "../controllers/job.controller.js"
import { applyBanStatus } from "../utils/userPolicy.js"

const RECONNECT_DELAY_MS = 5000

let provider = null
let contract = null
let reconnectTimer = null
let listenersBound = false

function normalizeWalletAddress(walletAddress = "") {
  return walletAddress.trim().toLowerCase()
}

function bigintToString(value) {
  return BigInt(value ?? 0).toString()
}

function addWeiStrings(leftValue = "0", rightValue = "0") {
  return (BigInt(leftValue) + BigInt(rightValue)).toString()
}

function deadlineFromChain(value) {
  const unixSeconds = Number(BigInt(value ?? 0))
  return new Date(unixSeconds * 1000)
}

function ensureConfig() {
  if (!process.env.RPC_WSS_URL || !contractAddress || contractAddress === "0xYourContractAddress") {
    throw new Error("RPC_WSS_URL and CONTRACT_ADDRESS must be configured")
  }
}

function scheduleReconnect(reason) {
  if (reconnectTimer) {
    return
  }

  console.warn(`[listener] reconnect scheduled in 5s: ${reason}`)

  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null
    await startListener()
  }, RECONNECT_DELAY_MS)
}

async function ensureMongooseReady() {
  if (mongoose.connection.readyState !== 1) {
    throw new Error("MongoDB connection is not ready for indexing")
  }
}

async function findOrCreateUser(walletAddress) {
  const normalizedWalletAddress = normalizeWalletAddress(walletAddress)

  let user = await userModel
    .findOne({ walletAddress: normalizedWalletAddress })
    .select("+processedTransactions")

  if (user) {
    return user
  }

  user = await userModel.create({
    username: `user_${normalizedWalletAddress.slice(2, 8)}`,
    walletAddress: normalizedWalletAddress,
  })

  return userModel
    .findById(user._id)
    .select("+processedTransactions")
}

async function markProcessed(user, transactionHash) {
  if (!user.processedTransactions.includes(transactionHash)) {
    user.processedTransactions.push(transactionHash)
  }

  applyBanStatus(user)
  await user.save()
}

function alreadyProcessed(user, transactionHash) {
  return user.processedTransactions.includes(transactionHash)
}

async function handleJobPosted(jobId, client, arbiter, title, metadataCid, totalBudget, deadline, event) {
  try {
    await ensureMongooseReady()

    const transactionHash = event.log.transactionHash
    const user = await findOrCreateUser(client)

    if (alreadyProcessed(user, transactionHash)) {
      console.log(`[listener] JobPosted skipped (duplicate tx): ${transactionHash}`)
      return
    }

    const job = await syncStatus({
      jobId,
      status: "Open",
      client,
      arbiter,
      title,
      metadataCid,
      totalBudget,
      deadline,
      transactionHash,
      lastProcessedTx: transactionHash,
    })

    user.stats.offered += 1
    await markProcessed(user, transactionHash)

    console.log(
      `[listener] JobPosted indexed jobId=${job.jobId} metadataCid=${job.metadataCid} client=${job.client} budget=${job.totalBudget}`,
    )
  } catch (error) {
    console.error("[listener] JobPosted handler failed:", error)
  }
}

async function handleJobStarted(jobId, freelancer, event) {
  try {
    await ensureMongooseReady()

    const transactionHash = event.log.transactionHash
    const user = await findOrCreateUser(freelancer)

    if (alreadyProcessed(user, transactionHash)) {
      console.log(`[listener] JobStarted skipped (duplicate tx): ${transactionHash}`)
      return
    }

    const normalizedFreelancer = normalizeWalletAddress(freelancer)
    const job = await syncStatus({
      jobId,
      status: "InProgress",
      freelancer: normalizedFreelancer,
      lastProcessedTx: transactionHash,
    })

    if (!job) {
      console.warn(`[listener] JobStarted missing jobId=${String(jobId)}`)
      return
    }

    user.stats.taken += 1
    await markProcessed(user, transactionHash)

    console.log(
      `[listener] JobStarted indexed jobId=${job.jobId} freelancer=${normalizedFreelancer}`,
    )
  } catch (error) {
    console.error("[listener] JobStarted handler failed:", error)
  }
}

async function handleWorkSubmitted(jobId, event) {
  try {
    await ensureMongooseReady()

    const transactionHash = event.log.transactionHash
    const job = await syncStatus({
      jobId,
      status: "InReview",
      lastProcessedTx: transactionHash,
    })

    if (!job) {
      console.warn(`[listener] WorkSubmitted missing jobId=${String(jobId)}`)
      return
    }

    console.log(`[listener] WorkSubmitted indexed jobId=${job.jobId}`)
  } catch (error) {
    console.error("[listener] WorkSubmitted handler failed:", error)
  }
}

async function handleMilestoneApproved(jobId, _milestoneIndex, payout, event) {
  try {
    await ensureMongooseReady()

    const transactionHash = event.log.transactionHash
    const onChainJob = await contract.jobs(jobId)
    const currentJob = await syncStatus({
      jobId,
      status: "InProgress",
      amountReleased: bigintToString(onChainJob.amountReleased),
      lastProcessedTx: transactionHash,
    })

    if (!currentJob) {
      console.warn(`[listener] MilestoneApproved missing jobId=${String(jobId)}`)
      return
    }

    console.log(
      `[listener] MilestoneApproved indexed jobId=${currentJob.jobId} released=${currentJob.amountReleased}`,
    )
  } catch (error) {
    console.error("[listener] MilestoneApproved handler failed:", error)
  }
}

async function handleRevisionRequested(jobId, _milestoneIndex, _reason, event) {
  try {
    await ensureMongooseReady()

    const transactionHash = event.log.transactionHash
    const job = await syncStatus({
      jobId,
      status: "InProgress",
      lastProcessedTx: transactionHash,
    })

    if (!job) {
      console.warn(`[listener] RevisionRequested missing jobId=${String(jobId)}`)
      return
    }

    console.log(`[listener] RevisionRequested indexed jobId=${job.jobId}`)
  } catch (error) {
    console.error("[listener] RevisionRequested handler failed:", error)
  }
}

async function handleDisputeRaised(jobId, _milestoneIndex, _raisedBy, event) {
  try {
    await ensureMongooseReady()

    const transactionHash = event.log.transactionHash
    const job = await syncStatus({
      jobId,
      status: "Disputed",
      lastProcessedTx: transactionHash,
    })

    if (!job) {
      console.warn(`[listener] DisputeRaised missing jobId=${String(jobId)}`)
      return
    }

    console.log(`[listener] DisputeRaised indexed jobId=${job.jobId}`)
  } catch (error) {
    console.error("[listener] DisputeRaised handler failed:", error)
  }
}

async function handleDisputeResolved(jobId, freelancerWon, amountMoved, event) {
  try {
    await ensureMongooseReady()

    const transactionHash = event.log.transactionHash
    const onChainJob = await contract.jobs(jobId)
    const job = await syncStatus({
      jobId,
      status: freelancerWon ? "Completed" : "Resolved",
      amountReleased: bigintToString(onChainJob.amountReleased),
      lastProcessedTx: transactionHash,
    })

    if (!job) {
      console.warn(`[listener] DisputeResolved missing jobId=${String(jobId)}`)
      return
    }

    console.log(
      `[listener] DisputeResolved indexed jobId=${job.jobId} freelancerWon=${freelancerWon}`,
    )
  } catch (error) {
    console.error("[listener] DisputeResolved handler failed:", error)
  }
}

async function handleJobCompleted(jobId, freelancer, payout, event) {
  try {
    await ensureMongooseReady()

    const transactionHash = event.log.transactionHash
    const user = await findOrCreateUser(freelancer)

    if (alreadyProcessed(user, transactionHash)) {
      console.log(`[listener] JobCompleted skipped (duplicate tx): ${transactionHash}`)
      return
    }

    const normalizedFreelancer = normalizeWalletAddress(freelancer)
    const payoutAsString = bigintToString(payout)

    const job = await syncStatus({
      jobId,
      status: "Completed",
      freelancer: normalizedFreelancer,
      amountReleased: payoutAsString,
      lastProcessedTx: transactionHash,
    })

    if (!job) {
      console.warn(`[listener] JobCompleted missing jobId=${String(jobId)}`)
      return
    }

    user.totalEarned = addWeiStrings(user.totalEarned, payoutAsString)
    user.stats.completed += 1
    await markProcessed(user, transactionHash)

    console.log(
      `[listener] JobCompleted indexed jobId=${job.jobId} freelancer=${normalizedFreelancer} payout=${payoutAsString}`,
    )
  } catch (error) {
    console.error("[listener] JobCompleted handler failed:", error)
  }
}

async function handleReviewLeft(reviewee, newReputationScore, event) {
  try {
    await ensureMongooseReady()

    const transactionHash = event.log.transactionHash
    const user = await findOrCreateUser(reviewee)

    if (alreadyProcessed(user, transactionHash)) {
      console.log(`[listener] ReviewLeft skipped (duplicate tx): ${transactionHash}`)
      return
    }

    user.reputationScore = Number(newReputationScore)
    applyBanStatus(user)

    await markProcessed(user, transactionHash)

    console.log(
      `[listener] ReviewLeft indexed reviewee=${user.walletAddress} reputation=${user.reputationScore} banned=${user.isBanned}`,
    )
  } catch (error) {
    console.error("[listener] ReviewLeft handler failed:", error)
  }
}

function bindContractListeners() {
  if (!contract || listenersBound) {
    return
  }

  contract.on("JobPosted", handleJobPosted)
  contract.on("JobStarted", handleJobStarted)
  contract.on("WorkSubmitted", handleWorkSubmitted)
  contract.on("MilestoneApproved", handleMilestoneApproved)
  contract.on("RevisionRequested", handleRevisionRequested)
  contract.on("DisputeRaised", handleDisputeRaised)
  contract.on("DisputeResolved", handleDisputeResolved)
  contract.on("JobCompleted", handleJobCompleted)
  contract.on("ReviewLeft", handleReviewLeft)

  listenersBound = true
  console.log("[listener] contract listeners bound")
}

function bindProviderLifecycle() {
  const websocket = provider?.websocket

  if (!websocket || websocket.__nexusBound) {
    return
  }

  websocket.__nexusBound = true

  websocket.on("open", () => {
    console.log("[listener] websocket connected")
  })

  websocket.on("close", (code) => {
    console.warn(`[listener] websocket closed with code=${code}`)
    listenersBound = false
    scheduleReconnect(`socket closed (${code})`)
  })

  websocket.on("error", (error) => {
    console.error("[listener] websocket error:", error)
    listenersBound = false
    scheduleReconnect("socket error")
  })
}

export async function startListener() {
  try {
    ensureConfig()

    if (provider) {
      try {
        provider.removeAllListeners()
        provider.destroy()
      } catch {
        // Ignore cleanup issues during reconnect.
      }
    }

    provider = new WebSocketProvider(process.env.RPC_WSS_URL)
    contract = new Contract(
      contractAddress,
      nexusEscrowAbi,
      provider,
    )

    listenersBound = false
    bindProviderLifecycle()
    bindContractListeners()

    console.log("[listener] Nexus escrow listener started")
    return contract
  } catch (error) {
    console.error("[listener] failed to start listener:", error)
    scheduleReconnect(error.message || "startup failure")
    return null
  }
}

export async function stopListener() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }

  if (contract) {
    contract.removeAllListeners()
  }

  if (provider) {
    provider.removeAllListeners()
    provider.destroy()
  }

  contract = null
  provider = null
  listenersBound = false
  console.log("[listener] Nexus escrow listener stopped")
}

export default startListener
