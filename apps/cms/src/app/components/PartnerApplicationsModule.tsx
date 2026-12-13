'use client';

import { formatILCDate } from '@ilc/shared';
import React, { useState, useEffect, useCallback } from 'react';
import { PartnerApplication, PartnerApplicationStatus, PartnerApplicationStatusHistory } from '@ilc/shared';

const ALL_STATUSES: PartnerApplicationStatus[] = [
  'Pending',
  'Under Review',
  'Additional Information Requested',
  'Approved',
  'Rejected',
];

export default function PartnerApplicationsModule({ onChanged }: { onChanged?: () => void }) {
  const [applications, setApplications] = useState<PartnerApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [rooms,setRooms]=useState<{id:string;name:string;photo?:string;rate:number;capacity:number;units:number;active:boolean;closed:string[]}[]>([]);
  const [selectedApp, setSelectedApp] = useState<PartnerApplication | null>(null);
  const [history, setHistory] = useState<PartnerApplicationStatusHistory[]>([]);
  const [nextStatus, setNextStatus] = useState<PartnerApplicationStatus>('Pending');
  const [internalNotes, setInternalNotes] = useState('');
  const [merchantPassword, setMerchantPassword] = useState('');
  const [created, setCreated] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await fetch(`/api/partner-applications?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load applications');
      setApplications(data.applications || []);
    } catch (err: any) {
      setError(err.message || 'Unable to load partner applications');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const openDetail = async (app: PartnerApplication) => {
    setCreated(false);
    setRooms([]);
    setSelectedApp(app);
    setNextStatus(app.status);
    setInternalNotes(app.internal_notes || '');
    setMerchantPassword('');
    setHistory([]);
    try {
      const res = await fetch(`/api/partner-applications/${app.id}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setSelectedApp(data.application);
        setRooms(data.rooms || []);
        setHistory(data.history || []);
      }
    } catch {
      // keep summary data
    }
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/partner-applications/${selectedApp.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          internal_notes: internalNotes,
          merchant_password: nextStatus === 'Approved' ? merchantPassword : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update application');
      setSelectedApp(data.application);
      setHistory(data.history || []);
      setCreated(!!data.merchant_account);
      setMerchantPassword('');
      fetchApplications();
      onChanged?.();
    } catch (err: any) {
      alert(err.message || 'Failed to update status');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const params = new URLSearchParams();
    params.set('format', 'csv');
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (search.trim()) params.set('search', search.trim());
    window.open(`/api/partner-applications?${params.toString()}`, '_blank');
  };

  const statusBadgeClass = (s: PartnerApplicationStatus) => {
    switch (s) {
      case 'Approved':
        return 'badge-active';
      case 'Rejected':
        return 'badge-archived';
      case 'Under Review':
        return 'badge-submitted';
      default:
        return 'badge-draft';
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '28px', color: 'var(--deep-ocean)', marginBottom: '4px' }}>Merchant Applications</h1>
          <p style={{ color: 'var(--muted-text)', fontSize: '14px' }}>
            Review businesses, approve access and prepare login emails.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={handleExportCsv}>
          Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="card" style={{ padding: '16px 20px', marginBottom: '20px', display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ flex: 1, minWidth: '220px' }}>
          <input
            type="text"
            className="input-field"
            placeholder="Search by business name, owner, email, or city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input-field"
          style={{ width: 'auto', minWidth: '220px' }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All Statuses</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {error && (
        <div className="card" style={{ padding: '16px', marginBottom: '16px', backgroundColor: 'var(--channel-red-light)', color: 'var(--channel-red)' }}>
          {error}
        </div>
      )}

      <div className="application-cards">
        {loading ? <p>Loading…</p> : !applications.length ? <p>No matching applications.</p> : applications.map(a =>
          <article className="card" key={a.id}>
            <div className="report-row"><span className={`badge ${statusBadgeClass(a.status)}`}>{a.status}</span>
            <time>{formatILCDate(a.created_at)}</time></div>
            <h3>{a.business_name}</h3><p>{a.city_name} · {a.business_category}</p>
            <p>{a.email}</p>
            <button className="btn btn-secondary" onClick={() => openDetail(a)}>{a.status === 'Approved' && !a.merchant_user_id ? 'Set up login' : 'Review'}</button>
          </article>)}
      </div>
      <div className="data-table-container application-table">
        <table className="data-table">
          <thead>
            <tr>
              <th>Business Name</th>
              <th>Category</th>
              <th>Representative</th>
              <th>Location</th>
              <th>Status</th>
              <th>Submitted</th>
              <th style={{ textAlign: 'right' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: 'var(--muted-text)' }}>
                  Loading applications...
                </td>
              </tr>
            ) : applications.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: '36px', color: 'var(--muted-text)' }}>
                  No merchant applications match your filters.
                </td>
              </tr>
            ) : (
              applications.map((app) => (
                <tr key={app.id}>
                  <td>
                    <p style={{ fontWeight: 600, color: 'var(--deep-ocean)' }}>{app.business_name}</p>
                    <p style={{ fontSize: '12px', color: 'var(--muted-text)' }}>{app.email}</p>
                  </td>
                  <td>{app.business_category}</td>
                  <td>
                    <p>{app.owner_representative}</p>
                    <p style={{ fontSize: '11px', color: 'var(--muted-text)' }}>{app.contact_number}</p>
                  </td>
                  <td>
                    <p style={{ fontSize: '13px' }}>{app.city_name || app.city_id}</p>
                    <p style={{ fontSize: '11px', color: 'var(--muted-text)' }}>{app.province_name || app.province_id}</p>
                  </td>
                  <td>
                    <span className={`badge ${statusBadgeClass(app.status)}`}>{app.status}</span>
                  </td>
                  <td style={{ fontSize: '12px', color: 'var(--muted-text)' }}>
                    {formatILCDate(app.created_at)}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => openDetail(app)}>
                      {app.status === 'Approved' && !app.merchant_user_id ? 'Set up login' : 'Review'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Application Detail Modal */}
      {selectedApp && (
        <div className="modal-overlay" onClick={() => setSelectedApp(null)}>
          <div className="modal-content" style={{ maxWidth: '720px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <div>
                <h2 style={{ fontSize: '20px', color: 'var(--deep-ocean)' }}>{selectedApp.business_name}</h2>
                <p style={{ fontSize: '12px', color: 'var(--muted-text)' }}>
                  {selectedApp.business_category} • Ref: {selectedApp.id}
                </p>
              </div>
              <span className={`badge ${statusBadgeClass(selectedApp.status)}`}>{selectedApp.status}</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', padding: '14px', backgroundColor: 'var(--surface-alt)', borderRadius: 'var(--radius-sm)', marginBottom: '16px', fontSize: '13px' }}>
              <div><strong>Representative:</strong> {selectedApp.owner_representative}</div>
              <div><strong>Email:</strong> {selectedApp.email}</div>
              <div><strong>Contact:</strong> {selectedApp.contact_number}</div>
              <div><strong>Location:</strong> {selectedApp.city_name}, {selectedApp.province_name}</div>
              <div style={{ gridColumn: '1 / -1' }}><strong>Address:</strong> {selectedApp.business_address}</div>
              <div style={{ gridColumn: '1 / -1' }}><strong>Description:</strong> {selectedApp.business_description}</div>
              {selectedApp.social_url && <div><strong>Social:</strong> {selectedApp.social_url}</div>}
              {selectedApp.website_url && <div><strong>Website:</strong> {selectedApp.website_url}</div>}
            </div>

            {rooms.length>0 && <section style={{marginBottom:20}}>
              <h3 style={{marginBottom:12}}>Room inventory</h3>
              {rooms.map(r=><div key={r.id} style={{display:'flex',alignItems:'center',gap:12,marginBottom:12}}>
                {r.photo && <img src={r.photo} alt={r.name} referrerPolicy="no-referrer" style={{width:86,height:68,objectFit:'cover',borderRadius:12}}/>}
                <div><strong>{r.name}</strong> · {r.active?'Listed':'Paused'}
                  <p>₱{r.rate.toLocaleString()} / night · {r.units} rooms · Sleeps {r.capacity}</p>
                  {!!r.closed.length && <p>Closed nights · {r.closed.map(d=>formatILCDate(d)).join(', ')}</p>}
                </div>
              </div>)}
            </section>}
            <form onSubmit={handleSaveReview}>
              <div className="form-group">
                <label className="form-label">Update Application Status</label>
                <select
                  className="input-field"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as PartnerApplicationStatus)}
                >
                  {ALL_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Internal Staff Notes (Never visible to public)</label>
                <textarea
                  rows={3}
                  className="input-field"
                  placeholder="Record verification checks, follow-up details, or approval rationale..."
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                />
              </div>

              {nextStatus === 'Approved' && !selectedApp.merchant_user_id && (
                <div className="form-group">
                  <label className="form-label">Temporary merchant password *</label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    className="input-field"
                    placeholder="At least 8 characters"
                    value={merchantPassword}
                    onChange={(e) => setMerchantPassword(e.target.value)}
                  />
                  <p style={{ fontSize: '12px', color: 'var(--muted-text)', marginTop: '5px' }}>
                    Creates a dashboard login for {selectedApp.email}. Save the password securely before continuing. You’ll send the login email manually and share the password separately.
                  </p>
                </div>
              )}

              {selectedApp.merchant_user_id && selectedApp.status === 'Approved' && (
                <div className="email-handoff">
                  <strong>{created ? 'Merchant login created' : 'Merchant login ready'}</strong>
                  <p>{selectedApp.email}</p>
                  <p>Open your email app to review and send the instructions. Share the password separately through a secure channel.</p>
                  <a className="btn btn-secondary" href={`mailto:${encodeURIComponent(selectedApp.email).replace('%40','@')}?subject=${encodeURIComponent('Your Island Living merchant login')}&body=${encodeURIComponent(
                    'Hi ' + selectedApp.owner_representative + ',\n\nYour application for ' + selectedApp.business_name + ' has been approved.\n\nSign in at https://merchant.islandlivingchannel.tv with ' + selectedApp.email + '. We will share your password separately.\n\nIsland Living Channel'
                  )}`}>Draft login email</a>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginBottom: '16px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setSelectedApp(null)}>
                  Close
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : nextStatus === 'Approved' && !selectedApp.merchant_user_id ? (selectedApp.status === 'Approved' ? 'Create login' : 'Approve & create login') : 'Save review'}
                </button>
              </div>
            </form>

            {history.length > 0 && (
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: '14px' }}>
                <p style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--muted-text)', marginBottom: '8px' }}>
                  Status Audit History
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '160px', overflowY: 'auto' }}>
                  {history.map((h) => (
                    <div key={h.id} style={{ fontSize: '12px', padding: '8px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <strong>
                          {h.previous_status ? `${h.previous_status} → ${h.new_status}` : h.new_status}
                        </strong>
                        <span style={{ color: 'var(--muted-text)' }}>
                          {formatILCDate(h.changed_at, true)}
                        </span>
                      </div>
                      <p style={{ color: 'var(--muted-text)' }}>By: {h.changed_by_name || h.changed_by}</p>
                      {h.internal_notes && <p style={{ marginTop: '2px' }}>Note: {h.internal_notes}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
