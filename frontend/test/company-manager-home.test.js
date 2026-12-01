import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { JSDOM } from 'jsdom'
import { createServer } from 'vite'

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://localhost/',
})
for (const name of [
  'window',
  'document',
  'navigator',
  'HTMLElement',
  'Element',
  'Node',
  'MutationObserver',
]) {
  Object.defineProperty(globalThis, name, {
    configurable: true,
    value: name === 'window' ? dom.window : dom.window[name],
  })
}
window.scrollTo = () => {}
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const { act, createElement } = await import('react')
const { createRoot } = await import('react-dom/client')
const { Provider } = await import('react-redux')
const { createMemoryRouter, RouterProvider } = await import('react-router-dom')
const vite = await createServer({
  appType: 'custom',
  server: { middlewareMode: true, hmr: false },
})
const load = (path) => vite.ssrLoadModule(`/src/${path}`)
const { store } = await load('store/store.js')
const auth = await load('features/authentication/slice.js')
const { default: client } = await load('apis/client/index.js')
const { default: RootLayout } = await load('components/layouts/RootLayout.jsx')
const { default: publicRoutes } = await load('routes/public.routes.jsx')
const { default: GuestRoute } = await load('routes/components/GuestRoute.jsx')
const { toPostLoginLocation } = await load('features/authentication/utils.js')
const { realtimeSocket } = await load('socket/index.js')
const originalGet = client.get
const originalPost = client.post
after(async () => {
  client.get = originalGet
  client.post = originalPost
  await vite.close()
  dom.window.close()
})

const user = {
  id: 'manager',
  fullName: 'Nguyễn Minh Anh',
  role: 'COMPANY_STAFF',
  status: 'ACTIVE',
  mustChangePassword: false,
}
const membership = {
  id: 'manager-member',
  companyId: 'company',
  role: 'COMPANY_MANAGER',
  status: 'ACTIVE',
}
const job = {
  id: 'pending-job',
  title: 'React Developer',
  status: 'PENDING_APPROVAL',
  salary: { type: 'NEGOTIABLE' },
  workModes: ['HYBRID'],
  applicationDeadline: '2099-12-31T00:00:00Z',
}
const expiredJob = {
  ...job,
  id: 'expired-job',
  title: 'QA Engineer',
  status: 'PUBLISHED',
  applicationDeadline: '2020-01-01T00:00:00Z',
}
const recruiter = {
  id: 'new-recruiter',
  fullName: 'Phạm Ngọc Lan',
  status: 'ACTIVE',
  mustChangePassword: true,
  membership: {
    status: 'ACTIVE',
    employeeCode: 'NV012',
    jobTitle: 'Recruiter',
  },
}
const pagination = (limit, total) => ({
  page: 1,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
})
const dispatch = async (action) => {
  await act(async () => store.dispatch(action))
}

async function mount({
  entry = '/',
  signedIn = true,
  overrides = {},
  pendingFailure = false,
  empty = false,
  deferred = false,
  unreadCount = 120,
  countFailure = false,
  previewFailure = false,
  emptyNotifications = false,
  notificationOverride = {},
} = {}) {
  store.dispatch(auth.unauthenticated())
  if (signedIn) {
    store.dispatch(auth.authenticated({ user: { ...user, ...overrides.user } }))
    store.dispatch(
      auth.accountContextResolved({
        membership: { ...membership, ...overrides.membership },
      }),
    )
  }
  const requests = [],
    responses = []
  let fail = pendingFailure
  let previewFail = previewFailure
  let remainingUnread = unreadCount
  const writes = []
  const notification = {
    _id: 'notice-1',
    type: 'PLATFORM_ANNOUNCEMENT',
    content:
      'Lịch bảo trì hệ thống vào tối Chủ nhật. Vui lòng lưu các thay đổi đang thực hiện.',
    createdAt: '2026-11-30T08:00:00Z',
    readAt: null,
    ...notificationOverride,
  }
  client.post = async (url, body, config) => {
    writes.push({ url, body, config })
    notification.readAt = new Date().toISOString()
    remainingUnread = Math.max(0, remainingUnread - 1)
    return { data: { notification } }
  }

  client.get = async (url, config = {}) => {
    requests.push({ url, config })
    let data
    if (url === '/notifications/unread-count') {
      if (countFailure)
        throw Object.assign(new Error('Unread failed'), { status: 500 })
      data = { unreadCount: remainingUnread }
    } else if (url === '/notifications') {
      if (previewFail)
        throw Object.assign(new Error('Preview failed'), { status: 500 })
      data = {
        notifications: emptyNotifications ? [] : [notification],
        pagination: pagination(8, emptyNotifications ? 0 : 1),
        unreadCount: remainingUnread,
      }
    } else if (url === '/company')
      data = {
        company: {
          id: 'company',
          name: 'Công ty Sao Việt',
          address: 'TP. Hồ Chí Minh',
          logoUrl: null,
        },
      }
    else if (url === '/company/recruiters')
      data = {
        recruiters: empty ? [] : [recruiter],
        pagination: pagination(3, empty ? 0 : 12),
      }
    else if (url === '/jobs' && config.params.status === 'PENDING_APPROVAL') {
      if (fail)
        throw Object.assign(new Error('Pending failed'), { status: 500 })
      data = {
        jobs: empty ? [] : [job],
        pagination: pagination(3, empty ? 0 : 16),
      }
    } else if (url === '/jobs' && config.params.status === 'PUBLISHED')
      data = { jobs: [expiredJob], pagination: pagination(2, 8) }
    else throw new Error(`Unexpected CM request: ${url}`)
    if (deferred)
      return new Promise((resolve) => responses.push(() => resolve({ data })))
    return { data }
  }
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: createElement(RootLayout),
        children: [
          ...publicRoutes,
          {
            path: 'company/recruiters/:recruiterId',
            element: createElement('h1', null, 'Chi tiết Recruiter'),
          },
          {
            path: 'company/jobs/:jobId',
            element: createElement('h1', null, 'Chi tiết Job CM'),
          },
          {
            path: 'company/notifications',
            element: createElement('h1', null, 'Hộp thư Company Manager'),
          },
          {
            element: createElement(GuestRoute),
            children: [
              {
                path: 'login',
                element: createElement('span', null, 'Login form'),
              },
            ],
          },
        ],
      },
      {
        path: '/onboarding/company',
        element: createElement('span', null, 'Onboarding'),
      },
    ],
    { initialEntries: [entry] },
  )
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () =>
    root.render(
      createElement(
        Provider,
        { store },
        createElement(RouterProvider, { router }),
      ),
    ),
  )
  return {
    container,
    router,
    requests,
    writes,
    recover() {
      fail = false
      previewFail = false
    },
    async resolve() {
      await act(async () => responses.forEach((resolve) => resolve()))
    },
    async close() {
      await act(async () => root.unmount())
      container.remove()
      router.dispose()
    },
  }
}

test('CM homepage uses authenticated internal reads, BE totals and existing workspace links', async () => {
  const view = await mount()
  try {
    assert.match(
      view.container.querySelector('h1').textContent,
      /Nguyễn Minh Anh/,
    )
    const jobs = view.requests.filter(({ url }) => url === '/jobs')
    assert.deepEqual(
      jobs.map(({ config }) => config.params),
      [
        { page: 1, limit: 3, status: 'PENDING_APPROVAL', sort: '-createdAt' },
        { page: 1, limit: 2, status: 'PUBLISHED', sort: '-createdAt' },
      ],
    )
    assert.deepEqual(
      view.requests.find(({ url }) => url === '/company/recruiters').config
        .params,
      { page: 1, limit: 3, sort: '-createdAt' },
    )
    assert.equal(view.requests.length, 5)
    assert.ok(
      view.requests.every(
        ({ config }) => config.requiresAuthentication === true,
      ),
    )
    assert.equal(
      view.container.querySelector('[aria-label="Tổng số Job chờ duyệt"]')
        .textContent,
      '16',
    )
    assert.match(view.container.textContent, /Hiển thị 1 \/ 16 Job chờ duyệt/)
    assert.match(
      view.container.textContent,
      /Hiển thị 1 \/ 8 Job trong nhóm đã đăng/,
    )
    assert.match(view.container.textContent, /Hết hạn/)
    assert.match(view.container.textContent, /Chờ kích hoạt/)
    for (const href of [
      '/company/jobs/pending-job',
      '/company/jobs/expired-job?tab=applications',
      '/company/jobs/expired-job?tab=team',
      '/company/recruiters/new',
      '/company/recruiters/new-recruiter',
    ])
      assert.ok(view.container.querySelector(`a[href="${href}"]`), href)
    assert.equal(
      view.container.querySelector('[aria-label="Điều hướng Company Manager"]'),
      null,
    )
    assert.ok(
      view.container.querySelector(
        'footer [aria-label="Điều hướng doanh nghiệp"]',
      ),
    )
    assert.equal(view.container.querySelector('a[href="/jobs"]'), null)
    assert.doesNotMatch(
      view.container.querySelector('main').textContent,
      /Duyệt và đăng Job|Từ chối và xóa Job|Thay Primary|Khám phá thị trường/,
    )
  } finally {
    await view.close()
  }
})

test('switching Company Manager identity rereads every tenant-owned resource', async () => {
  const view = await mount()
  try {
    const before = view.requests.length
    await act(async () => {
      store.dispatch(
        auth.authenticated({
          user: { ...user, id: 'other-manager', fullName: 'Manager Hai' },
        }),
      )
      store.dispatch(
        auth.accountContextResolved({
          membership: {
            ...membership,
            id: 'other-membership',
            companyId: 'other-company',
          },
        }),
      )
    })
    assert.equal(view.requests.length, before + 5)
    assert.match(view.container.querySelector('h1').textContent, /Manager Hai/)
  } finally {
    await view.close()
  }
})

test('login waits for CM context, can recover a failed context and defaults to /', async () => {
  const view = await mount({ entry: '/login', signedIn: false })
  try {
    await dispatch(auth.authenticated({ user }))
    assert.equal(view.router.state.location.pathname, '/login')
    assert.match(view.container.textContent, /Đang xác định quyền/)
    assert.equal(view.requests.length, 0)
    await dispatch(auth.accountContextUnavailable())
    assert.match(view.container.textContent, /Thử lại/)
    assert.equal(view.requests.length, 0)
    await dispatch(auth.accountContextResolved({ membership }))
    assert.equal(view.router.state.location.pathname, '/')
    assert.match(
      view.container.querySelector('h1').textContent,
      /Nguyễn Minh Anh/,
    )
  } finally {
    await view.close()
  }
})

test('CM home never grants Discovery and retains only Company workspace deep links', async () => {
  const view = await mount()
  try {
    const before = view.requests.length
    for (const route of [
      '/jobs',
      '/jobs/market-job',
      '/companies/other-company',
    ]) {
      await act(async () => view.router.navigate(route))
      assert.match(
        view.container.textContent,
        /Không thể truy cập Job Discovery/,
      )
      assert.equal(view.requests.length, before)
    }
    assert.deepEqual(
      toPostLoginLocation(
        user,
        {
          from: {
            pathname: '/company/jobs/job-1',
            search: '?tab=team',
            hash: '#members',
          },
          intent: { type: 'APPLY_JOB' },
        },
        membership,
      ),
      {
        pathname: '/company/jobs/job-1',
        search: '?tab=team',
        hash: '#members',
      },
    )
    assert.equal(
      toPostLoginLocation(user, { from: '/jobs/market-job' }, membership)
        .pathname,
      '/',
    )
  } finally {
    await view.close()
  }
})

test('ineligible CM cannot load home resources', async () => {
  for (const overrides of [
    { user: { status: 'LOCKED' } },
    { user: { mustChangePassword: true } },
    { membership: { status: 'LOCKED' } },
  ]) {
    const view = await mount({ overrides })
    try {
      assert.match(
        view.container.textContent,
        /Không thể truy cập Job Discovery/,
      )
      assert.equal(view.requests.length, 0)
    } finally {
      await view.close()
    }
  }
})

test('failed pending read preserves other sections and retries independently without a fake zero', async () => {
  const view = await mount({ pendingFailure: true })
  try {
    assert.equal(
      view.container.querySelector('[aria-label="Tổng số Job chờ duyệt"]')
        .textContent,
      '—',
    )
    for (const text of [
      'Chưa tải được dữ liệu',
      'QA Engineer',
      'Phạm Ngọc Lan',
      'Công ty Sao Việt',
    ])
      assert.ok(view.container.textContent.includes(text), text)
    const before = view.requests.length
    view.recover()
    await act(async () =>
      [...view.container.querySelectorAll('button')]
        .find((button) => button.textContent === 'Tải lại')
        .click(),
    )
    assert.equal(view.requests.length, before + 1)
    assert.equal(
      view.container.querySelector('[aria-label="Tổng số Job chờ duyệt"]')
        .textContent,
      '16',
    )
  } finally {
    await view.close()
  }
})

test('loading remains unknown, and empty pending/recruiters do not remove published Jobs', async () => {
  let view = await mount({ deferred: true })
  try {
    assert.equal(
      view.container.querySelector('[aria-label="Tổng số Job chờ duyệt"]')
        .textContent,
      '—',
    )
    assert.ok(
      view.container.querySelector('[aria-label="Đang tải Job chờ duyệt"]'),
    )
    await view.resolve()
    assert.equal(
      view.container.querySelector('[aria-label="Tổng số Job chờ duyệt"]')
        .textContent,
      '16',
    )
  } finally {
    await view.close()
  }
  view = await mount({ empty: true })
  try {
    assert.equal(
      view.container.querySelector('[aria-label="Tổng số Job chờ duyệt"]')
        .textContent,
      '0',
    )
    assert.match(view.container.textContent, /Đã xử lý hết Job chờ duyệt/)
    assert.match(view.container.textContent, /Công ty chưa có Recruiter/)
    assert.match(view.container.textContent, /QA Engineer/)
  } finally {
    await view.close()
  }
})

test('focus/reconnect resynchronize all HTTP reads and unmount removes listeners', async () => {
  const listeners = new Set(realtimeSocket.listeners('connect'))
  const view = await mount()
  let closed = false
  try {
    const before = view.requests.length
    await act(async () => window.dispatchEvent(new window.Event('focus')))
    assert.equal(view.requests.length, before + 5)
    const handlers = realtimeSocket
      .listeners('connect')
      .filter((candidate) => !listeners.has(candidate))
    assert.equal(handlers.length, 2)
    await act(async () => handlers.forEach((handler) => handler()))
    assert.equal(view.requests.length, before + 10)
    await view.close()
    closed = true
    assert.equal(realtimeSocket.listeners('connect').length, listeners.size)
    window.dispatchEvent(new window.Event('focus'))
    assert.equal(view.requests.length, before + 10)
  } finally {
    if (!closed) await view.close()
  }
})

test('CM bell follows the account, caps the badge and refreshes on notification/read events', async () => {
  const view = await mount()
  try {
    const nav = view.container.querySelector(
      'nav[aria-label="Điều hướng chính"]',
    )
    const bell = nav.querySelector(
      'button[aria-label="Thông báo, 120 chưa đọc"]',
    )
    assert.ok(bell)
    assert.equal(bell.getAttribute('aria-expanded'), 'false')
    assert.equal(bell.textContent, '99+')
    assert.ok(
      nav
        .querySelector('button[aria-label^="Tài khoản:"]')
        .compareDocumentPosition(bell) & 4,
    )
    const before = view.requests.length
    const constants = await load('utils/constant.js')
    await act(async () =>
      window.dispatchEvent(new window.Event(constants.NOTIFICATION_READ_EVENT)),
    )
    assert.equal(view.requests.length, before + 1)
    assert.equal(view.requests.at(-1).url, '/notifications/unread-count')
  } finally {
    await view.close()
  }
})

test('CM bell hides a zero/unknown badge and stays usable when the unread read fails', async () => {
  for (const options of [{ unreadCount: 0 }, { countFailure: true }]) {
    const view = await mount(options)
    try {
      const bell = view.container.querySelector(
        'nav[aria-label="Điều hướng chính"] button[aria-label^="Thông báo"]',
      )
      assert.ok(bell)
      assert.equal(bell.getAttribute('aria-expanded'), 'false')
      assert.equal(bell.textContent.includes('0'), false)
      if (options.countFailure) assert.match(bell.title, /Không thể tải/)
    } finally {
      await view.close()
    }
  }
})

test('CM dropdown loads only on opening, marks the owned notification read and restores focus on Escape', async () => {
  const view = await mount()
  try {
    const bell = view.container.querySelector(
      'button[aria-label="Thông báo, 120 chưa đọc"]',
    )
    assert.equal(
      view.requests.some((r) => r.url === '/notifications'),
      false,
    )
    await act(async () => bell.click())
    const panel = view.container.querySelector(
      'section[aria-label="Thông báo mới nhất"]',
    )
    assert.ok(panel)
    assert.equal(bell.getAttribute('aria-expanded'), 'true')
    assert.deepEqual(
      view.requests.find((r) => r.url === '/notifications').config.params,
      { page: 1, limit: 8, sort: '-createdAt' },
    )
    assert.match(panel.textContent, /Lịch bảo trì hệ thống/)
    await act(async () =>
      [...panel.querySelectorAll('button')]
        .find((b) => b.textContent === 'Đánh dấu đã đọc')
        .click(),
    )
    assert.equal(view.writes[0].url, '/notifications/notice-1/open')
    assert.equal(view.writes[0].config.requiresAuthentication, true)
    assert.match(panel.textContent, /Đã đọc/)
    assert.ok(
      view.container.querySelector(
        'button[aria-label="Thông báo, 119 chưa đọc"]',
      ),
    )
    await act(async () =>
      document.dispatchEvent(
        new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      ),
    )
    assert.equal(
      view.container.querySelector('section[aria-label="Thông báo mới nhất"]'),
      null,
    )
    assert.equal(document.activeElement, bell)
  } finally {
    await view.close()
  }
})

test('CM dropdown view-all navigates without changing read state; outside click closes the preview', async () => {
  const view = await mount()
  try {
    const bell = view.container.querySelector(
      'button[aria-label="Thông báo, 120 chưa đọc"]',
    )
    assert.equal(
      view.container.querySelector(
        'nav[aria-label="Điều hướng chính"] a[href="/company/notifications"]',
      ),
      null,
    )
    await act(async () => bell.click())
    await act(async () =>
      document.body.dispatchEvent(
        new window.Event('pointerdown', { bubbles: true }),
      ),
    )
    assert.equal(bell.getAttribute('aria-expanded'), 'false')
    await act(async () => bell.click())
    const all = view.container.querySelector(
      'section[aria-label="Thông báo mới nhất"] a',
    )
    assert.equal(all.textContent, 'Xem tất cả thông báo')
    await act(async () => all.click())
    assert.equal(view.router.state.location.pathname, '/company/notifications')
    assert.equal(view.writes.length, 0)
    assert.equal(bell.getAttribute('aria-expanded'), 'false')
  } finally {
    await view.close()
  }
})

test('CM dropdown handles empty/error/retry independently from the header count', async () => {
  for (const options of [
    { emptyNotifications: true },
    { previewFailure: true },
  ]) {
    const view = await mount(options)
    try {
      await act(async () =>
        view.container
          .querySelector('button[aria-label="Thông báo, 120 chưa đọc"]')
          .click(),
      )
      const panel = view.container.querySelector(
        'section[aria-label="Thông báo mới nhất"]',
      )
      if (options.emptyNotifications)
        assert.match(panel.textContent, /Chưa có thông báo/)
      else {
        assert.match(panel.textContent, /Không tải được thông báo/)
        view.recover()
        await act(async () => panel.querySelector('button').click())
        assert.match(panel.textContent, /Lịch bảo trì hệ thống/)
      }
      assert.ok(panel.querySelector('a[href="/company/notifications"]'))
    } finally {
      await view.close()
    }
  }
})

test('CM operational notification routes use Company destinations and mark only the selected own notice read', async () => {
  const cases = [
    [
      { type: 'JOB_SUBMITTED_FOR_APPROVAL', jobId: 'job-1' },
      'Xét duyệt Job',
      '/company/jobs/job-1',
      '',
    ],
    [
      { type: 'RECRUITER_ACTIVATED', recruiterUserId: 'rec-1' },
      'Xem Recruiter',
      '/company/recruiters/rec-1',
      '',
    ],
    [
      { type: 'DIRECT_APPLICATION_CREATED', jobId: 'job-2' },
      'Phân công hồ sơ',
      '/company/jobs/job-2',
      '?tab=applications',
    ],
    [
      { type: 'APPLICATION_UNASSIGNED', jobId: 'job-2' },
      'Phân công hồ sơ',
      '/company/jobs/job-2',
      '?tab=applications',
    ],
    [
      { type: 'JOB_TEAM_CHANGED', jobId: 'job-3' },
      'Xem đội tuyển dụng',
      '/company/jobs/job-3',
      '?tab=team',
    ],
    [
      { type: 'JOB_TEAM_CHANGED', jobId: 'draft-id', recruiterUserId: 'rec-2' },
      'Xem bàn giao',
      '/company/recruiters/rec-2',
      '',
    ],
    [
      { type: 'RECRUITER_HANDOVER_COMPLETED', recruiterUserId: 'rec-2' },
      'Xem Recruiter',
      '/company/recruiters/rec-2',
      '',
    ],
  ]
  for (const [notificationOverride, label, path, search] of cases) {
    const view = await mount({ notificationOverride })
    try {
      await act(async () =>
        view.container
          .querySelector('button[aria-label="Thông báo, 120 chưa đọc"]')
          .click(),
      )
      const panel = view.container.querySelector(
        'section[aria-label="Thông báo mới nhất"]',
      )
      await act(async () =>
        [...panel.querySelectorAll('button')]
          .find((b) => b.textContent === label)
          .click(),
      )
      assert.equal(view.router.state.location.pathname, path)
      assert.equal(view.router.state.location.search, search)
      assert.equal(view.writes.length, 1)
      assert.equal(view.writes[0].url, '/notifications/notice-1/open')
    } finally {
      await view.close()
    }
  }
})
