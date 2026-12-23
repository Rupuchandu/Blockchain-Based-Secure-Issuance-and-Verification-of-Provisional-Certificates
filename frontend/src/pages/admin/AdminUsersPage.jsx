import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { DataTable } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';
import { AlertBanner } from '../../components/common/Toast';
import { ConfirmDialog, Modal } from '../../components/common/Modal';
import { PageHeader } from '../../components/common/DashboardPrimitives';
import {
  MAX_BULK_IMPORT_ROWS,
  parseUsersSpreadsheet,
  SAMPLE_HOLDERS_CSV,
  SAMPLE_ISSUERS_CSV,
  validateUserPayload,
} from '../../utils/spreadsheetParser';

const EMPTY_NEW_USER = {
  fullName: '',
  email: '',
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
      setRoles(rRes.data.items || []);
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
        fullName: newUser.fullName,
        email: newUser.email,
        did: newUser.did || null,
        roleName: newUser.roleName,
      };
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
      loadData();
    } catch (err) {
      setError(err.message || 'Failed to create user.');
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
    } finally {
      setSubmitting(false);
    }
  };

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
    } finally {
      setSubmitting(false);
    }
  };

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

  return (
    <div className="space-y-[18px]">
      <PageHeader
        title="Users & Role Management"
        description="Enroll DIDs, assign strict RBAC roles, and control account status."
        actions={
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
              className="pc-btn pc-btn-coral px-5 py-2.5 text-sm"
            >
              + Enroll User
            </button>
          </div>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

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
        </div>

        <DataTable
          loading={loading}
          rows={issuersData.items}
          pagination={{ page: issuersData.page, limit: issuersData.limit, total: issuersData.total }}
          onPageChange={setIssuerPage}
          emptyTitle="No issuers found"
          emptyDescription="Use + Enroll User to enroll an examination cell issuer."
          columns={buildColumns(false)}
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
