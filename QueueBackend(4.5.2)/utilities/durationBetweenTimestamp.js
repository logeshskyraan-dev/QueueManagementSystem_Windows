// export default function getDurationBetweenTimestamps(startTime, endTime) {
//   const start = new Date(startTime);
//   const end = new Date(endTime);

//   console.log(startTime, endTime);

//   // Calculate the difference in milliseconds
//   let diffInMs = end - start;

//   if (diffInMs < 0) {
//     return "Invalid timestamps: end time is before start time";
//   }

//   // Calculate hours, minutes, and seconds
//   const hours = Math.floor(diffInMs / (1000 * 60 * 60));
//   diffInMs %= 1000 * 60 * 60;

//   const minutes = Math.floor(diffInMs / (1000 * 60));
//   diffInMs %= 1000 * 60;

//   const seconds = Math.floor(diffInMs / 1000);

//   // Format the result as h:mm:ss
//   return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${seconds
//     .toString()
//     .padStart(2, "0")}`;
// }

export default function getDurationBetweenTimestamps(startTime, endTime) {
  const start = new Date(startTime);
  const end = new Date(endTime);

  let diffInMs = end - start;

  if (diffInMs < 0) {
    return "Invalid timestamps: end time is before start time";
  }

  const days = Math.floor(diffInMs / (1000 * 60 * 60 * 24));
  //   diffInMs %= 1000 * 60 * 60 * 24;

  const hours = Math.floor(diffInMs / (1000 * 60 * 60));
  //   diffInMs %= 1000 * 60 * 60;

  const minutes = Math.floor(diffInMs / (1000 * 60));
  //   diffInMs %= 1000 * 60;

  const seconds = Math.floor(diffInMs / 1000);

  if (days >= 1) {
    return `${days.toFixed(1)} day${days === 1 ? "" : "s"}`;
  } else if (hours >= 1) {
    return `${hours.toFixed(1)} hr${hours === 1 ? "" : "s"}`;
  } else if (minutes >= 1) {
    return `${minutes} min${minutes === 1 ? "" : "s"}`;
  } else {
    return `${seconds} sec${seconds === 1 ? "" : "s"}`;
  }
}
