import { pictureUrl } from "../lib/api.js";

// The picture of a user, or the first letter of the name
function Avatar({ user, size = 40 }) {
  const style = { width: size, height: size, fontSize: size * 0.45 };
  return user.avatar ? (
    <img className="avatar" style={style} src={pictureUrl(user.avatar)} alt="" />
  ) : (
    <span className="avatar" style={style} aria-hidden="true">{[...user.name][0]?.toUpperCase()}</span>
  );
}

export default Avatar;
