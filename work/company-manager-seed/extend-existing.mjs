/** Additive dev fixture for disiped406@backyr.com. Run from backend/.
 * node ../work/company-manager-seed/extend-existing.mjs --dry-run|--apply|--verify [--public-dns]
 * Existing records and passwords are never reset. No email, AI or file upload.
 */
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import dns from 'node:dns/promises'
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises'
import mongoose from '../../backend/node_modules/mongoose/index.js'
import config from '../../backend/src/config/index.js'
import { connectDatabase, disconnectDatabase, MODEL_AUTO_INIT_DISABLED_OPTIONS } from '../../backend/src/config/mongodb.js'
import User from '../../backend/src/models/user.model.js'
import Company from '../../backend/src/models/company.model.js'
import CompanyMember from '../../backend/src/models/company-member.model.js'
import Job, { assertJobCollectionInvariantsActive } from '../../backend/src/models/job.model.js'
import Application, { assertApplicationLocalInvariants } from '../../backend/src/models/application.model.js'
import CandidateCV from '../../backend/src/models/candidate-cv.model.js'
import Conversation from '../../backend/src/models/conversation.model.js'
import Message from '../../backend/src/models/message.model.js'
import NotificationEvent from '../../backend/src/models/notification-event.model.js'
import Notification from '../../backend/src/models/notification.model.js'
import AuthToken from '../../backend/src/models/auth-token.model.js'
import AuthSession from '../../backend/src/models/auth-session.model.js'
import { hashPassword, verifyPassword } from '../../backend/src/utils/hash-password.js'
import { generateAccessToken } from '../../backend/src/utils/jwt.js'
import { normalizeRichText } from '../../backend/src/services/rich-text.service.js'
import { synchronizeJobEmbeddingText } from '../../backend/src/services/job-embedding.service.js'

const mode = process.argv[2]
assert(['--dry-run', '--apply', '--verify'].includes(mode))
assert(process.argv.slice(3).every(arg => arg === '--public-dns'))
if (process.argv.includes('--public-dns')) dns.setServers(['1.1.1.1', '8.8.8.8'])
assert.equal(config.env, 'development')
assert.equal(new URL(config.database.uri).hostname, 'jobhub-dev.cffome0.mongodb.net')
assert.equal(new URL(config.database.uri).pathname, '/jobhub')
const namespace = 'company-manager-kien-20261216'
const targetEmail = 'disiped406@backyr.com'
const manifestUrl = new URL(`../../.seed-manifests/${namespace}.json`, import.meta.url)
let manifest
try { manifest = JSON.parse(await readFile(manifestUrl, 'utf8')) } catch (error) { if (error.code !== 'ENOENT') throw error }
assert(!manifest || manifest.namespace === namespace)
const now = new Date(manifest?.anchor ?? Date.now())
const day = n => new Date(now.getTime() + n * 86400000)
const oid = key => new mongoose.Types.ObjectId(createHash('sha256').update(`${namespace}:${key}`).digest('hex').slice(0, 24))
const save = async () => {
  await mkdir(new URL('../../.seed-manifests/', import.meta.url), { recursive: true })
  const temporary = new URL(manifestUrl.href + '.tmp')
  await writeFile(temporary, JSON.stringify(manifest, null, 2) + '\n', { mode: 0o600 })
  await rename(temporary, manifestUrl)
}

await connectDatabase(MODEL_AUTO_INIT_DISABLED_OPTIONS)
try {
  await assertJobCollectionInvariantsActive()
  const cm = await User.findOne({ email: targetEmail, role: 'COMPANY_STAFF', status: 'ACTIVE', mustChangePassword: false }).select('+passwordHash').lean()
  assert(cm?.emailVerifiedAt, 'Expected active verified Company Manager')
  const membership = await CompanyMember.findOne({ userId: cm._id, role: 'COMPANY_MANAGER', status: 'ACTIVE' }).lean()
  assert(membership)
  assert.equal(String(membership.companyId), '6ad6369e91cce40c5bafc883')
  const company = await Company.findOne({ _id: membership.companyId, name: 'Phạm Trung Kiên', approvalStatus: 'APPROVED', operationalStatus: 'ACTIVE' }).lean()
  assert(company, 'Unexpected Company; refuse writes')

  // Use existing canonical content and catalog references from this Company.
  const template = await Job.findOne({ companyId: company._id, status: 'PUBLISHED', _id: { $ne: oid('job:0') } }).sort({ createdAt: 1 }).lean()
  assert(template?.salary && template.location && template.fieldCategoryIds.length && template.positionCategoryIds.length)
  const rows = new Map([User, CompanyMember, Job, Application, Conversation, Message, AuthToken, NotificationEvent, Notification].map(model => [model, []]))
  const add = (model, row) => { rows.get(model).push(row); return row }
  const recruiterNames = ['Nguyễn Minh Huy', 'Trần Thu Hà', 'Lê Quốc Bảo', 'Phạm Ngọc Lan', 'Đỗ Hoàng Nam', 'Võ Thảo Vy', 'Bùi Tuấn Anh', 'Hoàng Mai Chi']
  for (let i = 0; i < recruiterNames.length; i++) {
    const pending = i === 7
    add(User, { _id: oid(`user:${i}`), email: `recruiter${i + 1}@cm-kien.jobhub.example`, fullName: recruiterNames[i], role: 'COMPANY_STAFF', status: 'ACTIVE', mustChangePassword: pending, emailVerifiedAt: pending ? null : day(-25), passwordHash: 'dry-run-validation-only', createdAt: day(-30 + i), updatedAt: day(-2) })
    add(CompanyMember, { _id: oid(`member:${i}`), userId: oid(`user:${i}`), companyId: company._id, role: 'RECRUITER', status: i < 4 || pending ? 'ACTIVE' : i < 6 ? 'LOCKED' : 'TERMINATED', employeeCode: `CM-DEMO-${String(i + 1).padStart(3, '0')}`, jobTitle: i === 0 ? 'Trưởng nhóm tuyển dụng' : 'Chuyên viên tuyển dụng', createdAt: day(-30 + i), updatedAt: day(-2) })
  }
  add(AuthToken, { _id: oid('activation'), userId: oid('user:7'), type: 'RECRUITER_ACTIVATION', tokenHash: createHash('sha256').update(manifest?.activationToken ?? 'dry-run-not-a-token').digest('hex'), expiresAt: day(7), createdAt: day(-1) })

  const projectNames = ['Cổng quản lý đơn hàng', 'Nền tảng thanh toán', 'Hệ thống tài khoản', 'API khách hàng', 'Dịch vụ thông báo', 'Hệ thống báo cáo', 'Nền tảng tích hợp', 'Quản lý kho', 'Đối soát giao dịch', 'Cổng đối tác', 'Dịch vụ vận chuyển', 'Hệ thống chăm sóc khách hàng', 'API nội bộ', 'Quản lý hóa đơn', 'Nền tảng vận hành']
  for (let i = 0; i < 15; i++) {
    const status = i < 3 ? 'PENDING_APPROVAL' : i < 11 ? 'PUBLISHED' : i < 13 ? 'CLOSED' : 'EXPIRED'
    const description = normalizeRichText(`<h2>Công việc</h2><p>Phát triển ${projectNames[i].toLowerCase()} với Node.js và REST API; thiết kế cơ sở dữ liệu, kiểm thử tự động và phối hợp cùng nhóm sản phẩm.</p><h2>Yêu cầu</h2><ul><li>Có kinh nghiệm phát triển Backend và tối ưu truy vấn.</li><li>Chủ động trao đổi, viết tài liệu và kiểm tra chất lượng.</li></ul><h2>Quyền lợi</h2><p>Làm việc từ thứ Hai đến thứ Sáu, hỗ trợ đào tạo, bảo hiểm sức khỏe và đánh giá năng lực định kỳ.</p>`)
    const job = { ...template, _id: oid(`job:${i}`), title: `[CM Demo] Backend Developer - ${projectNames[i]}`, jobDescription: description.text, jobDescriptionHtml: description.html, createdByCompanyMemberId: oid(`member:${i % 4}`), primaryRecruiterCompanyMemberId: oid(`member:${i % 4}`), supportingRecruiterCompanyMemberIds: [oid(`member:${(i + 1) % 4}`), oid(`member:${(i + 2) % 4}`)], status, salary: { type: 'RANGE', minAmount: 18000000 + i * 1000000, maxAmount: 28000000 + i * 1000000, period: 'MONTH', customPeriodLabel: null }, applicationDeadline: status === 'EXPIRED' ? day(-3) : day(30 + i), publishedAt: status === 'PENDING_APPROVAL' ? null : day(-24), createdAt: day(-26 + i / 24), updatedAt: day(-1 + i / 24) }
    delete job.embeddingText
    add(Job, job)
  }

  // Reuse only synthetic dev candidates and their actual immutable snapshots.
  // Asset keys remain shared fixture assets; no new upload or asset ownership.
  if (manifest?.snapshots) {
    assert.equal(manifest.snapshots.length, 6)
  } else {
    const candidates = await User.find({ role: 'CANDIDATE', status: 'ACTIVE', email: /@cm-demo\.jobhub\.example$/ }).sort({ email: 1 }).lean()
    const snapshots = []
    for (const candidate of candidates) {
      const source = await Application.findOne({ candidateUserId: candidate._id, source: 'DIRECT_APPLICATION' }).sort({ appliedAt: 1 }).lean()
      if (!source) continue
      assert(await CandidateCV.exists({ _id: source.submittedCvSnapshot.sourceCandidateCvId, candidateUserId: candidate._id }))
      snapshots.push({ candidateUserId: String(candidate._id), snapshot: source.submittedCvSnapshot })
      if (snapshots.length === 6) break
    }
    assert.equal(snapshots.length, 6, 'Need six existing synthetic Candidate snapshots')
    manifest ??= { namespace, anchor: now.toISOString(), applied: false }
    manifest.snapshots = snapshots
  }
  const statuses = ['APPLIED', 'SCREENING', 'CONTACTED', 'HIRED', 'REJECTED', 'WITHDRAWN']
  for (let j = 3; j < 13; j++) {
    for (let k = 0; k < 3; k++) {
      const n = (j - 3) * 3 + k
      const source = manifest.snapshots[n % 6]
      const status = statuses[n % statuses.length]
      const assigned = !['APPLIED', 'WITHDRAWN'].includes(status)
      const app = add(Application, { _id: oid(`application:${n}`), jobId: oid(`job:${j}`), candidateUserId: new mongoose.Types.ObjectId(source.candidateUserId), source: 'DIRECT_APPLICATION', sourceInvitationId: null, status, submittedCvSnapshot: { ...source.snapshot, capturedAt: day(-18 + n / 48) }, appliedAt: day(-18 + n / 48), assignedRecruiterCompanyMemberId: assigned ? oid(`member:${j % 4}`) : null, version: assigned ? statuses.indexOf(status) + 1 : status === 'WITHDRAWN' ? 1 : 0, withdrawnAt: status === 'WITHDRAWN' ? day(-4) : null, withdrawReason: status === 'WITHDRAWN' ? 'Đã nhận được cơ hội phù hợp khác.' : null, createdAt: day(-18 + n / 48), updatedAt: day(-3 + n / 48) })
      assert(app.appliedAt > rows.get(Job)[j].publishedAt)
      if (assigned) {
        add(Conversation, { _id: oid(`conversation:${n}`), applicationId: app._id, createdAt: day(-17 + n / 48) })
        add(Message, { _id: oid(`message:${n}`), conversationId: oid(`conversation:${n}`), type: 'SYSTEM', senderUserId: null, senderCompanyMemberId: null, content: 'Hồ sơ đã được phân công cho nhân viên tuyển dụng.', createdAt: day(-17 + n / 48) })
      }
    }
  }
  for (let i = 0; i < 7; i++) {
    const isJob = i < 3
    const type = isJob ? 'JOB_SUBMITTED_FOR_APPROVAL' : 'RECRUITER_ACTIVATED'
    const content = isJob ? `[CM Demo] Tin tuyển dụng ${projectNames[i]} đang chờ bạn duyệt.` : `[CM Demo] ${recruiterNames[i - 3]} đã kích hoạt tài khoản tuyển dụng.`
    const refs = { type, actorUserId: oid(`user:${isJob ? i : i - 3}`), companyId: company._id, jobId: isJob ? oid(`job:${i}`) : null, recruiterUserId: isJob ? null : oid(`user:${i - 3}`) }
    add(NotificationEvent, { _id: oid(`event:${i}`), eventKey: `${namespace}:event:${i}`, ...refs, recipients: [{ recipientUserId: cm._id, content }], materializedAt: day(-0.1 + i / 100), createdAt: day(-0.1 + i / 100), updatedAt: day(-0.1 + i / 100) })
    add(Notification, { _id: oid(`notification:${i}`), eventId: oid(`event:${i}`), recipientUserId: cm._id, ...refs, content, readAt: i > 4 ? day(-0.01) : null, createdAt: day(-0.1 + i / 100), updatedAt: day(-0.01) })
  }
  for (const [model, docs] of rows) for (const doc of docs) {
    if (model === Application) {
      await model.validate(doc)
      assert.deepEqual(assertApplicationLocalInvariants(new model(doc)), [])
    } else await new model(doc).validate()
  }
  const counts = Object.fromEntries([...rows].map(([model, docs]) => [model.modelName, docs.length]))
  console.log(JSON.stringify({ mode, company: company.name, manager: targetEmail, additions: counts, alreadyApplied: Boolean(manifest?.applied) }))
  if (!manifest?.applied) {
    for (const [model, docs] of rows) assert.equal(await model.countDocuments({ _id: { $in: docs.map(doc => doc._id) } }), 0, `${model.modelName} collision; refuse overwrite`)
    assert.equal(await User.countDocuments({ email: { $in: rows.get(User).map(user => user.email) } }), 0)
    assert.equal(await CompanyMember.countDocuments({ companyId: company._id, employeeCode: { $in: rows.get(CompanyMember).map(member => member.employeeCode) } }), 0)
  }
  if (mode === '--apply' && !manifest.applied) {
    manifest.recruiterPassword ??= `JobhubDemo!${randomBytes(12).toString('base64url')}9a`
    manifest.activationToken ??= randomBytes(32).toString('hex')
    manifest.companyId = String(company._id)
    manifest.managerUserId = String(cm._id)
    await save()
    const passwordHash = await hashPassword(manifest.recruiterPassword)
    for (const user of rows.get(User)) user.passwordHash = passwordHash
    rows.get(AuthToken)[0].tokenHash = createHash('sha256').update(manifest.activationToken).digest('hex')
    const session = await mongoose.startSession()
    try {
      await session.withTransaction(async () => {
        for (const [model, docs] of rows) {
          if (model === Application) {
            await model.insertMany(docs.map(doc => ({ ...doc, status: 'APPLIED', assignedRecruiterCompanyMemberId: null, version: 0, withdrawnAt: null, withdrawReason: null })), { session })
            for (const doc of docs) await model.updateOne({ _id: doc._id }, { $set: { status: doc.status, assignedRecruiterCompanyMemberId: doc.assignedRecruiterCompanyMemberId, version: doc.version, withdrawnAt: doc.withdrawnAt, withdrawReason: doc.withdrawReason } }, { session, runValidators: true, timestamps: false })
          } else await model.insertMany(docs, { session })
        }
        assert.equal((await User.findById(cm._id).select('+passwordHash').session(session).lean()).passwordHash, cm.passwordHash)
      })
    } finally { await session.endSession() }
    manifest.applied = true
    manifest.appliedAt = new Date().toISOString()
    manifest.counts = counts
    await save()
  }
  if (mode !== '--dry-run') {
    assert(manifest?.applied, 'Fixture must be applied first')
    for (const job of rows.get(Job).filter(job => job.publishedAt)) assert(['UPDATED', 'UNCHANGED'].includes(await synchronizeJobEmbeddingText(job._id)))
    for (const [model, docs] of rows) {
      if (model === AuthToken) continue // Activation tokens are consumed or TTL-deleted during testing.
      assert.equal(await model.countDocuments({ _id: { $in: docs.map(doc => doc._id) } }), docs.length, `${model.modelName} count`)
    }
    const { default: request } = await import('../../backend/node_modules/supertest/index.js')
    const { default: app } = await import('../../backend/src/app.js')
    const { createServer } = await import('node:http')
    const server = createServer(app)
    let session
    try {
      await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
      session = await AuthSession.create({ userId: cm._id, refreshTokenHash: createHash('sha256').update(randomBytes(32)).digest('hex'), expiresAt: new Date(Date.now() + 600000) })
      const token = generateAccessToken({ userId: String(cm._id), role: cm.role, sessionId: String(session._id) })
      const get = async path => {
        const response = await request(server).get(`/api${path}`).set('Authorization', `Bearer ${token}`)
        assert.equal(response.status, 200, `${path}: ${JSON.stringify(response.body)}`)
        return response.body
      }
      assert(await verifyPassword('12345678', cm.passwordHash), 'Documented Manager password no longer matches; no reset performed')
      await get('/auth/me')
      const recruiters = await get('/company/recruiters?page=1&limit=100')
      for (const member of rows.get(CompanyMember)) assert(recruiters.recruiters.some(recruiter => recruiter.membership.id === String(member._id)))
      for (const status of ['PENDING_APPROVAL', 'PUBLISHED', 'CLOSED', 'EXPIRED']) {
        const list = await get(`/jobs?status=${status}&page=1&limit=100`)
        for (const job of rows.get(Job).filter(job => job.status === status)) assert(list.jobs.some(item => item.id === String(job._id)), `Missing ${job.title} in ${status} list`)
      }
      await get('/notifications?page=1&limit=20&readState=READ')
      await get('/notifications?page=1&limit=20&readState=UNREAD')
      const unread = await get('/notifications/unread-count')
      assert.equal(unread.unreadCount, await Notification.countDocuments({ recipientUserId: cm._id, readAt: null }))
      for (const job of rows.get(Job)) {
        const detail = await get(`/jobs/${job._id}`)
        assert(JSON.stringify(detail).includes(String(job._id)))
        await get(`/jobs/${job._id}/team`)
        if (job.publishedAt) {
          const applications = await get(`/jobs/${job._id}/applications?page=1&limit=100`)
          assert.equal(applications.pagination.total, rows.get(Application).filter(application => String(application.jobId) === String(job._id)).length)
        }
      }
      manifest.lastVerifiedAt = new Date().toISOString()
      await save()
      const allJobIds = await Job.find({ companyId: company._id }).distinct('_id')
      console.log(JSON.stringify({ verification: 'passed', company: company.name, manager: targetEmail, jobTotal: allJobIds.length, recruiterTotal: await CompanyMember.countDocuments({ companyId: company._id, role: 'RECRUITER' }), applicationTotal: await Application.countDocuments({ jobId: { $in: allJobIds } }), notificationTotal: await Notification.countDocuments({ recipientUserId: cm._id }), unread: unread.unreadCount, additions: counts }))
    } finally {
      if (session) await AuthSession.deleteOne({ _id: session._id })
      if (server.listening) await new Promise(resolve => server.close(resolve))
    }
  }
} finally { await disconnectDatabase() }
