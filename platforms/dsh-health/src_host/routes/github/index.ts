import { onInitCtx } from '../../global'
import { handleAuthorization } from './auth'

onInitCtx(ctx => {
  ctx.connection.fetch.register({
    path: '/api/dsh-health/github',
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: handleAuthorization,
  })
})
