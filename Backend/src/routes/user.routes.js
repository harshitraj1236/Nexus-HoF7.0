import { Router } from "express"
import {
  getNonce,
  getProfile,
  refreshToken,
  syncRegistration,
  updateMetadata,
  verifySignature,
} from "../controllers/auth.controller.js"
import authenticateUser from "../middlewares/auth.middleware.js"
import { authRateLimiter } from "../middlewares/rateLimiter.middleware.js"

const userRouter = Router()

userRouter.post("/auth/nonce", authRateLimiter, getNonce)
userRouter.post("/auth/verify", authRateLimiter, verifySignature)
userRouter.post("/refresh-token", refreshToken)
userRouter.get("/profile/:walletAddress", getProfile)
userRouter.patch("/sync-registration", authenticateUser, syncRegistration)
userRouter.patch("/metadata", authenticateUser, updateMetadata)

export default userRouter
