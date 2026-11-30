import assert from 'node:assert/strict'
import { after, test } from 'node:test'

import { JSDOM } from 'jsdom'
import { createServer } from 'vite'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
for (const name of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'MutationObserver']) {
  Object.defineProperty(globalThis, name, { configurable: true, value: name === 'window' ? dom.window : dom.window[name] })
}
window.scrollTo = () => {}
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const { act, createElement } = await import('react')
const { createRoot } = await import('react-dom/client')
const { Provider } = await import('react-redux')
const { createMemoryRouter, RouterProvider } = await import('react-router-dom')
const vite = await createServer({ appType: 'custom', server: { middlewareMode: true, hmr: false } })
const load = (path) => vite.ssrLoadModule(`/src/${path}`)
const { store } = await load('store/store.js')
const auth = await load('features/authentication/slice.js')
const { default: apiClient } = await load('apis/client/index.js')
const { default: RootLayout } = await load('components/layouts/RootLayout.jsx')
const { default: publicRoutes } = await load('routes/public.routes.jsx')
const { default: GuestRoute } = await load('routes/components/GuestRoute.jsx')
const { default: recruiterRoutes } = await load('routes/recruiter.routes.jsx')
const { toPostLoginLocation } = await load('features/authentication/utils.js')
const originalGet = apiClient.get
after(async () => { apiClient.get = originalGet; await vite.close(); dom.window.close() })

const user = { id: 'reader', fullName: 'Minh Recruiter', role: 'COMPANY_STAFF', status: 'ACTIVE', mustChangePassword: false }
const membership = { id: 'member', companyId: 'own-company', role: 'RECRUITER', status: 'ACTIVE' }
const job = { id: 'company-job', title: 'Company Engineer', status: 'PUBLISHED', workModes: ['HYBRID'], employmentType: 'FULL_TIME', salary: { type: 'NEGOTIABLE' }, location: { provinceCode: '01' } }

async function mount(entry = '/login', { signedIn = false } = {}) {
  store.dispatch(auth.unauthenticated())
  if (signedIn) {
    store.dispatch(auth.authenticated({ user }))
    store.dispatch(auth.accountContextResolved({ membership }))
  }
  const requests = []
  apiClient.get = async (url, options = {}) => {
    requests.push({ url, options })
    if (url === '/jobs') return { data: { jobs: [{ ...job, primaryRecruiterCompanyMemberId: 'member' }], pagination: { page: 1, limit: 6, total: 1, totalPages: 1 } } }
    if (url === '/jobs/my-applications') return { data: { applications: [], currentWorkloadCount: 7 } }
    if (url === '/notifications') return { data: { notifications: [] } }
    if (url === '/locations/provinces') return { data: { provinces: [{ code: '01', name: 'Hà Nội' }] } }
    if (url === '/experience-levels') return { data: { experienceLevels: [] } }
    if (url === '/categories/fields') return { data: { fields: [] } }
    throw new Error(`Unexpected request: ${url}`)
  }
  const router = createMemoryRouter([
    { path: '/', element: createElement(RootLayout), children: [...publicRoutes, { element: createElement(GuestRoute), children: [{ path: 'login', element: createElement('span', null, 'Login form') }] }] },
    { path: '/onboarding/company', element: createElement('span', null, 'Onboarding') },
    { path: '/recruiter/jobs/company-job', element: createElement('span', null, 'Internal Job detail') },
    { path: '/company/recruiters', element: createElement('span', null, 'Manager workspace') },
  ], { initialEntries: [entry] })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(createElement(Provider, { store }, createElement(RouterProvider, { router }))))
  return { container, router, requests, async unmount() { await act(async () => root.unmount()); container.remove(); router.dispose() } }
}
async function dispatch(action) { await act(async () => store.dispatch(action)) }
async function navigate(view, to) { await act(async () => view.router.navigate(to)) }

function assertNoDiscovery(view) {
  assert.equal(view.requests.some(({ url }) => url.startsWith('/job-discovery')), false)
  assert.equal([...view.container.querySelectorAll('a')].some((link) => /^\/(jobs|companies)([/?#]|$)/.test(link.getAttribute('href'))), false)
  assert.doesNotMatch(view.container.textContent, /Khám phá thị trường|Khám phá việc làm/)
  assert.equal(view.container.querySelector('form[aria-label="Khám phá việc làm trên JOBHUB"]'), null)
}

test('login waits for membership, then lands on the Recruiter website home at / without a dashboard sidebar', async () => {
  const view = await mount()
  try {
    await dispatch(auth.authenticated({ user }))
    assert.equal(view.router.state.location.pathname, '/login')
    assert.match(view.container.textContent, /Đang xác định quyền/)
    assertNoDiscovery(view)
    assert.equal(view.requests.some(({ url }) => url === '/jobs'), false)
    await dispatch(auth.accountContextResolved({ membership }))
    assert.equal(view.router.state.location.pathname, '/')
    assert.match(view.container.querySelector('h1').textContent, /Tổng quan tuyển dụng/)
    assert.match(view.container.textContent, /Job đã công bố của công ty/)
    assert.doesNotMatch(view.container.textContent, /Khám phá thị trường/)
    assert.ok(view.container.querySelector('footer'))
    assert.ok(view.container.querySelector('header a[href="/recruiter/jobs"]'))
    // Recruiter menus sit in the website header, as Candidate menus do.
    for (const href of ['/recruiter/jobs', '/recruiter/participating', '/recruiter/candidates']) {
      assert.ok(view.container.querySelector(`[aria-label="Điều hướng chính"] a[href="${href}"]`), href)
    }
    assert.ok(view.container.querySelector('header a[href="/recruiter/messages"]'))
    assertNoDiscovery(view)
  } finally { await view.unmount() }
})

test('failed membership loading keeps login retryable and can recover without a wrong redirect', async () => {
  const view = await mount()
  try {
    await dispatch(auth.authenticated({ user }))
    await dispatch(auth.accountContextUnavailable())
    assert.equal(view.router.state.location.pathname, '/login')
    assert.match(view.container.textContent, /Thử lại/)
    assertNoDiscovery(view)
    assert.doesNotMatch(view.container.textContent, /Không thể truy cập Job Discovery/)
    await dispatch(auth.accountContextResolved({ membership }))
    assert.equal(view.router.state.location.pathname, '/')
  } finally { await view.unmount() }
})

test('retired Discovery deep links after Recruiter login return to the Company-first home without Candidate intent', async () => {
  for (const pathname of ['/jobs', '/jobs/public-job', '/companies/public-company']) {
    const view = await mount({ pathname: '/login', state: { from: { pathname, search: '?q=React', hash: '#description' }, intent: { type: 'APPLY_JOB' } } })
    try {
      await dispatch(auth.authenticated({ user }))
      await dispatch(auth.accountContextResolved({ membership }))
      assert.equal(view.router.state.location.pathname, '/')
      assert.equal(view.router.state.location.search, '')
      assert.equal(view.router.state.location.state?.intent, undefined)
      assert.match(view.container.querySelector('h1').textContent, /Tổng quan tuyển dụng/)
      assertNoDiscovery(view)
    } finally { await view.unmount() }
  }
})

test('authenticated Recruiter is denied on every Discovery resource route without sending Discovery requests', async () => {
  for (const path of ['/jobs?q=Engineer', '/jobs/public-job', '/companies/public-company']) {
    const view = await mount(path, { signedIn: true })
    try {
      assert.match(view.container.textContent, /Không thể truy cập Job Discovery/)
      assertNoDiscovery(view)
    } finally { await view.unmount() }
  }
})

test('Recruiter activation screen also hides the generic Discovery footer entry', async () => {
  const view = await mount('/activate-recruiter', { signedIn: true })
  try {
    assert.match(view.container.textContent, /Liên kết đã hết hạn/)
    assertNoDiscovery(view)
  } finally { await view.unmount() }
})

test('Company Job cards open the existing internal Job detail', async () => {
  const view = await mount('/', { signedIn: true })
  try {
    const link = [...view.container.querySelectorAll('a')].find((item) => item.textContent === 'Company Engineer')
    assert.equal(link?.getAttribute('href'), '/recruiter/jobs/company-job')
    await navigate(view, link.getAttribute('href'))
    assert.match(view.container.textContent, /Internal Job detail/)
    assert.equal(view.requests.some(({ url }) => url.startsWith('/job-discovery')), false)
  } finally { await view.unmount() }
})

test('Manager, onboarding, Admin and safe return defaults remain role-appropriate; /recruiter stays a workspace alias', () => {
  assert.equal(toPostLoginLocation(user, null, membership).pathname, '/')
  assert.equal(toPostLoginLocation(user, { from: '/' }, { role: 'COMPANY_MANAGER' }).pathname, '/')
  assert.equal(toPostLoginLocation({ ...user, status: 'PENDING_ACTIVATION' }).pathname, '/onboarding/company')
  assert.equal(toPostLoginLocation({ role: 'PLATFORM_ADMIN' }).pathname, '/admin')
  assert.equal(toPostLoginLocation(user, { from: '//outside.example' }, membership).pathname, '/')
  const from = { pathname: '/recruiter/messages', search: '?applicationId=app-1', hash: '#latest' }
  assert.deepEqual(toPostLoginLocation(user, { from, intent: 'APPLY_JOB' }, membership), from)
  assert.equal(toPostLoginLocation(user, { from: '/recruiter' }, membership).pathname, '/recruiter')
  const candidate = { id: 'candidate', role: 'CANDIDATE', status: 'ACTIVE' }
  assert.equal(toPostLoginLocation(candidate, { from: '/jobs/company-job', intent: 'APPLY_JOB' }).state.intent, 'APPLY_JOB')
  const index = recruiterRoutes[0].children[0].children[0].children.find((route) => route.index)
  assert.equal(index.element.props.to, '/recruiter/jobs')
})
