import mongoose from "mongoose"

const evmWalletAddressRegex = /^0x[a-fA-F0-9]{40}$/
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
    },

    fullName: {
      type: String,
      trim: true,
      maxlength: 60,
      default: null,
    },

    walletAddress: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      validate: {
        validator(value) {
          return evmWalletAddressRegex.test(value)
        },
        message: "Invalid wallet address",
      },
    },

    metadataURI: {
      type: String,
      default: null,
      trim: true,
    },

    reputationScore: {
      type: Number,
      default: 5000,
      min: 0,
      max: 5000,
    },

    totalEarned: {
      type: String,
      default: "0",
    },

    nonce: {
      type: String,
      select: false,
      default: null,
    },

    nonceExpiresAt: {
      type: Date,
      select: false,
      default: null,
    },

    refreshTokenHash: {
      type: String,
      select: false,
      default: null,
    },

    refreshTokenExpiresAt: {
      type: Date,
      select: false,
      default: null,
    },

    role: {
      type: String,
      enum: ["CLIENT", "FREELANCER"],
      default: null,
    },

    walletProvider: {
      type: String,
      enum: ["METAMASK", "PHANTOM"],
      default: null,
    },

    skills: {
      type: [String],
      default: [],
    },

    isBanned: {
      type: Boolean,
      default: false,
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    stats: {
      offered: { type: Number, default: 0 },
      paid: { type: Number, default: 0 },
      taken: { type: Number, default: 0 },
      completed: { type: Number, default: 0 },
    },

    processedTransactions: {
      type: [String],
      default: [],
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      versionKey: false,
      transform: (_doc, ret) => {
        delete ret.nonce
        delete ret.nonceExpiresAt
        delete ret.refreshTokenHash
        delete ret.refreshTokenExpiresAt
        delete ret.processedTransactions
        return ret
      },
    },
  },
)

userSchema.pre("validate", function normalizeUserState() {
  if (this.walletAddress) {
    this.walletAddress = this.walletAddress.toLowerCase()
  }

  if (this.role !== "FREELANCER") {
    this.skills = []
  }
})

userSchema.methods.setRefreshToken = function setRefreshToken(refreshTokenHash) {
  this.refreshTokenHash = refreshTokenHash
  this.refreshTokenExpiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS)
}

userSchema.methods.clearRefreshToken = function clearRefreshToken() {
  this.refreshTokenHash = null
  this.refreshTokenExpiresAt = null
}

const userModel = mongoose.model("User", userSchema)

export default userModel
