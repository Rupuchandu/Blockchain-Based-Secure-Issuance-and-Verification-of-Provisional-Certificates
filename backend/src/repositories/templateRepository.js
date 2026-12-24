const { query, withTransaction } = require('../config/db');

async function listTemplates({ institutionId = null, createdBy = null, search = '', status = '', page = 1, limit = 20 }) {
  const conditions = ['ct.deleted_at IS NULL'];
  const params = [];
  let idx = 1;

  if (institutionId) {
    conditions.push(`ct.institution_id = $${idx}`);
    params.push(institutionId);
    idx += 1;
  }
  if (createdBy) {
    conditions.push(`ct.created_by = $${idx}`);
    params.push(createdBy);
    idx += 1;
  }
  if (status) {
    conditions.push(`ct.status = $${idx}`);
    params.push(status);
    idx += 1;
  }
  if (search) {
    conditions.push(`(ct.template_name ILIKE $${idx} OR ct.description ILIKE $${idx})`);
    params.push(`%${search}%`);
    idx += 1;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const countRes = await query(
    `SELECT COUNT(*)::int AS total FROM certificate_templates ct ${whereClause}`,
    params
  );

  const rowsRes = await query(
    `SELECT ct.*, u.full_name AS created_by_name, i.institution_name
     FROM certificate_templates ct
     JOIN users u ON u.id = ct.created_by
     JOIN institutions i ON i.id = ct.institution_id
     ${whereClause}
     ORDER BY ct.updated_at DESC
     LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, offset]
  );

  return {
    items: rowsRes.rows,
    total: countRes.rows[0]?.total || 0,
    page,
    limit,
  };
}

async function findTemplateById(id) {
  const res = await query(
    `SELECT ct.*, u.full_name AS created_by_name, i.institution_name, i.institution_code
     FROM certificate_templates ct
     JOIN users u ON u.id = ct.created_by
     JOIN institutions i ON i.id = ct.institution_id
     WHERE ct.id = $1`,
    [id]
  );
  return res.rows[0] || null;
}

async function createTemplate({ institutionId, createdBy, templateName, description, templateConfiguration, status = 'ACTIVE' }) {
  const res = await query(
    `INSERT INTO certificate_templates (
      institution_id, created_by, template_name, description, template_configuration, version, status
    ) VALUES ($1, $2, $3, $4, $5, 1, $6)
    RETURNING *`,
    [institutionId, createdBy, templateName, description || '', JSON.stringify(templateConfiguration), status]
  );
  return findTemplateById(res.rows[0].id);
}

/**
 * Updating a template increments its version. Previously issued credentials retain
 * their own immutable `template_version` and `template_snapshot`.
 */
async function updateTemplate(id, { templateName, description, templateConfiguration, status }) {
  const res = await query(
    `UPDATE certificate_templates
     SET template_name = COALESCE($2, template_name),
         description = COALESCE($3, description),
         template_configuration = COALESCE($4, template_configuration),
         status = COALESCE($5, status),
         version = version + 1,
         updated_at = NOW()
     WHERE id = $1
     RETURNING id`,
    [
      id,
      templateName || null,
      description ?? null,
      templateConfiguration ? JSON.stringify(templateConfiguration) : null,
      status || null,
    ]
  );
  if (res.rows.length === 0) return null;
  return findTemplateById(id);
}

async function duplicateTemplate(id, createdBy) {
  const source = await findTemplateById(id);
  if (!source) return null;
  return createTemplate({
    institutionId: source.institution_id,
    createdBy,
    templateName: `${source.template_name} (Copy)`,
    description: source.description,
    templateConfiguration: source.template_configuration,
    status: 'DRAFT',
  });
}

async function archiveTemplate(id) {
  const res = await query(
    `UPDATE certificate_templates
     SET status = 'ARCHIVED', updated_at = NOW()
     WHERE id = $1
     RETURNING id`,
    [id]
  );
  if (res.rows.length === 0) return null;
  return findTemplateById(id);
}

<<<<<<< HEAD
async function deleteTemplate(id) {
  return withTransaction(async (client) => {
    await client.query('SAVEPOINT try_hard_delete_template');
    try {
      const hardRes = await client.query(
        `DELETE FROM certificate_templates WHERE id = $1 RETURNING id, template_name`,
        [id]
      );
      await client.query('RELEASE SAVEPOINT try_hard_delete_template');
      if (hardRes.rows.length === 0) return null;
      return { ...hardRes.rows[0], deletedMode: 'HARD' };
    } catch (error) {
      await client.query('ROLLBACK TO SAVEPOINT try_hard_delete_template');
      await client.query('RELEASE SAVEPOINT try_hard_delete_template');
      if (!['23503', '23001', 'P0001'].includes(error.code)) throw error;
      const hideRes = await client.query(
        `UPDATE certificate_templates
         SET status = 'ARCHIVED',
             deleted_at = (NOW() AT TIME ZONE 'UTC'),
             updated_at = (NOW() AT TIME ZONE 'UTC')
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING id, template_name`,
        [id]
      );
      if (hideRes.rows.length === 0) return null;
      return { ...hideRes.rows[0], deletedMode: 'ARCHIVED' };
    }
  });
=======
async function countCredentialsUsingTemplate(templateId) {
  const res = await query(
    `SELECT COUNT(*)::int AS count FROM credentials WHERE template_id = $1`,
    [templateId]
  );
  return res.rows[0]?.count || 0;
}

async function deleteUnusedTemplate(id) {
  const res = await query(
    `DELETE FROM certificate_templates WHERE id = $1 RETURNING id, template_name`,
    [id]
  );
  return res.rows[0] || null;
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
}

module.exports = {
  listTemplates,
  findTemplateById,
  createTemplate,
  updateTemplate,
  duplicateTemplate,
  archiveTemplate,
<<<<<<< HEAD
  deleteTemplate,
=======
  countCredentialsUsingTemplate,
  deleteUnusedTemplate,
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
};
