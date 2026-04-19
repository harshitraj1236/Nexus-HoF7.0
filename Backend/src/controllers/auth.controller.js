import crypto from "node:crypto"
import jwt from "jsonwebtoken"
import { verifyMessage } from "ethers"
import userModel from "../models/user.model.js"
import { applyBanStatus } from "../utils/userPolicy.js"

const ACCESS_TOKEN_SECRET =
  process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET
const REFRESH_TOKEN_SECRET =
  process.env.REFRESH_TOKEN_SECRET || process.env.JWT_SECRET
const NONCE_TTL_MS = 10 * 60 * 1000
const ACCESS_TOKEN_TTL = "15m"
const REFRESH_TOKEN_TTL = "7d"
const REFRESH_COOKIE_NAME = "nexus_refresh_token"
const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

function normalizeWalletAddress(walletAddress = "") {
  return walletAddress.trim().toLowerCase()
}

function normalizeOptionalText(value, maxLength) {
  if (value === undefined || value === null) {
    return undefined
  }

  const normalizedValue = String(value).trim()

  if (!normalizedValue) {
    return null
  }

  return normalizedValue.slice(0, maxLength)
}

function normalizeWalletProvider(walletProvider) {
  const normalizedProvider = normalizeOptionalText(walletProvider, 20)

  if (!normalizedProvider) {
    return normalizedProvider
  }

  const uppercasedProvider = normalizedProvider.toUpperCase()

  if (uppercasedProvider === "METAMASK" || uppercasedProvider === "PHANTOM") {
    return uppercasedProvider
  }

  return undefined
}

function normalizeSkills(skills) {
  if (!Array.isArray(skills)) {
    return undefined
  }

  return skills
    .map((skill) => String(skill ?? "").trim())
    .filter(Boolean)
    .slice(0, 20)
}

function createHttpError(statusCode, message) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function ensureTokenConfig() {
  if (!ACCESS_TOKEN_SECRET || !REFRESH_TOKEN_SECRET) {
    throw createHttpError(
      500,
      "ACCESS_TOKEN_SECRET and REFRESH_TOKEN_SECRET must be configured",
    )
  }
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex")
}

function signAccessToken(user) {
  ensureTokenConfig()

  return jwt.sign(
    {
      sub: user._id.toString(),
      walletAddress: user.walletAddress,
      role: user.role ?? null,
      tokenType: "access",
    },
    ACCESS_TOKEN_SECRET,
    { expiresIn: ACCESS_TOKEN_TTL },
  )
}

function signRefreshToken(user) {
  ensureTokenConfig()

  return jwt.sign(
    {
      sub: user._id.toString(),
      walletAddress: user.walletAddress,
      tokenType: "refresh",
      nonce: crypto.randomUUID(),
    },
    REFRESH_TOKEN_SECRET,
    { expiresIn: REFRESH_TOKEN_TTL },
  )
}

function buildProfileResponse(user) {
  const profile = user.toJSON()
  const taken = user.stats?.taken ?? 0
  const completed = user.stats?.completed ?? 0
  const offered = user.stats?.offered ?? 0
  const paid = user.stats?.paid ?? 0

  return {
    ...profile,
    computedStats: {
      completionRate: taken > 0 ? (completed / taken) * 100 : 0,
      paymentRate: offered > 0 ? (paid / offered) * 100 : 0,
    },
  }
}

function getRefreshCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/users/refresh-token",
    maxAge: REFRESH_COOKIE_MAX_AGE_MS,
  }
}

function setRefreshTokenCookie(res, refreshToken) {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions())
}

function clearRefreshTokenCookie(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions())
}

async function issueSessionTokens(user, res) {
  const accessToken = signAccessToken(user)
  const refreshToken = signRefreshToken(user)

  user.setRefreshToken(hashToken(refreshToken))
  await user.save()
  setRefreshTokenCookie(res, refreshToken)

  return accessToken
}

async function loadUserWithNonce(walletAddress) {
  return userModel
    .findOne({ walletAddress })
    .select("+nonce +nonceExpiresAt +refreshTokenHash +refreshTokenExpiresAt")
}

export async function getNonce(req, res) {
  try {
    const walletAddress = normalizeWalletAddress(req.body.walletAddress)

    if (!walletAddress) {
      throw createHttpError(400, "walletAddress is required")
    }

    const nonce = crypto.randomUUID()
    const user = await userModel.findOneAndUpdate(
      { walletAddress },
      {
        $set: {
          walletAddress,
          nonce,
          nonceExpiresAt: new Date(Date.now() + NONCE_TTL_MS),
        },
        $setOnInsert: {
          username: `user_${walletAddress.slice(2, 8)}`,
        },
      },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    ).select("+nonce +nonceExpiresAt")

    if (applyBanStatus(user)) {
      await user.save()
      throw createHttpError(403, "User is banned")
    }

    return res.status(200).json({
      message: "Nonce generated successfully",
      walletAddress: user.walletAddress,
      nonce: user.nonce,
      expiresAt: user.nonceExpiresAt,
    })
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to generate nonce",
    })
  }
}

export async function verifySignature(req, res) {
  try {
    const walletAddress = normalizeWalletAddress(req.body.walletAddress)
    const { signature, username, role, walletProvider } = req.body

    if (!walletAddress || !signature) {
      throw createHttpError(400, "walletAddress and signature are required")
    }

    const user = await loadUserWithNonce(walletAddress)

    if (!user || !user.nonce || !user.nonceExpiresAt) {
      throw createHttpError(404, "Nonce not found for this wallet")
    }

    if (user.nonceExpiresAt.getTime() < Date.now()) {
      user.nonce = null
      user.nonceExpiresAt = null
      await user.save()
      throw createHttpError(401, "Nonce expired")
    }

    if (applyBanStatus(user)) {
      await user.save()
      throw createHttpError(403, "User is banned")
    }

    const recoveredAddress = normalizeWalletAddress(
      verifyMessage(user.nonce, signature),
    )

    if (recoveredAddress !== user.walletAddress) {
      throw createHttpError(401, "Invalid signature")
    }

    if (username) {
      user.username = username
    }

    if (role) {
      user.role = role
    }

    const normalizedWalletProvider = normalizeWalletProvider(walletProvider)

    if (normalizedWalletProvider !== undefined) {
      user.walletProvider = normalizedWalletProvider
    }

    user.nonce = null
    user.nonceExpiresAt = null
    const accessToken = await issueSessionTokens(user, res)

    return res.status(200).json({
      message: "Login successful",
      accessToken,
      user: buildProfileResponse(user),
    })
  } catch (error) {
    clearRefreshTokenCookie(res)
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to verify signature",
    })
  }
}

export async function refreshToken(req, res) {
  try {
    ensureTokenConfig()

    const providedRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME]

    if (!providedRefreshToken) {
      throw createHttpError(401, "Refresh token is required")
    }

    let decodedRefreshToken

    try {
      decodedRefreshToken = jwt.verify(providedRefreshToken, REFRESH_TOKEN_SECRET)
    } catch {
      throw createHttpError(401, "Invalid or expired refresh token")
    }

    if (decodedRefreshToken.tokenType !== "refresh") {
      throw createHttpError(401, "Invalid refresh token")
    }

    const user = await userModel
      .findById(decodedRefreshToken.sub)
      .select("+refreshTokenHash +refreshTokenExpiresAt")

    if (!user) {
      throw createHttpError(401, "User not found or token is no longer valid")
    }

    if (
      !user.refreshTokenHash ||
      !user.refreshTokenExpiresAt ||
      user.refreshTokenExpiresAt.getTime() < Date.now()
    ) {
      user.clearRefreshToken()
      await user.save()
      throw createHttpError(401, "Refresh token expired")
    }

    if (user.refreshTokenHash !== hashToken(providedRefreshToken)) {
      user.clearRefreshToken()
      await user.save()
      throw createHttpError(401, "Refresh token reuse detected")
    }

    if (applyBanStatus(user)) {
      user.clearRefreshToken()
      await user.save()
      throw createHttpError(403, "User is banned")
    }

    const accessToken = await issueSessionTokens(user, res)

    return res.status(200).json({
      message: "Token refreshed successfully",
      accessToken,
      user: buildProfileResponse(user),
    })
  } catch (error) {
    clearRefreshTokenCookie(res)
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to refresh token",
    })
  }
}

export async function getProfile(req, res) {
  try {
    const walletAddress = normalizeWalletAddress(
      req.params.walletAddress || req.query.walletAddress || req.user?.walletAddress,
    )

    if (!walletAddress) {
      throw createHttpError(400, "walletAddress is required")
    }

    const user = await userModel.findOne({ walletAddress })

    if (!user) {
      throw createHttpError(404, "User not found")
    }

    if (applyBanStatus(user)) {
      await user.save()
      throw createHttpError(403, "User is banned")
    }

    return res.status(200).json({
      message: "Profile fetched successfully",
      profile: buildProfileResponse(user),
    })
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to fetch profile",
    })
  }
}

export async function syncRegistration(req, res) {
  try {
    const walletAddress = normalizeWalletAddress(
      req.user?.walletAddress || req.body.walletAddress,
    )
    const { username, metadataURI, role, walletProvider, fullName, skills } =
      req.body

    if (!walletAddress) {
      throw createHttpError(401, "Authenticated walletAddress is required")
    }

    const user = await userModel.findOne({ walletAddress })

    if (!user) {
      throw createHttpError(404, "User not found")
    }

    if (applyBanStatus(user)) {
      await user.save()
      throw createHttpError(403, "User is banned")
    }

    user.isVerified = true

    if (username) {
      user.username = username
    }

    if (role) {
      user.role = role
    }

    const normalizedWalletProvider = normalizeWalletProvider(walletProvider)

    if (normalizedWalletProvider !== undefined) {
      user.walletProvider = normalizedWalletProvider
    }

    const normalizedFullName = normalizeOptionalText(fullName, 60)

    if (normalizedFullName !== undefined) {
      user.fullName = normalizedFullName
    }

    const normalizedSkills = normalizeSkills(skills)

    if (user.role === "FREELANCER" && normalizedSkills !== undefined) {
      user.skills = normalizedSkills
    }

    if (metadataURI !== undefined) {
      user.metadataURI = metadataURI
    }

    await user.save()

    return res.status(200).json({
      message: "Registration synced successfully",
      user: buildProfileResponse(user),
    })
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to sync registration",
    })
  }
}

export async function updateMetadata(req, res) {
  try {
    const walletAddress = normalizeWalletAddress(
      req.user?.walletAddress || req.body.walletAddress,
    )
    const { metadataURI } = req.body

    if (!walletAddress) {
      throw createHttpError(401, "Authenticated walletAddress is required")
    }

    if (!metadataURI) {
      throw createHttpError(400, "metadataURI is required")
    }

    const user = await userModel.findOne({ walletAddress })

    if (!user) {
      throw createHttpError(404, "User not found")
    }

    if (applyBanStatus(user)) {
      await user.save()
      throw createHttpError(403, "User is banned")
    }

    user.metadataURI = metadataURI
    await user.save()

    return res.status(200).json({
      message: "Metadata updated successfully",
      user: buildProfileResponse(user),
    })
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to update metadata",
    })
  }
}
