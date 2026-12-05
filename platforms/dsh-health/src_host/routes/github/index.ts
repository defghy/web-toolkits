import { onInitCtx } from '../../global'
import { handleAuthorization } from './auth'
import { handleRepository } from './repo'

onInitCtx(ctx => {
  ctx.connection.fetch.register({
    path: '/api/dsh-health/github/auth',
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: handleAuthorization,
  })
  ctx.effect(() => ctx.connection.fetch.register({
    path: '/api/dsh-health/github/repo',
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: handleRepository,
  }), 'health: GitHub repository route')
})
