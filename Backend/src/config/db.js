import dns from "node:dns"
import mongoose from "mongoose"

const DEFAULT_DATABASE_NAME = "Nexus"
const DEFAULT_DNS_SERVERS = ["8.8.8.8", "1.1.1.1"]

function ensureDatabaseName(connectionString) {
  try {
    const parsedUrl = new URL(connectionString)

    if (!parsedUrl.pathname || parsedUrl.pathname === "/") {
      parsedUrl.pathname = `/${DEFAULT_DATABASE_NAME}`
    }

    return parsedUrl.toString()
  } catch {
    return connectionString
  }
}

function configureDnsResolvers() {
  const configuredServers = process.env.MONGO_DNS_SERVERS
    ?.split(",")
    .map((server) => server.trim())
    .filter(Boolean)

  const nextServers =
    configuredServers?.length ? configuredServers : DEFAULT_DNS_SERVERS

  try {
    dns.setServers(nextServers)
  } catch {
    // Ignore invalid local DNS overrides and let the system resolver continue.
  }
}

function buildMongoConnectionError(error) {
  if (
    error?.code === "ECONNREFUSED" &&
    error?.syscall === "querySrv"
  ) {
    return new Error(
      "MongoDB SRV lookup failed. Check DNS/network access for your Atlas cluster, or use a direct mongodb:// connection string if SRV resolution is blocked.",
    )
  }

  if (error?.name === "MongooseServerSelectionError") {
    return new Error(`MongoDB connection failed: ${error.message}`)
  }

  return error
}

export default async function connectDB() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI not found")
  }

  try {
    configureDnsResolvers()

    const mongoUri = ensureDatabaseName(process.env.MONGO_URI)

    await mongoose.connect(mongoUri, {
      family: 4,
      serverSelectionTimeoutMS: 10000,
    })
    console.log("MongoDB Connected")
  } catch (error) {
    throw buildMongoConnectionError(error)
  }
}
