import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { adminJson } from '../../utils/adminApi.js';

const dateFormatter = new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const fullDateFormatter = new Intl.DateTimeFormat('en-CA', { dateStyle: 'long', timeZone: 'UTC' });
const countFormatter = new Intl.NumberFormat('en-CA');
const axisFormatter = new Intl.NumberFormat('en-CA', { notation: 'compact' });
const gridIntervals = 4;

function TrafficChart({ series }) {
  const peak = Math.max(...series.map(({ pageviews }) => pageviews));
  const targetStep = Math.max(1, peak / gridIntervals);
  const magnitude = 10 ** Math.floor(Math.log10(targetStep));
  const step = magnitude * [1, 2, 3, 5, 10].find((multiple) => multiple * magnitude >= targetStep);
  const upperBound = step * gridIntervals;
  const ticks = Array.from({ length: gridIntervals + 1 }, (_, i) => upperBound - i * step);
  const points = series.map(({ date, pageviews }, index) => {
    const day = new Date(`${date}T00:00:00Z`);
    return {
      date,
      day,
      details: `${fullDateFormatter.format(day)}: ${countFormatter.format(pageviews)} pageviews`,
      x: ((index + 0.5) / series.length) * 100,
      y: 100 - (pageviews / upperBound) * 100,
    };
  });
  const line = points.map(({ x, y }) => `${x},${y}`).join(' ');
  const area = `${points[0].x},100 ${line} ${points.at(-1).x},100`;

  return (
    <figure className="admin-traffic-figure" aria-label="Daily pageviews for the last 7 days">
      <ul className="sr-only">
        {points.map(({ date, details }) => <li key={date}>{details}</li>)}
      </ul>
      <div className="admin-traffic-chart" aria-hidden="true">
        <div className="admin-traffic-values">
          {ticks.map((tick) => <span key={tick}>{axisFormatter.format(tick)}</span>)}
        </div>
        <div className="admin-traffic-plot">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
            <polygon className="admin-traffic-area" points={area} />
            {ticks.map((tick, index) => {
              const y = (index / gridIntervals) * 100;
              return <line key={tick} className="admin-traffic-gridline" x1="0" x2="100" y1={y} y2={y} />;
            })}
            <polyline className="admin-traffic-trend" points={line} />
          </svg>
          {points.map(({ date, details, x, y }) => (
            <span key={date} className="admin-traffic-point" style={{ left: `${x}%`, top: `${y}%` }} title={details} />
          ))}
        </div>
        <div className="admin-traffic-dates" style={{ gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` }}>
          {points.map(({ date, day }, index) => {
            const previousMonth = points[index - 1]?.day.getUTCMonth();
            const showMonth = index === 3 || index === points.length - 1 || day.getUTCMonth() !== previousMonth;
            return <span key={date}>{showMonth ? dateFormatter.format(day) : day.getUTCDate()}</span>;
          })}
        </div>
      </div>
    </figure>
  );
}

export function AdminTrafficPanel({ onOpenAnalytics }) {
  const [traffic, setTraffic] = useState({ status: 'loading', series: [] });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    adminJson('/api/metrics/series?range=7', { signal: controller.signal })
      .then(({ series }) => {
        if (!controller.signal.aborted) setTraffic({ status: 'ready', series: Array.isArray(series) ? series : [] });
      })
      .catch(() => {
        if (!controller.signal.aborted) setTraffic({ status: 'error', series: [] });
      });
    return () => controller.abort();
  }, [attempt]);

  const retry = () => {
    setTraffic({ status: 'loading', series: [] });
    setAttempt((previous) => previous + 1);
  };

  return (
    <section className="admin-overview-panel admin-traffic-panel" aria-labelledby="admin-traffic-title">
      <h2 id="admin-traffic-title" className="admin-overview-section-title">Traffic</h2>
      <span className="admin-traffic-period">Last 7 days</span>
      <div className="admin-traffic-content" aria-busy={traffic.status === 'loading'}>
        {traffic.status === 'loading' && <p className="admin-traffic-status" role="status">Loading traffic…</p>}
        {traffic.status === 'error' && (
          <div className="admin-traffic-status" role="status">
            <p>Could not load traffic.</p>
            <button type="button" className="admin-overview-text-button" onClick={retry}>Retry traffic</button>
          </div>
        )}
        {traffic.status === 'ready' && (traffic.series.length > 0 ? <TrafficChart series={traffic.series} /> : (
          <p className="admin-traffic-status" role="status">No traffic data for the last 7 days.</p>
        ))}
      </div>
      <button type="button" className="admin-overview-text-button admin-traffic-link" onClick={onOpenAnalytics}>
        Open analytics <ArrowRight aria-hidden="true" />
      </button>
    </section>
  );
}
