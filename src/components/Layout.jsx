import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { EditorProvider } from "../context/EditorContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { RunProvider } from "../context/RunContext.jsx";
import { SocialProvider } from "../context/SocialContext.jsx";
import { refreshPush } from "../lib/push.js";
import AlarmPopups from "./AlarmPopups.jsx";
import CelebrationWatcher from "./CelebrationWatcher.jsx";
import Navbar from "./Navbar.jsx";
import RunPrompt from "./RunPrompt.jsx";
import SessionBar from "./SessionBar.jsx";

// the order of the tabs decides which way a page slides in
const ORDER = ["/", "/schedule", "/tasks", "/run", "/history", "/friends", "/profile", "/settings", "/admin"];

function Layout() {
  const { pathname } = useLocation();
  const { dir, lang } = useLang();
  const { token } = useAuth();
  const idx = Math.max(0, ORDER.indexOf(pathname));

  // remember where we came from, to slide the new page in from the right side
  const [nav, setNav] = useState({ pathname, idx, step: 0 });
  if (nav.pathname !== pathname) {
    setNav({ pathname, idx, step: idx === nav.idx ? 0 : idx > nav.idx ? 1 : -1 });
  }
  const dx = nav.step * (dir === "rtl" ? -1 : 1) * 36;

  // background notifications: tell the server this device is still yours (time zone, language)
  useEffect(() => {
    refreshPush(token, lang);
  }, [token, lang]);

  return (
    <EditorProvider>
      <RunProvider>
        <SocialProvider>
          <Navbar />
          <SessionBar />
          <main className="page">
            <div key={pathname} className="page-enter" style={{ "--dx": `${dx}px` }}>
              <Outlet />
            </div>
          </main>
          <AlarmPopups />
          <RunPrompt />
          <CelebrationWatcher />
        </SocialProvider>
      </RunProvider>
    </EditorProvider>
  );
}

export default Layout;
