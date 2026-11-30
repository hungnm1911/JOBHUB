/** Explicit CM-only historical QA backfill; never broadcasts or mutates source business records. */
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import mongoose from '../../backend/node_modules/mongoose/index.js'
import config from '../../backend/src/config/index.js'
import {
  connectDatabase,
  disconnectDatabase,
  MODEL_AUTO_INIT_DISABLED_OPTIONS,
} from '../../backend/src/config/mongodb.js'
import User from '../../backend/src/models/user.model.js'
import Company from '../../backend/src/models/company.model.js'
import Member from '../../backend/src/models/company-member.model.js'
import Job from '../../backend/src/models/job.model.js'
import Application from '../../backend/src/models/application.model.js'
import NotificationEvent from '../../backend/src/models/notification-event.model.js'
import Notification from '../../backend/src/models/notification.model.js'
import AuthSession from '../../backend/src/models/auth-session.model.js'
import { generateAccessToken } from '../../backend/src/utils/jwt.js'
import {
  createNotificationEvent,
  materializeNotificationEvent,
} from '../../backend/src/services/notification.service.js'
import { manager, companyProfile } from './data.mjs'
const mode = process.argv[2]
assert(
  ['--dry-run', '--apply', '--verify'].includes(mode) &&
    process.argv.length === 3,
)
assert.equal(config.env, 'development')
const prefix = 'anphuc-cm-operational-20261130'
await connectDatabase(MODEL_AUTO_INIT_DISABLED_OPTIONS)
try {
  assert.equal(mongoose.connection.name, 'jobhub')
  const cm = await User.findOne({
    email: manager.email,
    fullName: manager.fullName,
    status: 'ACTIVE',
    mustChangePassword: false,
  }).lean()
  assert(cm)
  const member = await Member.findOne({
    userId: cm._id,
    role: 'COMPANY_MANAGER',
    status: 'ACTIVE',
  }).lean()
  assert(member)
  const company = await Company.findOne({
    _id: member.companyId,
    name: companyProfile.name,
    businessRegistrationNumber: companyProfile.businessRegistrationNumber,
  }).lean()
  assert(company)
  const jobs = await Job.find({ companyId: company._id })
    .sort({ createdAt: -1 })
    .lean()
  const jobMap = new Map(jobs.map((j) => [String(j._id), j]))
  const recruiters = await Member.find({
    companyId: company._id,
    role: 'RECRUITER',
  }).lean()
  const userMap = new Map(
    (
      await User.find({ _id: { $in: recruiters.map((m) => m.userId) } }).lean()
    ).map((u) => [String(u._id), u]),
  )
  const pending = jobs
    .filter((j) => j.status === 'PENDING_APPROVAL')
    .slice(0, 2)
  assert.equal(pending.length, 2)
  const ready = recruiters
    .filter(
      (m) =>
        m.status === 'ACTIVE' &&
        userMap.get(String(m.userId))?.status === 'ACTIVE' &&
        !userMap.get(String(m.userId))?.mustChangePassword,
    )
    .slice(-2)
  assert.equal(ready.length, 2)
  const apps = await Application.find({
    jobId: { $in: jobs.map((j) => j._id) },
  }).lean()
  const fresh = apps
    .filter(
      (a) =>
        a.status === 'APPLIED' &&
        !a.assignedRecruiterCompanyMemberId &&
        a.source === 'DIRECT_APPLICATION',
    )
    .slice(0, 2)
  assert.equal(fresh.length, 2)
  const unassigned = apps
    .filter(
      (a) =>
        ['SCREENING', 'CONTACTED', 'INTERVIEW_COMPLETED'].includes(a.status) &&
        !a.assignedRecruiterCompanyMemberId &&
        a.version > 0,
    )
    .slice(0, 2)
  assert.equal(unassigned.length, 2)
  const ended = recruiters.find((m) =>
    ['LOCKED', 'TERMINATED'].includes(m.status),
  )
  assert(ended)
  const team = jobs.find(
    (j) =>
      j.status === 'PUBLISHED' &&
      j.applicationDeadline > new Date() &&
      j.supportingRecruiterCompanyMemberIds.length,
  )
  assert(team)
  const primary = recruiters.find(
    (m) => String(m._id) === String(team.primaryRecruiterCompanyMemberId),
  )
  assert(primary)
  const cases = []
  const add = (type, content, refs, actorUserId = null) =>
    cases.push({ type, content, refs, actorUserId })
  for (const job of pending)
    add(
      'JOB_SUBMITTED_FOR_APPROVAL',
      `Job “${job.title}” đã được gửi chờ duyệt. Vui lòng kiểm tra nội dung, mức lương và người phụ trách trước khi đăng.`,
      { companyId: company._id, jobId: job._id },
      recruiters.find(
        (m) => String(m._id) === String(job.primaryRecruiterCompanyMemberId),
      )?.userId ?? null,
    )
  for (const m of ready)
    add(
      'RECRUITER_ACTIVATED',
      `${
        userMap.get(String(m.userId)).fullName
      } đã hoàn tất kích hoạt tài khoản. Nhân viên có thể tham gia đội tuyển dụng và nhận hồ sơ.`,
      { companyId: company._id, recruiterUserId: m.userId },
      m.userId,
    )
  for (const app of fresh) {
    const candidate = await User.findById(app.candidateUserId).lean()
    add(
      'DIRECT_APPLICATION_CREATED',
      `${candidate.fullName} vừa ứng tuyển vị trí “${
        jobMap.get(String(app.jobId)).title
      }”. Hồ sơ đang chờ phân công người xử lý.`,
      { applicationId: app._id, jobId: app.jobId },
      app.candidateUserId,
    )
  }
  for (const app of unassigned) {
    const candidate = await User.findById(app.candidateUserId).lean()
    add(
      'APPLICATION_UNASSIGNED',
      `Hồ sơ ${candidate.fullName} tại Job “${
        jobMap.get(String(app.jobId)).title
      }” đã về Chưa phân công. Trạng thái tuyển dụng được giữ nguyên để đội ngũ tiếp tục xử lý.`,
      { applicationId: app._id, jobId: app.jobId },
    )
  }
  add(
    'JOB_TEAM_CHANGED',
    `Đội tuyển dụng của “${team.title}” đã được cập nhật. ${
      userMap.get(String(primary.userId)).fullName
    } đang phụ trách chính; hãy kiểm tra các thành viên hỗ trợ và trách nhiệm được giao.`,
    { companyId: company._id, jobId: team._id },
    primary.userId,
  )
  add(
    'RECRUITER_HANDOVER_COMPLETED',
    `Đã hoàn tất bàn giao trách nhiệm của ${
      userMap.get(String(ended.userId)).fullName
    }. Tư cách nhân viên hiện ${
      ended.status === 'LOCKED' ? 'đang khóa' : 'đã chấm dứt'
    }; thông tin và lịch sử được giữ lại.`,
    { companyId: company._id, recruiterUserId: ended.userId },
    cm._id,
  )
  const eventKeys = cases.map((_, i) => `${prefix}:${i}`)
  console.log(
    JSON.stringify({
      mode,
      company: company.name,
      recipient: cm.fullName,
      cases: cases.map((c) => ({ type: c.type, content: c.content })),
      existing: await NotificationEvent.countDocuments({
        eventKey: { $in: eventKeys },
      }),
    }),
  )
  if (mode === '--apply') {
    const session = await mongoose.startSession()
    try {
      await session.withTransaction(async () => {
        for (const [i, c] of cases.entries()) {
          const eventKey = eventKeys[i]
          const existing = await NotificationEvent.findOne({
            eventKey,
          }).session(session)
          if (existing) {
            assert(
              existing.recipients.every(
                (r) => String(r.recipientUserId) === String(cm._id),
              ),
            )
            continue
          }
          // Explicit historical Manager backfill projection; existing source records
          // and other actors' Notification histories are untouched.
          const { event } = await createNotificationEvent({
            eventKey,
            type: c.type,
            actorUserId: c.actorUserId,
            ...c.refs,
            recipients: [{ recipientUserId: cm._id, content: c.content }],
            session,
          })
          await materializeNotificationEvent({ eventId: event._id, session })
          if ([0, 4].includes(i))
            await Notification.updateOne(
              { eventId: event._id, recipientUserId: cm._id },
              { $set: { readAt: new Date() } },
              { session },
            )
        }
      })
    } finally {
      await session.endSession()
    }
  }
  if (mode !== '--dry-run') {
    const events = await NotificationEvent.find({
      eventKey: { $in: eventKeys },
    }).lean()
    assert.equal(events.length, 10)
    const own = await Notification.find({
      eventId: { $in: events.map((e) => e._id) },
    }).lean()
    assert.equal(own.length, 10)
    assert(own.every((n) => String(n.recipientUserId) === String(cm._id)))
    const { default: request } = await import(
      '../../backend/node_modules/supertest/index.js'
    )
    const { default: app } = await import('../../backend/src/app.js')
    const { createServer } = await import('node:http')
    const server = createServer(app)
    await new Promise((r) => server.listen(0, '127.0.0.1', r))
    const sessions = []
    try {
      const session = await AuthSession.create({
        userId: cm._id,
        refreshTokenHash: createHash('sha256')
          .update(randomBytes(32))
          .digest('hex'),
        expiresAt: new Date(Date.now() + 600000),
      })
      sessions.push(session._id)
      const token = generateAccessToken({
        userId: String(cm._id),
        role: cm.role,
        sessionId: String(session._id),
      })
      const agent = request(server),
        get = async (path) => {
          const res = await agent
            .get(`/api${path}`)
            .set('Authorization', `Bearer ${token}`)
          assert.equal(res.status, 200, path)
          return res.body
        }
      await get('/notifications?page=1&limit=8&sort=-createdAt')
      await get('/notifications/unread-count')
      for (const n of own) {
        await get(`/notifications/${n._id}`)
        if (n.recruiterUserId)
          await get(`/company/recruiters/${n.recruiterUserId}`)
        else if (n.jobId) await get(`/jobs/${n.jobId}`)
      }
      for (const type of new Set(cases.map((c) => c.type))) {
        const page = await get(`/notifications?page=1&limit=20&type=${type}`)
        assert(
          page.notifications.some((n) =>
            own.some((o) => String(o._id) === String(n._id)),
          ),
        )
      }
      console.log(
        JSON.stringify({
          verification: 'passed',
          seeded: own.length,
          seedUnread: own.filter((n) => !n.readAt).length,
          types: [...new Set(own.map((n) => n.type))],
          total: await Notification.countDocuments({ recipientUserId: cm._id }),
          unread: await Notification.countDocuments({
            recipientUserId: cm._id,
            readAt: null,
          }),
        }),
      )
    } finally {
      await AuthSession.deleteMany({ _id: { $in: sessions } })
      await new Promise((r) => server.close(r))
    }
  }
} finally {
  await disconnectDatabase()
}
