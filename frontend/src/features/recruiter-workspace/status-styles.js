import { APPLICATION_SOURCE, APPLICATION_STATUS, JOB_STATUS } from '@/utils/constant'

// High-contrast (>= 4.5:1) stage palette aligned with Candidate's status vocabulary.
const APPLICATION_STAGE_THEME = Object.freeze({
  [APPLICATION_STATUS.APPLIED]: {
    dot: 'bg-slate-500',
    badge: 'border-slate-300 bg-slate-100 text-slate-800',
    column: 'border-t-slate-400 bg-slate-50/80',
    columnHeader: 'bg-slate-100/90 text-slate-800',
    count: 'bg-white text-slate-700 ring-1 ring-slate-200',
    cardHover: 'hover:border-slate-400',
  },
  [APPLICATION_STATUS.SCREENING]: {
    dot: 'bg-sky-500',
    badge: 'border-sky-300/90 bg-sky-50 text-sky-800',
    column: 'border-t-sky-500 bg-sky-50/45',
    columnHeader: 'bg-sky-100/75 text-sky-900',
    count: 'bg-white text-sky-800 ring-1 ring-sky-200',
    cardHover: 'hover:border-sky-400',
  },
  [APPLICATION_STATUS.CONTACTED]: {
    dot: 'bg-indigo-500',
    badge: 'border-indigo-300/90 bg-indigo-50 text-indigo-800',
    column: 'border-t-indigo-500 bg-indigo-50/45',
    columnHeader: 'bg-indigo-100/75 text-indigo-900',
    count: 'bg-white text-indigo-800 ring-1 ring-indigo-200',
    cardHover: 'hover:border-indigo-400',
  },
  [APPLICATION_STATUS.INTERVIEW_SCHEDULED]: {
    dot: 'bg-amber-500',
    badge: 'border-amber-300 bg-amber-50 text-amber-900',
    column: 'border-t-amber-500 bg-amber-50/45',
    columnHeader: 'bg-amber-100/80 text-amber-950',
    count: 'bg-white text-amber-900 ring-1 ring-amber-200',
    cardHover: 'hover:border-amber-400',
  },
  [APPLICATION_STATUS.INTERVIEW_COMPLETED]: {
    dot: 'bg-violet-500',
    badge: 'border-violet-300/90 bg-violet-50 text-violet-800',
    column: 'border-t-violet-500 bg-violet-50/45',
    columnHeader: 'bg-violet-100/75 text-violet-900',
    count: 'bg-white text-violet-800 ring-1 ring-violet-200',
    cardHover: 'hover:border-violet-400',
  },
  [APPLICATION_STATUS.HIRED]: {
    dot: 'bg-emerald-600',
    badge: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    column: 'border-t-emerald-500 bg-emerald-50/45',
    columnHeader: 'bg-emerald-100/75 text-emerald-950',
    count: 'bg-white text-emerald-800 ring-1 ring-emerald-200',
    cardHover: 'hover:border-emerald-400',
  },
  [APPLICATION_STATUS.REJECTED]: {
    dot: 'bg-rose-500',
    badge: 'border-rose-300/90 bg-rose-50 text-rose-800',
    column: 'border-t-rose-500 bg-rose-50/40',
    columnHeader: 'bg-rose-100/70 text-rose-900',
    count: 'bg-white text-rose-800 ring-1 ring-rose-200',
    cardHover: 'hover:border-rose-400',
  },
  [APPLICATION_STATUS.WITHDRAWN]: {
    dot: 'bg-slate-400',
    badge: 'border-slate-200 bg-slate-100 text-slate-600',
    column: 'border-t-slate-300 bg-slate-50/60',
    columnHeader: 'bg-slate-100/70 text-slate-700',
    count: 'bg-white text-slate-600 ring-1 ring-slate-200',
    cardHover: 'hover:border-slate-400',
  },
})

const JOB_STAGE_THEME = Object.freeze({
  [JOB_STATUS.DRAFT]: {
    dot: 'bg-indigo-500',
    badge: 'border-indigo-200 bg-indigo-50 text-indigo-800',
    accent: 'border-l-indigo-400',
  },
  [JOB_STATUS.PENDING_APPROVAL]: {
    dot: 'bg-amber-500',
    badge: 'border-amber-300 bg-amber-50 text-amber-900',
    accent: 'border-l-amber-500',
  },
  [JOB_STATUS.PUBLISHED]: {
    dot: 'bg-emerald-600',
    badge: 'border-emerald-300 bg-emerald-50 text-emerald-800',
    accent: 'border-l-emerald-500',
  },
  [JOB_STATUS.CLOSED]: {
    dot: 'bg-slate-500',
    badge: 'border-slate-300 bg-slate-100 text-slate-700',
    accent: 'border-l-slate-400',
  },
  [JOB_STATUS.EXPIRED]: {
    dot: 'bg-rose-500',
    badge: 'border-rose-300/90 bg-rose-50 text-rose-800',
    accent: 'border-l-rose-400',
  },
})

const APPLICATION_SOURCE_TONE = Object.freeze({
  [APPLICATION_SOURCE.DIRECT_APPLICATION]: 'border-sky-200 bg-sky-50 text-sky-800',
  [APPLICATION_SOURCE.RECRUITER_INVITATION]: 'border-violet-200 bg-violet-50 text-violet-800',
})

const AVATAR_PALETTES = Object.freeze([
  'bg-blue-100 text-blue-800 ring-1 ring-blue-200/80',
  'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200/80',
  'bg-violet-100 text-violet-800 ring-1 ring-violet-200/80',
  'bg-amber-100 text-amber-900 ring-1 ring-amber-200/80',
  'bg-sky-100 text-sky-800 ring-1 ring-sky-200/80',
  'bg-teal-100 text-teal-800 ring-1 ring-teal-200/80',
])

function getAvatarTone(name) {
  if (!name) return AVATAR_PALETTES[0]
  let hash = 0
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) >>> 0
  }
  return AVATAR_PALETTES[hash % AVATAR_PALETTES.length]
}

export {
  APPLICATION_SOURCE_TONE,
  APPLICATION_STAGE_THEME,
  JOB_STAGE_THEME,
  getAvatarTone,
}
