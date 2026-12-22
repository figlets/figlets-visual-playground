import { createRoot } from "react-dom/client";
import "@figlets/lib1/layout";
import "./styles.css";
import { App } from "./ui/App";

createRoot(document.getElementById("root")!).render(<App />);
