import React, { useCallback, useEffect, useState } from 'react';
import Papa from 'papaparse';
import { api } from '../../services/api';
import { DataTable } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';
import { AlertBanner } from '../../components/common/Toast';
import { ConfirmDialog, Modal } from '../../components/common/Modal';
import { PageHeader } from '../../components/common/DashboardPrimitives';
<<<<<<< HEAD
import { IconDownload, IconEdit, IconEye, IconEyeOff, IconTrash } from '../../components/common/Icons';
import { createTemplateWorkbook } from '../../utils/spreadsheetTemplate';

const HOLDER_FIELDS = [
  { key: 'fullName', label: 'Full Name' },
  { key: 'email', label: 'Email' },
  { key: 'did', label: 'DID (Optional)' },
  { key: 'rollNumber', label: 'Roll Number' },
  { key: 'registrationNumber', label: 'Registration Number' },
  { key: 'degree', label: 'Degree' },
  { key: 'branch', label: 'Branch' },
  { key: 'academicYear', label: 'Academic Year' },
  { key: 'graduationYear', label: 'Graduation Year' },
  { key: 'cgpa', label: 'CGPA' },
];
const PASSWORDLESS_STANDARD_FIELDS = [
  { key: 'fullName', label: 'Full Name' },
  { key: 'email', label: 'Email' },
  { key: 'did', label: 'DID (Optional)' },
];
const STANDARD_FIELDS = [
  { key: 'fullName', label: 'Full Name' },
  { key: 'email', label: 'Email' },
  { key: 'password', label: 'Password' },
  { key: 'did', label: 'DID (Optional)' },
];
const NORMALIZED_FIELDS = {
  fullname: 'fullName',
  email: 'email',
  password: 'password',
  did: 'did',
  didoptional: 'did',
  rollnumber: 'rollNumber',
  registrationnumber: 'registrationNumber',
  degree: 'degree',
  branch: 'branch',
  academicyear: 'academicYear',
  graduationyear: 'graduationYear',
  cgpa: 'cgpa',
};
=======
import {
  MAX_BULK_IMPORT_ROWS,
  parseUsersSpreadsheet,
  SAMPLE_HOLDERS_CSV,
  SAMPLE_ISSUERS_CSV,
  validateUserPayload,
} from '../../utils/spreadsheetParser';
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5

const EMPTY_NEW_USER = {
  fullName: '',
  email: '',
<<<<<<< HEAD
  password: '',
  did: '',
  roleName: 'HOLDER',
  rollNumber: '',
  registrationNumber: '',
  degree: 'Bachelor of Technology',
  branch: 'Computer Science & Engineering',
  academicYear: '2022-2026',
  graduationYear: 2026,
  cgpa: '8.50',
};

function parseBulkRows(rows, roleName) {
  const stringKeys = new Set([
    'fullName',
    'email',
    'password',
    'did',
    'rollNumber',
    'registrationNumber',
    'degree',
    'branch',
    'academicYear',
  ]);
  return rows.map((row) => {
    const values = {};
    for (const [label, value] of Object.entries(row)) {
      const key = NORMALIZED_FIELDS[String(label).replace(/[^a-z]/gi, '').toLowerCase()];
      if (!key) continue;
      if (value === null || value === undefined) {
        values[key] = '';
      } else if (stringKeys.has(key)) {
        values[key] = String(value).trim();
      } else {
        values[key] = typeof value === 'string' ? value.trim() : value;
      }
    }
    if (roleName === 'HOLDER') {
      const { rollNumber, registrationNumber, degree, branch, academicYear, graduationYear, cgpa, ...user } = values;
      user.studentProfile = { rollNumber, registrationNumber, degree, branch, academicYear, graduationYear, cgpa };
      return user;
    }
    return values;
  });
}

export function AdminUsersPage() {
  const [usersData, setUsersData] = useState({ items: [], total: 0, page: 1, limit: 10 });
  const [pendingVerifiers, setPendingVerifiers] = useState([]);
=======
  did: '',
  roleName: '',
  rollNumber: '',
  registrationNumber: '',
  degree: '',
  branch: '',
  academicYear: '',
  graduationYear: '',
  cgpa: '',
};

export function AdminUsersPage() {
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
  const [roles, setRoles] = useState([]);
  const [holdersData, setHoldersData] = useState({ items: [], total: 0, page: 1, limit: 10 });
  const [issuersData, setIssuersData] = useState({ items: [], total: 0, page: 1, limit: 10 });
  const [otherUsersData, setOtherUsersData] = useState({ items: [], total: 0, page: 1, limit: 10 });

  const [holderSearch, setHolderSearch] = useState('');
  const [holderStatus, setHolderStatus] = useState('');
  const [holderPage, setHolderPage] = useState(1);
  const [holderLimit, setHolderLimit] = useState(10);

  const [issuerSearch, setIssuerSearch] = useState('');
  const [issuerStatus, setIssuerStatus] = useState('');
  const [issuerPage, setIssuerPage] = useState(1);
  const [issuerLimit, setIssuerLimit] = useState(10);

  const [otherSearch, setOtherSearch] = useState('');
  const [otherRole, setOtherRole] = useState('VERIFIER');
  const [otherStatus, setOtherStatus] = useState('');
  const [otherPage, setOtherPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [enrollStep, setEnrollStep] = useState('selectRole'); // selectRole | form
  const [submitting, setSubmitting] = useState(false);
  const [newUser, setNewUser] = useState(EMPTY_NEW_USER);
<<<<<<< HEAD
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ fullName: '', email: '', did: '' });

  const [roleModal, setRoleModal] = useState(null);
  const [statusModal, setStatusModal] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkRole, setBulkRole] = useState('');
  const [bulkRows, setBulkRows] = useState([]);
  const [bulkPreview, setBulkPreview] = useState(null);
  const [bulkFileName, setBulkFileName] = useState('');
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
=======

  const [roleModal, setRoleModal] = useState(null);
  const [statusModal, setStatusModal] = useState(null);
  const [editModal, setEditModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null); // null | { mode: 'single', user } | { mode: 'role', roleName }

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkStep, setBulkStep] = useState('selectRole'); // selectRole | upload
  const [bulkRole, setBulkRole] = useState(''); // ISSUER | HOLDER
  const [bulkRows, setBulkRows] = useState([]);
  const [bulkFileName, setBulkFileName] = useState('');
  const [bulkParseError, setBulkParseError] = useState('');
  const [bulkImporting, setBulkImporting] = useState(false);
  const [bulkFilter, setBulkFilter] = useState('all'); // all | invalid
  const [editingRowNumber, setEditingRowNumber] = useState(null);
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const holderParams = new URLSearchParams({
        page: String(holderPage),
        limit: String(holderLimit),
        role: 'HOLDER',
      });
      if (holderSearch.trim()) holderParams.set('search', holderSearch.trim());
      if (holderStatus) holderParams.set('status', holderStatus);

<<<<<<< HEAD
      const [uRes, rRes, pendingRes] = await Promise.all([
        api.get(`/users?${params}`),
        api.get('/users/roles'),
        api.get('/users?role=VERIFIER&status=PENDING_APPROVAL&limit=50'),
      ]);
      setUsersData(uRes.data);
=======
      const issuerParams = new URLSearchParams({
        page: String(issuerPage),
        limit: String(issuerLimit),
        role: 'ISSUER',
      });
      if (issuerSearch.trim()) issuerParams.set('search', issuerSearch.trim());
      if (issuerStatus) issuerParams.set('status', issuerStatus);

      const otherParams = new URLSearchParams({ page: String(otherPage), limit: '10', role: otherRole });
      if (otherSearch.trim()) otherParams.set('search', otherSearch.trim());
      if (otherStatus) otherParams.set('status', otherStatus);

      const [hRes, iRes, oRes, rRes] = await Promise.all([
        api.get(`/users?${holderParams}`),
        api.get(`/users?${issuerParams}`),
        api.get(`/users?${otherParams}`),
        api.get('/users/roles'),
      ]);

      setHoldersData(hRes.data);
      setIssuersData(iRes.data);
      setOtherUsersData(oRes.data);
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
      setRoles(rRes.data.items || []);
      setPendingVerifiers(pendingRes.data.items || []);
    } catch (err) {
      setError(err.message || 'Unable to fetch users.');
    } finally {
      setLoading(false);
    }
  }, [
    holderPage,
    holderLimit,
    holderSearch,
    holderStatus,
    issuerPage,
    issuerLimit,
    issuerSearch,
    issuerStatus,
    otherPage,
    otherSearch,
    otherRole,
    otherStatus,
  ]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openEnrollModal = () => {
    setNewUser(EMPTY_NEW_USER);
    setEnrollStep('selectRole');
    setCreateOpen(true);
  };

  const closeEnrollModal = () => {
    setCreateOpen(false);
    setEnrollStep('selectRole');
    setNewUser(EMPTY_NEW_USER);
  };

  const handleSelectEnrollRole = (roleName) => {
    setNewUser({ ...EMPTY_NEW_USER, roleName });
    setEnrollStep('form');
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        fullName: newUser.fullName.trim(),
        email: newUser.email.trim(),
        did: newUser.did.trim() || null,
        roleName: newUser.roleName,
      };
      if (newUser.roleName === 'ADMIN' || newUser.roleName === 'VERIFIER') {
        payload.password = newUser.password;
      }
      if (newUser.roleName === 'HOLDER') {
        payload.studentProfile = {
          rollNumber: newUser.rollNumber,
          registrationNumber: newUser.registrationNumber,
          degree: newUser.degree,
          branch: newUser.branch,
          academicYear: newUser.academicYear,
          graduationYear: Number(newUser.graduationYear),
          cgpa: Number(newUser.cgpa),
        };
      }
<<<<<<< HEAD
      const created = await api.post('/users', payload);
      setCreateOpen(false);
      setShowNewPassword(false);
      const assignedDid = created?.data?.user?.did;
      setSuccess(
        assignedDid
          ? `Authorized user enrolled successfully. DID: ${assignedDid}`
          : 'Authorized user enrolled successfully.'
      );
      setNewUser(EMPTY_NEW_USER);
=======
      const createRes = await api.post('/users', payload);
      const bioEmail = createRes.data?.biometricEmail;
      closeEnrollModal();
      if (bioEmail?.sent) {
        setSuccess(`Authorized ${newUser.roleName.toLowerCase()} enrolled and biometric registration QR email sent to ${newUser.email}.`);
      } else if (bioEmail?.registrationUrl) {
        setSuccess(
          `Authorized ${newUser.roleName.toLowerCase()} enrolled. SMTP not configured (dev preview link): ${bioEmail.registrationUrl}`
        );
      } else {
        setSuccess(`Authorized ${newUser.roleName.toLowerCase()} enrolled successfully.`);
      }
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
      loadData();
    } catch (err) {
      setError(err.message || 'Failed to create user.');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (u) => {
    setEditTarget(u);
    setEditForm({
      fullName: u.full_name || '',
      email: u.email || '',
      did: u.did || '',
    });
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        fullName: editForm.fullName.trim(),
        email: editForm.email.trim(),
        did: editForm.did.trim() || null,
      };
      await api.patch(`/users/${editTarget.id}`, payload);
      setEditTarget(null);
      setSuccess(`Updated account details for ${payload.fullName}.`);
      loadData();
    } catch (err) {
      setError(err.message || 'Failed to update user.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmRoleChange = async () => {
    if (!roleModal) return;
    setSubmitting(true);
    try {
      await api.patch(`/users/${roleModal.user.id}/role`, { roleName: roleModal.nextRole });
      setSuccess(`Updated role for ${roleModal.user.full_name} to ${roleModal.nextRole}.`);
      setRoleModal(null);
      loadData();
    } catch (err) {
      setError(err.message || 'Failed to update role.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!statusModal) return;
    setSubmitting(true);
    try {
      await api.patch(`/users/${statusModal.user.id}/status`, { accountStatus: statusModal.nextStatus });
      setSuccess(`Account status updated to ${statusModal.nextStatus}.`);
      setStatusModal(null);
      loadData();
    } catch (err) {
      setError(err.message || 'Failed to update account status.');
    } finally {
      setSubmitting(false);
    }
  };

<<<<<<< HEAD
  const resetBulkUpload = () => {
    setBulkRole('');
    setBulkRows([]);
    setBulkPreview(null);
    setBulkFileName('');
    setBulkOpen(false);
  };

  const downloadBulkTemplate = () => {
    const fields =
    bulkRole === 'HOLDER'
      ? HOLDER_FIELDS
      : bulkRole === 'ISSUER'
      ? PASSWORDLESS_STANDARD_FIELDS
      : STANDARD_FIELDS;
    const workbook = createTemplateWorkbook(fields);
    const url = URL.createObjectURL(new Blob([workbook], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${bulkRole.toLowerCase()}-users-template.xlsx`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const handleBulkFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setBulkPreview(null);
    setBulkRows([]);
    setBulkFileName(file.name);
    if (!/\.(xlsx|csv)$/i.test(file.name)) {
      setError('Choose an Excel (.xlsx) or CSV file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('The selected file must be 5 MB or smaller.');
      return;
    }
    try {
      let sourceRows;
      if (/\.csv$/i.test(file.name)) {
        const parsed = Papa.parse(await file.text(), { header: true, skipEmptyLines: 'greedy' });
        if (parsed.errors.length) throw new Error(parsed.errors[0].message);
        sourceRows = parsed.data;
      } else {
        const { readSheet } = await import('read-excel-file/browser');
        const sheetRows = await readSheet(file);
        const headers = sheetRows[0] || [];
        sourceRows = sheetRows.slice(1)
          .filter((row) => row.some((value) => value !== null && value !== undefined && value !== ''))
          .map((row) => Object.fromEntries(headers.map((header, index) => [String(header ?? ''), row[index] ?? ''])));
      }
      if (sourceRows.length === 0) throw new Error('The selected file has no user rows.');
      if (sourceRows.length > 500) throw new Error('Upload no more than 500 users at a time.');
      const users = parseBulkRows(sourceRows, bulkRole);
      setBulkRows(users);
      const result = await api.post('/users/bulk/validate', { roleName: bulkRole, users });
      setBulkPreview(result.data);
    } catch (err) {
      setError(err.message || 'Unable to read or validate the selected file.');
    }
  };

  const handleBulkRegister = async () => {
    setSubmitting(true);
    setError('');
    try {
      const result = await api.post('/users/bulk', { roleName: bulkRole, users: bulkRows });
      const { registered, duplicate, invalid } = result.data.counts;
      setSuccess(`Bulk enrollment complete: ${registered} registered, ${duplicate} duplicates, ${invalid} invalid.`);
      setBulkConfirmOpen(false);
      resetBulkUpload();
      await loadData();
    } catch (err) {
      setError(err.message || 'Bulk enrollment failed.');
=======
  const openEditModal = (u) => {
    setError('');
    setSuccess('');
    setEditModal({
      id: u.id,
      roleName: u.role_name,
      fullName: u.full_name || '',
      email: u.email || '',
      did: u.did || '',
      rollNumber: u.roll_number || '',
      registrationNumber: u.registration_number || '',
      degree: u.degree || '',
      branch: u.branch || '',
      academicYear: u.academic_year || '',
      graduationYear: u.graduation_year ?? '',
      cgpa: u.cgpa ?? '',
    });
  };

  const handleSaveEditUser = async (e) => {
    e.preventDefault();
    if (!editModal) return;
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await api.patch(`/users/${editModal.id}`, {
        fullName: editModal.fullName.trim(),
        email: editModal.email.trim(),
        did: editModal.did.trim() || null,
      });

      if (editModal.roleName === 'HOLDER') {
        await api.put(`/users/${editModal.id}/student-profile`, {
          rollNumber: editModal.rollNumber.trim(),
          registrationNumber: editModal.registrationNumber.trim(),
          degree: editModal.degree.trim(),
          branch: editModal.branch.trim(),
          academicYear: editModal.academicYear.trim(),
          graduationYear: Number(editModal.graduationYear),
          cgpa: Number(editModal.cgpa),
        });
      }

      setSuccess(`Updated ${editModal.roleName.toLowerCase()} details for ${editModal.fullName}.`);
      setEditModal(null);
      loadData();
    } catch (err) {
      setError(err.message || 'Failed to update user details.');
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
    } finally {
      setSubmitting(false);
    }
  };

<<<<<<< HEAD
  const handleVerifierDecision = async (verifierUser, decision) => {
    setSubmitting(true);
    setError('');
    try {
      const accountStatus = decision === 'APPROVE' ? 'ACTIVE' : 'REJECTED';
      await api.patch(`/users/${verifierUser.id}/status`, { accountStatus });
      setSuccess(
        decision === 'APPROVE'
          ? `Approved verifier account for ${verifierUser.full_name} (${verifierUser.email}).`
          : `Rejected verifier account request for ${verifierUser.full_name} (${verifierUser.email}).`
      );
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to process verifier approval.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    setError('');
    try {
      await api.delete(`/users/${deleteTarget.id}`);
      const deletedId = deleteTarget.id;
      const deletedName = deleteTarget.full_name;
      setUsersData((prev) => ({
        ...prev,
        items: prev.items.filter((u) => u.id !== deletedId),
        total: Math.max(0, prev.total - 1),
      }));
      setSuccess(`User ${deletedName} was deleted.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to delete user.');
=======
  const handleConfirmDeleteUser = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      if (deleteTarget.mode === 'role') {
        const res = await api.delete(`/users/role/${deleteTarget.roleName}`);
        const { deletedCount = 0, skippedCount = 0 } = res.data || {};
        setSuccess(
          skippedCount > 0
            ? `Deleted ${deletedCount} ${deleteTarget.roleName.toLowerCase()} account(s); skipped ${skippedCount} with existing certificates or templates.`
            : `Deleted ${deletedCount} ${deleteTarget.roleName.toLowerCase()} account(s).`
        );
        if (deleteTarget.roleName === 'ISSUER') setIssuerPage(1);
        if (deleteTarget.roleName === 'HOLDER') setHolderPage(1);
      } else {
        await api.delete(`/users/${deleteTarget.user.id}`);
        setSuccess(`Deleted user ${deleteTarget.user.full_name}.`);
      }
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      setError(err.message || 'Failed to delete user(s).');
      setDeleteTarget(null);
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
    } finally {
      setSubmitting(false);
    }
  };

<<<<<<< HEAD
=======
  const handleDownloadSampleCsv = () => {
    const csvContent = bulkRole === 'ISSUER' ? SAMPLE_ISSUERS_CSV : SAMPLE_HOLDERS_CSV;
    const fileName = bulkRole === 'ISSUER' ? 'issuers-template.csv' : 'holders-template.csv';
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleSelectBulkRole = (roleName) => {
    setBulkRole(roleName);
    setBulkRows([]);
    setBulkFileName('');
    setBulkParseError('');
    setBulkFilter('all');
    setEditingRowNumber(null);
    setBulkStep('upload');
  };

  const handleBulkFileChange = async (e) => {
    const file = e.target.files?.[0];
    setBulkParseError('');
    setBulkRows([]);
    setEditingRowNumber(null);
    setBulkFileName(file ? file.name : '');
    if (!file) return;
    try {
      const parsed = await parseUsersSpreadsheet(file, bulkRole);
      setBulkRows(parsed);
      setBulkFilter(parsed.some((r) => !r.valid) ? 'invalid' : 'all');
    } catch (err) {
      setBulkParseError(err.message || 'Unable to read spreadsheet file.');
    }
  };

  const handleUpdateBulkRowField = (rowNumber, field, value, isProfileField = false) => {
    setBulkRows((prev) => {
      const updated = prev.map((r) => {
        if (r.rowNumber !== rowNumber) return r;
        const nextPayload = isProfileField
          ? {
              ...r.payload,
              studentProfile: {
                ...(r.payload.studentProfile || {}),
                [field]: value,
              },
            }
          : {
              ...r.payload,
              [field]: value,
            };
        const check = validateUserPayload(nextPayload, bulkRole);
        return {
          ...r,
          valid: check.valid,
          errors: check.errors,
          payload: check.payload,
        };
      });

      // Re-check duplicate email, DID, rollNumber, and registrationNumber across the batch
      const emailCounts = new Map();
      const didCounts = new Map();
      const rollCounts = new Map();
      const regCounts = new Map();
      updated.forEach((r) => {
        const em = (r.payload.email || '').toLowerCase();
        if (em) emailCounts.set(em, (emailCounts.get(em) || 0) + 1);
        const didVal = (r.payload.did || '').trim();
        if (didVal) didCounts.set(didVal, (didCounts.get(didVal) || 0) + 1);
        if (r.payload.roleName === 'HOLDER' && r.payload.studentProfile) {
          const roll = (r.payload.studentProfile.rollNumber || '').trim().toUpperCase();
          const reg = (r.payload.studentProfile.registrationNumber || '').trim().toUpperCase();
          if (roll) rollCounts.set(roll, (rollCounts.get(roll) || 0) + 1);
          if (reg) regCounts.set(reg, (regCounts.get(reg) || 0) + 1);
        }
      });

      const dupMsgSet = new Set([
        'Duplicate email in file',
        'Duplicate DID in file',
        'Duplicate Roll Number in file',
        'Duplicate Registration Number in file',
      ]);

      return updated.map((r) => {
        const errs = r.errors.filter((e) => !dupMsgSet.has(e));
        const em = (r.payload.email || '').toLowerCase();
        if (em && (emailCounts.get(em) || 0) > 1) errs.push('Duplicate email in file');
        const didVal = (r.payload.did || '').trim();
        if (didVal && (didCounts.get(didVal) || 0) > 1) errs.push('Duplicate DID in file');
        if (r.payload.roleName === 'HOLDER' && r.payload.studentProfile) {
          const roll = (r.payload.studentProfile.rollNumber || '').trim().toUpperCase();
          const reg = (r.payload.studentProfile.registrationNumber || '').trim().toUpperCase();
          if (roll && (rollCounts.get(roll) || 0) > 1) errs.push('Duplicate Roll Number in file');
          if (reg && (regCounts.get(reg) || 0) > 1) errs.push('Duplicate Registration Number in file');
        }
        return { ...r, valid: errs.length === 0, errors: errs };
      });
    });
  };

  const handleRemoveInvalidRows = () => {
    setBulkRows((prev) => prev.filter((r) => r.valid));
    setBulkFilter('all');
    setEditingRowNumber(null);
  };

  const handleBulkImport = async () => {
    const validPayloads = bulkRows.filter((r) => r.valid).map((r) => r.payload);
    if (validPayloads.length === 0) {
      setBulkParseError('No valid rows available to import.');
      return;
    }
    setBulkImporting(true);
    setBulkParseError('');
    setError('');
    setSuccess('');
    try {
      const res = await api.post('/users/bulk', { users: validPayloads });
      const { createdCount = 0, failedCount = 0, errors: rowErrors = [] } = res.data || {};
      if (failedCount > 0) {
        setSuccess(
          `Imported ${createdCount} user(s); ${failedCount} failed (${rowErrors.map((re) => `${re.email}: ${re.error}`).join('; ')}).`
        );
      } else {
        setSuccess(`Successfully imported ${createdCount} user(s) from ${bulkFileName}.`);
      }
      setBulkOpen(false);
      setBulkRows([]);
      setBulkFileName('');
      loadData();
    } catch (err) {
      const rowErrs = err.data?.errors || [];
      if (rowErrs.length > 0) {
        const preview = rowErrs
          .slice(0, 5)
          .map((re) => `Row ${re.row} (${re.email}): ${re.error}`)
          .join(' | ');
        setBulkParseError(`${err.message || 'Bulk import failed.'} ${preview}`);
      } else {
        setBulkParseError(err.message || 'Bulk import failed.');
      }
    } finally {
      setBulkImporting(false);
    }
  };

  const buildColumns = (includeAcademic = false, allowDelete = true) => {
    const cols = [
      {
        key: 'full_name',
        label: 'User',
        render: (u) => (
          <div>
            <p className="font-semibold text-[#0D2B2C]">{u.full_name}</p>
            <p className="text-xs text-[#5F7A78]">{u.email}</p>
            {u.organization_name && (
              <p className="text-[11px] text-[#0D3B3D] mt-0.5">
                {u.organization_name}
                {u.organization_type ? ` • ${u.organization_type}` : ''}
                {u.designation ? ` • ${u.designation}` : ''}
                {u.mobile_number ? ` • ${u.mobile_number}` : ''}
              </p>
            )}
          </div>
        ),
      },
    ];

    if (includeAcademic) {
      cols.push({
        key: 'roll_number',
        label: 'Academic Profile',
        render: (u) =>
          u.roll_number ? (
            <div className="text-xs">
              <p className="font-mono font-semibold text-[#0D2B2C]">{u.roll_number}</p>
              <p className="text-[#5F7A78]">{u.degree} — {u.branch}</p>
            </div>
          ) : (
            <span className="text-xs text-[#5F7A78]">—</span>
          ),
      });
    }

    cols.push(
      {
        key: 'did',
        label: 'Enrolled DID',
        render: (u) => (
          <span className="font-mono text-xs text-[#5F7A78] break-all max-w-[200px] block">
            {u.did || 'Not Enrolled'}
          </span>
        ),
      },
      {
        key: 'role_name',
        label: 'Role',
        render: (u) => (
          <select
            aria-label={`Change role for ${u.full_name}`}
            value={u.role_name}
            onChange={(e) => setRoleModal({ user: u, nextRole: e.target.value })}
            className="pc-input px-2.5 py-1.5 text-xs font-bold"
          >
            <option value="ADMIN">ADMIN</option>
            <option value="ISSUER">ISSUER</option>
            <option value="HOLDER">HOLDER</option>
            <option value="VERIFIER">VERIFIER</option>
          </select>
        ),
      },
      {
        key: 'account_status',
        label: 'Status',
        render: (u) => <StatusBadge value={u.account_status} />,
      },
      {
        key: 'actions',
        label: 'Actions',
        render: (u) => (
          <div className="flex items-center gap-3">
            {u.account_status === 'PENDING' ? (
              <>
                <button
                  type="button"
                  onClick={() => setStatusModal({ user: u, nextStatus: 'ACTIVE' })}
                  className="text-xs font-bold text-[#0B7A60] hover:underline"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => setStatusModal({ user: u, nextStatus: 'REJECTED' })}
                  className="text-xs font-bold text-[#C2401F] hover:underline"
                >
                  Reject
                </button>
              </>
            ) : u.account_status === 'ACTIVE' ? (
              <button
                type="button"
                onClick={() => setStatusModal({ user: u, nextStatus: 'INACTIVE' })}
                className="text-xs font-bold text-[#C2401F] hover:underline"
              >
                Deactivate
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStatusModal({ user: u, nextStatus: 'ACTIVE' })}
                className="text-xs font-bold text-[#0B7A60] hover:underline"
              >
                Activate
              </button>
            )}
            {['ISSUER', 'HOLDER'].includes(u.role_name) && (
              <button
                type="button"
                onClick={() => openEditModal(u)}
                className="text-xs font-bold text-[#0D3B3D] hover:text-[#0B7A60] hover:underline"
              >
                Edit
              </button>
            )}
            {allowDelete && u.role_name !== 'ADMIN' && (
              <button
                type="button"
                onClick={() => setDeleteTarget({ mode: 'single', user: u })}
                className="text-xs font-bold text-[#C2401F] hover:underline"
              >
                Delete
              </button>
            )}
          </div>
        ),
      }
    );

    return cols;
  };

>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
  return (
    <div className="space-y-[18px]">
      <PageHeader
        title="Users & Role Management"
        description="Enroll users with email and password (DID optional), assign RBAC roles, and manage accounts."
        actions={
<<<<<<< HEAD
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
=======
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setBulkStep('selectRole');
                setBulkRole('');
                setBulkRows([]);
                setBulkFileName('');
                setBulkParseError('');
                setBulkOpen(true);
              }}
              className="pc-btn pc-btn-secondary px-4 py-2.5 text-sm"
            >
              + Import Users
            </button>
            <button
              type="button"
              onClick={openEnrollModal}
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
              className="pc-btn pc-btn-coral px-5 py-2.5 text-sm"
            >
              + Enroll User
            </button>
<<<<<<< HEAD
            <button
              type="button"
              onClick={() => setBulkOpen(true)}
              className="pc-btn pc-btn-secondary px-5 py-2.5 text-sm"
            >
              Bulk Upload
            </button>
=======
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
          </div>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      {/* Pending Verifier Approvals */}
      {pendingVerifiers.length > 0 && (
        <div className="card-surface border border-[#F59E0B]/40 bg-[#FFFBEB]/60 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h2 className="font-display text-base font-bold text-[#0D2B2C]">
                Pending Verifier Approval Requests ({pendingVerifiers.length})
              </h2>
              <p className="text-xs text-[#5F7A78]">
                Approve or reject external verifier account requests. Only approved verifiers can sign in.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {pendingVerifiers.map((v) => (
              <div
                key={v.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[14px] border border-[#D6E5E0] bg-white p-3.5"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-[#0D2B2C]">{v.full_name}</span>
                    {v.organization_name && (
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-[#EEF5F2] text-[#0D3B3D]">
                        {v.organization_name}
                      </span>
                    )}
                    <StatusBadge value={v.account_status} />
                  </div>
                  <p className="text-xs text-[#5F7A78]">{v.email}</p>
                  {v.registration_notes && (
                    <p className="text-xs text-[#5F7A78] italic">&ldquo;{v.registration_notes}&rdquo;</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleVerifierDecision(v, 'APPROVE')}
                    className="pc-btn pc-btn-primary px-3.5 py-1.5 text-xs"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleVerifierDecision(v, 'REJECT')}
                    className="pc-btn pc-btn-secondary px-3.5 py-1.5 text-xs text-[#C2401F]"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Role summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[18px]">
        {roles.map((r, idx) => (
          <div
            key={r.id}
            style={{ '--stagger-index': idx }}
            className="card-surface card-interactive animate-stagger p-6"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#DCF5EE] text-[#0B7A60]">
                {r.role_name}
              </span>
              <span className="font-display text-2xl font-bold text-[#0D2B2C]">{r.user_count}</span>
            </div>
            <p className="text-xs text-[#5F7A78] mt-3 line-clamp-2">{r.description}</p>
          </div>
        ))}
      </div>

      {/* Separate Issuers List */}
      <div className="card-surface overflow-hidden">
<<<<<<< HEAD
        <div className="p-5 border-b border-[#D6E5E0] flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by name, email, or DID..."
            className="pc-input px-3.5 py-2 w-full sm:w-64"
          />
          <select
            value={roleFilter}
            onChange={(e) => {
              setPage(1);
              setRoleFilter(e.target.value);
            }}
            className="pc-input px-3.5 py-2"
          >
            <option value="">All Roles</option>
            <option value="ADMIN">ADMIN</option>
            <option value="ISSUER">ISSUER</option>
            <option value="HOLDER">HOLDER</option>
            <option value="VERIFIER">VERIFIER</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="pc-input px-3.5 py-2"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="PENDING_APPROVAL">PENDING APPROVAL</option>
            <option value="REJECTED">REJECTED</option>
            <option value="INACTIVE">INACTIVE</option>
            <option value="SUSPENDED">SUSPENDED</option>
          </select>
=======
        <div className="p-5 border-b border-[#D6E5E0] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[17px] font-bold text-[#0D2B2C]">Issuers List</h2>
            <p className="text-xs text-[#5F7A78]">Authorized examination cell officers ({issuersData.total})</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={issuerSearch}
              onChange={(e) => {
                setIssuerPage(1);
                setIssuerSearch(e.target.value);
              }}
              placeholder="Search issuers..."
              className="pc-input px-3.5 py-2 w-full sm:w-56"
            />
            <select
              value={issuerStatus}
              onChange={(e) => {
                setIssuerPage(1);
                setIssuerStatus(e.target.value);
              }}
              className="pc-input px-3.5 py-2"
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
            </select>
            <select
              aria-label="Issuers per page"
              value={issuerLimit}
              onChange={(e) => {
                setIssuerPage(1);
                setIssuerLimit(Number(e.target.value));
              }}
              className="pc-input px-3 py-2"
            >
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
            </select>
            <button
              type="button"
              disabled={issuersData.total === 0}
              onClick={() => setDeleteTarget({ mode: 'role', roleName: 'ISSUER' })}
              className="pc-btn px-3.5 py-2 text-xs bg-[#FFE6DF] text-[#C2401F] border border-[#FF6B4A]/40 hover:bg-[#FFD4C8] disabled:opacity-50"
            >
              Delete All Issuers
            </button>
          </div>
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
        </div>

        <DataTable
          loading={loading}
<<<<<<< HEAD
          rows={usersData.items}
          pagination={{ page: usersData.page, limit: usersData.limit, total: usersData.total }}
          onPageChange={setPage}
          columns={[
            {
              key: 'full_name',
              label: 'User',
              render: (u) => (
                <div>
                  <p className="font-semibold text-[#0D2B2C]">{u.full_name}</p>
                  <p className="text-xs text-[#5F7A78]">{u.email}</p>
                </div>
              ),
            },
            {
              key: 'did',
              label: 'DID (Optional)',
              render: (u) => (
                <span className="font-mono text-xs text-[#5F7A78] break-all max-w-[200px] block">
                  {u.did || '—'}
                </span>
              ),
            },
            {
              key: 'role_name',
              label: 'Role',
              render: (u) => (
                <select
                  aria-label={`Change role for ${u.full_name}`}
                  value={u.role_name}
                  onChange={(e) => setRoleModal({ user: u, nextRole: e.target.value })}
                  className="pc-input px-2.5 py-1.5 text-xs font-bold"
                >
                  <option value="ADMIN">ADMIN</option>
                  <option value="ISSUER">ISSUER</option>
                  <option value="HOLDER">HOLDER</option>
                  <option value="VERIFIER">VERIFIER</option>
                </select>
              ),
            },
            {
              key: 'account_status',
              label: 'Status',
              render: (u) => <StatusBadge value={u.account_status} />,
            },
            {
              key: 'actions',
              label: 'Actions',
              render: (u) => (
                <div className="flex items-center gap-3">
                  {u.account_status === 'ACTIVE' ? (
                    <button
                      type="button"
                      onClick={() => setStatusModal({ user: u, nextStatus: 'INACTIVE' })}
                      className="text-xs font-bold text-[#C2401F] hover:underline"
                    >
                      Deactivate
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setStatusModal({ user: u, nextStatus: 'ACTIVE' })}
                      className="text-xs font-bold text-[#0B7A60] hover:underline"
                    >
                      Activate
                    </button>
                  )}
                  <button
                    type="button"
                    title="Edit user"
                    aria-label={`Edit ${u.full_name}`}
                    onClick={() => openEditModal(u)}
                    className="text-[#0D3B3D] hover:text-[#0B7A60] p-1 rounded-md"
                  >
                    <IconEdit className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    title="Delete user"
                    aria-label={`Delete ${u.full_name}`}
                    onClick={() => setDeleteTarget(u)}
                    className="text-[#C2401F] hover:text-[#9E3017] p-1 rounded-md"
                  >
                    <IconTrash className="w-4 h-4" />
                  </button>
                </div>
              ),
            },
          ]}
=======
          rows={issuersData.items}
          pagination={{ page: issuersData.page, limit: issuersData.limit, total: issuersData.total }}
          onPageChange={setIssuerPage}
          emptyTitle="No issuers found"
          emptyDescription="Use + Enroll User to enroll an examination cell issuer."
          columns={buildColumns(false)}
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
        />
      </div>

      {/* Separate Holders List */}
      <div className="card-surface overflow-hidden">
        <div className="p-5 border-b border-[#D6E5E0] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[17px] font-bold text-[#0D2B2C]">Holders List</h2>
            <p className="text-xs text-[#5F7A78]">Enrolled graduating students ({holdersData.total})</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={holderSearch}
              onChange={(e) => {
                setHolderPage(1);
                setHolderSearch(e.target.value);
              }}
              placeholder="Search holders..."
              className="pc-input px-3.5 py-2 w-full sm:w-56"
            />
            <select
              value={holderStatus}
              onChange={(e) => {
                setHolderPage(1);
                setHolderStatus(e.target.value);
              }}
              className="pc-input px-3.5 py-2"
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
            </select>
            <select
              aria-label="Holders per page"
              value={holderLimit}
              onChange={(e) => {
                setHolderPage(1);
                setHolderLimit(Number(e.target.value));
              }}
              className="pc-input px-3 py-2"
            >
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
            </select>
            <button
              type="button"
              disabled={holdersData.total === 0}
              onClick={() => setDeleteTarget({ mode: 'role', roleName: 'HOLDER' })}
              className="pc-btn px-3.5 py-2 text-xs bg-[#FFE6DF] text-[#C2401F] border border-[#FF6B4A]/40 hover:bg-[#FFD4C8] disabled:opacity-50"
            >
              Delete All Holders
            </button>
          </div>
        </div>

        <DataTable
          loading={loading}
          rows={holdersData.items}
          pagination={{ page: holdersData.page, limit: holdersData.limit, total: holdersData.total }}
          onPageChange={setHolderPage}
          emptyTitle="No holders found"
          emptyDescription="Use + Enroll User to enroll a student holder."
          columns={buildColumns(true)}
        />
      </div>

      {/* Verifiers & Administrators List (preserves Verifier approval & Admin management) */}
      <div className="card-surface overflow-hidden">
        <div className="p-5 border-b border-[#D6E5E0] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[17px] font-bold text-[#0D2B2C]">Verifiers & Administrators</h2>
            <p className="text-xs text-[#5F7A78]">Approve verifier account requests and manage administrators</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={otherSearch}
              onChange={(e) => {
                setOtherPage(1);
                setOtherSearch(e.target.value);
              }}
              placeholder="Search by name, email, or DID..."
              className="pc-input px-3.5 py-2 w-full sm:w-56"
            />
            <select
              value={otherRole}
              onChange={(e) => {
                setOtherPage(1);
                setOtherRole(e.target.value);
              }}
              className="pc-input px-3.5 py-2"
            >
              <option value="VERIFIER">VERIFIER</option>
              <option value="ADMIN">ADMIN</option>
            </select>
            <select
              value={otherStatus}
              onChange={(e) => {
                setOtherPage(1);
                setOtherStatus(e.target.value);
              }}
              className="pc-input px-3.5 py-2"
            >
              <option value="">All Statuses</option>
              <option value="PENDING">PENDING</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="REJECTED">REJECTED</option>
              <option value="INACTIVE">INACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
            </select>
          </div>
        </div>

        <DataTable
          loading={loading}
          rows={otherUsersData.items}
          pagination={{ page: otherUsersData.page, limit: otherUsersData.limit, total: otherUsersData.total }}
          onPageChange={setOtherPage}
          columns={buildColumns(false, false)}
        />
      </div>

      {/* Enroll User Modal: Step 1 (Select Issuer or Holder) -> Step 2 (Role-specific empty form with placeholders) */}
      <Modal
        open={createOpen}
        onClose={closeEnrollModal}
        title={
          enrollStep === 'selectRole'
            ? 'Select User Role to Enroll'
            : `Enroll ${newUser.roleName === 'ISSUER' ? 'Issuer (Exam Cell)' : 'Holder (Student)'}`
        }
        maxWidth="max-w-xl"
      >
        {enrollStep === 'selectRole' ? (
          <div className="space-y-4">
            <p className="text-sm text-[#5F7A78]">
              Choose whether you want to enroll an authorized <strong>Issuer</strong> or a student <strong>Holder</strong>.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => handleSelectEnrollRole('ISSUER')}
                className="p-5 rounded-[16px] border border-[#D6E5E0] bg-[#EEF5F2]/60 hover:bg-[#DCF5EE]/60 hover:border-[#0D3B3D] text-left transition"
              >
                <p className="font-display text-base font-bold text-[#0D2B2C]">Issuer</p>
                <p className="text-xs text-[#5F7A78] mt-1">
                  Authorized examination cell officer who creates templates and issues certificates.
                </p>
              </button>
              <button
                type="button"
                onClick={() => handleSelectEnrollRole('HOLDER')}
                className="p-5 rounded-[16px] border border-[#D6E5E0] bg-[#EEF5F2]/60 hover:bg-[#DCF5EE]/60 hover:border-[#0D3B3D] text-left transition"
              >
                <p className="font-display text-base font-bold text-[#0D2B2C]">Holder</p>
                <p className="text-xs text-[#5F7A78] mt-1">
                  Graduating student who receives, downloads, and shares provisional certificates.
                </p>
              </button>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={closeEnrollModal}
                className="pc-btn pc-btn-secondary px-4 py-2 text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreateUser} className="space-y-4">
            <div className="flex items-center justify-between bg-[#EEF5F2] border border-[#D6E5E0] rounded-[12px] px-3.5 py-2 text-xs">
              <span className="font-bold text-[#0D2B2C]">
                Selected Role: {newUser.roleName}
              </span>
              <button
                type="button"
                onClick={() => setEnrollStep('selectRole')}
                className="font-bold text-[#0B7A60] hover:underline"
              >
                ← Change Role
              </button>
            </div>
<<<<<<< HEAD
            {(newUser.roleName === 'ADMIN' || newUser.roleName === 'VERIFIER') ? (
              <div>
                <label className="block mb-1.5">Password</label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    placeholder="Minimum 8 characters"
                    className="pc-input w-full px-3.5 py-2 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5F7A78] hover:text-[#0D2B2C]"
                  >
                    {showNewPassword ? <IconEyeOff className="w-4 h-4" /> : <IconEye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center rounded-[12px] bg-[#EEF5F2] px-3.5 py-2 text-xs text-[#5F7A78]">
                {newUser.roleName} accounts sign in with email and face biometric verification (registered on first login).
              </div>
            )}
          </div>

          <div>
            <label className="block mb-1.5">
              Decentralized Identifier (DID){' '}
              <span className="text-xs font-normal text-[#5F7A78]">
                (Optional — auto-generated if empty for Issuer/Holder/Verifier)
              </span>
            </label>
            <input
              value={newUser.did}
              onChange={(e) => setNewUser({ ...newUser, did: e.target.value })}
              placeholder="Leave blank to auto-generate unique DID"
              className="pc-input w-full px-3.5 py-2 font-mono"
            />
          </div>
=======

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block mb-1.5">Full Name</label>
                <input
                  required
                  placeholder="Enter full name"
                  value={newUser.fullName}
                  onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                  className="pc-input w-full px-3.5 py-2"
                />
              </div>
              <div>
                <label className="block mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="Enter email address"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  className="pc-input w-full px-3.5 py-2"
                />
              </div>
            </div>

            <div>
              <label className="block mb-1.5">Decentralized Identifier (DID)</label>
              <input
                value={newUser.did}
                onChange={(e) => setNewUser({ ...newUser, did: e.target.value })}
                placeholder="did:indy:bcovrin:test:..."
                className="pc-input w-full px-3.5 py-2 font-mono"
              />
            </div>
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5

            {newUser.roleName === 'HOLDER' && (
              <div className="p-4 bg-[#EEF5F2] border border-[#D6E5E0] rounded-[16px] space-y-3">
                <p className="text-xs font-bold text-[#0D2B2C] uppercase tracking-wider">Student Academic Profile</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Roll Number"
                    value={newUser.rollNumber}
                    onChange={(e) => setNewUser({ ...newUser, rollNumber: e.target.value })}
                    className="pc-input px-3.5 py-2"
                  />
                  <input
                    required
                    placeholder="Registration Number"
                    value={newUser.registrationNumber}
                    onChange={(e) => setNewUser({ ...newUser, registrationNumber: e.target.value })}
                    className="pc-input px-3.5 py-2"
                  />
                  <input
                    required
                    placeholder="Degree"
                    value={newUser.degree}
                    onChange={(e) => setNewUser({ ...newUser, degree: e.target.value })}
                    className="pc-input px-3.5 py-2"
                  />
                  <input
                    required
                    placeholder="Branch"
                    value={newUser.branch}
                    onChange={(e) => setNewUser({ ...newUser, branch: e.target.value })}
                    className="pc-input px-3.5 py-2"
                  />
                  <input
                    required
                    placeholder="Academic Year (e.g. 2022-2026)"
                    value={newUser.academicYear}
                    onChange={(e) => setNewUser({ ...newUser, academicYear: e.target.value })}
                    className="pc-input px-3.5 py-2"
                  />
                  <div className="flex gap-2">
                    <input
                      required
                      type="number"
                      placeholder="Grad Year"
                      value={newUser.graduationYear}
                      onChange={(e) => setNewUser({ ...newUser, graduationYear: e.target.value })}
                      className="pc-input w-1/2 px-3 py-2"
                    />
                    <input
                      required
                      type="number"
                      step="0.01"
                      min="0"
                      max="10"
                      placeholder="CGPA"
                      value={newUser.cgpa}
                      onChange={(e) => setNewUser({ ...newUser, cgpa: e.target.value })}
                      className="pc-input w-1/2 px-3 py-2"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={closeEnrollModal}
                className="pc-btn pc-btn-secondary px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="pc-btn pc-btn-coral px-5 py-2 text-sm disabled:opacity-60"
              >
                {submitting ? 'Enrolling...' : 'Create User'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Edit User Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Edit User — ${editTarget?.full_name || ''}`}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleUpdateUser} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block mb-1.5">Full Name</label>
              <input
                required
                value={editForm.fullName}
                onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
          </div>

          <div>
            <label className="block mb-1.5">
              Decentralized Identifier (DID){' '}
              <span className="text-xs font-normal text-[#5F7A78]">
                (Optional — auto-generated if empty for Issuer/Holder/Verifier)
              </span>
            </label>
            <input
              value={editForm.did}
              onChange={(e) => setEditForm({ ...editForm, did: e.target.value })}
              placeholder="Leave blank to auto-generate unique DID"
              className="pc-input w-full px-3.5 py-2 font-mono"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="pc-btn pc-btn-secondary px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="pc-btn pc-btn-coral px-5 py-2 text-sm disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={bulkOpen} onClose={resetBulkUpload} title="Bulk User Upload" maxWidth="max-w-3xl">
        <div className="space-y-4">
          <div>
            <label htmlFor="bulk-role" className="block mb-1.5">Select user role first</label>
            <select
              id="bulk-role"
              value={bulkRole}
              onChange={(event) => {
                setBulkRole(event.target.value);
                setBulkRows([]);
                setBulkPreview(null);
                setBulkFileName('');
              }}
              className="pc-input w-full px-3.5 py-2"
            >
              <option value="">Choose a role</option>
              <option value="ADMIN">Admin</option>
              <option value="ISSUER">Issuer</option>
              <option value="HOLDER">Holder</option>
              <option value="VERIFIER">Verifier</option>
            </select>
          </div>
          {bulkRole && (
            <>
              <button
                type="button"
                onClick={downloadBulkTemplate}
                className="pc-btn pc-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-sm"
              >
                <IconDownload /> Download {bulkRole.toLowerCase()} template
              </button>
              <div>
                <label htmlFor="bulk-file" className="block mb-1.5">Upload Excel (.xlsx) or CSV file</label>
                <input
                  id="bulk-file"
                  key={bulkRole}
                  type="file"
                  accept=".xlsx,.csv"
                  onChange={handleBulkFile}
                  className="pc-input w-full px-3.5 py-2"
                />
                {bulkFileName && <p className="mt-1 text-xs text-[#5F7A78]">{bulkFileName}</p>}
              </div>
            </>
          )}
          {bulkPreview && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-3 text-center text-sm">
                <p className="rounded-xl bg-[#DCF5EE] p-3 text-[#0B7A60]">Valid: {bulkPreview.counts.valid}</p>
                <p className="rounded-xl bg-[#EEF5F2] p-3 text-[#5F7A78]">Duplicates: {bulkPreview.counts.duplicate}</p>
                <p className="rounded-xl bg-[#FFE6DF] p-3 text-[#C2401F]">Invalid: {bulkPreview.counts.invalid}</p>
              </div>
              <div className="max-h-64 overflow-auto rounded-xl border border-[#D6E5E0]">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-[#EEF5F2]">
                    <tr><th className="p-2">Row</th><th className="p-2">User</th><th className="p-2">Status / details</th></tr>
                  </thead>
                  <tbody>
                    {bulkPreview.rows.map((row) => (
                      <tr key={row.rowNumber} className="border-t border-[#D6E5E0]">
                        <td className="p-2">{row.rowNumber}</td>
                        <td className="p-2">{bulkRows[row.rowNumber - 2]?.fullName || bulkRows[row.rowNumber - 2]?.email || '—'}</td>
                        <td className={`p-2 ${row.status === 'invalid' ? 'text-[#C2401F]' : row.status === 'duplicate' ? 'text-[#9A6B00]' : 'text-[#0B7A60]'}`}>
                          {row.status}{row.errors?.length ? ` — ${row.errors.map((item) => typeof item === 'string' ? item : `${item.path ? `${item.path}: ` : ''}${item.message}`).join('; ')}` : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={resetBulkUpload} className="pc-btn pc-btn-secondary px-4 py-2 text-sm">Cancel</button>
            <button
              type="button"
              disabled={!bulkPreview?.counts.valid || submitting}
              onClick={() => setBulkConfirmOpen(true)}
              className="pc-btn pc-btn-coral px-5 py-2 text-sm disabled:opacity-60"
            >
              Register {bulkPreview?.counts.valid || 0} valid users
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(roleModal)}
        onClose={() => setRoleModal(null)}
        onConfirm={handleConfirmRoleChange}
        loading={submitting}
        title="Confirm Role Assignment"
        message={
          roleModal
            ? `Change role for ${roleModal.user.full_name} from ${roleModal.user.role_name} to ${roleModal.nextRole}? Active sessions for this user will be revoked.`
            : ''
        }
        confirmLabel="Update Role"
      />

      <ConfirmDialog
        open={bulkConfirmOpen}
        onClose={() => setBulkConfirmOpen(false)}
        onConfirm={handleBulkRegister}
        loading={submitting}
        title="Confirm Bulk Enrollment"
        message={`Register ${bulkPreview?.counts.valid || 0} valid ${bulkRole.toLowerCase()} records? Duplicate and invalid rows will be skipped.`}
        confirmLabel="Register Users"
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteUser}
        loading={submitting}
        danger
        title="Delete User"
        message={`Delete ${deleteTarget?.full_name || 'this user'}? They will be removed from the system and will no longer be displayed.`}
        confirmLabel="Delete"
      />

      <ConfirmDialog
        open={Boolean(statusModal)}
        onClose={() => setStatusModal(null)}
        onConfirm={handleConfirmStatusChange}
        loading={submitting}
        danger={statusModal?.nextStatus !== 'ACTIVE'}
        title="Confirm Account Status Change"
        message={
          statusModal
            ? `Set account status for ${statusModal.user.full_name} to ${statusModal.nextStatus}?`
            : ''
        }
        confirmLabel="Confirm Status"
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteUser}
        loading={submitting}
        danger
        title={
          deleteTarget?.mode === 'role'
            ? `Delete All ${deleteTarget.roleName === 'ISSUER' ? 'Issuers' : 'Holders'}`
            : 'Delete User Account'
        }
        message={
          deleteTarget?.mode === 'role'
            ? `This will permanently delete all ${deleteTarget.roleName.toLowerCase()} accounts that do not have issued/received certificates or templates. Continue?`
            : deleteTarget?.user
              ? `Permanently delete ${deleteTarget.user.full_name} (${deleteTarget.user.email})?`
              : ''
        }
        confirmLabel={deleteTarget?.mode === 'role' ? 'Delete All' : 'Delete User'}
      />

      <Modal
        open={Boolean(editModal)}
        onClose={() => setEditModal(null)}
        title={`Edit ${editModal?.roleName === 'ISSUER' ? 'Issuer' : 'Holder'} Details`}
        maxWidth="max-w-xl"
      >
        {editModal && (
          <form onSubmit={handleSaveEditUser} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block mb-1.5">Full Name</label>
                <input
                  required
                  value={editModal.fullName}
                  onChange={(e) => setEditModal({ ...editModal, fullName: e.target.value })}
                  className="pc-input w-full px-3.5 py-2"
                />
              </div>
              <div>
                <label className="block mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={editModal.email}
                  onChange={(e) => setEditModal({ ...editModal, email: e.target.value })}
                  className="pc-input w-full px-3.5 py-2"
                />
              </div>
            </div>

            <div>
              <label className="block mb-1.5">DID (Optional)</label>
              <input
                placeholder="did:indy:bcovrin:..."
                value={editModal.did}
                onChange={(e) => setEditModal({ ...editModal, did: e.target.value })}
                className="pc-input w-full px-3.5 py-2 font-mono text-xs"
              />
            </div>

            {editModal.roleName === 'HOLDER' && (
              <div className="pt-2 border-t border-[#D6E5E0] grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5">Roll Number</label>
                  <input
                    required
                    value={editModal.rollNumber}
                    onChange={(e) => setEditModal({ ...editModal, rollNumber: e.target.value })}
                    className="pc-input w-full px-3.5 py-2"
                  />
                </div>
                <div>
                  <label className="block mb-1.5">Registration Number</label>
                  <input
                    required
                    value={editModal.registrationNumber}
                    onChange={(e) => setEditModal({ ...editModal, registrationNumber: e.target.value })}
                    className="pc-input w-full px-3.5 py-2"
                  />
                </div>
                <div>
                  <label className="block mb-1.5">Degree</label>
                  <input
                    required
                    value={editModal.degree}
                    onChange={(e) => setEditModal({ ...editModal, degree: e.target.value })}
                    className="pc-input w-full px-3.5 py-2"
                  />
                </div>
                <div>
                  <label className="block mb-1.5">Branch</label>
                  <input
                    required
                    value={editModal.branch}
                    onChange={(e) => setEditModal({ ...editModal, branch: e.target.value })}
                    className="pc-input w-full px-3.5 py-2"
                  />
                </div>
                <div>
                  <label className="block mb-1.5">Academic Year</label>
                  <input
                    required
                    value={editModal.academicYear}
                    onChange={(e) => setEditModal({ ...editModal, academicYear: e.target.value })}
                    className="pc-input w-full px-3.5 py-2"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block mb-1.5">Graduation Year</label>
                    <input
                      type="number"
                      required
                      min={1950}
                      max={2100}
                      value={editModal.graduationYear}
                      onChange={(e) => setEditModal({ ...editModal, graduationYear: e.target.value })}
                      className="pc-input w-full px-3.5 py-2"
                    />
                  </div>
                  <div>
                    <label className="block mb-1.5">CGPA</label>
                    <input
                      type="number"
                      required
                      step="0.01"
                      min={0}
                      max={10}
                      value={editModal.cgpa}
                      onChange={(e) => setEditModal({ ...editModal, cgpa: e.target.value })}
                      className="pc-input w-full px-3.5 py-2"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditModal(null)}
                className="pc-btn pc-btn-secondary px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="pc-btn pc-btn-coral px-5 py-2 text-sm disabled:opacity-60"
              >
                {submitting ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title={
          bulkStep === 'selectRole'
            ? 'Import Users (Select Role)'
            : `Import ${bulkRole === 'ISSUER' ? 'Issuers' : 'Holders'} (Excel / CSV)`
        }
        maxWidth={bulkStep === 'selectRole' ? 'max-w-xl' : 'max-w-4xl'}
      >
        {bulkStep === 'selectRole' ? (
          <div className="space-y-4">
            <p className="text-sm text-[#5F7A78]">
              Choose whether you want to bulk import <strong>Issuers</strong> or student <strong>Holders</strong> from an Excel (.xlsx) or CSV (.csv) file.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => handleSelectBulkRole('ISSUER')}
                className="p-5 rounded-[16px] border border-[#D6E5E0] bg-[#EEF5F2]/60 hover:bg-[#DCF5EE]/60 hover:border-[#0D3B3D] text-left transition"
              >
                <p className="font-display text-base font-bold text-[#0D2B2C]">Import Issuers</p>
                <p className="text-xs text-[#5F7A78] mt-1">
                  Upload a list of authorized examination cell officers (.xlsx or .csv).
                </p>
              </button>
              <button
                type="button"
                onClick={() => handleSelectBulkRole('HOLDER')}
                className="p-5 rounded-[16px] border border-[#D6E5E0] bg-[#EEF5F2]/60 hover:bg-[#DCF5EE]/60 hover:border-[#0D3B3D] text-left transition"
              >
                <p className="font-display text-base font-bold text-[#0D2B2C]">Import Holders</p>
                <p className="text-xs text-[#5F7A78] mt-1">
                  Upload a list of graduating students with academic details (.xlsx or .csv).
                </p>
              </button>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="pc-btn pc-btn-secondary px-4 py-2 text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between bg-[#EEF5F2] border border-[#D6E5E0] rounded-[12px] px-3.5 py-2 text-xs">
              <span className="font-bold text-[#0D2B2C]">
                Selected Import Type: {bulkRole === 'ISSUER' ? 'Issuers' : 'Holders'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setBulkStep('selectRole');
                  setBulkRows([]);
                  setBulkFileName('');
                  setBulkParseError('');
                }}
                className="font-bold text-[#0B7A60] hover:underline"
              >
                ← Change Selection
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#EEF5F2] border border-[#D6E5E0] rounded-[14px] p-3.5">
              <div className="text-xs text-[#5F7A78]">
                Upload a <strong className="text-[#0D2B2C]">.xlsx</strong> or{' '}
                <strong className="text-[#0D2B2C]">.csv</strong> file containing up to{' '}
                <strong className="text-[#0D2B2C]">{MAX_BULK_IMPORT_ROWS}</strong>{' '}
                <strong className="text-[#0D2B2C]">{bulkRole}</strong> records. Any validation errors can be edited inline below.
              </div>
              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="text-xs font-bold text-[#0B7A60] hover:underline shrink-0"
              >
                Download Sample CSV
              </button>
            </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-[#0D2B2C]">
              Select Excel (.xlsx) or CSV (.csv) File
            </label>
            <input
              type="file"
              accept=".csv,.xlsx"
              onChange={handleBulkFileChange}
              className="pc-input w-full px-3.5 py-2 text-xs"
            />
          </div>

          {bulkParseError && (
            <AlertBanner type="error" message={bulkParseError} onDismiss={() => setBulkParseError('')} />
          )}

          {bulkRows.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="px-2.5 py-1 rounded-full bg-[#EEF5F2] text-[#0D2B2C]">
                    Total: {bulkRows.length}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#DCF5EE] text-[#0B7A60]">
                    Valid: {bulkRows.filter((r) => r.valid).length}
                  </span>
                  {bulkRows.some((r) => !r.valid) && (
                    <span className="px-2.5 py-1 rounded-full bg-[#FFE6DF] text-[#C2401F]">
                      Invalid: {bulkRows.filter((r) => !r.valid).length}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setBulkFilter('all')}
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      bulkFilter === 'all' ? 'bg-[#0D3B3D] text-white' : 'bg-[#EEF5F2] text-[#0D2B2C]'
                    }`}
                  >
                    All ({bulkRows.length})
                  </button>
                  {bulkRows.some((r) => !r.valid) && (
                    <>
                      <button
                        type="button"
                        onClick={() => setBulkFilter('invalid')}
                        className={`px-2.5 py-1 rounded-lg font-semibold ${
                          bulkFilter === 'invalid' ? 'bg-[#C2401F] text-white' : 'bg-[#FFE6DF] text-[#C2401F]'
                        }`}
                      >
                        Invalid Only ({bulkRows.filter((r) => !r.valid).length})
                      </button>
                      <button
                        type="button"
                        onClick={handleRemoveInvalidRows}
                        className="px-2.5 py-1 rounded-lg font-semibold text-[#C2401F] hover:underline"
                      >
                        Remove Invalid
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="max-h-64 overflow-y-auto border border-[#D6E5E0] rounded-[14px]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#EEF5F2] text-[#5F7A78] sticky top-0 z-10">
                    <tr>
                      <th className="px-3 py-2">Row</th>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Email</th>
                      {bulkRole === 'HOLDER' && <th className="px-3 py-2">Academic Details</th>}
                      <th className="px-3 py-2">Validation</th>
                      <th className="px-3 py-2">Fix</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6E5E0]">
                    {(bulkFilter === 'invalid' ? bulkRows.filter((r) => !r.valid) : bulkRows)
                      .slice(0, 200)
                      .map((r) => {
                        const isEditing = !r.valid || editingRowNumber === r.rowNumber;
                        const sp = r.payload.studentProfile || {};
                        return (
                          <tr key={r.rowNumber} className={r.valid ? '' : 'bg-[#FFE6DF]/45'}>
                            <td className="px-3 py-2 font-mono align-top">{r.rowNumber}</td>
                            <td className="px-3 py-2 align-top">
                              {isEditing ? (
                                <input
                                  value={r.payload.fullName}
                                  onChange={(e) => handleUpdateBulkRowField(r.rowNumber, 'fullName', e.target.value)}
                                  placeholder="Full Name"
                                  className="pc-input px-2 py-1 text-xs w-36"
                                />
                              ) : (
                                <span className="font-semibold text-[#0D2B2C]">{r.payload.fullName || '—'}</span>
                              )}
                            </td>
                            <td className="px-3 py-2 align-top">
                              {isEditing ? (
                                <input
                                  value={r.payload.email}
                                  onChange={(e) => handleUpdateBulkRowField(r.rowNumber, 'email', e.target.value)}
                                  placeholder="Email"
                                  className="pc-input px-2 py-1 text-xs w-44"
                                />
                              ) : (
                                <span className="text-[#5F7A78]">{r.payload.email || '—'}</span>
                              )}
                            </td>
                            {bulkRole === 'HOLDER' && (
                              <td className="px-3 py-2 align-top">
                                {isEditing ? (
                                  <div className="grid grid-cols-2 gap-1.5 min-w-[260px]">
                                    <input
                                      value={sp.rollNumber || ''}
                                      onChange={(e) =>
                                        handleUpdateBulkRowField(r.rowNumber, 'rollNumber', e.target.value, true)
                                      }
                                      placeholder="Roll No"
                                      className="pc-input px-2 py-1 text-xs"
                                    />
                                    <input
                                      value={sp.registrationNumber || ''}
                                      onChange={(e) =>
                                        handleUpdateBulkRowField(r.rowNumber, 'registrationNumber', e.target.value, true)
                                      }
                                      placeholder="Reg No"
                                      className="pc-input px-2 py-1 text-xs"
                                    />
                                    <input
                                      value={sp.degree || ''}
                                      onChange={(e) =>
                                        handleUpdateBulkRowField(r.rowNumber, 'degree', e.target.value, true)
                                      }
                                      placeholder="Degree"
                                      className="pc-input px-2 py-1 text-xs"
                                    />
                                    <input
                                      value={sp.branch || ''}
                                      onChange={(e) =>
                                        handleUpdateBulkRowField(r.rowNumber, 'branch', e.target.value, true)
                                      }
                                      placeholder="Branch"
                                      className="pc-input px-2 py-1 text-xs"
                                    />
                                    <input
                                      value={sp.academicYear || ''}
                                      onChange={(e) =>
                                        handleUpdateBulkRowField(r.rowNumber, 'academicYear', e.target.value, true)
                                      }
                                      placeholder="Academic Year"
                                      className="pc-input px-2 py-1 text-xs"
                                    />
                                    <div className="flex gap-1">
                                      <input
                                        value={sp.graduationYear ?? ''}
                                        onChange={(e) =>
                                          handleUpdateBulkRowField(r.rowNumber, 'graduationYear', e.target.value, true)
                                        }
                                        placeholder="Grad Yr"
                                        className="pc-input px-2 py-1 text-xs w-1/2"
                                      />
                                      <input
                                        value={sp.cgpa ?? ''}
                                        onChange={(e) =>
                                          handleUpdateBulkRowField(r.rowNumber, 'cgpa', e.target.value, true)
                                        }
                                        placeholder="CGPA"
                                        className="pc-input px-2 py-1 text-xs w-1/2"
                                      />
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-[#5F7A78] font-mono">
                                    {sp.rollNumber} • {sp.branch} • {sp.cgpa}
                                  </span>
                                )}
                              </td>
                            )}
                            <td className="px-3 py-2 align-top">
                              {r.valid ? (
                                <span className="text-[#0B7A60] font-semibold">Ready</span>
                              ) : (
                                <span className="text-[#C2401F]">Fix: {r.errors.join(', ')}</span>
                              )}
                            </td>
                            <td className="px-3 py-2 align-top">
                              {r.valid && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingRowNumber(editingRowNumber === r.rowNumber ? null : r.rowNumber)
                                  }
                                  className="font-semibold text-[#0D3B3D] hover:underline"
                                >
                                  {editingRowNumber === r.rowNumber ? 'Done' : 'Edit'}
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
              {bulkFilter === 'all' && bulkRows.length > 200 && (
                <p className="text-[11px] text-[#5F7A78]">
                  Showing first 200 of {bulkRows.length} rows in preview (all {bulkRows.filter((r) => r.valid).length} valid rows will be imported; switch to Invalid Only to inspect/fix errors).
                </p>
              )}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setBulkOpen(false)}
              className="pc-btn pc-btn-secondary px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={bulkImporting || bulkRows.filter((r) => r.valid).length === 0}
              onClick={handleBulkImport}
              className="pc-btn pc-btn-coral px-5 py-2 text-sm disabled:opacity-60"
            >
              {bulkImporting
                ? 'Importing...'
                : `Import ${bulkRows.filter((r) => r.valid).length || ''} ${
                    bulkRole === 'ISSUER' ? 'Issuers' : 'Holders'
                  }`}
            </button>
          </div>
        </div>
        )}
      </Modal>
    </div>
  );
}
