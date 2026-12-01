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
    for (const href of ['/recruiter/jobs', '/recruiter/participating', '/recruiter/invitations', '/recruiter/candidates']) {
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

test('Supporting Recruiter accesses Sent Invitations via /recruiter/invitations, /recruiter/participating?tab=invitations, Candidate Search, and Job detail', async () => {
  const { getRecruiterNotificationDestination } = await load('features/recruiter-workspace/notification-utils.js')
  assert.equal(
    getRecruiterNotificationDestination({ type: 'JOB_INVITATION_REJECTED', jobInvitationId: 'inv-1' }),
    '/recruiter/invitations?invitationId=inv-1',
  )
  assert.equal(
    getRecruiterNotificationDestination({ type: 'JOB_INVITATION_INVALIDATED', jobInvitationId: 'inv-1' }),
    '/recruiter/invitations?invitationId=inv-1',
  )
  const { CANDIDATE_INVITATION_INVALIDATION_LABEL, matchesInvitationSearch } = await load(
    'features/candidate-invitations/utils.js',
  )
  assert.equal(
    CANDIDATE_INVITATION_INVALIDATION_LABEL.INVITED_CV_ARCHIVED,
    'CV được dùng trong lời mời đã bị lưu trữ',
  )
  assert.equal(
    matchesInvitationSearch({ invitedCvSnapshot: { name: 'CV React Senior' } }, 'react senior'),
    true,
  )

  store.dispatch(auth.authenticated({ user }))
  store.dispatch(auth.accountContextResolved({ membership }))
  const requests = []
  const supportingJob = {
    ...job,
    id: '65f000000000000000000001',
    primaryRecruiterCompanyMemberId: 'other-primary',
  }
  apiClient.get = async (url, options = {}) => {
    requests.push({ url, params: options.params })
    if (url === '/notifications') return { data: { notifications: [], unreadCount: 0 } }
    if (url === '/jobs/my-invitations') {
      return {
        data: {
          invitations: [
            {
              id: 'inv-1',
              jobId: '65f000000000000000000001',
              applicationId: '65f000000000000000000099',
              isCurrentPrimary: false,
              isAssignedToViewer: true,
              job: { id: '65f000000000000000000001', title: 'Company Engineer', status: 'PUBLISHED' },
              candidate: { id: 'cand-1', fullName: 'Alice Nguyen' },
              invitedCvSnapshot: { name: 'CV React Senior' },
              greetingMessage: 'Mời bạn tham gia ứng tuyển',
              status: 'ACCEPTED',
              canRevoke: false,
              sentAt: '2026-11-30T10:00:00.000Z',
              expiresAt: '2026-12-15T16:59:59.999Z',
            },
          ],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        },
      }
    }
    if (url === '/jobs') {
      const isTeam = options.params?.scope === 'MY_TEAM'
      return {
        data: {
          jobs: isTeam ? [supportingJob] : [],
          pagination: { page: 1, limit: 20, total: isTeam ? 1 : 0, totalPages: 1 },
        },
      }
    }
    if (url === '/jobs/65f000000000000000000001') {
      // Production V6 GET /jobs/:jobId omits supportingRecruiterCompanyMemberIds.
      return { data: { job: supportingJob } }
    }
    if (url === '/locations/provinces') return { data: { provinces: [{ code: '01', name: 'Hà Nội' }] } }
    if (url === '/experience-levels') return { data: { experienceLevels: [] } }
    if (url === '/categories/fields') return { data: { fields: [] } }
    throw new Error(`Unexpected request: ${url}`)
  }

  const router = createMemoryRouter(recruiterRoutes, {
    initialEntries: ['/recruiter/invitations'],
  })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  try {
    await act(async () =>
      root.render(createElement(Provider, { store }, createElement(RouterProvider, { router }))),
    )
    // 1. Dedicated /recruiter/invitations top-nav page
    assert.match(container.querySelector('h1').textContent, /Lời mời đã gửi của tôi/)
    assert.match(container.textContent, /Alice Nguyen/)
    assert.match(container.textContent, /CV React Senior/)
    assert.match(container.textContent, /Xem CV đã mời/)
    assert.ok(container.querySelector('a[href="/recruiter/my-applications/65f000000000000000000099"]'))
    assert.equal(requests.some((item) => item.url === '/jobs/my-invitations'), true)

    // 2. Supporting Recruiter Participating Jobs page -> Sent Invitations tab + Job card link
    await act(async () => router.navigate('/recruiter/participating'))
    assert.ok(container.querySelector('#participating-tab-invitations'))
    assert.ok(
      container.querySelector('a[href="/recruiter/jobs/65f000000000000000000001?tab=invitations"]'),
    )
    await act(async () => router.navigate('/recruiter/participating?tab=invitations'))
    assert.equal(
      container.querySelector('#participating-tab-invitations')?.getAttribute('aria-selected'),
      'true',
    )
    assert.match(container.textContent, /Alice Nguyen/)

    // 3. Candidate Search -> Sent Invitations tab
    await act(async () => router.navigate('/recruiter/candidates?tab=invitations'))
    assert.ok(container.querySelector('#sourcing-tab-invitations[aria-selected="true"]'))
    assert.match(container.textContent, /Alice Nguyen/)

    // 4. Supporting Job detail resolves Hỗ trợ badge via my-team scope and exposes Sent Invitations + Hồ sơ của tôi tabs
    await act(async () => router.navigate('/recruiter/jobs/65f000000000000000000001?tab=invitations'))
    const jobTab = container.querySelector('#job-tab-invitations')
    assert.ok(jobTab)
    assert.equal(jobTab.getAttribute('aria-selected'), 'true')
    assert.match(jobTab.textContent, /Lời mời đã gửi/)
    assert.ok(container.querySelector('#job-tab-my-applications'))
    assert.match(container.textContent, /Hỗ trợ/)
    assert.equal(
      requests.some(
        (item) =>
          item.url === '/jobs/my-invitations' &&
          item.params?.jobId === '65f000000000000000000001',
      ),
      true,
    )
  } finally {
    await act(async () => root.unmount())
    container.remove()
    router.dispose()
    apiClient.get = originalGet
  }
})
