import { Outlet } from "react-router-dom";
import AlarmPopups from "./AlarmPopups.jsx";
import Navbar from "./Navbar.jsx";

function Layout() {
  return (
    <>
      <Navbar />
      <main className="page">
        <Outlet />
      </main>
      <AlarmPopups />
    </>
  );
}

export default Layout;
