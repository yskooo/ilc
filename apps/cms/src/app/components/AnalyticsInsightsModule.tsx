'use client';

import { formatILCDate } from '@ilc/shared';
import React, { useState, useEffect, useCallback } from 'react';
import {
  AnalyticsDashboardSummary,
  AnalyticsDateRangePreset,
  AnalyticsAggregationInterval,
} from '@ilc/shared';

export default function AnalyticsInsightsModule() {
  const [preset, setPreset] = useState<AnalyticsDateRangePreset>('30d');
  const [aggregation, setAggregation] = useState<AnalyticsAggregationInterval>('daily');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [summary, setSummary] = useState<AnalyticsDashboardSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [contentSourceFilter, setContentSourceFilter] = useState<'all' | 'cms_vod' | 'youtube'>('all');

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('preset', preset);
      params.set('aggregation', aggregation);
      if (preset === 'custom') {
        if (customStart) params.set('startDate', customStart);
        if (customEnd) params.set('endDate', customEnd);
      }

      const res = await fetch(`/api/analytics?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to load analytics summary');
      }
      setSummary(data.summary);
    } catch (err: any) {
      setError(err.message || 'Could not retrieve analytics data');
    } finally {
      setLoading(false);
    }
  }, [preset, aggregation, customStart, customEnd]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const renderTrendBadge = (
    trend: 'up' | 'down' | 'neutral' | 'unavailable',
    label: string
  ) => {
    if (trend === 'unavailable') {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '11px',
            fontWeight: 600,
            color: 'var(--muted-text)',
            backgroundColor: 'var(--surface-alt)',
            padding: '2px 8px',
            borderRadius: '4px',
            border: '1px solid var(--border)',
          }}
        >
          <span>—</span>
          <span>{label}</span>
        </span>
      );
    }

    const isUp = trend === 'up';
    const isDown = trend === 'down';
    const bg = isUp ? 'var(--palm-light)' : isDown ? '#fee2e2' : 'var(--surface-alt)';
    const color = isUp ? 'var(--palm-green)' : isDown ? '#b91c1c' : 'var(--muted-text)';
    const arrow = isUp ? '↑' : isDown ? '↓' : '→';

    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          fontSize: '11px',
          fontWeight: 600,
          color,
          backgroundColor: bg,
          padding: '2px 8px',
          borderRadius: '4px',
        }}
      >
        <span>{arrow}</span>
        <span>{label}</span>
      </span>
    );
  };

  // --- CHART 1: MEMBERSHIP GROWTH LINE CHART (SVG) ---
  const renderMembershipGrowthChart = () => {
    if (!summary) return null;
    const points = summary.membershipGrowth.points;

    if (points.length === 0) {
      return (
        <div
          style={{
            padding: '40px 20px',
            textAlign: 'center',
            color: 'var(--muted-text)',
            backgroundColor: 'var(--surface-alt)',
            borderRadius: 'var(--radius-sm)',
            border: '1px dashed var(--border)',
            fontSize: '13px',
          }}
        >
          No member registration records exist for the selected date range.
        </div>
      );
    }

    const maxRegs = Math.max(...points.map((p) => p.registrations), 1);
    const maxCum = Math.max(...points.map((p) => p.cumulativeMembers), 1);

    const chartWidth = 720;
    const chartHeight = 210;
    const padLeft = 38;
    const padRight = 24;
    const padTop = 20;
    const padBottom = 36;
    const plotWidth = chartWidth - padLeft - padRight;
    const plotHeight = chartHeight - padTop - padBottom;

    const getX = (index: number) => {
      if (points.length === 1) return padLeft + plotWidth / 2;
      return padLeft + (index / (points.length - 1)) * plotWidth;
    };

    const getYCum = (val: number) => {
      return padTop + plotHeight - (val / maxCum) * plotHeight;
    };

    const getYReg = (val: number) => {
      return padTop + plotHeight - (val / maxRegs) * plotHeight;
    };

    const lineCoords = points.map((p, idx) => `${getX(idx)},${getYCum(p.cumulativeMembers)}`).join(' ');
    const areaCoords =
      points.length > 1
        ? `${getX(0)},${padTop + plotHeight} ${lineCoords} ${getX(points.length - 1)},${padTop + plotHeight}`
        : '';

    const labelStep = Math.max(1, Math.ceil(points.length / 7));

    return (
      <div>
        <div style={{ width: '100%', overflowX: 'auto' }}>
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            style={{ width: '100%', height: 'auto', minWidth: '480px', display: 'block' }}
            role="img"
            aria-label="Membership registrations and cumulative growth over time"
          >
            {/* Horizontal grid lines */}
            {[0, 0.5, 1].map((ratio, idx) => {
              const y = padTop + plotHeight * (1 - ratio);
              const valLabel = Math.round(maxCum * ratio);
              return (
                <g key={idx}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={chartWidth - padRight}
                    y2={y}
                    stroke="#E2E7E3"
                    strokeDasharray={ratio === 0 ? undefined : '4 4'}
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#57635B"
                    fontWeight="600"
                  >
                    {valLabel}
                  </text>
                </g>
              );
            })}

            {/* Subtle area under cumulative membership curve */}
            {areaCoords && (
              <polygon points={areaCoords} fill="rgba(14, 90, 42, 0.08)" />
            )}

            {/* Bar indicators for period new registrations */}
            {points.map((p, idx) => {
              if (p.registrations <= 0) return null;
              const x = getX(idx);
              const barW = Math.min(18, Math.max(6, plotWidth / Math.max(points.length * 1.8, 4)));
              const yTop = getYReg(p.registrations);
              const barH = Math.max(4, padTop + plotHeight - yTop);
              return (
                <rect
                  key={`bar-${p.periodKey}`}
                  x={x - barW / 2}
                  y={padTop + plotHeight - barH}
                  width={barW}
                  height={barH}
                  rx="2"
                  fill="rgba(234, 179, 8, 0.35)"
                >
                  <title>{`${p.label}: ${p.registrations} new registration(s)`}</title>
                </rect>
              );
            })}

            {/* Cumulative membership line */}
            {points.length > 1 && (
              <polyline
                fill="none"
                stroke="#0E5A2A"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={lineCoords}
              />
            )}

            {/* Data points */}
            {points.map((p, idx) => {
              const cx = getX(idx);
              const cy = getYCum(p.cumulativeMembers);
              const showPoint = p.registrations > 0 || idx === 0 || idx === points.length - 1 || points.length <= 15;
              return (
                <g key={p.periodKey}>
                  {showPoint && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={p.registrations > 0 ? 4 : 3}
                      fill={p.registrations > 0 ? '#0E5A2A' : '#ffffff'}
                      stroke="#0E5A2A"
                      strokeWidth="2"
                    >
                      <title>{`${p.label}: ${p.cumulativeMembers} total members (${p.registrations} new)`}</title>
                    </circle>
                  )}
                  {(idx % labelStep === 0 || idx === points.length - 1) && (
                    <text
                      x={cx}
                      y={chartHeight - 10}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#57635B"
                    >
                      {p.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Chart Legend */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            marginTop: '12px',
            paddingTop: '12px',
            borderTop: '1px solid var(--border)',
            fontSize: '12px',
            color: 'var(--muted-text)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span
                style={{
                  width: '12px',
                  height: '3px',
                  backgroundColor: 'var(--palm-green)',
                  display: 'inline-block',
                  borderRadius: '2px',
                }}
              />
              <span>Cumulative Registered Members</span>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span
                style={{
                  width: '10px',
                  height: '10px',
                  backgroundColor: 'rgba(234, 179, 8, 0.55)',
                  display: 'inline-block',
                  borderRadius: '2px',
                }}
              />
              <span>New Registrations in Interval</span>
            </span>
          </div>
          <span>
            Period New Registrations: <strong style={{ color: 'var(--ink)' }}>{summary.membershipGrowth.totalInPeriod}</strong>
          </span>
        </div>
      </div>
    );
  };

  // --- CHART 2: CONTENT PERFORMANCE BAR CHART & RANKING ---
  const renderContentPerformanceSection = () => {
    if (!summary) return null;

    const allItems = summary.contentPerformance.items;
    const filteredItems = allItems.filter((item) => {
      if (contentSourceFilter === 'all') return true;
      return item.source === contentSourceFilter;
    });

    const topChartItems = filteredItems.slice(0, 6);
    const maxViews = Math.max(
      ...topChartItems.map((i) => Math.max(i.trackedViews, i.providerViews || 0)),
      1
    );

    return (
      <div className="card" style={{ padding: '24px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '16px',
          }}
        >
          <div>
            <h3 style={{ fontSize: '18px', color: 'var(--deep-ocean)', marginBottom: '4px' }}>
              Content Performance & Program Ranking
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--muted-text)' }}>
              {summary.contentPerformance.youtubeProviderNote}
            </p>
          </div>

          <div style={{ display: 'flex', gap: '6px' }}>
            {[
              { id: 'all', label: 'All Content' },
              { id: 'cms_vod', label: `CMS VOD (${summary.contentPerformance.totalUploadedVideos})` },
              { id: 'youtube', label: 'YouTube Feed' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`btn btn-sm ${contentSourceFilter === tab.id ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setContentSourceFilter(tab.id as any)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Primary Chart #2: Horizontal Bar Comparison for Top Content */}
        <div
          style={{
            backgroundColor: 'var(--surface-alt)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            padding: '16px',
            marginBottom: '20px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--muted-text)' }}>
              Top Programs by Recorded Views
            </span>
            <span style={{ fontSize: '12px', color: 'var(--muted-text)' }}>
              {summary.contentPerformance.videosWithTrackedViews} of {summary.contentPerformance.totalUploadedVideos} uploaded VOD titles have tracked views in period
            </span>
          </div>

          {topChartItems.length === 0 ? (
            <p style={{ fontSize: '13px', color: 'var(--muted-text)', padding: '16px 0', textAlign: 'center' }}>
              No video records available for this filter.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {topChartItems.map((item, idx) => {
                const primaryViews = item.source === 'cms_vod' ? item.trackedViews : item.trackedViews + (item.providerViews || 0);
                const widthPct = Math.max(2, Math.round((primaryViews / maxViews) * 100));
                return (
                  <div key={item.id} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                      <span style={{ fontWeight: 600, color: 'var(--ink)' }}>
                        {idx + 1}. {item.title}
                      </span>
                      <span style={{ color: 'var(--muted-text)', fontWeight: 600 }}>
                        {item.trackedViews} app {item.trackedViews === 1 ? 'view' : 'views'}
                        {item.providerViews !== null ? ` • ${item.providerViews.toLocaleString()} YouTube views` : ''}
                      </span>
                    </div>
                    <div
                      style={{
                        height: '8px',
                        width: '100%',
                        backgroundColor: '#e2e8f0',
                        borderRadius: '4px',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: primaryViews === 0 ? '0%' : `${widthPct}%`,
                          backgroundColor: item.source === 'cms_vod' ? 'var(--palm-green)' : '#0369a1',
                          borderRadius: '4px',
                          transition: 'width 0.25s ease',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Content Performance Ranking Table */}
        <div className="data-table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: '52px' }}>Rank</th>
                <th>Program / Video Title</th>
                <th>Source</th>
                <th>Status</th>
                <th>Tracked App Views</th>
                <th>Unique Viewers</th>
                <th>External / Provider Views</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '28px', color: 'var(--muted-text)' }}>
                    No content items match the selected filter.
                  </td>
                </tr>
              ) : (
                filteredItems.slice(0, 12).map((item, idx) => (
                  <tr key={item.id}>
                    <td>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '24px',
                          height: '24px',
                          borderRadius: '50%',
                          backgroundColor: idx < 3 ? 'var(--palm-light)' : 'var(--surface-alt)',
                          color: idx < 3 ? 'var(--palm-green)' : 'var(--muted-text)',
                          fontWeight: 700,
                          fontSize: '12px',
                        }}
                      >
                        {idx + 1}
                      </span>
                    </td>
                    <td>
                      <p style={{ fontWeight: 600, color: 'var(--deep-ocean)' }}>{item.title}</p>
                      <p style={{ fontSize: '11px', color: 'var(--muted-text)' }}>
                        {item.categories.join(', ') || 'General'}
                      </p>
                    </td>
                    <td>
                      <span
                        className="badge"
                        style={{
                          backgroundColor: item.source === 'cms_vod' ? 'var(--palm-light)' : '#e0f2fe',
                          color: item.source === 'cms_vod' ? 'var(--palm-green)' : '#0369a1',
                        }}
                      >
                        {item.source === 'cms_vod' ? 'CMS VOD' : 'YouTube'}
                      </span>
                    </td>
                    <td>
                      <span className={`badge badge-${item.status}`}>{item.status}</span>
                    </td>
                    <td>
                      <strong style={{ color: item.trackedViews > 0 ? 'var(--ink)' : 'var(--muted-text)' }}>
                        {item.trackedViews}
                      </strong>
                      {item.trackedViews === 0 && (
                        <span style={{ fontSize: '11px', color: 'var(--muted-text)', marginLeft: '6px' }}>
                          (No tracked plays yet)
                        </span>
                      )}
                    </td>
                    <td>
                      {item.uniqueViewersMeasurable && item.uniqueViewers !== null ? (
                        <span>{item.uniqueViewers}</span>
                      ) : (
                        <span style={{ fontSize: '12px', color: 'var(--muted-text)' }}>Not measurable (embed)</span>
                      )}
                    </td>
                    <td>
                      {item.providerViews !== null ? (
                        <span style={{ fontWeight: 600, color: 'var(--ink)' }}>
                          {item.providerViews.toLocaleString()}
                        </span>
                      ) : item.source === 'cms_vod' ? (
                        <span style={{ fontSize: '12px', color: 'var(--muted-text)' }}>N/A (Direct MP4)</span>
                      ) : (
                        <span style={{ fontSize: '12px', color: 'var(--muted-text)' }}>Requires YouTube API Key</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div>
      {/* HEADER & DATE RANGE CONTROLS */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        <div>
          <h1 style={{ fontSize: '28px', color: 'var(--deep-ocean)', marginBottom: '4px' }}>
            Analytics & Platform Insights
          </h1>
          <p style={{ color: 'var(--muted-text)', fontSize: '14px' }}>
            Executive summary of membership growth, audience activity, content views, and voucher redemptions.
          </p>
        </div>

        {/* Date Range Filter Bar */}
        <div
          className="card"
          style={{
            padding: '8px 12px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--muted-text)', marginRight: '4px' }}>
            Period:
          </span>
          {(
            [
              { id: '7d', label: 'Last 7 Days' },
              { id: '30d', label: 'Last 30 Days' },
              { id: '90d', label: 'Last 90 Days' },
              { id: 'all', label: 'All Time' },
              { id: 'custom', label: 'Custom' },
            ] as Array<{ id: AnalyticsDateRangePreset; label: string }>
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              className={`btn btn-sm ${preset === p.id ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setPreset(p.id)}
            >
              {p.label}
            </button>
          ))}

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={fetchAnalytics}
            title="Refresh analytics"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* CUSTOM DATE PICKER ROW */}
      {preset === 'custom' && (
        <div
          className="card"
          style={{
            padding: '14px 20px',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label className="form-label" style={{ margin: 0 }}>
              Start Date:
            </label>
            <input
              type="date"
              className="input-field"
              style={{ width: 'auto' }}
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label className="form-label" style={{ margin: 0 }}>
              End Date:
            </label>
            <input
              type="date"
              className="input-field"
              style={{ width: 'auto' }}
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
            />
          </div>
          {summary?.period.earliestDataTimestamp && (
            <span style={{ fontSize: '12px', color: 'var(--muted-text)' }}>
              Reliable records begin {formatILCDate(summary.period.earliestDataTimestamp)}
            </span>
          )}
        </div>
      )}

      {/* ERROR STATE */}
      {error && (
        <div
          className="card"
          style={{
            padding: '20px',
            marginBottom: '24px',
            backgroundColor: 'var(--channel-red-light)',
            borderColor: '#fca5a5',
            color: 'var(--channel-red)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <p style={{ fontWeight: 700, fontSize: '14px' }}>Unable to load analytics</p>
            <p style={{ fontSize: '13px' }}>{error}</p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={fetchAnalytics}>
            Retry
          </button>
        </div>
      )}

      {/* LOADING STATE */}
      {loading && !summary && (
        <div
          className="card"
          style={{
            padding: '48px 24px',
            textAlign: 'center',
            color: 'var(--muted-text)',
          }}
        >
          <p style={{ fontWeight: 600, color: 'var(--palm-green)' }}>Calculating verified platform metrics...</p>
        </div>
      )}

      {summary && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* ===================================================================== */}
          {/* A. FOUR PRIMARY KPI SUMMARY CARDS */}
          {/* ===================================================================== */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
              gap: '16px',
            }}
          >
            {/* Card 1: Total Members */}
            <div className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <p style={{ fontSize: '12px', fontWeight: 700, color: 'var(--muted-text)', textTransform: 'uppercase' }}>
                    Total Members
                  </p>
                  <span
                    title={summary.kpis.totalMembers.definition}
                    style={{ fontSize: '12px', color: 'var(--muted-text)', cursor: 'help' }}
                  >
                    ⓘ
                  </span>
                </div>
                <p style={{ fontSize: '32px', fontWeight: 800, color: 'var(--deep-ocean)', margin: '8px 0 6px' }}>
                  {summary.kpis.totalMembers.value.toLocaleString()}
                </p>
              </div>
              <div>
                {renderTrendBadge(summary.kpis.totalMembers.trend, summary.kpis.totalMembers.comparisonLabel)}
                <p style={{ fontSize: '11px', color: 'var(--muted-text)', marginTop: '8px' }}>
                  Cumulative registered member accounts
                </p>
              </div>
            </div>

            {/* Card 2: Monthly Active Members */}
            <div className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <p style={{ fontSize: '12px', fontWeight: 700, color: 'var(--muted-text)', textTransform: 'uppercase' }}>
                    Monthly Active Members
                  </p>
                  <span
                    title={`${summary.kpis.monthlyActiveMembers.definition} Qualifying actions: ${summary.kpis.monthlyActiveMembers.qualifyingActivitiesList.join(', ')}.`}
                    style={{ fontSize: '12px', color: 'var(--muted-text)', cursor: 'help' }}
                  >
                    ⓘ
                  </span>
                </div>
                <p style={{ fontSize: '32px', fontWeight: 800, color: 'var(--palm-green)', margin: '8px 0 6px' }}>
                  {summary.kpis.monthlyActiveMembers.value.toLocaleString()}
                </p>
              </div>
              <div>
                {renderTrendBadge(
                  summary.kpis.monthlyActiveMembers.trend,
                  summary.kpis.monthlyActiveMembers.comparisonLabel
                )}
                <p style={{ fontSize: '11px', color: 'var(--muted-text)', marginTop: '8px' }}>
                  Active in {summary.kpis.monthlyActiveMembers.qualifyingActivityMonth} (registration, playback, voucher redemption, or feedback)
                </p>
              </div>
            </div>

            {/* Card 3: Video Views */}
            <div className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <p style={{ fontSize: '12px', fontWeight: 700, color: 'var(--muted-text)', textTransform: 'uppercase' }}>
                    Video Views
                  </p>
                  <span
                    title={summary.kpis.videoViews.definition}
                    style={{ fontSize: '12px', color: 'var(--muted-text)', cursor: 'help' }}
                  >
                    ⓘ
                  </span>
                </div>
                <p style={{ fontSize: '32px', fontWeight: 800, color: 'var(--deep-ocean)', margin: '8px 0 6px' }}>
                  {summary.kpis.videoViews.value.toLocaleString()}
                </p>
              </div>
              <div>
                {renderTrendBadge(summary.kpis.videoViews.trend, summary.kpis.videoViews.comparisonLabel)}
                <p style={{ fontSize: '11px', color: 'var(--muted-text)', marginTop: '8px' }}>
                  Tracked in-app plays in period
                  {summary.kpis.videoViews.externalProviderViews !== null
                    ? ` (+${summary.kpis.videoViews.externalProviderViews.toLocaleString()} public YouTube Short views)`
                    : ''}
                </p>
              </div>
            </div>

            {/* Card 4: Promotional Engagement */}
            <div className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <p style={{ fontSize: '12px', fontWeight: 700, color: 'var(--muted-text)', textTransform: 'uppercase' }}>
                    Promotional Engagement
                  </p>
                  <span
                    title={summary.kpis.promotionalEngagement.definition}
                    style={{ fontSize: '12px', color: 'var(--muted-text)', cursor: 'help' }}
                  >
                    ⓘ
                  </span>
                </div>
                <p style={{ fontSize: '32px', fontWeight: 800, color: 'var(--palm-green)', margin: '8px 0 6px' }}>
                  {summary.kpis.promotionalEngagement.value.toLocaleString()}
                </p>
              </div>
              <div>
                {renderTrendBadge(
                  summary.kpis.promotionalEngagement.trend,
                  summary.kpis.promotionalEngagement.comparisonLabel
                )}
                <p style={{ fontSize: '11px', color: 'var(--muted-text)', marginTop: '8px' }}>
                  {summary.kpis.promotionalEngagement.promotionClicks} deal clicks •{' '}
                  {summary.kpis.promotionalEngagement.voucherRedemptions} redeemed ({summary.kpis.promotionalEngagement.voucherClaimsOrIssuances} issued)
                </p>
              </div>
            </div>
          </div>

          {/* ===================================================================== */}
          <ExecutiveCharts summary={summary}/>
          {/* B. MEMBERSHIP GROWTH CHART (PRIMARY CHART #1) */}
          {/* ===================================================================== */}
          <div className="card" style={{ padding: '24px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
                marginBottom: '16px',
              }}
            >
              <div>
                <h3 style={{ fontSize: '18px', color: 'var(--deep-ocean)', marginBottom: '2px' }}>
                  Membership Growth Over Time
                </h3>
                <p style={{ fontSize: '12px', color: 'var(--muted-text)' }}>
                  Based on verified member registration timestamps ({formatILCDate(summary.period.startDate)} –{' '}
                  {formatILCDate(summary.period.endDate)}).
                </p>
              </div>

              <div style={{ display: 'flex', gap: '6px' }}>
                {(
                  [
                    { id: 'daily', label: 'Daily' },
                    { id: 'weekly', label: 'Weekly' },
                    { id: 'monthly', label: 'Monthly' },
                  ] as Array<{ id: AnalyticsAggregationInterval; label: string }>
                ).map((agg) => (
                  <button
                    key={agg.id}
                    type="button"
                    className={`btn btn-sm ${aggregation === agg.id ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setAggregation(agg.id)}
                  >
                    {agg.label}
                  </button>
                ))}
              </div>
            </div>

            {renderMembershipGrowthChart()}
          </div>

          {/* ===================================================================== */}
          {/* C. CONTENT PERFORMANCE (PRIMARY CHART #2 + RANKING TABLE) */}
          {/* ===================================================================== */}
          {renderContentPerformanceSection()}

          {/* ===================================================================== */}
          {/* D. PROMOTIONAL PERFORMANCE & E. RECENT PLATFORM ACTIVITY */}
          {/* ===================================================================== */}
          <div className="analytics-bottom-grid">
            {/* D. Promotional & Voucher Performance */}
            <div className="card" style={{ padding: '24px' }}>
              <div style={{ marginBottom: '16px' }}>
                <h3 style={{ fontSize: '18px', color: 'var(--deep-ocean)', marginBottom: '4px' }}>
                  Promotional & Voucher Performance
                </h3>
                <p style={{ fontSize: '12px', color: 'var(--muted-text)' }}>
                  Separates promotional clicks, welcome voucher issuances, and verified merchant redemptions.
                </p>
              </div>

              {/* Compact Summary Strip */}
              <div className="analytics-promo-strip">
                <div
                  style={{
                    padding: '12px',
                    backgroundColor: 'var(--surface-alt)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <p style={{ fontSize: '11px', color: 'var(--muted-text)', fontWeight: 600 }}>Impressions</p>
                  <p style={{ fontSize: '20px', fontWeight: 800, color: 'var(--ink)', marginTop: '2px' }}>
                    {summary.promotionalPerformance.totals.impressions}
                  </p>
                </div>
                <div
                  style={{
                    padding: '12px',
                    backgroundColor: 'var(--surface-alt)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <p style={{ fontSize: '11px', color: 'var(--muted-text)', fontWeight: 600 }}>Deal Clicks</p>
                  <p style={{ fontSize: '20px', fontWeight: 800, color: 'var(--deep-ocean)', marginTop: '2px' }}>
                    {summary.promotionalPerformance.totals.clicks}
                  </p>
                </div>
                <div
                  style={{
                    padding: '12px',
                    backgroundColor: 'var(--surface-alt)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <p style={{ fontSize: '11px', color: 'var(--muted-text)', fontWeight: 600 }}>Vouchers Issued</p>
                  <p style={{ fontSize: '20px', fontWeight: 800, color: 'var(--palm-green)', marginTop: '2px' }}>
                    {summary.promotionalPerformance.totals.vouchersIssued}
                  </p>
                </div>
                <div
                  style={{
                    padding: '12px',
                    backgroundColor: 'var(--surface-alt)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <p style={{ fontSize: '11px', color: 'var(--muted-text)', fontWeight: 600 }}>Redeemed</p>
                  <p style={{ fontSize: '20px', fontWeight: 800, color: 'var(--channel-red)', marginTop: '2px' }}>
                    {summary.promotionalPerformance.totals.vouchersRedeemed}
                  </p>
                </div>
              </div>

              <div className="data-table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Campaign / Deal</th>
                      <th>Clicks</th>
                      <th>Issued</th>
                      <th>Redeemed</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.promotionalPerformance.campaigns.map((camp) => (
                      <tr key={camp.id}>
                        <td>
                          <p style={{ fontWeight: 600, fontSize: '13px', color: 'var(--deep-ocean)' }}>{camp.title}</p>
                          <p style={{ fontSize: '11px', color: 'var(--muted-text)' }}>
                            {camp.type === 'welcome_gift'
                              ? 'Welcome Gift Voucher'
                              : camp.type === 'partner_offer'
                              ? 'Merchant Booking / Offer'
                              : 'Promotional Banner'}
                          </p>
                        </td>
                        <td>{camp.clicks}</td>
                        <td>
                          {camp.vouchersIssued !== null ? (
                            <strong>{camp.vouchersIssued}</strong>
                          ) : (
                            <span style={{ color: 'var(--muted-text)', fontSize: '12px' }}>—</span>
                          )}
                        </td>
                        <td>
                          {camp.vouchersRedeemed !== null ? (
                            <span>
                              <strong>{camp.vouchersRedeemed}</strong>
                              {camp.redemptionRatePercent !== null && (
                                <span style={{ fontSize: '11px', color: 'var(--muted-text)', marginLeft: '4px' }}>
                                  ({camp.redemptionRatePercent}%)
                                </span>
                              )}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--muted-text)', fontSize: '12px' }}>—</span>
                          )}
                        </td>
                        <td>
                          <span className={`badge ${camp.isActive ? 'badge-active' : 'badge-archived'}`}>
                            {camp.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* E. Recent Platform Activity */}
            <div className="card" style={{ padding: '24px' }}>
              <div style={{ marginBottom: '16px' }}>
                <h3 style={{ fontSize: '18px', color: 'var(--deep-ocean)', marginBottom: '4px' }}>
                  Recent Platform Activity
                </h3>
                <p style={{ fontSize: '12px', color: 'var(--muted-text)' }}>
                  Privacy-preserving feed of member registrations, video publications, voucher events, and reviews.
                </p>
              </div>

              {summary.recentActivity.length === 0 ? (
                <p style={{ fontSize: '13px', color: 'var(--muted-text)', padding: '24px 0', textAlign: 'center' }}>
                  No platform activity recorded yet.
                </p>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    maxHeight: '420px',
                    overflowY: 'auto',
                  }}
                >
                  {summary.recentActivity.map((act) => {
                    const badgeStyle: Record<string, { bg: string; color: string; label: string }> = {
                      member_registered: { bg: 'var(--palm-light)', color: 'var(--palm-green)', label: 'Member Joined' },
                      video_published: { bg: '#e0f2fe', color: '#0369a1', label: 'Video Published' },
                      video_viewed: { bg: '#f3e8ff', color: '#6b21a8', label: 'Video Viewed' },
                      promotion_clicked: { bg: 'var(--sun-tint)', color: '#854d0e', label: 'Promo Click' },
                      voucher_issued: { bg: 'var(--palm-light)', color: 'var(--palm-green)', label: 'Voucher Issued' },
                      voucher_redeemed: { bg: '#dcfce7', color: '#166534', label: 'Voucher Redeemed' },
                      feedback_submitted: { bg: '#fef3c7', color: '#92400e', label: 'Merchant Review' },
                    };
                    const st = badgeStyle[act.category] || {
                      bg: 'var(--surface-alt)',
                      color: 'var(--muted-text)',
                      label: 'Activity',
                    };

                    return (
                      <div
                        key={act.id}
                        style={{
                          padding: '12px',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--border)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span
                            className="badge"
                            style={{
                              backgroundColor: st.bg,
                              color: st.color,
                              fontSize: '10px',
                              padding: '2px 6px',
                            }}
                          >
                            {st.label}
                          </span>
                          <span style={{ fontSize: '11px', color: 'var(--muted-text)' }}>
                            {formatILCDate(act.occurredAt, true)}
                          </span>
                        </div>
                        <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink)' }}>{act.summary}</p>
                        <p style={{ fontSize: '11px', color: 'var(--muted-text)' }}>
                          Actor: <strong>{act.actorDisplay}</strong>
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ExecutiveCharts({summary}:{summary:AnalyticsDashboardSummary}){
  const totals=summary.promotionalPerformance.totals;
  const top=summary.contentPerformance.items.filter(i=>i.trackedViews>0)
    .sort((a,b)=>b.trackedViews-a.trackedViews).slice(0,5).map(i=>({name:i.title,value:i.trackedViews}));
  function chart(title:string,items:{name:string;value:number}[],tone:string){
    const peak=Math.max(1,...items.map(i=>i.value));
    return <section className="card exec-chart">
      <h3>{title}</h3>
      {items.length===0 && <p>No tracked video views in this period.</p>}
      {items.map(({name,value},i)=><div key={i}>
        <div className="chart-label"><span title={name}>{name}</span><b>{value.toLocaleString()}</b></div>
        <div className="rail"><div style={{background:tone,width:(100*value/peak)+'%'}} /></div>
      </div>)}
    </section>
  }
  return <div className="chart-grid">
    {chart('Most watched · App views',top,'#00775f')}
    {chart('Promotion activity',[
      {name:'Impressions',value:totals.impressions},{name:'Offer clicks',value:totals.clicks},
      {name:'Vouchers issued',value:totals.vouchersIssued},{name:'Vouchers redeemed',value:totals.vouchersRedeemed}
    ],'#247698')}
  </div>
}
