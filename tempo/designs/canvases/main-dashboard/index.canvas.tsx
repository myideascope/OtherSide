import type { TempoPage, TempoStoryboard } from "tempo-sdk";
import MainDashboard from "../../../../src/components/dashboard/main-dashboard";

const page: TempoPage = {
  name: "Main Dashboard",
};

export default page;

export const MainDashboardStoryboard: TempoStoryboard = {
  render: () => <MainDashboard />,
  name: "Main Dashboard",
  layout: { x: 0, y: 0, width: 1440, height: 1100 },
};
