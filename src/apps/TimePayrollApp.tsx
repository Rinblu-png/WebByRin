import { AppShell } from '../components/AppShell';
import { PayrollSummaryView } from '../components/PayrollSummaryView';
import { SettingsView } from '../components/SettingsView';
import { TimeClockView } from '../components/TimeClockView';
import { WorkHistoryView } from '../components/WorkHistoryView';
import { PayrollProvider, usePayroll } from '../context/PayrollContext';

function ActiveView() {
  const { state } = usePayroll();

  switch (state.activeTab) {
    case 'history':
      return <WorkHistoryView />;
    case 'payroll':
      return <PayrollSummaryView />;
    case 'settings':
      return <SettingsView />;
    case 'clock':
    default:
      return <TimeClockView />;
  }
}

export function TimePayrollApp() {
  return (
    <PayrollProvider>
      <AppShell>
        <ActiveView />
      </AppShell>
    </PayrollProvider>
  );
}

export default TimePayrollApp;
