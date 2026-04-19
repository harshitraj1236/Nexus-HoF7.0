import { BrowserProvider, Contract, ZeroAddress } from "ethers"

const NEXUS_ESCROW_ABI = [
  "function calculatePlatformFee(uint256 totalBudget) view returns (uint256)",
  "function postJob(string title,string metadataCid,address arbiter,uint64 deadline,string[] milestoneTitles,uint256[] milestoneAmounts,address referralWallet) payable returns (uint256)",
  "function assignFreelancer(uint256 jobId,address freelancer)",
  "function submitWork(uint256 jobId,uint8 milestoneIndex,string workCid)",
  "function requestRevision(uint256 jobId,uint8 milestoneIndex,string reason)",
  "function approveMilestone(uint256 jobId,uint8 milestoneIndex)",
  "function autoApproveMilestone(uint256 jobId,uint8 milestoneIndex)",
  "function raiseDispute(uint256 jobId,uint8 milestoneIndex)",
  "function voteOnDispute(uint256 jobId,bool supportFreelancer)",
  "function resolveDispute(uint256 jobId)",
  "function jobs(uint256 jobId) view returns (address client,address freelancer,address arbiter,address referralWallet,string title,string metadataCid,uint256 totalBudget,uint256 amountReleased,uint64 deadline,uint64 disputeOpenedAt,uint8 milestoneCount,uint8 currentMilestone,uint8 disputedMilestone,uint8 status,bool exists)",
  "function getMilestone(uint256 jobId,uint8 milestoneIndex) view returns ((string title,uint256 amount,string workCid,bool submitted,bool approved,uint64 submittedAt,uint64 approvedAt,uint8 revisionCount))",
  "event JobPosted(uint256 indexed jobId,address indexed client,address indexed arbiter,string title,string metadataCid,uint256 totalBudget,uint256 deadline)",
]

const CONTRACT_ADDRESS =
  import.meta.env.VITE_NEXUS_ESCROW_ADDRESS || "0xYourContractAddress"

export function isEscrowContractConfigured() {
  return Boolean(
    CONTRACT_ADDRESS && CONTRACT_ADDRESS !== "0xYourContractAddress",
  )
}

function assertContractConfigured() {
  if (!isEscrowContractConfigured()) {
    throw new Error("VITE_NEXUS_ESCROW_ADDRESS is not configured for the frontend")
  }
}

function normalizeJobTuple(jobTuple) {
  return {
    client: jobTuple.client,
    freelancer: jobTuple.freelancer,
    arbiter: jobTuple.arbiter,
    referralWallet: jobTuple.referralWallet,
    title: jobTuple.title,
    metadataCid: jobTuple.metadataCid,
    totalBudget: jobTuple.totalBudget.toString(),
    amountReleased: jobTuple.amountReleased.toString(),
    deadline: Number(jobTuple.deadline),
    disputeOpenedAt: Number(jobTuple.disputeOpenedAt),
    milestoneCount: Number(jobTuple.milestoneCount),
    currentMilestone: Number(jobTuple.currentMilestone),
    disputedMilestone: Number(jobTuple.disputedMilestone),
    status: Number(jobTuple.status),
    exists: Boolean(jobTuple.exists),
  }
}

function normalizeMilestoneTuple(milestoneTuple) {
  return {
    title: milestoneTuple.title,
    amount: milestoneTuple.amount.toString(),
    workCid: milestoneTuple.workCid,
    submitted: Boolean(milestoneTuple.submitted),
    approved: Boolean(milestoneTuple.approved),
    submittedAt: Number(milestoneTuple.submittedAt),
    approvedAt: Number(milestoneTuple.approvedAt),
    revisionCount: Number(milestoneTuple.revisionCount),
  }
}

async function getBrowserProvider(providerLike) {
  if (!providerLike) {
    throw new Error("Connect your wallet first")
  }

  return new BrowserProvider(providerLike)
}

async function getWritableContract(providerLike) {
  assertContractConfigured()
  const browserProvider = await getBrowserProvider(providerLike)
  const signer = await browserProvider.getSigner()

  return {
    signer,
    contract: new Contract(CONTRACT_ADDRESS, NEXUS_ESCROW_ABI, signer),
  }
}

async function getReadableContract(providerLike) {
  assertContractConfigured()
  const browserProvider = await getBrowserProvider(providerLike)
  return new Contract(CONTRACT_ADDRESS, NEXUS_ESCROW_ABI, browserProvider)
}

function parseJobPostedFromReceipt(receipt, contract) {
  for (const log of receipt.logs) {
    try {
      const parsedLog = contract.interface.parseLog(log)

      if (parsedLog?.name === "JobPosted") {
        return {
          jobId: parsedLog.args.jobId.toString(),
          client: parsedLog.args.client,
          arbiter: parsedLog.args.arbiter,
          metadataCid: parsedLog.args.metadataCid,
        }
      }
    } catch {
      continue
    }
  }

  return null
}

export function getEscrowContractAddress() {
  return CONTRACT_ADDRESS
}

export function getDefaultReferralWallet(currentUser) {
  return currentUser?.walletAddress || ZeroAddress
}

export async function createOnChainJob({
  provider,
  title,
  metadataCid,
  arbiter,
  deadline,
  milestones,
  referralWallet,
}) {
  const { contract } = await getWritableContract(provider)
  const milestoneTitles = milestones.map((milestone) => milestone.title.trim())
  const milestoneAmounts = milestones.map((milestone) => BigInt(milestone.amountWei))
  const totalBudget = milestoneAmounts.reduce((sum, amount) => sum + amount, 0n)
  const platformFee = BigInt(await contract.calculatePlatformFee(totalBudget))
  const deadlineSeconds = Math.floor(new Date(deadline).getTime() / 1000)

  const transaction = await contract.postJob(
    title.trim(),
    metadataCid,
    arbiter,
    deadlineSeconds,
    milestoneTitles,
    milestoneAmounts,
    referralWallet || ZeroAddress,
    {
      value: totalBudget + platformFee,
    },
  )

  const receipt = await transaction.wait()
  const postedJob = parseJobPostedFromReceipt(receipt, contract)

  return {
    transactionHash: transaction.hash,
    receipt,
    jobId: postedJob?.jobId ?? null,
  }
}

export async function assignFreelancerToJob({ provider, jobId, freelancer }) {
  const { contract } = await getWritableContract(provider)
  const transaction = await contract.assignFreelancer(jobId, freelancer)
  await transaction.wait()
  return transaction.hash
}

export async function submitWorkOnChain({
  provider,
  jobId,
  milestoneIndex,
  workCid,
}) {
  const { contract } = await getWritableContract(provider)
  const transaction = await contract.submitWork(jobId, milestoneIndex, workCid)
  await transaction.wait()
  return transaction.hash
}

export async function approveMilestoneOnChain({ provider, jobId, milestoneIndex }) {
  const { contract } = await getWritableContract(provider)
  const transaction = await contract.approveMilestone(jobId, milestoneIndex)
  await transaction.wait()
  return transaction.hash
}

export async function requestRevisionOnChain({
  provider,
  jobId,
  milestoneIndex,
  reason,
}) {
  const { contract } = await getWritableContract(provider)
  const transaction = await contract.requestRevision(jobId, milestoneIndex, reason)
  await transaction.wait()
  return transaction.hash
}

export async function raiseDisputeOnChain({ provider, jobId, milestoneIndex }) {
  const { contract } = await getWritableContract(provider)
  const transaction = await contract.raiseDispute(jobId, milestoneIndex)
  await transaction.wait()
  return transaction.hash
}

export async function voteOnDisputeOnChain({
  provider,
  jobId,
  supportFreelancer,
}) {
  const { contract } = await getWritableContract(provider)
  const transaction = await contract.voteOnDispute(jobId, supportFreelancer)
  await transaction.wait()
  return transaction.hash
}

export async function resolveDisputeOnChain({ provider, jobId }) {
  const { contract } = await getWritableContract(provider)
  const transaction = await contract.resolveDispute(jobId)
  await transaction.wait()
  return transaction.hash
}

export async function fetchOnChainJob({ provider, jobId }) {
  if (!jobId) {
    return null
  }

  const contract = await getReadableContract(provider)
  const jobTuple = await contract.jobs(jobId)

  if (!jobTuple.exists) {
    return null
  }

  const normalizedJob = normalizeJobTuple(jobTuple)
  const currentMilestone =
    normalizedJob.currentMilestone < normalizedJob.milestoneCount
      ? await contract.getMilestone(jobId, normalizedJob.currentMilestone)
      : null

  return {
    ...normalizedJob,
    currentMilestoneData: currentMilestone
      ? normalizeMilestoneTuple(currentMilestone)
      : null,
  }
}
