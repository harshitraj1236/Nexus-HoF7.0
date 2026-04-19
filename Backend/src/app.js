import cookieParser from "cookie-parser"
import express from "express"
import jobRouter from "./routes/job.route.js"
import errorHandler, { notFoundHandler } from "./middlewares/error.middleware.js"
import ipfsRouter from "./routes/ipfs.route.js"
import userRouter from "./routes/user.routes.js"

const app = express()

app.use(cookieParser())
app.use(express.json())
app.use("/api/ipfs", ipfsRouter)
app.use("/api/jobs", jobRouter)
app.use("/api/users", userRouter)
app.use(notFoundHandler)
app.use(errorHandler)

export default app
