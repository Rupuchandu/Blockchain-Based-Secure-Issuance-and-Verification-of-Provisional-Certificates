const express = require('express');
const { ROLES, PERMISSIONS } = require('../config/permissions');
const { authenticateSession, requireRole, requirePermission, validateRequest } = require('../middleware/authMiddleware');
const {
  studentProfileSchema,
  createUserSchema,
<<<<<<< HEAD
  bulkUsersSchema,
=======
  bulkCreateUsersSchema,
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
  updateUserSchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
  updateInstitutionSchema,
} = require('../validators/schemas');
const userController = require('../controllers/userController');

const router = express.Router();

router.use(authenticateSession);

router.get('/roles', requirePermission(PERMISSIONS.USERS_MANAGE), userController.listRoles);
router.get('/holders', requireRole(ROLES.ADMIN, ROLES.ISSUER), userController.listHolders);
router.get('/institutions', requireRole(ROLES.ADMIN, ROLES.ISSUER), userController.listInstitutions);
router.get('/institution', requireRole(ROLES.ADMIN, ROLES.ISSUER), userController.getInstitution);
router.patch(
  '/institution',
  requirePermission(PERMISSIONS.INSTITUTION_MANAGE),
  validateRequest(updateInstitutionSchema),
  userController.updateInstitution
);

router.get('/', requirePermission(PERMISSIONS.USERS_MANAGE), userController.listUsers);
router.post(
  '/bulk/validate',
  requirePermission(PERMISSIONS.USERS_MANAGE),
  validateRequest(bulkUsersSchema),
  userController.validateBulkUsers
);
router.post(
  '/bulk',
  requirePermission(PERMISSIONS.USERS_MANAGE),
  validateRequest(bulkUsersSchema),
  userController.createBulkUsers
);
router.post('/', requirePermission(PERMISSIONS.USERS_MANAGE), validateRequest(createUserSchema), userController.createUser);
router.post('/bulk', requirePermission(PERMISSIONS.USERS_MANAGE), validateRequest(bulkCreateUsersSchema), userController.bulkCreateUsers);
router.delete('/role/:roleName', requirePermission(PERMISSIONS.USERS_MANAGE), userController.deleteUsersByRole);
router.get('/:id', requirePermission(PERMISSIONS.USERS_MANAGE), userController.getUser);
router.patch('/:id', requirePermission(PERMISSIONS.USERS_MANAGE), validateRequest(updateUserSchema), userController.updateUser);
router.delete('/:id', requirePermission(PERMISSIONS.USERS_MANAGE), userController.deleteUser);
router.patch(
  '/:id/role',
  requirePermission(PERMISSIONS.ROLES_ASSIGN),
  validateRequest(updateUserRoleSchema),
  userController.updateUserRole
);
router.patch(
  '/:id/status',
  requirePermission(PERMISSIONS.USERS_MANAGE),
  validateRequest(updateUserStatusSchema),
  userController.updateUserStatus
);
<<<<<<< HEAD
router.delete('/:id', requirePermission(PERMISSIONS.USERS_MANAGE), userController.archiveUser);
=======
router.put(
  '/:id/student-profile',
  requirePermission(PERMISSIONS.USERS_MANAGE),
  validateRequest(studentProfileSchema),
  userController.upsertStudentProfile
);
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5

module.exports = router;
