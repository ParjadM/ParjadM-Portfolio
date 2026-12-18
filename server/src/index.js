// Load server/.env before the AI model, quotas and Redis config are evaluated.
import 'dotenv/config'
import { config } from './config.js'
import { createApp } from './app.js'

const PORT = config.port
const app = await createApp()
app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`)
})


