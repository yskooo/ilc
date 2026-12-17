'use client';

import { formatILCDate } from '@ilc/shared';
import {ZoneEditor,MerchantAccess} from './components/AccessControls';
import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import {
  UserProfile,
  Video,
  VideoCategory,
  NotificationCampaign,
  CampaignLocation,
  Feedback,
  SanitizedMemberProfile,
  AuditEvent,
  LocationRegion,
  LocationProvince,
  LocationCity,
  PartnerApplication,
} from '@ilc/shared';
import AnalyticsInsightsModule from './components/AnalyticsInsightsModule';
import PartnerApplicationsModule from './components/PartnerApplicationsModule';
import CategoriesLocationsModule from './components/CategoriesLocationsModule';
import StaffUsersModule from './components/StaffUsersModule';
import WelcomeGiftsModule from './components/WelcomeGiftsModule';
import MerchantPortalModule from './components/MerchantPortalModule';

export default function CMSDashboard() {
  // --- AUTH STATE ---
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string>('');
  const [authLoading, setAuthLoading] = useState(true);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // --- NAVIGATION ---
  const [activeTab, setActiveTab] = useState<
    | 'dashboard'
    | 'analytics'
    | 'vod'
    | 'categories'
    | 'hierarchy'
    | 'access'
    | 'applications'
    | 'merchants'
    | 'gifts'
    | 'notifications'
    | 'locations'
    | 'feedback'
    | 'members'
    | 'staff'
    | 'settings'
  >('dashboard');

  useEffect(() => {
    if (!user) return;
    const refresh = () => {
      if (activeTab === 'dashboard' || activeTab === 'members') void fetchMembers();
      if (activeTab === 'dashboard' || activeTab === 'vod' || activeTab==='categories') void fetchVideos();
      if (activeTab === 'dashboard') void fetchPartnerApplications();
    };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [user, activeTab]);

  const isAdministrator = user?.role === 'admin' || user?.role === 'super_admin';
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return;
    const closeMenu = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', closeMenu);
    return () => window.removeEventListener('keydown', closeMenu);
  }, [menuOpen]);

  // --- DATA STATES ---
  const sections: [typeof activeTab,string][][] = [
    [['vod','Videos'],['categories','Categories']],
    [['hierarchy','Places'],['locations','Geofences']],
    [['applications','Applications'],['merchants','Insights'],['feedback','Feedback']],
  ];
  if(isAdministrator)sections[2].push(['access','Access']);
  const section=sections.find(items=>items.some(([id])=>id===activeTab));
  const [videos, setVideos] = useState<Video[]>([]);
  const [categories, setCategories] = useState<VideoCategory[]>([]);
  const [regions, setRegions] = useState<LocationRegion[]>([]);
  const [provinces, setProvinces] = useState<LocationProvince[]>([]);
  const [cities, setCities] = useState<LocationCity[]>([]);
  const [partnerApplications, setPartnerApplications] = useState<PartnerApplication[]>([]);
  const [vodFilterStatus, setVodFilterStatus] = useState<string>('all');
  const [vodFilterCategory, setVodFilterCategory] = useState<string>('');
  const [vodSearch, setVodSearch] = useState<string>('');


  const [notifications, setNotifications] = useState<NotificationCampaign[]>([]);
  const [locations, setLocations] = useState<CampaignLocation[]>([]);
  const [feedbackList, setFeedbackList] = useState<Feedback[]>([]);
  const [feedbackFilterStatus, setFeedbackFilterStatus] = useState<string>('all');
  const [members, setMembers] = useState<SanitizedMemberProfile[]>([]);
  const [membersLoaded, setMembersLoaded] = useState(false);
  const [memberSearch, setMemberSearch] = useState<string>('');
  const [settings, setSettings] = useState<Record<string, any>>({});
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);

  // --- MODALS & WORKFLOWS ---
  const [previewVideo, setPreviewVideo] = useState<Video | null>(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadDescription, setUploadDescription] = useState('');
  const [uploadYouTubeUrl, setUploadYouTubeUrl] = useState('');
  const [uploadCategories, setUploadCategories] = useState<string[]>([]);
  const [uploadRegionId, setUploadRegionId] = useState('');
  const [uploadProvinceId, setUploadProvinceId] = useState('');
  const [uploadCityId, setUploadCityId] = useState('');
  const [uploadFeatured, setUploadFeatured] = useState(false);
  const [uploadTags, setUploadTags] = useState('');
  const [uploadStatus, setUploadStatus] = useState<Video['status']>('published');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');


  const [isNewCampaignModalOpen, setIsNewCampaignModalOpen] = useState(false);
  const [campaignTitle, setCampaignTitle] = useState('');
  const [campaignMessage, setCampaignMessage] = useState('');
  const [campaignDeepLink, setCampaignDeepLink] = useState('');
  const [confirmBroadcastCampaign, setConfirmBroadcastCampaign] = useState<NotificationCampaign | null>(null);

  const [isAddLocationModalOpen, setIsAddLocationModalOpen] = useState(false);
  const [locName, setLocName] = useState('');
  const [locLat, setLocLat] = useState('11.9592');
  const [locLng, setLocLng] = useState('121.9272');
  const [locRadius, setLocRadius] = useState(800);

  const [feedbackModalItem, setFeedbackModalItem] = useState<Feedback | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  const [toastError, setToastError] = useState(false);
  const showToast = (msg: string, isError = false) => {
    setToastError(isError);
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 4000);
  };

  // Check auth session on load
  useEffect(() => {
    checkSession();
  }, []);

  const checkSession = async () => {
    try {
      const res = await fetch('/api/auth/session');
      const data = await res.json();
      if (data.authenticated && data.user) {
        if (data.user.role === 'merchant') {
          await fetch('/api/auth/session', { method: 'POST' });
          setLoginError('Merchant accounts use the merchant dashboard at merchant.islandlivingchannel.tv.');
          return;
        }
        setUser(data.user);
        loadAllData();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || 'Login failed');
        return;
      }
      if (data.user.role === 'merchant') {
        await fetch('/api/auth/session', { method: 'POST' });
        setLoginError('Sign in at merchant.islandlivingchannel.tv with your merchant account.');
        return;
      }
      setUser(data.user);
      setToken(data.token);
      showToast(`Welcome back, ${data.user.display_name}!`);
      loadAllData();
    } catch (err: any) {
      setLoginError(err.message || 'Network error');
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/session', { method: 'POST' });
    setUser(null);
    setToken('');
    showToast('Signed out successfully.');
  };

  const loadAllData = async () => {
    fetchVideos();
    fetchHierarchyLocations();
    fetchPartnerApplications();
    fetchNotifications();
    fetchLocations();
    fetchFeedback();
    fetchMembers();
    fetchSettings();
    fetchAudit();
  };

  const fetchHierarchyLocations = async () => {
    try {
      const res = await fetch('/api/locations?all=true');
      const data = await res.json();
      if (data.success) {
        setRegions(data.regions || []);
        setProvinces(data.provinces || []);
        setCities(data.cities || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchPartnerApplications = async () => {
    try {
      const res = await fetch('/api/partner-applications');
      const data = await res.json();
      if (data.success) setPartnerApplications(data.applications || []);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchVideos = async () => {
    try {
      const res = await fetch('/api/videos?status=all');
      const data = await res.json();
      if (data.success) {
        setVideos(data.videos);
        if (data.categories) setCategories(data.categories);
      }
    } catch (e) {
      console.error('Error fetching videos:', e);
    }
  };

  const fetchNotifications = async () => {
    try {
      const res = await fetch('/api/campaigns/notifications');
      const data = await res.json();
      if (data.success) setNotifications(data.campaigns);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchLocations = async () => {
    try {
      const res = await fetch('/api/campaigns/locations');
      const data = await res.json();
      if (data.success) setLocations(data.locations);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchFeedback = async () => {
    try {
      const res = await fetch('/api/feedback');
      const data = await res.json();
      if (data.success) setFeedbackList(data.feedback);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchMembers = async () => {
    try {
      const res = await fetch('/api/members');
      const data = await res.json();
      if (data.success) { setMembers(data.members); setMembersLoaded(true); }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await fetch('/api/settings');
      const data = await res.json();
      if (data.success) setSettings(data.settings);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchAudit = async () => {
    try {
      const res = await fetch('/api/audit');
      const data = await res.json();
      if (data.success) setAuditEvents(data.audit_events);
    } catch (e) {
      console.error(e);
    }
  };

  // --- VOD WORKFLOWS ---
  const handleTogglePublish = async (video: Video) => {
    const nextStatus = video.status === 'published' ? 'unpublished' : 'published';
    try {
      const res = await fetch(`/api/videos/${video.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Could not save changes.');
      showToast(`Video status changed to ${nextStatus}.`);
      fetchVideos();
      fetchAudit();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not save changes. Please try again.', true);
    }
  };

  const handleDeleteVideo = async (id: string) => {
    if (!confirm('Are you sure you want to delete this video?')) return;
    try {
      const res = await fetch(`/api/videos/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error((await res.json()).error || 'Could not save changes.');
      showToast('Video removed.');
      fetchVideos();
      fetchAudit();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not save changes. Please try again.', true);
    }
  };

  const handleVideoUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadTitle.trim()) {
      setUploadError('Title is required');
      return;
    }
    setUploadError('');
    if (!editingVideoId && !uploadFile && !uploadYouTubeUrl.trim()) return setUploadError('Add a YouTube link or a video file.');
    if (!uploadCategories.length) return setUploadError('Choose at least one category.');
    setIsUploading(true);
    setUploadProgress(15);

    try {
      let mediaPath = '';
      let thumbnailPath = 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=1200&auto=format&fit=crop';

      // If user provided a video file, upload directly to /api/upload
      if (uploadFile) {
        setUploadProgress(35);
        const videoFormData = new FormData();
        videoFormData.append('file', uploadFile);
        const upRes = await fetch('/api/upload', {
          method: 'POST',
          body: videoFormData,
        });
        const upData = await upRes.json();
        if (!upRes.ok) throw new Error(upData.error || 'Video upload failed');
        mediaPath = upData.url;
        setUploadProgress(70);
      }

      // If user provided thumbnail
      if (thumbnailFile) {
        const thumbFormData = new FormData();
        thumbFormData.append('file', thumbnailFile);
        const thumbRes = await fetch('/api/upload', {
          method: 'POST',
          body: thumbFormData,
        });
        const thumbData = await thumbRes.json();
        if (thumbRes.ok) {
          thumbnailPath = thumbData.url;
        }
      }

      setUploadProgress(90);

      const tagArray = uploadTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const endpoint = editingVideoId ? `/api/videos/${editingVideoId}` : '/api/videos';
      const method = editingVideoId ? 'PUT' : 'POST';

      const payload: Record<string, any> = {
        title: uploadTitle,
        description: uploadDescription || 'Island Living Channel travel feature.',
        status: uploadStatus,
        is_featured: uploadFeatured,
        categories: uploadCategories,
        tags: tagArray,
        youtube_url: uploadYouTubeUrl.trim() || null,
        region_id: uploadRegionId || null,
        province_id: uploadProvinceId || null,
        city_id: uploadCityId || null,
      };

      if (!editingVideoId || uploadFile) {
        payload.media_path = uploadYouTubeUrl.trim() ? '' : mediaPath;
      }
      if (!editingVideoId || thumbnailFile) {
        payload.thumbnail_path = uploadYouTubeUrl.trim() && !thumbnailFile ? '' : thumbnailPath;
      }

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save video metadata');

      setUploadProgress(100);
      showToast(`Success! Video "${uploadTitle}" saved (${uploadStatus}).`);
      setIsUploadModalOpen(false);
      resetUploadForm();
      fetchVideos();
      fetchAudit();
    } catch (err: any) {
      setUploadError(err.message || 'Upload error');
    } finally {
      setIsUploading(false);
    }
  };

  const resetUploadForm = () => {
    setEditingVideoId(null);
    setUploadFile(null);
    setThumbnailFile(null);
    setUploadTags('');
    setUploadStatus('published');
    setUploadTitle('');
    setUploadCategories([]);
    setUploadDescription('');
    setUploadYouTubeUrl('');
    setUploadFeatured(false);
    setUploadRegionId('');
    setUploadProvinceId('');
    setUploadCityId('');
    setUploadProgress(0);
    setUploadError('');
  };

  const openEditVideoModal = (v: Video) => {
    setEditingVideoId(v.id);
    setUploadTitle(v.title);
    setUploadDescription(v.description);
    setUploadYouTubeUrl(v.youtube_url || (v.youtube_video_id ? `https://www.youtube.com/watch?v=${v.youtube_video_id}` : ''));
    setUploadCategories(v.categories || []);
    setUploadStatus(v.status);
    setUploadFeatured(!!v.is_featured);
    setUploadRegionId(v.region_id || '');
    setUploadProvinceId(v.province_id || '');
    setUploadCityId(v.city_id || '');
    setUploadTags((v.tags || []).join(', '));
    setUploadError('');
    setIsUploadModalOpen(true);
  };

  // --- NOTIFICATIONS BROADCAST WORKFLOW ---
  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaignTitle || !campaignMessage) return;
    try {
      const res = await fetch('/api/campaigns/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: campaignTitle,
          message: campaignMessage,
          deep_link: campaignDeepLink || null,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Could not save changes.');
      showToast('Campaign draft created. Please review and confirm before broadcasting.');
      setIsNewCampaignModalOpen(false);
      setCampaignTitle('');
      setCampaignMessage('');
      setCampaignDeepLink('');
      fetchNotifications();
      fetchAudit();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not save changes. Please try again.', true);
    }
  };

  async function unpublish(id:string) {
    if (!window.confirm('Remove this announcement from the viewer inbox? Alerts already delivered will stay on devices.')) return;
    try {
      const res=await fetch('/api/campaigns/notifications',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'unpublish',campaign_id:id})});
      if (!res.ok) throw Error();
      showToast('Announcement removed from the inbox.');
      fetchNotifications();
      fetchAudit();
    } catch { showToast('Could not unpublish. Refresh and try again.',true); }
  }

  const [publishing,setPublishing]=useState(false);
  const handleBroadcastConfirmation = async (campaign: NotificationCampaign, push=false) => {
    if (publishing) return;
    setPublishing(true);
    try {
      const res = await fetch('/api/campaigns/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: push?'broadcast':'publish',
          campaign_id: campaign.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save changes.');
      showToast(data.summary || 'Announcement published.');
      setConfirmBroadcastCampaign(null);
      fetchNotifications();
      fetchAudit();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not save changes. Please try again.', true);
    } finally {setPublishing(false);}
  };

  // --- LOCATIONS WORKFLOW ---
  const handleCreateLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/campaigns/locations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: locName,
          latitude: parseFloat(locLat),
          longitude: parseFloat(locLng),
          radius_meters: Number(locRadius),
          is_active: true,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Could not save changes.');
      showToast('Campaign location saved.');
      setIsAddLocationModalOpen(false);
      setLocName('');
      fetchLocations();
      fetchAudit();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not save changes. Please try again.', true);
    }
  };

  // --- FEEDBACK REVIEW WORKFLOW ---
  const handleUpdateFeedbackStatus = async (status: 'reviewed' | 'resolved') => {
    if (!feedbackModalItem) return;
    try {
      const res = await fetch(`/api/feedback/${feedbackModalItem.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, admin_notes: adminNotes }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Could not save changes.');
      showToast(`Feedback status updated to ${status}.`);
      setFeedbackModalItem(null);
      setAdminNotes('');
      fetchFeedback();
      fetchAudit();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not save changes. Please try again.', true);
    }
  };

  // --- SETTINGS UPDATE ---
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Could not save changes.');
      showToast('Integration settings updated successfully.');
      fetchSettings();
      fetchAudit();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not save changes. Please try again.', true);
    }
  };

  // --- FILTERED VIDEOS ---
  const filteredVideos = videos.filter((v) => {
    if (vodFilterStatus !== 'all' && v.status !== vodFilterStatus) return false;
    if (vodFilterCategory && !v.categories.includes(vodFilterCategory)) return false;
    if (
      vodSearch &&
      ![v.title, v.description, v.region_name, v.province_name, v.city_name, v.youtube_url, ...(v.tags || [])]
        .some(value => value?.toLowerCase().includes(vodSearch.trim().toLowerCase()))
    )
      return false;
    return true;
  });

  if (authLoading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: 'var(--island-teal)', fontWeight: 600 }}>Loading Island Living CMS...</p>
      </div>
    );
  }

  // --- LOGIN SCREEN ---
  if (!user) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'var(--surface-alt)',
          padding: '1.5rem',
        }}
      >
        <div
          className="card"
          style={{
            maxWidth: '420px',
            width: '100%',
            overflow: 'hidden',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          <div style={{ height: '4px', backgroundColor: 'var(--palm-green)', width: '100%' }} />
          <div style={{ padding: '2.25rem' }}>
            <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
              <Image
                src="/brand/ilc-green.png"
                alt="Island Living Channel Logo"
                width={168}
                height={48}
                style={{ objectFit: 'contain', margin: '0 auto 0.875rem' }}
                priority
              />
              <h1 style={{ fontSize: '1.375rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '0.375rem' }}>
                Editorial & Broadcast Console
              </h1>
              <p style={{ fontSize: '0.8125rem', color: 'var(--muted-text)' }}>
                Sign in to manage VOD releases, arrival gifts, and merchant operations.
              </p>
            </div>

            {loginError && (
              <div
                style={{
                  backgroundColor: 'var(--channel-red-light)',
                  color: 'var(--channel-red)',
                  padding: '0.625rem 0.875rem',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.8125rem',
                  fontWeight: 600,
                  marginBottom: '1rem',
                }}
              >
                {loginError}
              </div>
            )}

            <form onSubmit={handleLogin}>
              <div className="form-group">
                <label className="form-label">Staff Email</label>
                <input
                  type="email"
                  className="input-field"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  type="password"
                  className="input-field"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', padding: '0.75rem', marginTop: '0.5rem' }}
              >
                Sign In to Console
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // --- MAIN AUTHENTICATED CMS DASHBOARD ---
  return (
    <div className="admin-shell" style={{ display: 'flex', minHeight: '100vh', backgroundColor: 'var(--surface-alt)' }}>
      <header className="admin-bar">
        <button type="button" className="btn btn-secondary" aria-label="Toggle admin menu" aria-expanded={menuOpen} aria-controls="admin-nav" onClick={() => setMenuOpen(v => !v)}>
          {menuOpen ? '✕ Close' : '☰ Menu'}
        </button>
        <Image src="/brand/ilc-green.png" alt="Island Living Channel" width={96} height={38} style={{objectFit:'contain'}} />
        <span>Admin</span>
      </header>
      {menuOpen && <button className="admin-scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      {/* SIDEBAR NAVIGATION */}
      <aside id="admin-nav" className={menuOpen ? "open" : ""}
        style={{
          width: '260px',
          backgroundColor: '#ffffff',
          borderRight: '1px solid var(--border)',
          display: 'flex',
          flexDirection: 'column',
          position: 'sticky',
          top: 0,
          height: '100vh',
          zIndex: 10,
          boxShadow: '1px 0 3px rgba(0, 0, 0, 0.02)',
        }}
      >
        <div style={{ height: '3px', backgroundColor: 'var(--palm-green)', width: '100%' }} />

        {/* BRAND HEADER */}
        <div style={{ padding: '1.25rem 1.25rem 1rem', borderBottom: '1px solid var(--border)' }}>
          <Image
            src="/brand/ilc-green.png"
            alt="Island Living Channel"
            width={140}
            height={40}
            style={{ objectFit: 'contain' }}
            priority
          />
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.375rem',
              marginTop: '0.625rem',
              fontSize: '0.625rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              color: 'var(--palm-green)',
              backgroundColor: 'var(--palm-light)',
              padding: '0.2rem 0.5rem',
              borderRadius: '12px',
              letterSpacing: '0.05em',
            }}
          >
            {/* <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--palm-green)' }} /> */}
            Administrator Console
          </div>
        </div>

        {/* NAVIGATION MENU WITH SECTION GROUPS */}
        <nav
          style={{
            flex: 1,
            padding: '1rem 0.75rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem',
            overflowY: 'auto',
          }}
        >
          {([
            {
              section: 'Main',
              items: [
                {
                  id: 'dashboard',
                  label: 'Overview',
                  svg: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
                },
                {
                  id: 'analytics',
                  label: 'Analytics & Insights',
                  svg: 'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z',
                },
                {
                  id: 'vod',
                  label: 'VOD Library',
                  svg: 'M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4h-4z',
                },

                {
                  id: 'hierarchy',
                  label: 'Locations',
                  svg: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z',
                },
              ],
            },
            {
              section: 'Management',
              items: [
                {
                  id: 'applications',
                  label: 'Merchants',
                  svg: 'M20 6h-4V4c0-1.11-.89-2-2-2h-4c-1.11 0-2 .89-2 2v2H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-6 0h-4V4h4v2z',
                },

                {
                  id: 'gifts',
                  label: 'Welcome Gifts',
                  svg: 'M20 6h-2.18c.11-.31.18-.65.18-1 0-1.66-1.34-3-3-3-1.05 0-1.96.54-2.5 1.35l-.5.67-.5-.68C10.96 2.54 10.05 2 9 2 7.34 2 6 3.34 6 5c0 .35.07.69.18 1H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-5-2c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zM9 4c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm11 15H4v-2h16v2zm0-5H4V8h5.08L7 10.83 8.62 12 11 8.76l1-1.36 1 1.36L15.38 12 17 10.83 14.92 8H20v6z',
                },
                {
                  id: 'notifications',
                  label: 'Announcements',
                  svg: 'M18 11v2h4v-2h-4zm-2 6.61c.96.71 2.21 1.65 3.2 2.39.4-.53.8-1.07 1.2-1.6-.99-.74-2.24-1.68-3.2-2.4-.4.54-.8 1.08-1.2 1.61zM20.4 5.6c-.4-.53-.8-1.07-1.2-1.6-.99.74-2.24 1.68-3.2 2.4.4.53.8 1.07 1.2 1.6.96-.72 2.21-1.65 3.2-2.4zM4 9c-1.1 0-2 .9-2 2v2c0 1.1.9 2 2 2h1v4h2v-4h1l5 3V6L8 9H4zm11.5 3c0-1.33-.58-2.53-1.5-3.35v6.69c.92-.81 1.5-2.01 1.5-3.34z',
                },


                {
                  id: 'members',
                  label: 'App Users',
                  svg: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
                },
              ],
            },
            {
              section: 'Settings',
              items: [
                ...(isAdministrator
                  ? [
                    {
                      id: 'staff',
                      label: 'Staff & Permissions',
                      svg: 'M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z',
                    },
                    {
                      id: 'settings',
                      label: 'Integration & Audit',
                      svg: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
                    },
                  ]
                  : []),
              ],
            },
          ]).map((group, groupIdx) => (
            <div key={groupIdx}>
              {group.section && (
                <p
                  style={{
                    fontSize: '0.6875rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    color: 'var(--muted-text)',
                    padding: '0 0.75rem 0.375rem',
                    margin: 0,
                  }}
                >
                  {group.section}
                </p>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.125rem' }}>
                {group.items.map((item) => {
                  const isActive = (section?.[0][0] || activeTab) === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => { setActiveTab(item.id as typeof activeTab); setMenuOpen(false); window.scrollTo(0, 0); }}
                      aria-current={isActive ? 'page' : undefined}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.625rem',
                        padding: '0.5625rem 0.75rem',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '0.875rem',
                        fontWeight: isActive ? 600 : 500,
                        color: isActive ? 'var(--palm-green)' : 'var(--ink)',
                        backgroundColor: isActive ? 'var(--palm-light)' : 'transparent',
                        border: 'none',
                        textAlign: 'left',
                        cursor: 'pointer',
                        position: 'relative',
                        transition: 'all 0.15s ease-in-out',
                      }}
                    >
                      {/* ACTIVE LEFT PILL */}
                      {isActive && (
                        <span
                          style={{
                            position: 'absolute',
                            left: 0,
                            top: '20%',
                            bottom: '20%',
                            width: '3px',
                            borderRadius: '0 2px 2px 0',
                            backgroundColor: 'var(--palm-green)',
                          }}
                        />
                      )}
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        style={{
                          opacity: isActive ? 1 : 0.65,
                          color: isActive ? 'var(--palm-green)' : 'currentColor',
                          flexShrink: 0,
                          transition: 'opacity 0.15s ease',
                        }}
                        aria-hidden="true"
                      >
                        <path d={item.svg} />
                      </svg>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* CURRENT USER & SIGNOUT */}
        <div
          style={{
            padding: '0.875rem 1rem',
            borderTop: '1px solid var(--border)',
            backgroundColor: 'var(--surface-alt)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                position: 'relative',
                width: '34px',
                height: '34px',
                borderRadius: '50%',
                backgroundColor: 'var(--palm-green)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '0.8125rem',
                flexShrink: 0,
              }}
            >
              {user.display_name.charAt(0)}
              <span
                style={{
                  position: 'absolute',
                  bottom: 0,
                  right: 0,
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: '#22c55e',
                  border: '2px solid #ffffff',
                }}
              />
            </div>
            <div style={{ flex: 1, overflow: 'hidden' }}>
              <p
                style={{
                  fontSize: '0.8125rem',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                  overflow: 'hidden',
                  margin: 0,
                }}
              >
                {user.display_name}
              </p>
              <p style={{ fontSize: '0.6875rem', color: 'var(--muted-text)', textTransform: 'capitalize', margin: 0 }}>
                {user.role}
              </p>
            </div>
            <button
              onClick={handleLogout}
              title="Sign Out"
              style={{
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                padding: '0.375rem',
                borderRadius: '6px',
                color: 'var(--muted-text)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main style={{ flex: 1, padding: '32px 40px', overflowY: 'auto' }}>
        {/* TOAST ALERT */}
        {toastMessage && (
          <div role={toastError ? 'alert' : 'status'}
            style={{
              position: 'fixed',
              top: '24px',
              right: '24px',
              maxWidth: 'calc(100vw - 48px)',
              backgroundColor: toastError ? '#962e32' : 'var(--deep-ocean)',
              color: '#ffffff',
              padding: '12px 20px',
              borderRadius: 'var(--radius-sm)',
              boxShadow: 'var(--shadow-lg)',
              zIndex: 2000,
              fontSize: '14px',
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span>{toastError ? '!' : '✓'}</span>
            <span>{toastMessage}</span>
          </div>
        )}

        {section && <nav className="workspace-tabs" aria-label="Section">
          {section.map(([id,title])=><button key={id} aria-pressed={id===activeTab} onClick={()=>setActiveTab(id)}>{title}</button>)}
        </nav>}
        {/* TAB 1: OVERVIEW DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '28px' }}>
              <div>
                <h1 style={{ fontSize: '28px', color: 'var(--deep-ocean)', marginBottom: '4px' }}>Overview</h1>
                <p style={{ color: 'var(--muted-text)', fontSize: '14px' }}>
                  Channel content, merchants and app users.
                </p>
              </div>
              <button
                className="btn btn-coral"
                onClick={() => {
                  setActiveTab('vod');
                  resetUploadForm();
                  setIsUploadModalOpen(true);
                }}
              >
                + Add video
              </button>
            </div>

            {/* KPI STATS CARDS */}
            <div className="overview-stats"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: '16px',
                marginBottom: '32px',
              }}
            >
              {[
                { label: 'Published Videos', val: videos.filter((v) => v.status === 'published').length, color: 'var(--island-teal)' },
                { label: 'Merchant applications', val: partnerApplications.length, color: 'var(--deep-ocean)' },
                { label: 'Pending Applications', val: partnerApplications.filter((a) => a.status === 'Pending' || a.status === 'Under Review').length, color: '#d97706' },
                { label: 'Drafts in Review', val: videos.filter((v) => v.status === 'draft').length, color: 'var(--coral-accent)' },
                { label: 'Approved listings', val: partnerApplications.filter(a => a.status === 'Approved').length, color: '#037564' },
                { label: 'App users', val: membersLoaded ? members.length : '—', color: '#165EA8' },
              ].map((kpi, i) => (
                <div key={i} className="card" style={{ padding: '20px' }}>
                  <p style={{ fontSize: '12px', fontWeight: 600, color: 'var(--muted-text)', textTransform: 'uppercase' }}>
                    {kpi.label}
                  </p>
                  <p style={{ fontSize: '32px', fontWeight: 800, color: kpi.color, marginTop: '8px' }}>{kpi.val}</p>
                </div>
              ))}
            </div>

            {/* RECENT VIDEOS & RECENT FEEDBACK */}
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '24px' }}>
              <div className="card" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h3 style={{ fontSize: '18px', color: 'var(--deep-ocean)' }}>Recent Videos</h3>
                  <button className="btn btn-secondary btn-sm" onClick={() => setActiveTab('vod')}>
                    View All ({videos.length})
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {videos.slice(0, 4).map((v) => (
                    <div
                      key={v.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '12px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div
                          style={{
                            width: '48px',
                            height: '32px',
                            position: 'relative',
                            borderRadius: '4px',
                            overflow: 'hidden',
                            backgroundColor: '#e2e8f0',
                          }}
                        >
                          <Image src={v.thumbnail_path} alt={v.title} fill style={{ objectFit: 'cover' }} unoptimized />
                        </div>
                        <div>
                          <p style={{ fontSize: '14px', fontWeight: 600 }}>{v.title}</p>
                          <p style={{ fontSize: '12px', color: 'var(--muted-text)' }}>
                            {v.categories.join(', ')} • {v.duration_seconds ? `${Math.floor(v.duration_seconds / 60)}m` : 'VOD'}
                          </p>
                        </div>
                      </div>
                      <span className={`badge badge-${v.status}`}>{v.status}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h3 style={{ fontSize: '18px', color: 'var(--deep-ocean)' }}>Recent Merchant Feedback</h3>
                  <button className="btn btn-secondary btn-sm" onClick={() => setActiveTab('feedback')}>
                    Review All
                  </button>
                </div>
                {feedbackList.length === 0 ? (
                  <p style={{ color: 'var(--muted-text)', fontSize: '13px' }}>No feedback submitted yet.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {feedbackList.slice(0, 4).map((f) => (
                      <div
                        key={f.id}
                        style={{
                          padding: '12px',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                          <span style={{ fontWeight: 600, fontSize: '13px' }}>{f.merchant_name}</span>
                          <span style={{ color: '#f59e0b', fontSize: '13px' }}>{'★'.repeat(f.rating)}</span>
                        </div>
                        <p style={{ fontSize: '12px', color: 'var(--ink)' }}>&ldquo;{f.comment}&rdquo;</p>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '11px' }}>
                          <span style={{ color: 'var(--muted-text)' }}>by {f.user_display_name || 'Member'}</span>
                          <span className={`badge badge-${f.status}`}>{f.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 1B: ANALYTICS & INSIGHTS */}
        {activeTab === 'analytics' && <AnalyticsInsightsModule />}

        {/* TAB 1B2: MERCHANT PARTNER PORTAL & ADMIN QR MONITORING */}
        {activeTab === 'merchants' && user && (
          <MerchantPortalModule onApplications={() => setActiveTab('applications')} onUsers={() => setActiveTab('members')} />
        )}

        {/* TAB 1C: CATEGORIES */}
        {activeTab === 'categories' && (
          <CategoriesLocationsModule mode="categories" videos={videos} isAdmin={isAdministrator} onChanged={fetchVideos} />
        )}

        {/* TAB 1D: HIERARCHICAL LOCATIONS */}
        {activeTab === 'hierarchy' && (
          <CategoriesLocationsModule mode="locations" isAdmin={isAdministrator} onChanged={() => { fetchHierarchyLocations(); fetchVideos(); }} />
        )}

        {/* TAB 1E: PARTNER APPLICATIONS */}
        {activeTab==='access' && isAdministrator && <MerchantAccess/>}
        {activeTab === 'applications' && (
          <PartnerApplicationsModule onChanged={fetchPartnerApplications} />
        )}

        {/* TAB 1F: STAFF USERS (ADMIN ONLY) */}
        {activeTab === 'staff' && isAdministrator && <StaffUsersModule />}

        {/* TAB 2: VOD MANAGEMENT */}
        {activeTab === 'vod' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <div>
                <h1 style={{ fontSize: '28px', color: 'var(--deep-ocean)', marginBottom: '4px' }}>Video library</h1>
                <p style={{ color: 'var(--muted-text)', fontSize: '14px' }}>
                  {filteredVideos.length} of {videos.length} videos · Search “Short” for Shorts and “Stream” for broadcasts.
                </p>
              </div>
              <button className="btn btn-primary" onClick={() => {resetUploadForm(); setIsUploadModalOpen(true);}}>
                + Add video
              </button>
            </div>

            {/* FILTERS & SEARCH BAR */}
            <div
              className="card"
              style={{
                padding: '16px 20px',
                marginBottom: '20px',
                display: 'flex',
                gap: '16px',
                alignItems: 'center',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ flex: 1, minWidth: '220px' }}>
                <input
                  type="text"
                  placeholder="Search title, location, tag or link"
                  className="input-field"
                  value={vodSearch}
                  onChange={(e) => setVodSearch(e.target.value)}
                />
              </div>

              <div>
                <select
                  className="input-field"
                  value={vodFilterStatus}
                  onChange={(e) => setVodFilterStatus(e.target.value)}
                  style={{ minWidth: '150px' }}
                >
                  <option value="all">All Statuses</option>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="unpublished">Unpublished</option>
                </select>
              </div>

              <div>
                <select
                  className="input-field"
                  value={vodFilterCategory}
                  onChange={(e) => setVodFilterCategory(e.target.value)}
                  style={{ minWidth: '180px' }}
                >
                  <option value="">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* VIDEOS DATA TABLE */}
            <div className="data-table-container">
              <table className="data-table video-table">
                <thead>
                  <tr>
                    <th style={{ width: '80px' }}>Preview</th>
                    <th>Title & Description</th>
                    <th>Category</th>
                    <th>Duration</th>
                    <th>Status</th>
                    <th>Published At</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVideos.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: '36px', color: 'var(--muted-text)' }}>
                        No videos matching current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredVideos.map((video) => (
                      <tr key={video.id}>
                        <td>
                          <div
                            onClick={() => setPreviewVideo(video)}
                            style={{
                              width: '72px',
                              height: '48px',
                              position: 'relative',
                              borderRadius: '4px',
                              overflow: 'hidden',
                              backgroundColor: '#e2e8f0',
                              cursor: 'pointer',
                            }}
                          >
                            <Image
                              src={video.thumbnail_path}
                              alt={video.title}
                              fill
                              style={{ objectFit: 'cover' }}
                              unoptimized
                            />
                            <div
                              style={{
                                position: 'absolute',
                                inset: 0,
                                background: 'rgba(0,0,0,0.3)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#fff',
                                fontSize: '14px',
                              }}
                            >
                              ▶
                            </div>
                          </div>
                        </td>
                        <td>
                          <p style={{ fontWeight: 600, color: 'var(--deep-ocean)', marginBottom: '2px' }}>{video.title}</p>
                          <p
                            style={{
                              fontSize: '12px',
                              color: 'var(--muted-text)',
                              maxWidth: '350px',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {video.description}
                          </p>
                        </td>
                        <td>
                          <span style={{ fontSize: '13px', color: 'var(--ink)' }}>{[video.categories.join(', '), video.city_name].filter(Boolean).join(' · ')}</span>
                        </td>
                        <td>{video.duration_seconds ? `${Math.floor(video.duration_seconds / 60)} min` : 'VOD'}</td>
                        <td>
                          <span className={`badge badge-${video.status}`}>{video.status}</span>
                        </td>
                        <td>
                          <span style={{ fontSize: '12px', color: 'var(--muted-text)' }}>
                            {video.published_at ? formatILCDate(video.published_at) : 'Unpublished'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '8px' }}>
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => openEditVideoModal(video)}
                              title="Edit video metadata"
                            >
                              Edit
                            </button>
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleTogglePublish(video)}
                              title="Toggle mobile publish visibility"
                            >
                              {video.status === 'published' ? 'Unpublish' : 'Publish'}
                            </button>
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => setPreviewVideo(video)}
                              title="Play Video"
                            >
                              Play
                            </button>
                            <button
                              className="btn btn-outline-danger btn-sm"
                              onClick={() => handleDeleteVideo(video.id)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'gifts' && <WelcomeGiftsModule onChanged={fetchAudit} />}

        {/* TAB 4: NOTIFICATIONS & BROADCASTS */}
        {activeTab === 'notifications' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <div>
                <h1 style={{ fontSize: '28px', color: 'var(--deep-ocean)', marginBottom: '4px' }}>
                  Island Announcements & Notifications
                </h1>
                <p style={{ color: 'var(--muted-text)', fontSize: '14px' }}>
                  Publish to the viewer inbox and notify subscribed mobile devices.
                </p>
              </div>
              <button className="btn btn-primary" onClick={() => setIsNewCampaignModalOpen(true)}>
                + Draft Announcement
              </button>
            </div>

            <div className="data-table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Title & Message</th>
                    <th>Deep Link</th>
                    <th>Audience</th>
                    <th>Status</th>
                    <th>Submission result</th>
                    <th>Created</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {notifications.map((n) => (
                    <tr key={n.id}>
                      <td>
                        <p style={{ fontWeight: 600, color: 'var(--deep-ocean)' }}>{n.title}</p>
                        <p style={{ fontSize: '13px', color: 'var(--muted-text)' }}>{n.message}</p>
                      </td>
                      <td>
                        <code>{n.deep_link || 'None'}</code>
                      </td>
                      <td style={{ textTransform: 'capitalize' }}>{n.target_audience || 'All'}</td>
                      <td>
                        <span className={`badge badge-${n.status}`}>{n.status==='cancelled'?'Unpublished':n.status==='submitted'?'Published':n.status}</span>
                      </td>
                      <td>
                        <span style={{ fontSize: '12px', color: 'var(--muted-text)' }}>
                          {n.status==='cancelled'?'Removed from inbox':n.provider_message_id || 'Not published'}
                        </span>
                      </td>
                      <td>{formatILCDate(n.created_at)}</td>
                      <td style={{ textAlign: 'right' }}>
                        {n.status === 'draft' || n.status === 'cancelled' ? (
                          <button
                            className="btn btn-coral btn-sm"
                            onClick={() => setConfirmBroadcastCampaign(n)}
                          >
                            Publish
                          </button>
                        ) : (
                          n.status==='submitted' ? <button className="btn btn-secondary" onClick={()=>unpublish(n.id)}>Unpublish</button> : <span>Hidden</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 5: CAMPAIGN LOCATIONS (GEOFENCES) */}
        {activeTab === 'locations' && (
          <div className="zones">
            <div className="report-row">
              <div>
                <h1 style={{ fontSize: '28px', color: 'var(--deep-ocean)', marginBottom: '4px' }}>
                  Geofences
                </h1>
                <p style={{ color: 'var(--muted-text)', fontSize: '14px' }}>
                  Manage arrival messages and rewards. Checking your position here sends no alerts.
                </p>
              </div>
              <button className="btn btn-primary" onClick={() => setIsAddLocationModalOpen(true)}>
                + Add zone
              </button>
            </div>
            <ZoneCheck locations={locations} refresh={fetchLocations} />
          </div>
        )}

        {/* TAB 6: MERCHANT FEEDBACK */}
        {activeTab === 'feedback' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <div>
                <h1 style={{ fontSize: '28px', color: 'var(--deep-ocean)', marginBottom: '4px' }}>
                  Merchant feedback
                </h1>
                <p style={{ color: 'var(--muted-text)', fontSize: '14px' }}>
                  Review member ratings and verified comments for local merchants.
                </p>
              </div>
              <div>
                <select
                  className="input-field"
                  value={feedbackFilterStatus}
                  onChange={(e) => setFeedbackFilterStatus(e.target.value)}
                  style={{ minWidth: '160px' }}
                >
                  <option value="all">All Feedback</option>
                  <option value="new">New / Unreviewed</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            </div>

            <div className="data-table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Merchant</th>
                    <th>Rating</th>
                    <th>Customer Comment</th>
                    <th>Member Name</th>
                    <th>Status</th>
                    <th>Submitted</th>
                    <th style={{ textAlign: 'right' }}>Review Action</th>
                  </tr>
                </thead>
                <tbody>
                  {feedbackList
                    .filter((f) => feedbackFilterStatus === 'all' || f.status === feedbackFilterStatus)
                    .map((item) => (
                      <tr key={item.id}>
                        <td>
                          <p style={{ fontWeight: 600 }}>{item.merchant_name}</p>
                        </td>
                        <td>
                          <span style={{ color: '#f59e0b', fontSize: '14px' }}>{'★'.repeat(item.rating)}</span>
                        </td>
                        <td>
                          <p style={{ fontSize: '13px', maxWidth: '320px' }}>&ldquo;{item.comment}&rdquo;</p>
                          {item.admin_notes && (
                            <p style={{ fontSize: '11px', color: 'var(--island-teal)', marginTop: '4px' }}>
                              <strong>Note:</strong> {item.admin_notes}
                            </p>
                          )}
                        </td>
                        <td>{item.user_display_name || 'Member'}</td>
                        <td>
                          <span className={`badge badge-${item.status}`}>{item.status}</span>
                        </td>
                        <td>{formatILCDate(item.created_at)}</td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setFeedbackModalItem(item);
                              setAdminNotes(item.admin_notes || '');
                            }}
                          >
                            Review...
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 7: MEMBER DIRECTORY (PRIVACY-PRESERVING) */}
        {activeTab === 'members' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <div>
                <h1 style={{ fontSize: '28px', color: 'var(--deep-ocean)', marginBottom: '4px' }}>
                  App users
                </h1>
                <p style={{ color: 'var(--muted-text)', fontSize: '14px' }}>
                  Search registered viewers by name or membership code.
                </p>
              </div>
              <div style={{ minWidth: '280px' }}>
                <input
                  type="text"
                  placeholder="Search by name or ILC code..."
                  className="input-field"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="data-table-container">
              <table className="data-table user-table">
                <thead>
                  <tr>
                    <th>Display Name</th>
                    <th>Public Membership Identifier</th>
                    <th>Account Status</th>
                    <th>Member Since</th>
                  </tr>
                </thead>
                <tbody>
                  {members
                    .filter(
                      (m) =>
                        !memberSearch ||
                        m.display_name.toLowerCase().includes(memberSearch.toLowerCase()) ||
                        m.membership_code.toLowerCase().includes(memberSearch.toLowerCase())
                    )
                    .map((m) => (
                      <tr key={m.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div
                              style={{
                                width: '28px',
                                height: '28px',
                                borderRadius: '50%',
                                backgroundColor: '#e2e8f0',
                                color: 'var(--deep-ocean)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '12px',
                                fontWeight: 600,
                              }}
                            >
                              {m.display_name.charAt(0)}
                            </div>
                            <span style={{ fontWeight: 600 }}>{m.display_name}</span>
                          </div>
                        </td>
                        <td>
                          <code style={{ fontSize: '14px', fontWeight: 700, color: 'var(--island-teal)' }}>
                            {m.membership_code}
                          </code>
                        </td>
                        <td>
                          <span className={m.status === 'active' ? 'badge badge-active' : 'badge badge-draft'}>{m.status}</span>
                        </td>
                        <td>Joined {formatILCDate(m.created_at)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 8: SETTINGS & AUDIT TRAIL */}
        {activeTab === 'settings' && (
          <div>
            <div style={{ marginBottom: '24px' }}>
              <h1 style={{ fontSize: '28px', color: 'var(--deep-ocean)', marginBottom: '4px' }}>
                Platform Settings & Audit Trail
              </h1>
              <p style={{ color: 'var(--muted-text)', fontSize: '14px' }}>
                Configure integrations (YouTube, Otamigo) and review administrative actions.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              {/* LIVE TV & FESTIVAL BROADCAST CONTROL CARD */}
              <div className="card" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                  <div>
                    <h3 style={{ fontSize: '18px', color: 'var(--deep-ocean)', marginBottom: '2px' }}>
                      Live TV Broadcast Control
                    </h3>
                    <p style={{ color: 'var(--muted-text)', fontSize: '12px' }}>
                      Controls stream status, host LGU, and banner on mobile app.
                    </p>
                  </div>
                  <span
                    style={{
                      padding: '4px 10px',
                      borderRadius: '6px',
                      fontSize: '11px',
                      fontWeight: 700,
                      letterSpacing: '0.5px',
                      backgroundColor: settings.is_live ? '#DCFCE7' : '#F1F5F9',
                      color: settings.is_live ? '#166534' : '#64748B',
                      border: `1px solid ${settings.is_live ? '#86EFAC' : '#CBD5E1'}`,
                    }}
                  >
                    {settings.is_live ? '● ON AIR (LIVE)' : '○ OFF-AIR (CALENDAR)'}
                  </span>
                </div>

                <form onSubmit={handleSaveSettings}>
                  {/* LIVE TOGGLE */}
                  <div className="form-group" style={{ marginBottom: '14px' }}>
                    <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={!!settings.is_live}
                        onChange={(e) => setSettings({ ...settings, is_live: e.target.checked })}
                        style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                      />
                      <span style={{ fontWeight: 600 }}>Enable Active Live Broadcast (Switches mobile to Live Mode)</span>
                    </label>
                  </div>

                  {/* SHOW BANNER TOGGLE */}
                  <div className="form-group" style={{ marginBottom: '14px' }}>
                    <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={settings.show_live_banner !== false}
                        onChange={(e) => setSettings({ ...settings, show_live_banner: e.target.checked })}
                        style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                      />
                      <span style={{ fontWeight: 600 }}>Show Live Takeover Banner on Mobile Home Screen</span>
                    </label>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Live Broadcast Headline</label>
                    <input
                      type="text"
                      className="input-field"
                      value={settings.live_broadcast_title || ''}
                      placeholder="e.g. MassKara 2026: Arena Street Dance Grand Finals"
                      onChange={(e) => setSettings({ ...settings, live_broadcast_title: e.target.value })}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div className="form-group">
                      <label className="form-label">Host City / LGU</label>
                      <input
                        type="text"
                        className="input-field"
                        value={settings.live_host_lgu || ''}
                        placeholder="e.g. City Government of Bacolod"
                        onChange={(e) => setSettings({ ...settings, live_host_lgu: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Active Viewer Count</label>
                      <input
                        type="text"
                        className="input-field"
                        value={settings.live_viewer_count || ''}
                        placeholder="e.g. 3,420"
                        onChange={(e) => setSettings({ ...settings, live_viewer_count: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Stream Video ID or HLS URL</label>
                    <input
                      type="text"
                      className="input-field"
                      value={settings.live_stream_video_id || settings.youtube_live_stream_id || ''}
                      placeholder="YouTube Video ID or custom HLS URL"
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          live_stream_video_id: e.target.value,
                          youtube_live_stream_id: e.target.value,
                        })
                      }
                    />
                    <small style={{ color: 'var(--muted-text)', fontSize: '12px' }}>
                      Controls the sovereign player stream on mobile.
                    </small>
                  </div>

                  <hr style={{ margin: '16px 0', border: 'none', borderTop: '1px solid var(--border-color)' }} />

                  <h4 style={{ fontSize: '14px', color: 'var(--deep-ocean)', marginBottom: '10px' }}>
                    Pre-Event Countdown & Next Festival
                  </h4>

                  <div className="form-group">
                    <label className="form-label">Next Festival Title</label>
                    <input
                      type="text"
                      className="input-field"
                      value={settings.next_festival_title || ''}
                      placeholder="e.g. MassKara Festival 2026: Arena Dance Grand Finals"
                      onChange={(e) => setSettings({ ...settings, next_festival_title: e.target.value })}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div className="form-group">
                      <label className="form-label">Festival Date</label>
                      <input
                        type="text"
                        className="input-field"
                        value={settings.next_festival_date || ''}
                        placeholder="e.g. October 26, 2026"
                        onChange={(e) => setSettings({ ...settings, next_festival_date: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Host Location</label>
                      <input
                        type="text"
                        className="input-field"
                        value={settings.next_festival_location || ''}
                        placeholder="e.g. Bacolod City, Negros Occidental"
                        onChange={(e) => setSettings({ ...settings, next_festival_location: e.target.value })}
                      />
                    </div>
                  </div>

                  <button type="submit" className="btn btn-primary" style={{ marginTop: '8px', width: '100%' }}>
                    Save Live TV Broadcast Settings
                  </button>
                </form>
              </div>

              {/* SETTINGS CARD */}
              <div className="card" style={{ padding: '24px' }}>
                <h3 style={{ fontSize: '18px', color: 'var(--deep-ocean)', marginBottom: '16px' }}>
                  Integration Configuration
                </h3>
                <form onSubmit={handleSaveSettings}>
                  <div className="form-group">
                    <label className="form-label">YouTube Live Stream ID</label>
                    <input
                      type="text"
                      className="input-field"
                      value={settings.youtube_live_stream_id || ''}
                      onChange={(e) => setSettings({ ...settings, youtube_live_stream_id: e.target.value })}
                    />
                    <small style={{ color: 'var(--muted-text)', fontSize: '12px' }}>
                      Configures the stream player for Live TV tab on mobile.
                    </small>
                  </div>

                  <div className="form-group">
                    <label className="form-label">YouTube Fallback Channel URL</label>
                    <input
                      type="text"
                      className="input-field"
                      value={settings.youtube_channel_url || ''}
                      onChange={(e) => setSettings({ ...settings, youtube_channel_url: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Otamigo Travel Booking Base URL</label>
                    <input
                      type="text"
                      className="input-field"
                      value={settings.otamigo_booking_base_url || ''}
                      onChange={(e) => setSettings({ ...settings, otamigo_booking_base_url: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Otamigo Affiliate Identifier</label>
                    <input
                      type="text"
                      className="input-field"
                      value={settings.otamigo_affiliate_id || ''}
                      onChange={(e) => setSettings({ ...settings, otamigo_affiliate_id: e.target.value })}
                    />
                    <small style={{ color: 'var(--muted-text)', fontSize: '12px' }}>
                      Appended as ?aff= identifier for referral tracking.
                    </small>
                  </div>

                  <button type="submit" className="btn btn-primary" style={{ marginTop: '8px' }}>
                    Save Configuration
                  </button>
                </form>
              </div>

              {/* AUDIT LOG CARD */}
              <div className="card" style={{ padding: '24px' }}>
                <h3 style={{ fontSize: '18px', color: 'var(--deep-ocean)', marginBottom: '16px' }}>
                  Administrative Audit Trail
                </h3>
                <div style={{ maxHeight: '420px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {auditEvents.map((evt) => (
                    <div
                      key={evt.id}
                      style={{
                        padding: '10px',
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '12px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                        <strong style={{ color: 'var(--island-teal)' }}>{evt.action}</strong>
                        <span style={{ color: 'var(--muted-text)' }}>
                          {formatILCDate(evt.created_at, true)}
                        </span>
                      </div>
                      <p style={{ color: 'var(--muted-text)' }}>
                        by <code>{evt.actor_email}</code> on {evt.entity_type} ({evt.entity_id})
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* --- MODAL 1: VIDEO UPLOAD / EDIT WORKFLOW --- */}
        {isUploadModalOpen && (
          <div className="modal-overlay" onClick={() => !isUploading && setIsUploadModalOpen(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2 style={{ fontSize: '20px', color: 'var(--deep-ocean)', marginBottom: '4px' }}>
                {editingVideoId ? 'Edit Video Metadata' : 'Upload or Link YouTube Video'}
              </h2>
              <p style={{ fontSize: '13px', color: 'var(--muted-text)', marginBottom: '20px' }}>
                Publish YouTube features or MP4 videos to the Island Living Explore feed.
              </p>

              {uploadError && (
                <div
                  style={{
                    backgroundColor: '#fee2e2',
                    color: '#b91c1c',
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '13px',
                    marginBottom: '16px',
                  }}
                >
                  {uploadError}
                </div>
              )}

              <form onSubmit={handleVideoUploadSubmit}>
                <div className="form-group">
                  <label className="form-label">YouTube URL or Video ID (Recommended for Dec MVP)</label>
                  <input
                    type="text"
                    placeholder="e.g. https://www.youtube.com/watch?v=P-iu1vverWQ or P-iu1vverWQ"
                    className="input-field"
                    value={uploadYouTubeUrl}
                    onChange={(e) => setUploadYouTubeUrl(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Or Upload MP4 File (Optional)</label>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="input-field"
                    onChange={(e) => setUploadFile(e.target.files ? e.target.files[0] : null)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Video Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Bacolod MassKara Street Dance & Culinary Trail"
                    className="input-field"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Description *</label>
                  <textarea
                    rows={3}
                    placeholder="Provide editorial overview..."
                    className="input-field"
                    value={uploadDescription}
                    onChange={(e) => setUploadDescription(e.target.value)}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="form-group">
                    <label className="form-label">Categories</label>
                    <div className="topic-picker">{categories.map(c => (
                      <label key={c.id}><input type="checkbox" checked={uploadCategories.includes(c.name)}
                        onChange={e => setUploadCategories(e.target.checked ? [...uploadCategories, c.name] : uploadCategories.filter(n => n !== c.name))} />
                        {c.name}{!c.is_visible ? ' (hidden)' : ''}
                      </label>
                    ))}</div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Publication Status</label>
                    <select
                      className="input-field"
                      value={uploadStatus}
                      onChange={(e) => setUploadStatus(e.target.value as any)}
                    >
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                      {editingVideoId && <option value="unpublished">Unpublished</option>}
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Region</label>
                    <select
                      className="input-field"
                      value={uploadRegionId}
                      onChange={(e) => {
                        setUploadRegionId(e.target.value);
                        setUploadProvinceId('');
                        setUploadCityId('');
                      }}
                    >
                      <option value="">Any Region</option>
                      {regions.map((r) => (
                        <option key={r.id} value={r.id}>{r.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Province</label>
                    <select
                      className="input-field"
                      value={uploadProvinceId}
                      onChange={(e) => {
                        const province = provinces.find(p => p.id === e.target.value);
                        if (province) setUploadRegionId(province.region_id);
                        setUploadProvinceId(e.target.value);
                        setUploadCityId('');
                      }}
                    >
                      <option value="">Any Province</option>
                      {provinces
                        .filter((p) => !uploadRegionId || p.region_id === uploadRegionId)
                        .map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">City</label>
                    <select
                      className="input-field"
                      value={uploadCityId}
                      onChange={(e) => {
                        const city = cities.find(c => c.id === e.target.value);
                        if (city) {
                          setUploadRegionId(city.region_id);
                          setUploadProvinceId(city.province_id);
                        }
                        setUploadCityId(e.target.value);
                      }}
                    >
                      <option value="">Any City</option>
                      {cities
                        .filter(c => (!uploadRegionId || c.region_id === uploadRegionId) && (!uploadProvinceId || c.province_id === uploadProvinceId))
                        .map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                    </select>
                  </div>
                </div>

                <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    id="featured-video-toggle"
                    type="checkbox"
                    checked={uploadFeatured}
                    onChange={(e) => setUploadFeatured(e.target.checked)}
                    style={{ width: '16px', height: '16px' }}
                  />
                  <label htmlFor="featured-video-toggle" className="form-label" style={{ margin: 0, cursor: 'pointer' }}>
                    Feature this video at the top of Explore
                  </label>
                </div>

                <div className="form-group">
                  <label className="form-label">Tags (comma-separated)</label>
                  <input
                    type="text"
                    placeholder="Bacolod, Negros Occidental, Food"
                    className="input-field"
                    value={uploadTags}
                    onChange={(e) => setUploadTags(e.target.value)}
                  />
                </div>

                {isUploading && (
                  <div style={{ margin: '16px 0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                      <span>Saving & Processing...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div style={{ height: '8px', backgroundColor: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${uploadProgress}%`,
                          backgroundColor: 'var(--island-teal)',
                          transition: 'width 0.2s',
                        }}
                      />
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setIsUploadModalOpen(false);
                      resetUploadForm();
                    }}
                    disabled={isUploading}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={isUploading}>
                    {isUploading ? 'Saving...' : editingVideoId ? 'Save Changes' : 'Save Video'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* --- MODAL 2: VIDEO PREVIEW PLAYER --- */}
        {previewVideo && (
          <div className="modal-overlay" onClick={() => setPreviewVideo(null)}>
            <div className="modal-content" style={{ maxWidth: '800px' }} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '18px', color: 'var(--deep-ocean)' }}>{previewVideo.title}</h3>
                <button
                  onClick={() => setPreviewVideo(null)}
                  style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer' }}
                >
                  ✕
                </button>
              </div>

              <div style={{ backgroundColor: '#000', borderRadius: 'var(--radius-md)', overflow: 'hidden', marginBottom: '16px' }}>
                <video
                  src={previewVideo.media_path}
                  controls
                  autoPlay
                  style={{ width: '100%', maxHeight: '420px', display: 'block' }}
                >
                  Your browser does not support HTML5 video.
                </video>
              </div>

              <p style={{ fontSize: '14px', color: 'var(--ink)', marginBottom: '8px' }}>{previewVideo.description}</p>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <span className={`badge badge-${previewVideo.status}`}>{previewVideo.status}</span>
                {previewVideo.categories.map((c, i) => (
                  <span key={i} className="badge" style={{ backgroundColor: '#e2e8f0' }}>
                    {c}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* --- MODAL 4: NOTIFICATION BROADCAST CONFIRMATION --- */}
        {confirmBroadcastCampaign && (
          <div className="modal-overlay" onClick={() => setConfirmBroadcastCampaign(null)}>
            <div className="modal-content" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
              <h2 style={{ fontSize: '18px', color: 'var(--deep-ocean)', marginBottom: '8px' }}>
                Publish announcement
              </h2>
              <div
                style={{
                  backgroundColor: '#fef3c7',
                  border: '1px solid #fde68a',
                  padding: '12px',
                  borderRadius: 'var(--radius-sm)',
                  marginBottom: '16px',
                  fontSize: '13px',
                }}
              >
                Both options publish to the viewer inbox. Choose “Publish & notify” to also send a new push alert to subscribed devices.
              </div>

              <div style={{ marginBottom: '16px' }}>
                <p style={{ fontWeight: 700, fontSize: '14px' }}>{confirmBroadcastCampaign.title}</p>
                <p style={{ fontSize: '13px', color: 'var(--ink)', marginTop: '4px' }}>
                  {confirmBroadcastCampaign.message}
                </p>
              </div>

              <div style={{ display: 'flex', flexWrap:'wrap', justifyContent: 'flex-end', gap: '12px' }}>
                <button disabled={publishing} className="btn btn-secondary" onClick={() => setConfirmBroadcastCampaign(null)}>
                  Cancel
                </button>
                <button disabled={publishing} className="btn btn-primary" onClick={() => handleBroadcastConfirmation(confirmBroadcastCampaign)}>Publish to inbox</button>
                <button disabled={publishing} className="btn btn-secondary" onClick={() => handleBroadcastConfirmation(confirmBroadcastCampaign,true)}>Publish & notify</button>
              </div>
            </div>
          </div>
        )}

        {/* --- MODAL 5: NEW ANNOUNCEMENT FORM --- */}
        {isNewCampaignModalOpen && (
          <div className="modal-overlay" onClick={() => setIsNewCampaignModalOpen(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2 style={{ fontSize: '20px', color: 'var(--deep-ocean)', marginBottom: '4px' }}>Draft Announcement</h2>
              <p style={{ fontSize: '13px', color: 'var(--muted-text)', marginBottom: '20px' }}>
                Compose push notification message for travel updates and event alerts.
              </p>

              <form onSubmit={handleCreateCampaign}>
                <div className="form-group">
                  <label className="form-label">Notification Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Boracay Sunset Music Series Tonight"
                    className="input-field"
                    value={campaignTitle}
                    onChange={(e) => setCampaignTitle(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Notification Body *</label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Join us live at Station 2 for sunset acoustics starting at 5 PM."
                    className="input-field"
                    value={campaignMessage}
                    onChange={(e) => setCampaignMessage(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Mobile Deep Link (Optional)</label>
                  <input
                    type="text"
                    placeholder="ilc://vod/siargao-sunrise-cloud-9-and-beyond"
                    className="input-field"
                    value={campaignDeepLink}
                    onChange={(e) => setCampaignDeepLink(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setIsNewCampaignModalOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Save Draft
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* --- MODAL 6: ADD LOCATION GEOFENCE --- */}
        {isAddLocationModalOpen && (
          <div className="modal-overlay" onClick={() => setIsAddLocationModalOpen(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2 style={{ fontSize: '20px', color: 'var(--deep-ocean)', marginBottom: '4px' }}>Add Island Transit Hub</h2>
              <p style={{ fontSize: '13px', color: 'var(--muted-text)', marginBottom: '20px' }}>
                Set up location radius for mobile geofence monitoring.
              </p>

              <form onSubmit={handleCreateLocation}>
                <div className="form-group">
                  <label className="form-label">Location / Hub Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Panglao International Airport Hub"
                    className="input-field"
                    value={locName}
                    onChange={(e) => setLocName(e.target.value)}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="form-group">
                    <label className="form-label">Latitude *</label>
                    <input
                      type="number"
                      step="0.0001"
                      required
                      className="input-field"
                      value={locLat}
                      onChange={(e) => setLocLat(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Longitude *</label>
                    <input
                      type="number"
                      step="0.0001"
                      required
                      className="input-field"
                      value={locLng}
                      onChange={(e) => setLocLng(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Radius (Meters) *</label>
                  <input
                    type="number"
                    min={50}
                    max={10000}
                    required
                    className="input-field"
                    value={locRadius}
                    onChange={(e) => setLocRadius(Number(e.target.value))}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setIsAddLocationModalOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Save Location
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* --- MODAL 7: FEEDBACK REVIEW --- */}
        {feedbackModalItem && (
          <div className="modal-overlay" onClick={() => setFeedbackModalItem(null)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2 style={{ fontSize: '20px', color: 'var(--deep-ocean)', marginBottom: '4px' }}>
                Review Member Feedback
              </h2>
              <div style={{ margin: '16px 0', padding: '16px', backgroundColor: 'var(--surface-alt)', borderRadius: 'var(--radius-sm)' }}>
                <p style={{ fontWeight: 600 }}>{feedbackModalItem.merchant_name}</p>
                <p style={{ color: '#f59e0b', fontSize: '15px', margin: '4px 0' }}>
                  {'★'.repeat(feedbackModalItem.rating)} ({feedbackModalItem.rating}/5)
                </p>
                <p style={{ fontSize: '14px', color: 'var(--ink)' }}>&ldquo;{feedbackModalItem.comment}&rdquo;</p>
              </div>

              <div className="form-group">
                <label className="form-label">Admin Notes</label>
                <textarea
                  rows={3}
                  placeholder="Record verification with merchant..."
                  className="input-field"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setFeedbackModalItem(null)}>
                  Close
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleUpdateFeedbackStatus('reviewed')}
                >
                  Mark Reviewed
                </button>
                <button
                  type="button"
                  className="btn btn-coral"
                  onClick={() => handleUpdateFeedbackStatus('resolved')}
                >
                  Mark Resolved
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function ZoneCheck({locations,refresh}:{locations:CampaignLocation[];refresh:()=>void}) {
  const [editing,setEditing]=useState<CampaignLocation>();
  const [point,setPoint]=useState<GeolocationCoordinates>();
  const [message,setMessage]=useState('');
  function check(){
    setPoint(undefined);
    if(!navigator.geolocation) return setMessage('Location unavailable in this browser.');
    setMessage('Checking…');
    navigator.geolocation.getCurrentPosition(({coords})=>{
      setPoint(coords);
      setMessage('Accuracy ±'+Math.round(coords.accuracy)+' m. Your coordinates stay on this device.');
    },()=>setMessage('Location unavailable. Allow location access and try again.'),{enableHighAccuracy:true,timeout:15000});
  }
  return <>
    {editing && <ZoneEditor zone={editing} done={()=>{setEditing(undefined);refresh()}}/>}
    <div className="zone-test"><button className="btn btn-secondary" disabled={message==='Checking…'} onClick={check}>Check my location</button>
      <span role="status">{message||'One-time check using your browser location.'}</span></div>
    <div className="zone-grid">{locations.map(l=>{
      const rad=Math.PI/180;
      const distance=point && 12742000*Math.asin(Math.min(1,Math.sqrt(
        Math.sin((point.latitude-l.latitude)*rad/2)**2+Math.cos(point.latitude*rad)*Math.cos(l.latitude*rad)*Math.sin((point.longitude-l.longitude)*rad/2)**2
      )));
      const verdict=distance===undefined?'':Math.abs(distance-l.radius_meters)<(point?.accuracy||0)?'Near boundary':distance<=l.radius_meters?'Inside':'Outside';
      return <article className="card" key={l.id}>
        <span className={'badge '+(l.is_active && verdict!=='Outside'?'badge-active':'badge-archived')}>{l.is_active?verdict||'Active':'Inactive'}</span>
        <h3>{l.name}</h3><p>{l.description}</p>
        <strong>{l.radius_meters.toLocaleString()} m radius</strong>
        {distance!==undefined && <span> · {(distance/1000).toFixed(2)} km away</span>}
        <p>{l.welcome_enabled ? 'Welcome · '+l.welcome_title : l.associated_campaign_id?'Campaign '+l.associated_campaign_id:'Welcome off'}</p>
        <a target="_blank" rel="noreferrer" href={'https://www.openstreetmap.org/?mlat='+l.latitude+'&mlon='+l.longitude+'#map=14/'+l.latitude+'/'+l.longitude}>{l.latitude.toFixed(4)}, {l.longitude.toFixed(4)} ↗</a>
        <div style={{marginTop:16}}><button className="btn btn-secondary" onClick={()=>setEditing(l)}>Edit welcome</button></div>
      </article>
    })}</div>
  </>
}
