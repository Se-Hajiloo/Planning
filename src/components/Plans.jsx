import { useEffect, useState } from "react";
import styles from "./Plans.module.css";

function Plans({ data }) {
  return (
    <div>
      {data.map((plan) => {
        <div>
          <h2>{plan.title}</h2>
          <div>
            <h2>from</h2>
            <h3>{plan.startTime}</h3>
            <h2>to</h2>
            <h3>{plan.endTime}</h3>
          </div>
        </div>;
      })}
    </div>
  );
}

export default Plans;
