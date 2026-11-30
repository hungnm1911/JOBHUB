/** Explicit additive development fixture. From backend/: node ../work/company-manager-seed/enrich.mjs --dry-run|--apply|--verify */
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises'
import mongoose from '../../backend/node_modules/mongoose/index.js'
import config from '../../backend/src/config/index.js'
import {
  connectDatabase,
  disconnectDatabase,
  MODEL_AUTO_INIT_DISABLED_OPTIONS,
} from '../../backend/src/config/mongodb.js'
import User from '../../backend/src/models/user.model.js'
import Company from '../../backend/src/models/company.model.js'
import CompanyMember from '../../backend/src/models/company-member.model.js'
import Job, {
  assertJobCollectionInvariantsActive,
} from '../../backend/src/models/job.model.js'
import CandidateCV from '../../backend/src/models/candidate-cv.model.js'
import Application, {
  assertApplicationLocalInvariants,
} from '../../backend/src/models/application.model.js'
import Conversation from '../../backend/src/models/conversation.model.js'
import Message from '../../backend/src/models/message.model.js'
import CandidateAvailability from '../../backend/src/models/candidate-availability.model.js'
import InterviewSchedule from '../../backend/src/models/interview-schedule.model.js'
import Category from '../../backend/src/models/category.model.js'
import ExperienceLevel from '../../backend/src/models/experience-level.model.js'
import Notification from '../../backend/src/models/notification.model.js'
import AuthSession from '../../backend/src/models/auth-session.model.js'
import { hashPassword } from '../../backend/src/utils/hash-password.js'
import { generateAccessToken } from '../../backend/src/utils/jwt.js'
import { normalizeRichText } from '../../backend/src/services/rich-text.service.js'
import { synchronizeJobEmbeddingText } from '../../backend/src/services/job-embedding.service.js'
import { roles, applicationCases, companyProfile, manager } from './data.mjs'
import { extraNamespace, extraRecruiters, projects } from './extra-data.mjs'
const mode = process.argv[2]
assert(
  ['--dry-run', '--apply', '--verify'].includes(mode) &&
    process.argv.length === 3,
)
assert.equal(config.env, 'development')
const manifestUrl = new URL(
  '../../.seed-manifests/company-manager-anphuc-extra.json',
  import.meta.url,
)
let manifest
try {
  manifest = JSON.parse(await readFile(manifestUrl, 'utf8'))
} catch (e) {
  if (e.code !== 'ENOENT') throw e
}
assert(!manifest || manifest.namespace === extraNamespace)
const now = new Date(manifest?.anchor ?? Date.now())
const day = (n) => new Date(now.getTime() + n * 86400000)
const oid = (key) =>
  new mongoose.Types.ObjectId(
    createHash('sha256')
      .update(`${extraNamespace}:${key}`)
      .digest('hex')
      .slice(0, 24),
  )
const id = (v) => String(v)
const save = async () => {
  await mkdir(new URL('../../.seed-manifests/', import.meta.url), {
    recursive: true,
  })
  await writeFile(
    new URL(manifestUrl.href + '.tmp'),
    JSON.stringify(manifest, null, 2) + '\n',
    { mode: 0o600 },
  )
  await rename(new URL(manifestUrl.href + '.tmp'), manifestUrl)
}
await connectDatabase(MODEL_AUTO_INIT_DISABLED_OPTIONS)
try {
  assert.equal(mongoose.connection.name, 'jobhub')
  await assertJobCollectionInvariantsActive()
  const cm = await User.findOne({
    email: manager.email,
    fullName: manager.fullName,
    status: 'ACTIVE',
  }).lean()
  assert(cm, 'Expected existing An Phúc Manager')
  const membership = await CompanyMember.findOne({
    userId: cm._id,
    role: 'COMPANY_MANAGER',
    status: 'ACTIVE',
  }).lean()
  assert(membership)
  const company = await Company.findOne({
    _id: membership.companyId,
    name: companyProfile.name,
    businessRegistrationNumber: companyProfile.businessRegistrationNumber,
    operationalStatus: 'ACTIVE',
  }).lean()
  assert(company, 'Refuse another Company')
  const admin = await User.findOne({
    role: 'PLATFORM_ADMIN',
    status: 'ACTIVE',
  }).lean()
  assert(admin)
  const position = await Promise.all(
    roles.map((r) =>
      Category.findOne({ name: r.category, level: 'POSITION' }).lean(),
    ),
  )
  assert(position.every(Boolean))
  const level = await ExperienceLevel.findOne({
    code: 'ONE_TO_THREE_YEARS',
  }).lean()
  assert(level)
  const previousJobs = await Job.find({ companyId: company._id })
    .select('_id')
    .lean()
  const existingApps = await Application.find({
    jobId: { $in: previousJobs.map((j) => j._id) },
  }).lean()
  const snapshots = [
    ...new Map(existingApps.map((a) => [id(a.candidateUserId), a])).values(),
  ].slice(0, 13)
  assert.equal(snapshots.length, 13)
  for (const a of snapshots)
    assert(
      await CandidateCV.exists({
        _id: a.submittedCvSnapshot.sourceCandidateCvId,
        candidateUserId: a.candidateUserId,
      }),
    )
  const models = [
    User,
    CompanyMember,
    Job,
    Application,
    Conversation,
    Message,
    CandidateAvailability,
    InterviewSchedule,
  ]
  const rows = new Map(models.map((m) => [m, []])),
    add = (m, d) => {
      rows.get(m).push(d)
      return d
    }
  for (const [n, r] of extraRecruiters.entries()) {
    add(User, {
      _id: oid(`user:${n}`),
      fullName: r.fullName,
      email: r.email,
      role: 'COMPANY_STAFF',
      status: 'ACTIVE',
      emailVerifiedAt: day(-75),
      mustChangePassword: false,
      passwordHash: 'validation-only',
      createdAt: day(-80),
    })
    add(CompanyMember, {
      _id: oid(`member:${n}`),
      userId: oid(`user:${n}`),
      companyId: company._id,
      role: 'RECRUITER',
      status: 'ACTIVE',
      employeeCode: r.employeeCode,
      jobTitle: r.jobTitle,
      createdAt: day(-79),
    })
  }
  for (const project of projects)
    for (let n = 0; n < 3; n++) {
      const role = roles[n],
        pending = project.status === 'PENDING_APPROVAL'
      const rich = normalizeRichText(
        `<h2>Về vị trí</h2><p>${project.context}</p><h2>Công việc</h2><p>${
          role.work
        }</p><p>Làm việc cùng Product Owner, thiết kế và QA để thống nhất yêu cầu, đánh giá giải pháp và theo dõi chất lượng sau triển khai.</p><h2>Yêu cầu</h2><ul><li>Từ hai năm kinh nghiệm với ${role.skills
          .slice(0, 3)
          .join(
            ', ',
          )}.</li><li>Giao tiếp rõ ràng, chủ động trao đổi rủi ro và biết tổ chức công việc theo ưu tiên.</li><li>Có kinh nghiệm kiểm thử, review mã nguồn và đọc tài liệu kỹ thuật tiếng Anh.</li></ul><h2>Quyền lợi</h2><p>Lương tháng 13, bảo hiểm sức khỏe, ngân sách học tập và đánh giá năng lực định kỳ. Làm việc năm ngày mỗi tuần tại văn phòng TP. Hồ Chí Minh, kết hợp làm việc từ xa theo kế hoạch của đội.</p>`,
      )
      const j = add(Job, {
        _id: oid(`job:${project.status}:${n}`),
        companyId: company._id,
        createdByCompanyMemberId: oid(`member:${n}`),
        primaryRecruiterCompanyMemberId: oid(`member:${n}`),
        supportingRecruiterCompanyMemberIds: [oid(`member:${(n + 1) % 3}`)],
        title: `${role.title} – ${project.name}`,
        jobDescription: rich.text,
        jobDescriptionHtml: rich.html,
        requiredSkills: role.skills,
        salary: {
          type: 'RANGE',
          minAmount: role.min,
          maxAmount: role.max,
          period: 'MONTH',
          customPeriodLabel: null,
        },
        fieldCategoryIds: [position[n].parentCategoryId],
        positionCategoryIds: [position[n]._id],
        experienceLevelId: level._id,
        location: { provinceCode: '79', districtCode: null },
        employmentType: 'FULL_TIME',
        workModes: ['HYBRID'],
        status: project.status,
        applicationDeadline: ['CLOSED', 'EXPIRED'].includes(project.status)
          ? day(-4)
          : day(65 + n * 7),
        publishedAt: pending ? null : day(-50),
        createdAt: pending ? day(-n / 24) : day(-60),
        updatedAt: now,
      })
      const cases = pending
        ? []
        : project.status === 'PUBLISHED'
          ? applicationCases
          : [
              ['CONTACTED', false],
              ['SCREENING', true],
              ['HIRED', true],
            ]
      for (const [k, [status, assigned]] of cases.entries()) {
        const base = snapshots[k],
          terminal = ['HIRED', 'REJECTED', 'WITHDRAWN'].includes(status),
          assignee = assigned ? j.primaryRecruiterCompanyMemberId : null
        const a = add(Application, {
          _id: oid(`application:${j._id}:${k}`),
          jobId: j._id,
          candidateUserId: base.candidateUserId,
          source: 'DIRECT_APPLICATION',
          sourceInvitationId: null,
          status,
          assignedRecruiterCompanyMemberId: assignee,
          version: status === 'APPLIED' ? (assigned ? 1 : 0) : 6,
          appliedAt: base.submittedCvSnapshot.capturedAt,
          submittedCvSnapshot: base.submittedCvSnapshot,
          withdrawnAt: status === 'WITHDRAWN' ? day(-3) : null,
          withdrawReason:
            status === 'WITHDRAWN'
              ? 'Đã nhận công việc phù hợp hơn với kế hoạch phát triển hiện tại.'
              : null,
          createdAt: base.submittedCvSnapshot.capturedAt,
          updatedAt: day(-1),
        })
        assert(
          a.appliedAt > j.publishedAt,
          'Historical snapshot must follow Job publication',
        )
        if (status !== 'APPLIED' || assigned) {
          const cv = add(Conversation, {
            _id: oid(`conversation:${a._id}`),
            applicationId: a._id,
            createdAt: day(-20),
          })
          for (const [i, content] of [
            'Hồ sơ đã được phân công cho nhân viên tuyển dụng.',
            'Chào bạn, cảm ơn bạn đã quan tâm đến đội sản phẩm An Phúc. Bạn có thể chia sẻ thêm về công việc gần đây và thời gian phù hợp để trao đổi không?',
            'Cảm ơn anh/chị. Tôi đã phụ trách phát triển sản phẩm và phối hợp với đội vận hành. Tôi có thể trao đổi vào buổi sáng thứ Tư hoặc thứ Sáu.',
          ].entries())
            add(Message, {
              _id: oid(`message:${a._id}:${i}`),
              conversationId: cv._id,
              type: i === 0 ? 'SYSTEM' : 'NORMAL',
              senderUserId:
                i === 0 ? null : i === 1 ? oid(`user:${n}`) : a.candidateUserId,
              senderCompanyMemberId: i === 1 ? oid(`member:${n}`) : null,
              content,
              createdAt: day(-19 + i / 10),
            })
        }
        if (
          ['INTERVIEW_SCHEDULED', 'INTERVIEW_COMPLETED', 'HIRED'].includes(
            status,
          )
        ) {
          const date = (status === 'INTERVIEW_SCHEDULED' ? day(7) : day(-7))
            .toISOString()
            .slice(0, 10)
          add(CandidateAvailability, {
            _id: oid(`availability:${a._id}`),
            applicationId: a._id,
            timezone: 'Asia/Ho_Chi_Minh',
            slots: [{ date, dayPart: 'MORNING' }],
            revision: 1,
            createdAt: day(-15),
          })
          add(InterviewSchedule, {
            _id: oid(`schedule:${a._id}`),
            applicationId: a._id,
            status: terminal ? 'CANCELLED' : 'CONFIRMED',
            date,
            dayPart: 'MORNING',
            timezone: 'Asia/Ho_Chi_Minh',
            expiresAt: new Date(`${date}T17:00:00Z`),
            createdByUserId: oid(`user:${n}`),
            createdByCompanyMemberId: oid(`member:${n}`),
            createdAt: day(-14),
          })
        }
      }
    }
  for (const [model, docs] of rows)
    for (const doc of docs) {
      if (model === Application) {
        await model.validate(doc)
        assert.deepEqual(assertApplicationLocalInvariants(new model(doc)), [])
      } else await new model(doc).validate()
    }
  const counts = Object.fromEntries(
    [...rows].map(([m, d]) => [m.modelName, d.length]),
  )
  console.log(
    JSON.stringify({
      mode,
      company: company.name,
      manager: cm.fullName,
      counts,
      alreadyApplied: Boolean(manifest?.applied),
    }),
  )
  if (!manifest?.applied) {
    for (const [model, docs] of rows)
      assert.equal(
        await model.countDocuments({ _id: { $in: docs.map((d) => d._id) } }),
        0,
        `Existing ${model.modelName} IDs; refuse overwrite`,
      )
    assert.equal(
      await User.countDocuments({
        email: { $in: extraRecruiters.map((r) => r.email) },
      }),
      0,
      'Recruiter email collision',
    )
    assert.equal(
      await CompanyMember.countDocuments({
        companyId: company._id,
        employeeCode: { $in: extraRecruiters.map((r) => r.employeeCode) },
      }),
      0,
      'Employee code collision',
    )
  }
  if (mode === '--apply' && !manifest?.applied) {
    manifest ??= {
      namespace: extraNamespace,
      anchor: now.toISOString(),
      newRecruiterPassword: `AnPhuc!${randomBytes(9).toString('base64url')}7a`,
    }
    await save()
    const passwordHash = await hashPassword(manifest.newRecruiterPassword)
    for (const u of rows.get(User)) u.passwordHash = passwordHash
    const session = await mongoose.startSession()
    try {
      await session.withTransaction(async () => {
        for (const [model, docs] of rows) {
          if (model === Application) {
            await model.insertMany(
              docs.map((d) => ({
                ...d,
                status: 'APPLIED',
                assignedRecruiterCompanyMemberId: null,
                version: 0,
                withdrawnAt: null,
                withdrawReason: null,
              })),
              { session },
            )
            for (const d of docs)
              await model.updateOne(
                { _id: d._id },
                {
                  $set: {
                    status: d.status,
                    assignedRecruiterCompanyMemberId:
                      d.assignedRecruiterCompanyMemberId,
                    version: d.version,
                    withdrawnAt: d.withdrawnAt,
                    withdrawReason: d.withdrawReason,
                  },
                },
                { session, runValidators: true, timestamps: false },
              )
          } else if (docs.length) await model.insertMany(docs, { session })
        }
      })
    } finally {
      await session.endSession()
    }
    manifest.applied = true
    manifest.appliedAt = new Date().toISOString()
    manifest.counts = counts
    manifest.companyId = id(company._id)
    manifest.managerUserId = id(cm._id)
    await save()
    for (const job of rows.get(Job).filter((j) => j.publishedAt))
      assert(
        ['UPDATED', 'UNCHANGED'].includes(
          await synchronizeJobEmbeddingText(job._id),
        ),
      )
  }
  if (mode !== '--dry-run') {
    assert(manifest?.applied)
    for (const [model, docs] of rows)
      assert.equal(
        await model.countDocuments({ _id: { $in: docs.map((d) => d._id) } }),
        docs.length,
        `${model.modelName} fixture count`,
      )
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
        userId: id(cm._id),
        role: cm.role,
        sessionId: id(session._id),
      })
      const agent = request(server),
        get = async (path) => {
          const res = await agent
            .get(`/api${path}`)
            .set('Authorization', `Bearer ${token}`)
          assert.equal(res.status, 200, path)
          return res.body
        }
      const inbox = await get('/notifications?page=1&limit=8&sort=-createdAt')
      assert(
        inbox.notifications.every((n) => id(n.recipientUserId) === id(cm._id)),
      )
      const unread = await get('/notifications/unread-count')
      assert.equal(
        unread.unreadCount,
        await Notification.countDocuments({
          recipientUserId: cm._id,
          readAt: null,
        }),
      )
      await get('/notifications?page=1&limit=20&readState=READ')
      await get('/notifications?page=1&limit=20&readState=UNREAD')
      await get('/notifications?page=1&limit=20&q=doanh%20nghi%E1%BB%87p')
      await get('/company/recruiters?page=1&limit=100')
      for (const job of rows.get(Job)) {
        await get(`/jobs/${job._id}`)
        if (job.status !== 'PENDING_APPROVAL')
          await get(`/jobs/${job._id}/applications?page=1&limit=100`)
      }
      manifest.lastVerifiedAt = new Date().toISOString()
      await save()
      console.log(
        JSON.stringify({
          verification: 'passed',
          notificationTotal: await Notification.countDocuments({
            recipientUserId: cm._id,
          }),
          unread: unread.unreadCount,
          jobTotal: await Job.countDocuments({ companyId: company._id }),
          applicationTotal: await Application.countDocuments({
            jobId: {
              $in: [...previousJobs, ...rows.get(Job)].map((j) => j._id),
            },
          }),
          recruiterTotal: await CompanyMember.countDocuments({
            companyId: company._id,
            role: 'RECRUITER',
          }),
          counts,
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
