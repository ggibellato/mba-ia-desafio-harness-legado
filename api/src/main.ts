import { appConfig } from './config/app'
import { app } from './http/app'

const port = appConfig.PORT

app.listen(port, () => {
  console.log(`API rodando em http://localhost:${port}`)
})
