import rateLimit from "express-rate-limit"

const RATE_LIMIT_MESSAGE = {
  message: "Request Limit Exceeded!",
}

function getRateLimitKey(req) {
  const authenticatedWalletAddress = req.user?.walletAddress

  if (
    authenticatedWalletAddress &&
    typeof authenticatedWalletAddress === "string"
  ) {
    return authenticatedWalletAddress.trim().toLowerCase()
  }

  const walletAddress = req.body?.walletAddress

  if (walletAddress && typeof walletAddress === "string") {
    return walletAddress.trim().toLowerCase()
  }

  return req.ip
}

function shouldSkipRateLimit() {
  return process.env.NODE_ENV === "development"
}

function createLimiter({ windowMs, limit }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: shouldSkipRateLimit,
    keyGenerator: getRateLimitKey,
    handler: (_req, res) => {
      return res.status(429).json(RATE_LIMIT_MESSAGE)
    },
  })
}

export const authRateLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
})

export const jobUploadRateLimiter = createLimiter({
  windowMs: 10 * 60 * 1000,
  limit: 3,
})

export default {
  authRateLimiter,
  jobUploadRateLimiter,
}
