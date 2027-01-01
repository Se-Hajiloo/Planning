import Avatar from "./Avatar.jsx";

// Who somebody is: picture, username and (for friends) the full name
function Person({ user, sub, children }) {
  return (
    <div className="person">
      <Avatar user={user} />
      <div className="person-text">
        <strong dir="auto">@{user.name}</strong>
        {(sub || user.fullName) && <span className="muted" dir="auto">{sub || user.fullName}</span>}
      </div>
      {children && <div className="person-actions">{children}</div>}
    </div>
  );
}

export default Person;
