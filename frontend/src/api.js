import axios from "axios";
import {fieldLabel} from "./predictionDetails";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000",
  timeout: 30000
});

export function errorMessage(error) {
  const detail = error.response?.data?.detail;
  if (Array.isArray(detail)) {
    return detail.map(item => {
      const key = item.loc.at(-1);
      return "Check " + fieldLabel(key).toLowerCase() + ". " + item.msg;
    }).join(" ");
  }
  if (typeof detail === "string") return detail;
  if (error.code === "ERR_NETWORK") return "Could not connect to the prediction service. Check that it is running and try again.";
  return "The request could not be completed. Please try again.";
}
