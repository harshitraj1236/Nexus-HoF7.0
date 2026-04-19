import jwt from "jsonwebtoken"
import userModel from "../models/user.model.js"
import { applyBanStatus } from "../utils/userPolicy.js"

const ACCESS_TOKEN_SECRET =
  process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET

function extractBearerToken(authorizationHeader = "") {
  const [scheme, token] = authorizationHeader.split(" ")

  if (scheme !== "Bearer" || !token) {
    return null
  }

  return token.trim()
}

export async function authenticateUser(req, res, next) {
  try {
    const token = extractBearerToken(req.headers.authorization)

    if (!token) {
      return res.status(401).json({
        message: "Authorization token is required",
      })
    }

    if (!ACCESS_TOKEN_SECRET) {
      return res.status(500).json({
        message: "ACCESS_TOKEN_SECRET is not configured",
      })
    }

    let decodedToken

    try {
      // Verify signature and expiry before trusting token claims.
      decodedToken = jwt.verify(token, ACCESS_TOKEN_SECRET)
    } catch {
      return res.status(401).json({
        message: "Invalid or expired token",
      })
    }

    if (decodedToken.tokenType !== "access") {
      return res.status(401).json({
        message: "Invalid access token",
      })
    }

    // Load the current user document instead of trusting stale token data.
    const user = await userModel.findById(decodedToken.sub)

    if (!user) {
      return res.status(401).json({
        message: "User not found or token is no longer valid",
      })
    }

    // Enforce the reputation-based ban rule on every authenticated request.
    if (applyBanStatus(user)) {
      await user.save()
      return res.status(403).json({
        message: "User is banned",
      })
    }

    if (user.isBanned) {
      return res.status(403).json({
        message: "User is banned",
      })
    }

    req.user = user
    next()
  } catch (error) {
    return res.status(500).json({
      message: "Authentication failed",
      error: error.message,
    })
  }
}

export function authorizeRole(allowedRole) {
  return function roleAuthorizationMiddleware(req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required",
      })
    }

    if (req.user.role !== allowedRole) {
      return res.status(403).json({
        message: `Forbidden: ${allowedRole} role required`,
      })
    }

    return next()
  }
}

export default authenticateUser
