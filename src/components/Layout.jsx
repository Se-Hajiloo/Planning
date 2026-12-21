import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { EditorProvider } from "../context/EditorContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import AlarmPopups from "./AlarmPopups.jsx";
import CelebrationWatcher from "./CelebrationWatcher.jsx";
import Navbar from "./Navbar.jsx";

// the order of the tabs decides which way a page slides in
const ORDER = ["/", "/schedule", "/tasks", "/settings"];

function Layout() {
  const { pathname } = useLocation();
  const { dir } = useLang();
  const idx = Math.max(0, ORDER.indexOf(pathname));

  // remember where we came from, to slide the new page in from the right side
  const [nav, setNav] = useState({ pathname, idx, step: 0 });
  if (nav.pathname !== pathname) {
    setNav({ pathname, idx, step: idx === nav.idx ? 0 : idx > nav.idx ? 1 : -1 });
  }
  const dx = nav.step * (dir === "rtl" ? -1 : 1) * 36;

  return (
    <EditorProvider>
      <Navbar />
      <main className="page">
        <div key={pathname} className="page-enter" style={{ "--dx": `${dx}px` }}>
          <Outlet />
        </div>
      </main>
      <AlarmPopups />
      <CelebrationWatcher />
    </EditorProvider>
  );
}

export default Layout;
