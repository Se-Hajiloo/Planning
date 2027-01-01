import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Avatar from "../components/Avatar.jsx";
import LoadState from "../components/LoadState.jsx";
import Tabs from "../components/Tabs.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useLang } from "../context/LangContext.jsx";
import { errorKey } from "../lib/api.js";
import { readPicture } from "../lib/picture.js";
import { todayStr } from "../lib/time.js";
import Settings from "./Settings.jsx";

// One form of the page: save(values) sends it and says what happened
function Section({ title, fields, save, children }) {
  const { t } = useLang();
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, f.value ?? ""])));
  const [state, setState] = useState({}); // { busy } | { ok } | { error }

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true });
    const r = await save(values);
    setState(r);
    // what was typed as a password does not stay on the page
    if (r.ok) setValues((v) => Object.fromEntries(fields.map((f) => [f.name, f.type === "password" ? "" : v[f.name]])));
  };
  return (
    <section className="glass panel">
      <h2>{title}</h2>
      {children}
      <form className="profile-form" onSubmit={submit}>
        {fields.map(({ name, label, area, ...rest }) => {
          const props = { className: "input flat", dir: "auto", ...rest, value: values[name], onChange: (e) => setValues((v) => ({ ...v, [name]: e.target.value })) };
          return (
            <label key={name} className="field">
              <span>{label}</span>
              {area ? <textarea rows={4} {...props} /> : <input {...props} />}
            </label>
          );
        })}
        {state.error && <p className="form-error" role="alert">{t(state.error)}</p>}
        {state.ok && <p className="form-ok" role="status">{t("edit.saved")}</p>}
        <button type="submit" className="btn primary" disabled={state.busy}>{t(state.busy ? "auth.wait" : "edit.save")}</button>
      </form>
    </section>
  );
}

function Picture({ profile, save }) {
  const { t } = useLang();
  const [state, setState] = useState({});
  const send = async (image) => {
    setState({ busy: true });
    setState(await save(image));
  };
  const choose = async (e) => {
    const file = e.target.files[0];
    e.target.value = ""; // the same file can be chosen again
    if (!file) return;
    try {
      await send(await readPicture(file));
    } catch (err) {
      setState({ error: errorKey(err) });
    }
  };
  return (
    <section className="glass panel">
      <h2>{t("profile.picture")}</h2>
      <div className="profile-picture">
        <Avatar user={profile} size={88} />
        <div>
          <div className="actions-row">
            <label className={`btn file-btn ${state.busy ? "busy" : ""}`}>
              {t(state.busy ? "auth.wait" : "profile.choose")}
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={choose} disabled={state.busy} />
            </label>
            {profile.avatar && <button type="button" className="btn danger" onClick={() => send(null)} disabled={state.busy}>{t("profile.removePicture")}</button>}
          </div>
          <p className="muted small-note">{t("profile.pictureHint")}</p>
          {state.error && <p className="form-error" role="alert">{t(state.error)}</p>}
        </div>
      </div>
    </section>
  );
}

function ProfileSections() {
  const { request, updateUser } = useAuth();
  const { t, fmtDate } = useLang();
  const [profile, setProfile] = useState(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      setProfile((await request("/api/profile")).profile);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [request]);
  useEffect(() => {
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [load]);

  const save = async (path, body) => {
    try {
      const next = (await request(path, { method: "POST", body })).profile;
      setProfile(next);
      updateUser({ name: next.name, role: next.role, avatar: next.avatar });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: errorKey(e) };
    }
  };

  if (!profile) return <LoadState status={failed ? "error" : "loading"} onRetry={load} />;
  const { fullName, location, birthday, bio } = profile;
  const about = { fullName, location, birthday, bio };
  return (
    <>
      {profile.role === "admin" && (
        <section className="glass banner">
          <p>{t("profile.isAdmin")}</p>
          <Link className="btn small primary" to="/admin">{t("profile.enterAdmin")}</Link>
        </section>
      )}
      {!profile.email && <section className="glass banner"><p>{t("profile.noEmail")}</p></section>}
      <Picture profile={profile} save={(image) => save("/api/avatar", { image })} />
      <Section
        title={t("profile.personal")}
        save={(v) => save("/api/profile", { ...about, ...v })}
        fields={[
          { name: "fullName", label: t("profile.fullName"), value: fullName, maxLength: 80, autoComplete: "name" },
          { name: "location", label: t("profile.location"), value: location, maxLength: 80 },
          { name: "birthday", label: t("profile.birthday"), value: birthday, type: "date", max: todayStr() },
        ]}
      />
      <Section
        title={t("profile.bio")}
        save={(v) => save("/api/profile", { ...about, ...v })}
        fields={[{ name: "bio", label: t("profile.bioHint"), value: bio, maxLength: 500, area: true }]}
      />
      <Section
        title={t("profile.account")}
        save={(v) => save("/api/profile-username", v)}
        fields={[{ name: "username", label: t("auth.username"), value: profile.name, maxLength: 32, autoComplete: "username", required: true }]}
      >
        <dl className="facts">
          <div><dt>{t("profile.since")}</dt><dd>{profile.createdAt ? fmtDate(todayStr(new Date(profile.createdAt)), true) : "–"}</dd></div>
          <div><dt>{t("admin.role")}</dt><dd>{t(`admin.role.${profile.role}`)}</dd></div>
          <div><dt>{t("auth.email")}</dt><dd dir="ltr">{profile.email || "–"}</dd></div>
        </dl>
      </Section>
      <Section
        title={t(profile.email ? "profile.changeEmail" : "profile.addEmail")}
        save={(v) => save("/api/profile-email", v)}
        fields={[
          { name: "email", label: t("auth.email"), value: profile.email, type: "email", dir: "ltr", maxLength: 254, autoComplete: "email", required: true },
          { name: "password", label: t("profile.password"), type: "password", dir: "ltr", autoComplete: "current-password", required: true },
        ]}
      />
    </>
  );
}

// Everything about you. The settings of the app live here too (address /settings).
function Profile() {
  const { t } = useLang();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <Tabs
        label={t("nav.profile")}
        value={pathname}
        onChange={(to) => navigate(to)}
        tabs={[{ id: "/profile", label: t("nav.profile") }, { id: "/settings", label: t("nav.settings") }]}
      />
      {pathname === "/settings" ? <Settings /> : <ProfileSections />}
    </>
  );
}

export default Profile;
