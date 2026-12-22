import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { DataTable } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';
import { AlertBanner } from '../../components/common/Toast';
import { ConfirmDialog, Modal } from '../../components/common/Modal';
import { PageHeader } from '../../components/common/DashboardPrimitives';

export function AdminUsersPage() {
  const [usersData, setUsersData] = useState({ items: [], total: 0, page: 1, limit: 10 });
  const [roles, setRoles] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [newUser, setNewUser] = useState({
    fullName: '',
    email: '',
    did: '',
    roleName: 'HOLDER',
    rollNumber: '',
    registrationNumber: '',
    degree: 'Bachelor of Technology',
    branch: 'Computer Science & Engineering',
    academicYear: '2022-2026',
    graduationYear: 2026,
    cgpa: '8.50',
  });

  const [roleModal, setRoleModal] = useState(null);
  const [statusModal, setStatusModal] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: '10' });
      if (search.trim()) params.set('search', search.trim());
      if (roleFilter) params.set('role', roleFilter);
      if (statusFilter) params.set('status', statusFilter);

      const [uRes, rRes] = await Promise.all([api.get(`/users?${params}`), api.get('/users/roles')]);
      setUsersData(uRes.data);
      setRoles(rRes.data.items || []);
    } catch (err) {
      setError(err.message || 'Unable to fetch users.');
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
      await api.post('/users', payload);
      setCreateOpen(false);
      setSuccess('Authorized user enrolled successfully.');
      setNewUser({
        fullName: '',
        email: '',
        did: '',
        roleName: 'HOLDER',
        rollNumber: '',
        registrationNumber: '',
        degree: 'Bachelor of Technology',
        branch: 'Computer Science & Engineering',
        academicYear: '2022-2026',
        graduationYear: 2026,
        cgpa: '8.50',
      });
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

  return (
    <div className="space-y-[18px]">
      <PageHeader
        title="Users & Role Management"
        description="Enroll DIDs, assign strict RBAC roles, and control account status."
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="pc-btn pc-btn-coral px-5 py-2.5 text-sm"
          >
            + Enroll User
          </button>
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

      {/* Filters & table */}
      <div className="card-surface overflow-hidden">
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
            <option value="PENDING">PENDING</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="REJECTED">REJECTED</option>
            <option value="INACTIVE">INACTIVE</option>
            <option value="SUSPENDED">SUSPENDED</option>
          </select>
        </div>

        <DataTable
          loading={loading}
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
              render: (u) =>
                u.account_status === 'PENDING' ? (
                  <div className="flex items-center gap-3">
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
                  </div>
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
                ),
            },
          ]}
        />
      </div>

      {/* Create User Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Enroll Authorized User" maxWidth="max-w-xl">
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block mb-1.5">Full Name</label>
              <input
                required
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
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block mb-1.5">Assigned Role</label>
              <select
                value={newUser.roleName}
                onChange={(e) => setNewUser({ ...newUser, roleName: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              >
                <option value="HOLDER">HOLDER (Student)</option>
                <option value="ISSUER">ISSUER (Exam Cell)</option>
                <option value="VERIFIER">VERIFIER (External)</option>
                <option value="ADMIN">ADMIN</option>
              </select>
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
              onClick={() => setCreateOpen(false)}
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
    </div>
  );
}
