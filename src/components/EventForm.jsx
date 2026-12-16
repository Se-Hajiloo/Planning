import { useState } from "react";
import styles from "./Form.module.css";

// onAdd({ title, start, end }) must return { ok, error? }
function EventForm({ onAdd }) {
  const [title, setTitle] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [error, setError] = useState("");

  const submit = (e) => {
    e.preventDefault();
    const result = onAdd({ title, start, end });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setTitle("");
    setStart("");
    setEnd("");
    setError("");
  };

  return (
    <section className={styles.addPlan}>
      <h2>Add event</h2>
      <form className={styles.form} onSubmit={submit}>
        <label className={styles.field}>
          <span>Title</span>
          <input
            type="text"
            dir="auto"
            placeholder="What do you want to do?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span>Starting time</span>
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className={styles.field}>
          <span>Ending time</span>
          <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
        <button type="submit">Add</button>
      </form>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

export default EventForm;
