'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { UserProfile } from '@ilc/shared';

export default function StaffUsersModule() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'staff' | 'admin'>('staff');
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/users');
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load staff users');
      setUsers(data.users || []);
    } catch (err: any) {
      setError(err.message || 'Access denied or failed to load staff users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, display_name: displayName, password, role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create staff user');
      setEmail('');
      setDisplayName('');
      setPassword('');
      loadUsers();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (u: UserProfile) => {
    const nextStatus = u.account_status === 'active' ? 'suspended' : 'active';
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: u.id, account_status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update user');
      loadUsers();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '28px', color: 'var(--deep-ocean)', marginBottom: '4px' }}>
          Staff Users & Permissions
        </h1>
        <p style={{ color: 'var(--muted-text)', fontSize: '14px' }}>
          Administrator-only control for provisioning Administrators and Content & Review Staff.
        </p>
      </div>

      {error && (
        <div className="card" style={{ padding: '16px', marginBottom: '16px', backgroundColor: 'var(--channel-red-light)', color: 'var(--channel-red)' }}>
          {error}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 0.8fr', gap: '24px', alignItems: 'start' }}>
        <div className="data-table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Staff Member</th>
                <th>Role</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4} style={{ textAlign: 'center', padding: '24px' }}>Loading staff accounts...</td></tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <p style={{ fontWeight: 600 }}>{u.display_name}</p>
                      <p style={{ fontSize: '12px', color: 'var(--muted-text)' }}>{u.email}</p>
                    </td>
                    <td>
                      <span className="badge badge-submitted">
                        {u.role === 'admin' || u.role === 'super_admin' ? 'Administrator' : 'Content & Review Staff'}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${u.account_status === 'active' ? 'badge-active' : 'badge-archived'}`}>
                        {u.account_status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleToggleStatus(u)}>
                        {u.account_status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="card" style={{ padding: '20px' }}>
          <h3 style={{ fontSize: '16px', color: 'var(--deep-ocean)', marginBottom: '12px' }}>Provision Staff Account</h3>
          <form onSubmit={handleCreate}>
            <div className="form-group">
              <label className="form-label">Display Name *</label>
              <input type="text" className="input-field" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Staff Email *</label>
              <input type="email" className="input-field" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Temporary Password (min 6 chars) *</label>
              <input type="password" minLength={6} className="input-field" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Role *</label>
              <select className="input-field" value={role} onChange={(e) => setRole(e.target.value as 'staff' | 'admin')}>
                <option value="staff">Content & Review Staff</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={saving}>
              {saving ? 'Creating...' : 'Create Staff Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
