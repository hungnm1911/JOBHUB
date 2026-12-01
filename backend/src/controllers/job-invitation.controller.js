import {
  parseListQuery,
  parseOptionalListQuery,
} from "../utils/list-query.js";
import JOB_INVITATION_STATUS from "../constants/job-invitation-status.js";
import {
  acceptOwnJobInvitation,
  getOwnJobInvitation,
  getPrimaryJobInvitation,
  listMySentJobInvitations,
  listOwnJobInvitations,
  listPrimaryJobInvitations,
  previewMySentJobInvitationCv,
  previewOwnJobInvitationCv,
  previewPrimaryJobInvitationCv,
  rejectOwnJobInvitation,
  revokePrimaryJobInvitation,
  sendJobInvitation,
} from "../services/job-invitation.service.js";

const sendInvitedCvSnapshotPdf = (response, delivery) => {
  response.setHeader("Content-Type", delivery.mimeType);
  response.setHeader(
    "Content-Disposition",
    `inline; filename="${delivery.fileName}"`,
  );
  response.setHeader("Content-Length", delivery.buffer.length);
  response.setHeader("Cache-Control", "private, no-store");

  return response.status(200).send(delivery.buffer);
};

const readClientCompanyId = (request) => {
  return (
    request.body?.companyId ??
    request.params?.companyId ??
    request.query?.companyId ??
    null
  );
};

const sendJobInvitationHandler = async (request, response, next) => {
  try {
    const invitation = await sendJobInvitation({
      recruiterUser: request.auth.user,
      clientCompanyId: readClientCompanyId(request),
      jobId: request.params.jobId,
      candidateCvId: request.body.candidateCvId,
      greetingMessage: request.body.greetingMessage,
    });

    return response.status(201).json({
      invitation,
    });
  } catch (error) {
    return next(error);
  }
};

const listOwnJobInvitationsHandler = async (request, response, next) => {
  try {
    const result = await listOwnJobInvitations({
      candidateUser: request.auth.user,
    });

    return response.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

const getOwnJobInvitationHandler = async (request, response, next) => {
  try {
    const result = await getOwnJobInvitation({
      candidateUser: request.auth.user,
      invitationId: request.params.invitationId,
    });

    return response.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

const rejectOwnJobInvitationHandler = async (request, response, next) => {
  try {
    const result = await rejectOwnJobInvitation({
      candidateUser: request.auth.user,
      invitationId: request.params.invitationId,
    });

    return response.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

const acceptOwnJobInvitationHandler = async (request, response, next) => {
  try {
    const result = await acceptOwnJobInvitation({
      candidateUser: request.auth.user,
      invitationId: request.params.invitationId,
    });

    return response.status(200).json({
      invitation: result.invitation,
    });
  } catch (error) {
    return next(error);
  }
};

const listMySentJobInvitationsHandler = async (request, response, next) => {
  try {
    const query = Object.fromEntries(
      Object.entries(request.query).filter(([key]) => key !== "companyId"),
    );
    const options = parseListQuery(query, {
      filters: {
        jobId: null,
        status: Object.values(JOB_INVITATION_STATUS),
      },
      sorts: ["createdAt", "sentAt"],
      defaultSort: "-createdAt",
    });
    const result = await listMySentJobInvitations({
      recruiterUser: request.auth.user,
      clientCompanyId: readClientCompanyId(request),
      options,
    });

    return response.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

const listPrimaryJobInvitationsHandler = async (request, response, next) => {
  try {
    const result = await listPrimaryJobInvitations({
      options: parseOptionalListQuery(request.query, { filters: { status: Object.values(JOB_INVITATION_STATUS) },
        sorts: ["createdAt", "sentAt"], defaultSort: "-createdAt" }),
      recruiterUser: request.auth.user,
      clientCompanyId: readClientCompanyId(request),
      jobId: request.params.jobId,
    });

    return response.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

const getPrimaryJobInvitationHandler = async (request, response, next) => {
  try {
    const result = await getPrimaryJobInvitation({
      recruiterUser: request.auth.user,
      clientCompanyId: readClientCompanyId(request),
      jobId: request.params.jobId,
      invitationId: request.params.invitationId,
    });

    return response.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

const revokePrimaryJobInvitationHandler = async (request, response, next) => {
  try {
    const result = await revokePrimaryJobInvitation({
      recruiterUser: request.auth.user,
      clientCompanyId: readClientCompanyId(request),
      jobId: request.params.jobId,
      invitationId: request.params.invitationId,
    });

    return response.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

const previewOwnJobInvitationCvHandler = async (request, response, next) => {
  try {
    const delivery = await previewOwnJobInvitationCv({
      candidateUser: request.auth.user,
      invitationId: request.params.invitationId,
    });

    return sendInvitedCvSnapshotPdf(response, delivery);
  } catch (error) {
    return next(error);
  }
};

const previewMySentJobInvitationCvHandler = async (request, response, next) => {
  try {
    const delivery = await previewMySentJobInvitationCv({
      recruiterUser: request.auth.user,
      clientCompanyId: readClientCompanyId(request),
      invitationId: request.params.invitationId,
    });

    return sendInvitedCvSnapshotPdf(response, delivery);
  } catch (error) {
    return next(error);
  }
};

const previewPrimaryJobInvitationCvHandler = async (
  request,
  response,
  next,
) => {
  try {
    const delivery = await previewPrimaryJobInvitationCv({
      recruiterUser: request.auth.user,
      clientCompanyId: readClientCompanyId(request),
      jobId: request.params.jobId,
      invitationId: request.params.invitationId,
    });

    return sendInvitedCvSnapshotPdf(response, delivery);
  } catch (error) {
    return next(error);
  }
};

export {
  acceptOwnJobInvitationHandler,
  getOwnJobInvitationHandler,
  getPrimaryJobInvitationHandler,
  listMySentJobInvitationsHandler,
  listOwnJobInvitationsHandler,
  listPrimaryJobInvitationsHandler,
  previewMySentJobInvitationCvHandler,
  previewOwnJobInvitationCvHandler,
  previewPrimaryJobInvitationCvHandler,
  rejectOwnJobInvitationHandler,
  revokePrimaryJobInvitationHandler,
  sendJobInvitationHandler,
};
