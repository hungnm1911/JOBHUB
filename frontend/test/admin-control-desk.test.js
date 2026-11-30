import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { JSDOM } from 'jsdom'
import { createServer } from 'vite'

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
})
for (const name of [
  'window',
  'document',
  'navigator',
  'HTMLElement',
  'Element',
  'Node',
  'MutationObserver',
  'CustomEvent',
  'Event',
]) {
  Object.defineProperty(globalThis, name, {
    configurable: true,
    value: name === 'window' ? dom.window : dom.window[name],
  })
}
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window)
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(
  dom.window,
)
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const { act, createElement } = await import('react')
const { createRoot } = await import('react-dom/client')
const vite = await createServer({
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false },
})
const { default: Charts } = await vite.ssrLoadModule(
  '/src/features/admin-management/components/AdminStatisticsCharts.jsx',
)
const { toBreakdownRows } = await vite.ssrLoadModule(
  '/src/features/admin-management/admin-presentation.js',
)
// Real chart rendering with stable dimensions, independent of a browser layout engine.
class ResizeObserver {
  observe(target) {
    this.callback([{ target, contentRect: { width: 420, height: 270 } }])
  }
  unobserve() {}
  disconnect() {}
  constructor(callback) {
    this.callback = callback
  }
}
globalThis.ResizeObserver = ResizeObserver
dom.window.ResizeObserver = ResizeObserver
after(async () => {
  await vite.close()
  dom.window.close()
})
const stats = {
  users: {
    total: 12,
    byStatus: { ACTIVE: 10, LOCKED: 2 },
    byActorType: {
      CANDIDATE: 8,
      COMPANY_MANAGER: 2,
      RECRUITER: 1,
      UNRESOLVED: 1,
    },
  },
  companies: {
    total: 4,
    byApprovalStatus: { NOT_SUBMITTED: 1, APPROVED: 3 },
    byOperationalStatus: { INACTIVE: 1, ACTIVE: 2, LOCKED: 1 },
  },
  jobs: { total: 8, byStatus: { DRAFT: 3, PUBLISHED: 5 } },
  applications: { total: 10, byStatus: { APPLIED: 7, HIRED: 2, WITHDRAWN: 1 } },
}
async function render(data, check) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  try {
    await act(async () => root.render(createElement(Charts, { stats: data })))
    await check(container)
  } finally {
    await act(async () => root.unmount())
    container.remove()
  }
}
test('breakdowns retain every server state, including unresolved roles and zero counts', () => {
  const rows = toBreakdownRows({ CANDIDATE: 8, UNRESOLVED: 2, FUTURE_STATE: 0 })
  assert.equal(rows[0].percentage, 80)
  assert.equal(rows[1].value, 2)
  assert.equal(rows[1].label, 'Chưa xác định')
  assert.equal(rows[2].value, 0)
  assert.equal(rows[2].label, 'FUTURE_STATE')
  assert.ok(toBreakdownRows({ ACTIVE: 0 }).every((row) => row.percentage === 0))
})
test('six real chart components expose matching accessible count tables without time controls', async () => {
  await render(stats, (container) => {
    assert.equal(container.querySelectorAll('[data-slot="chart"]').length, 6)
    assert.equal(container.querySelectorAll('table').length, 6)
    const rows = [...container.querySelectorAll('table tbody tr')]
    const unresolved = rows.find((row) =>
      row.textContent.includes('Chưa xác định'),
    )
    assert.equal(unresolved.querySelector('td').textContent, '1')
    assert.ok(container.textContent.includes('Phê duyệt doanh nghiệp'))
    assert.ok(container.textContent.includes('Hoạt động doanh nghiệp'))
    assert.equal(container.querySelectorAll('input[type="date"]').length, 0)
  })
})
test('zero datasets show honest empty states, zero-valued tables and no fake chart slices', async () => {
  const zero = structuredClone(stats)
  for (const entity of Object.values(zero))
    for (const [key, value] of Object.entries(entity)) {
      if (typeof value === 'object')
        entity[key] = Object.fromEntries(
          Object.keys(value).map((state) => [state, 0]),
        )
      else entity[key] = 0
    }
  await render(zero, (container) => {
    assert.equal(container.querySelectorAll('[data-slot="chart"]').length, 0)
    assert.equal(container.querySelectorAll('table').length, 6)
    assert.equal(
      (container.textContent.match(/Chưa có dữ liệu để vẽ biểu đồ/g) ?? [])
        .length,
      6,
    )
    assert.ok(
      [...container.querySelectorAll('table tbody tr td:first-of-type')].every(
        (cell) => cell.textContent === '0',
      ),
    )
  })
})

test('statistics loading and API failure never fabricate zero KPI values', async () => {
  const { default: Statistics } = await vite.ssrLoadModule(
    '/src/features/admin-management/components/AdminStatistics.jsx',
  )
  const { default: client } = await vite.ssrLoadModule(
    '/src/apis/client/index.js',
  )
  const original = client.get
  let reject
  const requests = []
  client.get = (path) => {
    requests.push(path)
    return new Promise((_resolve, fail) => {
      reject = fail
    })
  }
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  try {
    await act(async () => root.render(createElement(Statistics)))
    assert.ok(container.textContent.includes('Đang tải dữ liệu'))
    assert.equal(container.querySelectorAll('.admin-metric-value').length, 0)
    await act(async () => {
      reject(new Error('QA statistics unavailable'))
    })
    assert.ok(container.textContent.includes('QA statistics unavailable'))
    assert.equal(container.querySelectorAll('.admin-metric-value').length, 0)
    assert.deepEqual(requests, ['/platform-admin/statistics'])
  } finally {
    client.get = original
    await act(async () => root.unmount())
    container.remove()
  }
})

test('termination action confirms identity, sends one request, and hides protected targets', async () => {
  const { default: Terminate } = await vite.ssrLoadModule(
    '/src/features/admin-management/components/AdminTerminateAccount.jsx',
  )
  const { Provider } = await import('react-redux')
  const { default: client } = await vite.ssrLoadModule(
    '/src/apis/client/index.js',
  )
  const original = client.post
  const state = {
    authentication: {
      status: 'authenticated',
      user: { id: 'admin', role: 'PLATFORM_ADMIN', status: 'ACTIVE' },
    },
  }
  const store = {
    getState: () => state,
    subscribe: () => () => {},
    dispatch: () => {},
  }
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  const account = {
    id: 'candidate',
    fullName: 'QA Candidate',
    email: 'qa@example.com',
    role: 'CANDIDATE',
    status: 'ACTIVE',
  }
  let requests = 0
  let complete = 0
  let resolve
  client.post = (path) => {
    assert.equal(path, '/platform-admin/accounts/candidate/terminate')
    requests++
    return new Promise((done) => {
      resolve = done
    })
  }
  const show = async (target) =>
    act(async () =>
      root.render(
        createElement(
          Provider,
          { store },
          createElement(Terminate, {
            account: target,
            iconOnly: true,
            onComplete: () => complete++,
          }),
        ),
      ),
    )
  try {
    for (const target of [
      { ...account, id: 'admin' },
      { ...account, role: 'PLATFORM_ADMIN' },
      { ...account, status: 'TERMINATED' },
      {
        ...account,
        role: 'COMPANY_STAFF',
        membership: { role: 'COMPANY_MANAGER' },
      },
      { ...account, role: 'COMPANY_STAFF', membership: null },
    ]) {
      await show(target)
      assert.equal(container.querySelectorAll('button').length, 0)
    }
    await show(account)
    await act(async () => container.querySelector('button').click())
    assert.equal(requests, 0)
    const dialog = document.querySelector('[role="alertdialog"]')
    assert.ok(dialog.textContent.includes(account.email))
    assert.ok(dialog.textContent.includes('Dữ liệu và lịch sử được giữ lại'))
    const confirm = [...dialog.querySelectorAll('button')].find(
      (button) => button.textContent === 'Chấm dứt tài khoản',
    )
    await act(async () => {
      confirm.click()
      confirm.click()
    })
    assert.equal(requests, 1)
    await act(async () =>
      resolve({ user: { ...account, status: 'TERMINATED' } }),
    )
    assert.equal(complete, 1)
  } finally {
    client.post = original
    await act(async () => root.unmount())
    container.remove()
  }
})

test('Company row action confirms identity and never terminates inactive or unapproved Companies', async () => {
  const { default: Terminate } = await vite.ssrLoadModule(
    '/src/features/admin-management/components/AdminTerminateCompany.jsx',
  )
  const { default: client } = await vite.ssrLoadModule(
    '/src/apis/client/index.js',
  )
  const original = client.post
  const company = {
    id: 'company',
    name: 'QA Company',
    approvalStatus: 'APPROVED',
    operationalStatus: 'ACTIVE',
  }
  const manager = {
    fullName: 'QA Manager',
    email: 'manager@example.com',
    status: 'ACTIVE',
  }
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  let requests = 0
  let complete = 0
  let resolve
  client.post = (path) => {
    assert.equal(path, '/platform-admin/companies/company/terminate')
    requests++
    return new Promise((done) => {
      resolve = done
    })
  }
  const show = async (item, owner = manager) =>
    act(async () =>
      root.render(
        createElement(Terminate, {
          company: item,
          manager: owner,
          iconOnly: true,
          onComplete: () => complete++,
        }),
      ),
    )
  try {
    await show({ ...company, operationalStatus: 'LOCKED' })
    assert.equal(container.querySelectorAll('button').length, 0)
    await show({ ...company, approvalStatus: 'PENDING' })
    assert.equal(container.querySelectorAll('button').length, 0)
    await show(company, { ...manager, status: 'TERMINATED' })
    assert.equal(container.querySelectorAll('button').length, 0)
    await show(company)
    await act(async () => container.querySelector('button').click())
    let dialog = document.querySelector('[role="alertdialog"]')
    assert.ok(dialog.textContent.includes(company.name))
    assert.ok(dialog.textContent.includes(manager.email))
    assert.equal(requests, 0)
    await act(async () =>
      [...dialog.querySelectorAll('button')]
        .find((button) => button.textContent === 'Hủy')
        .click(),
    )
    assert.equal(requests, 0)
    await act(async () => container.querySelector('button').click())
    dialog = document.querySelector('[role="alertdialog"]')
    const confirm = [...dialog.querySelectorAll('button')].find(
      (button) => button.textContent === 'Chấm dứt hoạt động doanh nghiệp',
    )
    await act(async () => {
      confirm.click()
      confirm.click()
    })
    assert.equal(requests, 1)
    await act(async () => resolve({}))
    assert.equal(complete, 1)
  } finally {
    client.post = original
    await act(async () => root.unmount())
    container.remove()
  }
})
