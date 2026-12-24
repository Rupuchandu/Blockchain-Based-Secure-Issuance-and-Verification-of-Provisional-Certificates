const { query } = require('../config/db');

async function createNotification({ userId, title, message, notificationType = 'INFO' }) {
  const res = await query(
    `INSERT INTO notifications (user_id, title, message, notification_type)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [userId, title, message, notificationType]
  );
  return res.rows[0];
}

async function listUserNotifications(userId, limit = 20) {
  const res = await query(
    `SELECT * FROM notifications
     WHERE user_id = $1 AND archived_at IS NULL
     ORDER BY created_at DESC LIMIT $2`,
    [userId, limit]
  );
  const unreadRes = await query(
    `SELECT COUNT(*)::int AS unread_count
     FROM notifications
     WHERE user_id = $1 AND is_read = FALSE AND archived_at IS NULL`,
    [userId]
  );
  return {
    items: res.rows,
    unreadCount: unreadRes.rows[0]?.unread_count || 0,
  };
}

async function markAsRead(id, userId) {
  const res = await query(
    `UPDATE notifications
<<<<<<< HEAD
     SET is_read = TRUE
     WHERE id = $1 AND user_id = $2 AND archived_at IS NULL
=======
     SET is_read = TRUE, read_at = COALESCE(read_at, NOW())
     WHERE id = $1 AND user_id = $2
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
     RETURNING *`,
    [id, userId]
  );
  return res.rows[0] || null;
}

async function markAllAsRead(userId) {
  await query(
    `UPDATE notifications
<<<<<<< HEAD
     SET is_read = TRUE
     WHERE user_id = $1 AND is_read = FALSE AND archived_at IS NULL`,
    [userId]
  );
}

async function archiveNotification(id, userId) {
  const res = await query(
    `DELETE FROM notifications
     WHERE id = $1 AND user_id = $2
     RETURNING id, is_read`,
    [id, userId]
  );
  return res.rows[0] || null;
=======
     SET is_read = TRUE, read_at = COALESCE(read_at, NOW())
     WHERE user_id = $1 AND is_read = FALSE`,
    [userId]
  );
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
}

module.exports = {
  createNotification,
  listUserNotifications,
  markAsRead,
  markAllAsRead,
  archiveNotification,
};
