const { sendSuccess } = require('../utils/response');
const { NotFoundError } = require('../utils/errors');
const notificationRepo = require('../repositories/notificationRepository');

async function listNotifications(req, res, next) {
  try {
    const data = await notificationRepo.listUserNotifications(req.user.id);
    return sendSuccess(res, 200, 'Notifications retrieved.', data);
  } catch (err) {
    return next(err);
  }
}

async function markRead(req, res, next) {
  try {
    const item = await notificationRepo.markAsRead(req.params.id, req.user.id);
    if (!item) throw new NotFoundError('Notification not found.');
    return sendSuccess(res, 200, 'Notification marked as read.', { notification: item });
  } catch (err) {
    return next(err);
  }
}

async function markAllRead(req, res, next) {
  try {
    await notificationRepo.markAllAsRead(req.user.id);
    return sendSuccess(res, 200, 'All notifications marked as read.', {});
  } catch (err) {
    return next(err);
  }
}

async function archiveNotification(req, res, next) {
  try {
    const item = await notificationRepo.archiveNotification(req.params.id, req.user.id);
    if (!item) throw new NotFoundError('Notification not found.');
    return sendSuccess(res, 200, 'Notification deleted successfully.', { notification: item });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listNotifications,
  markRead,
  markAllRead,
  archiveNotification,
};
