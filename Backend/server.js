import "dotenv/config"
import app from "./src/app.js"
import connectDB from "./src/config/db.js"
import startListener from "./src/services/listener.js"

const PORT = Number(process.env.PORT) || 6769

async function bootstrap() {
  // connected to database and then
  await connectDB()

  await startListener()

  app.listen(PORT, () => {
    console.log(`Server is working on port ${PORT}`)
  })
}

bootstrap().catch((error) => {
  console.error("Failed to start server", error)
  process.exit(1)
})
