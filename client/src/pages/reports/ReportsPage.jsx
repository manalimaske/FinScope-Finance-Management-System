import { useState, useEffect } from 'react';
import { useAuth } from '../../auth/authContext.js';
import {
  getFinancialReport,
  downloadTransactionsCsv,
  downloadTransactionsPdf,
  downloadFinancialReportPdf,
} from '../../api/reports.js';
import { getApiErrorMessage } from '../../api/client.js';
import Button from '../../components/ui/Button.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import ReportPresetSelector from '../../components/reports/ReportPresetSelector.jsx';
import ReportKpiSection from '../../components/reports/ReportKpiSection.jsx';
import HighestSpendingCard from '../../components/reports/HighestSpendingCard.jsx';
import CategoryBreakdownTable from '../../components/reports/CategoryBreakdownTable.jsx';
import BudgetPerformanceTable from '../../components/reports/BudgetPerformanceTable.jsx';
import AccountBalancesTable from '../../components/reports/AccountBalancesTable.jsx';
import PeriodComparisonCard from '../../components/reports/PeriodComparisonCard.jsx';
import CashFlowTimeline from '../../components/reports/CashFlowTimeline.jsx';

export default function ReportsPage() {
  const { user } = useAuth();
  const currency = user?.preferences?.currency || 'INR';

  const [preset, setPreset] = useState('this_month');
  const [customRange, setCustomRange] = useState({ start: '', end: '' });
  const [reloadKey, setReloadKey] = useState(0);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(null);

  useEffect(() => {
    let active = true;
    const params = { preset };
    if (preset === 'custom' && customRange.start && customRange.end) {
      params.startDate = customRange.start;
      params.endDate = customRange.end;
    }

    getFinancialReport(params)
      .then((data) => {
        if (!active) return;
        setReport(data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(getApiErrorMessage(err, 'Failed to generate financial report.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [preset, customRange, reloadKey]);

  function handlePresetChange(newPreset) {
    setPreset(newPreset);
  }

  function handleCustomRangeApply(start, end) {
    setCustomRange({ start, end });
    setPreset('custom');
  }

  async function handleExportCsv() {
    setDownloading('csv');
    try {
      const params = { preset };
      if (report?.dateRange) {
        params.startDate = report.dateRange.startDate;
        params.endDate = report.dateRange.endDate;
      }
      await downloadTransactionsCsv(params);
    } catch (err) {
      alert(getApiErrorMessage(err, 'Failed to export CSV.'));
    } finally {
      setDownloading(null);
    }
  }

  async function handleExportStatementPdf() {
    setDownloading('statement');
    try {
      const params = { preset };
      if (report?.dateRange) {
        params.startDate = report.dateRange.startDate;
        params.endDate = report.dateRange.endDate;
      }
      await downloadTransactionsPdf(params);
    } catch (err) {
      alert(getApiErrorMessage(err, 'Failed to download statement PDF.'));
    } finally {
      setDownloading(null);
    }
  }

  async function handleExportSummaryPdf() {
    setDownloading('summary');
    try {
      const params = { preset };
      if (report?.dateRange) {
        params.startDate = report.dateRange.startDate;
        params.endDate = report.dateRange.endDate;
      }
      await downloadFinancialReportPdf(params);
    } catch (err) {
      alert(getApiErrorMessage(err, 'Failed to download report PDF.'));
    } finally {
      setDownloading(null);
    }
  }

  function handlePrint() {
    window.print();
  }

  return (
    <div className="space-y-6">
      {/* Printable Header (Visible Only in Print Mode) */}
      <div className="hidden print:block border-b border-border pb-4 mb-4">
        <h1 className="text-2xl font-bold text-text">FinScope Financial Report</h1>
        <p className="text-sm text-text-muted">
          Period: {report?.dateRange?.startDate} to {report?.dateRange?.endDate} • Generated for{' '}
          {user?.name || 'Account Holder'}
        </p>
      </div>

      {/* Screen Header & Export Action Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Reports & Exports</h1>
          <p className="mt-1 text-sm text-text-muted">
            Financial analytics, period comparisons, statements, and exports
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={handleExportCsv}
            isLoading={downloading === 'csv'}
          >
            Export CSV
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={handleExportStatementPdf}
            isLoading={downloading === 'statement'}
          >
            Statement PDF
          </Button>
          <Button size="sm" onClick={handleExportSummaryPdf} isLoading={downloading === 'summary'}>
            Financial Report (PDF)
          </Button>
          <Button size="sm" variant="secondary" onClick={handlePrint} aria-label="Print Report">
            Print
          </Button>
        </div>
      </div>

      {/* Preset & Date Range Selector */}
      <div className="print:hidden">
        <ReportPresetSelector
          preset={preset}
          startDate={report?.dateRange?.startDate}
          endDate={report?.dateRange?.endDate}
          onPresetChange={handlePresetChange}
          onCustomRangeApply={handleCustomRangeApply}
        />
      </div>

      {/* State Handlers */}
      {loading ? (
        <LoadingState message="Generating financial report..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true);
            setReloadKey((k) => k + 1);
          }}
        />
      ) : report ? (
        <div className="space-y-6">
          {/* Executive KPI Metrics */}
          <ReportKpiSection
            totals={report.totals}
            comparison={report.comparison}
            currency={currency}
          />

          {/* Peak Spending Highlights */}
          <HighestSpendingCard
            highestSpendingCategory={report.highestSpendingCategory}
            highestSpendingMonth={report.highestSpendingMonth}
            cashFlowTimeline={report.cashFlowTimeline}
            currency={currency}
          />

          {/* Category Breakdown Tables */}
          <CategoryBreakdownTable
            categoryBreakdown={report.categoryBreakdown}
            incomeBreakdown={report.incomeBreakdown}
            currency={currency}
          />

          {/* Budget Performance Table */}
          <BudgetPerformanceTable
            budgetPerformance={report.budgetPerformance}
            currency={currency}
          />

          {/* Account Balances Table */}
          <AccountBalancesTable accountBalances={report.accountBalances} currency={currency} />

          {/* Period Comparison Matrix */}
          <PeriodComparisonCard
            totals={report.totals}
            comparison={report.comparison}
            dateRange={report.dateRange}
            previousDateRange={report.previousDateRange}
            currency={currency}
          />

          {/* Cash Flow Progression Timeline */}
          <CashFlowTimeline cashFlowTimeline={report.cashFlowTimeline} currency={currency} />
        </div>
      ) : null}
    </div>
  );
}
