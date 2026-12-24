import { LoaderCircle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { cn } from '@/lib/utils'

async function loadPdfDocument(url) {
  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const response = await fetch(url)
  if (!response.ok) throw new Error('preview-unavailable')
  const data = new Uint8Array(await response.arrayBuffer())
  const loadingTask = pdfjs.getDocument({ data })
  const pdf = await loadingTask.promise
  return { loadingTask, pdf }
}

function PdfFlowPreview({ url, title, className }) {
  const containerRef = useRef(null)
  const [status, setStatus] = useState('loading')
  const [pageCount, setPageCount] = useState(0)

  useEffect(() => {
    const container = containerRef.current
    if (!container || !url) return undefined

    let cancelled = false
    let loadingTask = null
    let pdf = null
    let renderWidth = 0
    let resizeTimer = 0

    const clearPages = () => {
      container.replaceChildren()
    }

    const renderPages = async () => {
      if (!pdf || cancelled) return
      const width = Math.max(1, Math.floor(container.clientWidth))
      if (width === renderWidth && container.childElementCount === pdf.numPages) return
      renderWidth = width
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
      const fragment = document.createDocumentFragment()

      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        const page = await pdf.getPage(pageNumber)
        if (cancelled) return
        const base = page.getViewport({ scale: 1 })
        const viewport = page.getViewport({ scale: (width / base.width) * pixelRatio })
        const canvas = document.createElement('canvas')
        canvas.width = Math.floor(viewport.width)
        canvas.height = Math.floor(viewport.height)
        canvas.className = 'block h-auto w-full rounded-xl border bg-white'
        canvas.setAttribute('role', 'img')
        canvas.setAttribute('aria-label', `${title} — trang ${pageNumber}`)
        await page.render({ canvas, viewport }).promise
        if (cancelled) return
        fragment.append(canvas)
      }

      if (cancelled) return
      container.replaceChildren(fragment)
      setPageCount(pdf.numPages)
      setStatus('ready')
    }

    setStatus('loading')
    setPageCount(0)
    clearPages()

    loadPdfDocument(url)
      .then(async (loaded) => {
        if (cancelled) {
          await loaded.loadingTask.destroy()
          return
        }
        loadingTask = loaded.loadingTask
        pdf = loaded.pdf
        await renderPages()
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    const onResize = () => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        renderPages().catch(() => {
          if (!cancelled) setStatus('error')
        })
      }, 120)
    }
    window.addEventListener('resize', onResize)

    return () => {
      cancelled = true
      window.clearTimeout(resizeTimer)
      window.removeEventListener('resize', onResize)
      clearPages()
      loadingTask?.destroy()
    }
  }, [title, url])

  if (status === 'error') {
    return (
      <p className="text-sm text-destructive" role="alert">
        Không xem trước được CV.
      </p>
    )
  }

  return (
    <div className={cn('space-y-3', className)}>
      {status === 'loading' && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
          Đang tải bản xem trước…
        </p>
      )}
      <div
        aria-label={pageCount ? `${title}, ${pageCount} trang` : title}
        className="space-y-3"
        ref={containerRef}
      />
    </div>
  )
}

function PdfPreview({ url, error, title, viewOnly = false, className, flow = false }) {
  if (error) {
    return (
      <p className="mt-3 text-sm text-destructive" role="alert">
        Không xem trước được CV.
      </p>
    )
  }
  if (!url) {
    return (
      <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
        Đang tải bản xem trước…
      </p>
    )
  }
  if (flow) {
    return <PdfFlowPreview className={className} title={title} url={url} />
  }
  return <iframe className={cn('w-full rounded-lg border bg-secondary', className ?? 'mt-3 h-[70svh]')} src={viewOnly ? `${url}#toolbar=0&navpanes=0` : url} title={title} />
}

export default PdfPreview
