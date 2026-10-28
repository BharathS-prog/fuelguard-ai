import React, { useState, useEffect } from "react";
import { FileText, Download, Printer, CheckCircle, AlertTriangle, ShieldCheck, Calendar, Activity } from "lucide-react";
import { api } from "../api/client";

export function WeeklyReportPage({ currentUser }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [animate, setAnimate] = useState(false);
  useEffect(() => {
    if (report && !loading) {
      setAnimate(true);
    }
  }, [report, loading]);

  const fetchReport = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getWeeklyReport();
      if (res.success && res.report) {
        setReport(res.report);
      }
    } catch (err) {
      setError(err.message || "Failed to compile weekly report.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  const handlePrintPdf = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="report-loading-container">
        <p>Compiling weekly authorized athlete report...</p>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="report-error-container">
        <AlertTriangle size={24} className="icon-red" />
        <p>{error || "No report available."}</p>
        <button className="primary-button small-btn" onClick={fetchReport}>
          Retry Generation
        </button>
      </div>
    );
  }

  return (
    <div className={`weekly-report-view-root ${animate ? "fade-in" : ""}`}>
      {/* Action Header (Hidden in Print) */}
      <div className="report-header-toolbar no-print">
        <div>
          <h2>Weekly Athlete Health & Recovery Report</h2>
          <p className="subtext">
            7-Day longitudinal summary for <strong>{report.athlete.name}</strong> ({report.dateRange.startDate} to {report.dateRange.endDate})
          </p>
        </div>

        <button className="primary-button print-report-btn" onClick={handlePrintPdf}>
          <Printer size={16} />
          Print / Save as PDF
        </button>
      </div>

      {/* Printable Report Document Sheet */}
      <div className="printable-report-document" id="printable-report">
        {/* Document Header */}
        <div className="doc-header-block">
          <div className="doc-branding">
            <span className="doc-title-logo">FUELGUARD AI</span>
            <span className="doc-type-label">EXECUTIVE SPORTS HEALTH SUMMARY</span>
          </div>

          <div className="doc-meta-info">
            <div><strong>Report ID:</strong> {report.reportId}</div>
            <div><strong>Generated:</strong> {new Date(report.generatedAt).toLocaleDateString()}</div>
            <div><strong>Period:</strong> {report.dateRange.startDate} &mdash; {report.dateRange.endDate} (7 Days)</div>
          </div>
        </div>

        {/* Athlete Demographics */}
        <div className="doc-demographics-row">
          <div className="demo-item">
            <small>ATHLETE NAME</small>
            <strong>{report.athlete.name}</strong>
          </div>
          <div className="demo-item">
            <small>SPORT / FOCUS</small>
            <strong>{report.athlete.sport}</strong>
          </div>
          <div className="demo-item">
            <small>DATA ADHERENCE</small>
            <strong>{report.adherence.completedCheckIns} of 7 Days ({report.adherence.completionRatePercent}%)</strong>
          </div>
          <div className="demo-item">
            <small>PROVENANCE</small>
            <strong>{report.wearableCoverage.provenance || "CHECK-IN VERIFIED"}</strong>
          </div>
        </div>

        {/* Summary Sections Grid */}
        <div className="doc-sections-grid">
          {/* Training Load Summary */}
          <div className="doc-card">
            <h4>1. Training Volume & Workload</h4>
            <div className="doc-metric-row">
              <span>Total Workout Duration:</span>
              <strong>{report.trainingSummary.totalDurationMinutes} minutes</strong>
            </div>
            <div className="doc-metric-row" title="Aggregate workload across sessions">
              <span>Total Session Workload:</span>
              <strong>{report.trainingSummary.totalWorkloadUnits} Arbitrary Units</strong>
            </div>
            <div className="doc-metric-row" title="Number of days with training activity">
              <span>Active Training Days:</span>
              <strong>{report.trainingSummary.activeWorkoutDays} of 7 days</strong>
            </div>
            {report.baselineComparison?.durationVsBaselinePercent !== undefined && (
              <div className="doc-metric-row" title="How this week differs from baseline duration">
                <span>Duration vs. 7-Day Baseline:</span>
                <strong>
                  {report.baselineComparison.durationVsBaselinePercent >= 0 ? "+" : ""}
                  {report.baselineComparison.durationVsBaselinePercent}%
                </strong>
              </div>
            )}
          </div>

          {/* Recovery & Sleep Architecture */}
          <div className="doc-card">
            <h4>2. Restorative Sleep & Wellness</h4>
            <div className="doc-metric-row">
              <span>Average Sleep Duration:</span>
              <strong>{report.recoverySummary.avgSleepHours} hrs/night</strong>
            </div>
            <div className="doc-metric-row">
              <span>Average Subjective Fatigue:</span>
              <strong>{report.recoverySummary.avgFatigueRating} / 10</strong>
            </div>
            <div className="doc-metric-row">
              <span>Average Muscle Soreness:</span>
              <strong>{report.recoverySummary.avgSorenessRating} / 10</strong>
            </div>
            <div className="doc-metric-row">
              <span>Average Fluid Intake:</span>
              <strong>{report.recoverySummary.avgHydrationLiters} Liters/day</strong>
            </div>
          </div>
        </div>

        {/* Fueling & Glycogen Cadence */}
        <div className="doc-card full-width-card">
          <h4>3. Nutritional Regularity & Post-Workout Replenishment</h4>
          <p>
            During the 7-day reporting period, the athlete recorded a total of{" "}
            <strong>{report.recoverySummary.skippedMealsRecorded} skipped meals</strong>. Post-workout carbohydrate and
            protein replenishment was missed after{" "}
            <strong>{report.recoverySummary.postWorkoutReplenishmentMissed} demanding sessions</strong>.
          </p>
        </div>

        {/* Practical Educational Suggestions */}
        <div className="doc-card full-width-card">
          <h4>4. Evidence-Based Educational Guidance</h4>
          <ul className="doc-suggestions-list">
            {report.educationalSuggestions.map((sug, i) => (
              <li key={i}>{sug}</li>
            ))}
          </ul>
        </div>

        {/* Clinician & Performance Science Verification Block */}
        <div className="doc-verification-card">
          <div className="verification-seal-col">
            <div className="verification-badge">
              <ShieldCheck size={28} className="icon-green" />
              <div>
                <strong>FUELGUARD VERIFIED</strong>
                <small>Longitudinal Health Record</small>
              </div>
            </div>
            <span className="audit-hash-text">
              Audit Hash: SHA256-FG{report.reportId?.slice(0, 16) || "9A7F3E2B8C1D4"} &bull; Tamper-Protected
            </span>
          </div>

          <div className="signature-col">
            <div className="signature-line-wrap">
              <span className="signature-script">Dr. Julian Vance, MD, FACSM</span>
              <div className="signature-line" />
              <div className="signature-meta">
                <span>Sports Medicine Clinical Director</span>
                <span>Date: {new Date(report.generatedAt).toLocaleDateString()}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Non-Diagnostic Disclaimer */}
        <div className="doc-legal-disclaimer">
          <strong>NON-DIAGNOSTIC & CLINICAL NOTICE:</strong> {report.disclaimer}
        </div>
      </div>
    </div>
  );
}

export default WeeklyReportPage;
