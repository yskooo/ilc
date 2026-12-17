'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { VideoCategory, LocationRegion, LocationProvince, LocationCity } from '@ilc/shared';

interface CategoriesLocationsModuleProps {
  videos?:{categories:string[];status:string}[];
  mode: 'categories' | 'locations';
  isAdmin: boolean;
  onChanged?: () => void;
}

export default function CategoriesLocationsModule({
  videos=[], mode,
  isAdmin,
  onChanged,
}: CategoriesLocationsModuleProps) {
  const [categories, setCategories] = useState<VideoCategory[]>([]);
  const [adding,setAdding]=useState(false);
  const [level, setLevel] = useState<'region' | 'province' | 'city'>('city');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState('');
  const [draft, setDraft] = useState('');
  const [regions, setRegions] = useState<LocationRegion[]>([]);
  const [provinces, setProvinces] = useState<LocationProvince[]>([]);
  const [cities, setCities] = useState<LocationCity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const dialog = React.useRef<HTMLDialogElement>(null);
  const [catLabel,setCatLabel] = useState('');
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catOrder, setCatOrder] = useState(1);

  // Location forms
  const [regName, setRegName] = useState('');
  const [provName, setProvName] = useState('');
  const [provRegionId, setProvRegionId] = useState('');
  const [cityName, setCityName] = useState('');
  const [cityProvId, setCityProvId] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cRes, lRes] = await Promise.all([
        fetch('/api/categories?all=true'),
        fetch('/api/locations?all=true'),
      ]);
      const cData = await cRes.json();
      const lData = await lRes.json();
      if (cData.success) setCategories(cData.categories || []);
      if (lData.success) {
        setRegions(lData.regions || []);
        setProvinces(lData.provinces || []);
        setCities(lData.cities || []);
        if (!provRegionId && lData.regions?.[0]) setProvRegionId(lData.regions[0].id);
        if (!cityProvId && lData.provinces?.[0]) setCityProvId(lData.provinces[0].id);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [provRegionId, cityProvId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/categories', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editing || undefined, name: catName, app_label: catLabel, description: catDesc, sort_order: Number(catOrder) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create category');
      dialog.current?.close();
      setEditing('');
      setCatName('');
      setCatDesc('');
      loadData();
      onChanged?.();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleToggleCategoryVisible = async (cat: VideoCategory) => {
    try {
      const res = await fetch('/api/categories', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: cat.id, is_visible: !(cat.is_visible !== false) }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Could not change visibility.');
      await loadData();
      onChanged?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Please try again.');
    }
  };

  const handleCreateLocation = async (type: 'region' | 'province' | 'city', e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload =
        type === 'region'
          ? { type, name: regName }
          : type === 'province'
          ? { type, name: provName, region_id: provRegionId }
          : { type, name: cityName, province_id: cityProvId };

      const res = await fetch('/api/locations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Failed to add ${type}`);

      setAdding(false);setQuery('');
      if (type === 'region') setRegName('');
      if (type === 'province') setProvName('');
      if (type === 'city') setCityName('');
      loadData();
      onChanged?.();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const changeLocation = async (id: string, changes: {name: string} | {is_active: boolean}) => {
    setError('');
    try {
      const res = await fetch('/api/locations', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: level, id, ...changes }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Unable to save location.');
      setEditing('');
      await loadData();
      onChanged?.();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save location.'); }
  };
  const places = level === 'region' ? regions : level === 'province' ? provinces : cities;
  if (mode === 'categories') {
    const openCategory = (cat?: VideoCategory) => {
      setEditing(cat?.id || '');
      setCatName(cat?.name || '');
      setCatLabel(cat?.app_label || '');
      setCatDesc(cat?.description || '');
      setCatOrder(cat?.sort_order ?? Math.max(0,...categories.map(c=>c.sort_order||0))+1);
      dialog.current?.showModal();
    }
    return <div className="gift-admin">
      <header className="report-row">
        <div><h1>Content Categories</h1><p>Only visible categories with published videos appear in Explore.</p></div>
        {isAdmin && <button className="btn btn-primary" onClick={()=>openCategory()}>Add category</button>}
      </header>
      {error && <p role="alert">{error}</p>}
      {loading && <p>Loading categories…</p>}
      <section className="card catalog">
      {categories.map(cat=>{
        const count=videos.filter(v=>v.status==='published'&&v.categories.includes(cat.name)).length;
        return <article className="report-row" key={cat.id}>
        <span className="ordinal">{cat.sort_order}</span>
        <div><strong>{cat.name}</strong>{cat.app_label && cat.app_label!==cat.name && <p>App label · {cat.app_label}</p>}</div>
        <span className="tally">{count} published</span>
        <span className={'badge '+(cat.is_visible!==false && count?'badge-active':'badge-archived')}>{cat.is_visible===false?'Hidden':count?'On Explore':'Empty'}</span>
        {isAdmin && <>
          <button className="btn btn-secondary" onClick={()=>openCategory(cat)}>Edit</button>
          <button className="btn btn-secondary" onClick={()=>handleToggleCategoryVisible(cat)}>{cat.is_visible===false?'Show':'Hide'}</button>
        </>}
      </article>})}</section>
      <dialog ref={dialog} aria-label="Category details">
        <form onSubmit={handleCreateCategory}>
          <h2>{editing?'Edit category':'Add category'}</h2>
          <label>Category name<input className="input-field" required value={catName} onChange={e=>setCatName(e.target.value)}/></label>
          <label>Explore label<input className="input-field" placeholder={catName || 'Use category name'} maxLength={24} value={catLabel} onChange={e=>setCatLabel(e.target.value)}/></label>
          <label>Description<textarea className="input-field" value={catDesc} onChange={e=>setCatDesc(e.target.value)}/></label>
          <label>Display order<input className="input-field" type="number" min="0" required value={catOrder} onChange={e=>setCatOrder(Number(e.target.value))}/></label>
          <button className="btn btn-primary">Save category</button>
          <button type="button" className="btn btn-secondary" onClick={()=>dialog.current?.close()}>Cancel</button>
        </form>
      </dialog>
    </div>;
  }

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '28px', color: 'var(--deep-ocean)', marginBottom: '4px' }}>
          Locations
        </h1>
        <p style={{ color: 'var(--muted-text)', fontSize: '14px' }}>
          Control which regions, provinces and cities appear in Explore and merchant applications.
        </p>
      </div>

      {!isAdmin && (
        <div className="card" style={{ padding: '14px 18px', marginBottom: '18px', backgroundColor: 'var(--sun-tint)', fontSize: '13px' }}>
          Read-only view: Only Administrators can add or deactivate Region, Province, or City records.
        </div>
      )}

      <section className="card place-manager">
        <div className="report-row">
          <div className="levels">{(['region','province','city'] as const).map(type =>
            <button type="button" key={type} aria-pressed={type === level} onClick={() => {setAdding(false);setLevel(type); setQuery(''); setEditing('');}}>
              {type === 'city' ? 'Cities' : type === 'province' ? 'Provinces' : 'Regions'}
            </button>)}</div>
          <input type="search" className="input-field" aria-label="Search locations" value={query} placeholder="Search locations" onChange={e => setQuery(e.target.value)} />
          {isAdmin && <button className="btn btn-primary" aria-expanded={adding} onClick={()=>setAdding(!adding)}>{adding?'Cancel':'+ Add '+level}</button>}
        </div>
      {isAdmin && adding && (
        <div className="place-create">
          <form hidden={level!=='region'} onSubmit={(e) => handleCreateLocation('region', e)}>
            <h3 style={{ fontSize: '15px', marginBottom: '10px', color: 'var(--deep-ocean)' }}>Add Region</h3>
            <div className="form-group">
              <input aria-label="New location name" type="text" className="input-field" placeholder="e.g. Western Visayas" value={regName} onChange={(e) => setRegName(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" style={{ width: '100%' }}>+ Add Region</button>
          </form>

          <form hidden={level!=='province'} onSubmit={(e) => handleCreateLocation('province', e)}>
            <h3 style={{ fontSize: '15px', marginBottom: '10px', color: 'var(--deep-ocean)' }}>Add Province</h3>
            <div className="form-group">
              <select aria-label="Region" className="input-field" value={provRegionId} onChange={(e) => setProvRegionId(e.target.value)} required>
                {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <input aria-label="New location name" type="text" className="input-field" placeholder="e.g. Negros Oriental" value={provName} onChange={(e) => setProvName(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" style={{ width: '100%' }}>+ Add Province</button>
          </form>

          <form hidden={level!=='city'} onSubmit={(e) => handleCreateLocation('city', e)}>
            <h3 style={{ fontSize: '15px', marginBottom: '10px', color: 'var(--deep-ocean)' }}>Add City / Municipality</h3>
            <div className="form-group">
              <select aria-label="Province" className="input-field" value={cityProvId} onChange={(e) => setCityProvId(e.target.value)} required>
                {provinces.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <input aria-label="New location name" type="text" className="input-field" placeholder="e.g. Victorias City" value={cityName} onChange={(e) => setCityName(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" style={{ width: '100%' }}>+ Add City</button>
          </form>
        </div>
      )}

        <p>Deactivating an area hides its locations and tagged videos from Explore. Reactivate it to restore them.</p>
        {!places.some(p=>p.name.toLowerCase().includes(query.trim().toLowerCase())) && <p role="status">No locations found.</p>}
        {places.filter(p => p.name.toLowerCase().includes(query.trim().toLowerCase())).map(place => {
          const province = 'province_id' in place ? provinces.find(p => p.id === place.province_id) : null;
          const region = regions.find(r => r.id === (province?.region_id || ('region_id' in place ? place.region_id : undefined)));
          const hidden = region?.is_active === false || province?.is_active === false;
          return <article key={place.id} className="report-row place-item">
            <div><strong>{place.name}</strong>
              {(province || region) && <p>{[province?.name, region?.name].filter(Boolean).join(' · ')}</p>}
              <span className={`badge ${place.is_active && !hidden ? 'badge-active' : 'badge-archived'}`}>
                {!place.is_active ? 'Inactive' : hidden ? 'Hidden by parent' : 'Active'}
              </span>
            </div>
            {isAdmin && (editing === place.id ?
              <form className="report-row" onSubmit={e => {e.preventDefault(); void changeLocation(place.id, {name: draft});}}>
                <input className="input-field" aria-label="Location name" value={draft} minLength={2} required onChange={e => setDraft(e.target.value)} />
                <button className="btn btn-secondary" type="button" onClick={() => setEditing('')}>Cancel</button>
                <button className="btn btn-primary">Save</button>
              </form> :
              <>
                <button className="btn btn-secondary btn-sm" onClick={() => { setEditing(place.id); setDraft(place.name); }}>Rename</button>
                <button className="btn btn-secondary btn-sm" onClick={() => changeLocation(place.id, {is_active: !place.is_active})}>{place.is_active ? 'Deactivate' : 'Activate'}</button>
              </>)}
          </article>;
        })}
        {!loading && !places.some(p => p.name.toLowerCase().includes(query.trim().toLowerCase())) && <p>No locations found.</p>}
      </section>
    </div>
  );
}
