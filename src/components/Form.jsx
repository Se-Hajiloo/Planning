import { useState } from "react";

import styles from "./Form.module.css";

function Form({plan , setPlan , data , setData}) {
  const [title, setTitle] = useState([]);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");

  const titleHandler = (event) => {
    setTitle(event.target.value);
  };

  const timeHandler = (event) => {
    if (event.target.id === "startTime") {
      setStartTime(event.target.value);
    } else {
      setEndTime(event.target.value);
    }
  };
  const addHandler = (event) => {
    event.preventDefault();
    setPlan({ title, startTime, endTime });
    setTitle("")
    setEndTime("")
    setStartTime("")
    setData([...data , plan])
    console.log(data);
    
  };
  return (
    <div className={styles.addPlan}>
      <h2>Add plan</h2>
      <form>
        <h3>Title:</h3>

        <input
          type="text"
          placeholder="title"
          value={title}
          onChange={titleHandler}
        />
        <h3>Starting Time :</h3>
        <input
          type="time"
          id="startTime"
          value={startTime}
          onChange={timeHandler}
        />
        <h3>Ending Time :</h3>
        <input
          type="time"
          id="endTime"
          value={endTime}
          onChange={timeHandler}
        />
        <button type="submit" onClick={addHandler}>
          Add
        </button>
      </form>
    </div>
  );
}

export default Form;
