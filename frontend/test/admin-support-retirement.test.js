import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { matchRoutes } from 'react-router-dom'

const vite = await createServer({
  appType: 'custom',
  server: { middlewareMode: true, hmr: false },
})
after(() => vite.close())
const { default: adminRoutes } = await vite.ssrLoadModule(
  '/src/routes/platform-admin.routes.jsx',
)
const { default: companyRoutes } = await vite.ssrLoadModule(
  '/src/routes/company-manager.routes.jsx',
)
const constants = await vite.ssrLoadModule('/src/utils/constant.js')
const validation = await vite.ssrLoadModule('/src/validation/index.js')

test('retired Admin/Manager support URLs are unavailable while statistics and inbox remain routable', () => {
  for (const path of [
    '/admin/support',
    '/admin/support/000000000000000000000001',
  ]) {
    assert.equal(matchRoutes(adminRoutes, path), null)
  }
  assert.equal(matchRoutes([companyRoutes], '/company/support'), null)
  assert.ok(matchRoutes(adminRoutes, '/admin/statistics'))
  assert.ok(matchRoutes(adminRoutes, '/admin/notifications'))
  assert.ok(matchRoutes([companyRoutes], '/company/notifications'))
})

test('retired support transport/form vocabularies are absent; recruitment chat remains available', () => {
  assert.equal(constants.REALTIME_EVENT.SUPPORT_MESSAGE, undefined)
  assert.equal(constants.NOTIFICATION_TYPE.SUPPORT_MESSAGE_CREATED, undefined)
  assert.equal(validation.supportMessageSchema, undefined)
  assert.ok(constants.REALTIME_EVENT.MESSAGE)
  assert.ok(constants.NOTIFICATION_TYPE.CHAT_MESSAGE_CREATED)
  assert.ok(validation.announcementSchema)
})
