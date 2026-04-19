import mongoose from "mongoose"

const jobSchema = new mongoose.Schema(
  {
    // 1. Blockchain Identification
    jobId: {
      type: String,
      trim: true,
    },
    
    // 2. Roles (Wallet Addresses)
    client: {
      type: String,
      required: true,
      lowercase: true // Contract 'client' address [cite: 2, 17]
    },
    freelancer: {
      type: String,
      lowercase: true,
      default: null // Contract 'freelancer' address [cite: 2, 17]
    },
    arbiter: {
      type: String,
      required: true,
      lowercase: true // Contract 'arbiter' address [cite: 2, 17]
    },

    // 3. Content Details
    title: {
      type: String,
      required: true,
      trim: true // From 'postJob' title [cite: 14]
    },
    metadataCid: {
      type: String,
      required: true,
      trim: true,
    },
    transactionHash: {
      type: String,
      default: null,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      default: null,
      trim: true,
    },
    referralWallet: {
      type: String,
      default: null,
      lowercase: true,
      trim: true,
    },
    milestoneCount: {
      type: Number,
      default: 0,
      min: 0,
      max: 4,
    },
    submissionCid: {
      type: String,
      default: null,
      trim: true,
    },
    submissionUrl: {
      type: String,
      default: null,
      trim: true,
    },
    submissionFileName: {
      type: String,
      default: null,
      trim: true,
    },
    submissionNotes: {
      type: String,
      default: null,
      trim: true,
    },
    clientReviewNotes: {
      type: String,
      default: null,
      trim: true,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    tags: [{
      type: String,
      lowercase: true
    }], // Easy filtering ke liye
    applications: [
      {
        freelancer: {
          type: String,
          required: true,
          lowercase: true,
          trim: true,
        },
        roadmap: {
          type: String,
          required: true,
          trim: true,
          maxlength: 2000,
        },
        status: {
          type: String,
          enum: ["Applied", "Selected", "Declined"],
          default: "Applied",
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    // 4. Financials (STRICTLY AS STRINGS)
    totalBudget: {
      type: String,
      required: true // In Wei (BigInt compatibility)
    },
    amountReleased: {
      type: String,
      default: "0" // For partial payment tracking [cite: 54]
    },

    // 5. Status Management (Match Solidity Enum)
    status: {
      type: String,
      enum: ["Pending", "Open", "InProgress", "InReview", "Completed", "Disputed", "Resolved", "Cancelled"],
      default: "Open" // Match 'JobStatus' enum 
    },

    // 6. Timeline
    deadline: {
      type: Date,
      required: true // Convert Unix timestamp from contract 
    },
    
    // 7. Indexer Tracking
    lastProcessedTx: {
      type: String // To prevent double-processing in listener.js
    }
  },
  {
    timestamps: true // createdAt aur updatedAt auto-manage honge
  }
)

// Search optimization ke liye indexing
jobSchema.index(
  { jobId: 1 },
  {
    unique: true,
    partialFilterExpression: { jobId: { $exists: true, $type: "string" } },
  },
)
jobSchema.index({ client: 1, status: 1 })
jobSchema.index({ freelancer: 1, status: 1 })
jobSchema.index({ metadataCid: 1 }, { unique: true })
jobSchema.index(
  { transactionHash: 1 },
  {
    unique: true,
    partialFilterExpression: {
      transactionHash: { $exists: true, $type: "string" },
    },
  },
)

const jobModel = mongoose.model("Job", jobSchema)
export default jobModel
