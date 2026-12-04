import assert from 'node:assert/strict'
import { after, test } from 'node:test'

import { JSDOM } from 'jsdom'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'

const vite = await createServer({
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false },
})
const { default: AiJobRecommendationPanel } = await vite.ssrLoadModule(
  '/src/features/candidate-ai-center/components/AiJobRecommendationPanel.jsx',
)
const { ApiError } = await vite.ssrLoadModule('/src/apis/client/api-error.js')

after(async () => {
  await vite.close()
})

function renderPanel(props) {
  const html = renderToStaticMarkup(
    createElement(MemoryRouter, null, createElement(AiJobRecommendationPanel, {
      defaultCv: { id: 'cv-1', name: 'CV AI PDF' },
      cvsLoading: false,
      cvsError: null,
      status: 'error',
      recommendations: [],
      error: null,
      onRecommend: () => {},
      ...props,
    })),
  )
  return new JSDOM(html).window.document
}

test('shows retryable failure instead of missing-default prompt when Default CV normalization fails with 503', () => {
  const document = renderPanel({
    error: new ApiError('Default CV normalization is unavailable', { status: 503 }),
  })

  const text = document.body.textContent ?? ''
  assert.doesNotMatch(text, /Cần CV mặc định đang dùng/)
  assert.match(text, /Không lấy được gợi ý việc làm/)
  assert.match(text, /Default CV normalization is unavailable/)
  const retryButton = [...document.querySelectorAll('button')].find((button) =>
    /Thử lại/.test(button.textContent ?? ''),
  )
  assert.ok(retryButton)
})

test('shows retryable failure when a 409 error is a concurrent CV change rather than missing Default CV', () => {
  const document = renderPanel({
    error: new ApiError('Default CV changed during retrieval', { status: 409 }),
  })

  const text = document.body.textContent ?? ''
  assert.doesNotMatch(text, /Cần CV mặc định đang dùng/)
  assert.match(text, /Không lấy được gợi ý việc làm/)
})

test('shows missing-default prompt and CV management link when backend returns 409 An active Default CV is required', () => {
  const document = renderPanel({
    error: new ApiError('An active Default CV is required', { status: 409 }),
  })

  const text = document.body.textContent ?? ''
  assert.match(text, /Cần CV mặc định đang dùng/)
  const cvLink = document.querySelector('a[href="/candidate/cvs"]')
  assert.ok(cvLink)
})
