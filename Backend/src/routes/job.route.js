import { Router } from "express"
import {
  applyToJob,
  assignFreelancer,
  attachJobTransactionHash,
  createJobMetadata,
  getAllOpenJobs,
  getJobDetails,
  getMyJobs,
  reviewSubmission,
  submitWork,
} from "../controllers/job.controller.js"
import authenticateUser, { authorizeRole } from "../middlewares/auth.middleware.js"
import { jobUploadRateLimiter } from "../middlewares/rateLimiter.middleware.js"
import multer from "multer"

const jobRouter = Router()
const upload = multer()

jobRouter.get("/open", getAllOpenJobs)
jobRouter.get("/me", authenticateUser, getMyJobs)
jobRouter.get("/:jobReference", getJobDetails)
jobRouter.patch(
  "/:jobId/apply",
  authenticateUser,
  authorizeRole("FREELANCER"),
  applyToJob,
)
jobRouter.patch(
  "/:jobId/assign",
  authenticateUser,
  authorizeRole("CLIENT"),
  assignFreelancer,
)
jobRouter.patch(
  "/metadata/:metadataCid/transaction",
  authenticateUser,
  attachJobTransactionHash,
)
jobRouter.patch(
  "/:jobId/submit",
  authenticateUser,
  authorizeRole("FREELANCER"),
  upload.single("workFile"),
  submitWork,
)
jobRouter.patch(
  "/:jobId/review",
  authenticateUser,
  authorizeRole("CLIENT"),
  reviewSubmission,
)
jobRouter.post(
  "/metadata",
  authenticateUser,
  authorizeRole("CLIENT"),
  jobUploadRateLimiter,
  createJobMetadata,
)

export default jobRouter
